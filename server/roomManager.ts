import crypto from 'node:crypto';
import type { WebSocket } from 'ws';
import {
  AVATAR_OPTIONS,
  type GameId,
  type GameRoundResults,
  type GameStateSnapshot,
  type PlayerInfo,
  type RoomPhase,
  type RoomPublicState,
  type RoundBreakdownItem,
  type VoteResultBar,
} from '../src/types/partyplay';
import {
  CHARADES_PROMPTS,
  MOST_LIKELY_TO_PROMPTS,
  TRIVIA_QUESTIONS,
  WHO_KNOWS_WHO_PROMPTS,
  WORD_BATTLE_PROMPTS,
  WOULD_YOU_RATHER_PROMPTS,
  type CharadesPrompt,
  type TriviaQuestion,
  type WhoKnowsPrompt,
  type WordBattlePrompt,
  type WouldYouRatherPrompt,
} from './gameData';
import { licenseStore } from './licenseStore';

interface InternalPlayer extends PlayerInfo {
  token: string;
  ws: WebSocket | null;
}

interface ActiveRoundInternal {
  gameId: GameId;
  round: number;
  totalRounds: number;
  timerRemaining: number;
  timerTotal: number;
  paused: boolean;
  submissions: Map<string, { value: unknown; remainingAtSubmit: number }>;
  // Game-specific private data (never sent raw to all clients)
  triviaQuestion?: TriviaQuestion;
  whoKnowsPrompt?: WhoKnowsPrompt;
  targetPlayerId?: string;
  wouldYouRatherPrompt?: WouldYouRatherPrompt;
  mostLikelyPrompt?: string;
  charadesPrompt?: CharadesPrompt;
  actorPlayerId?: string;
  charadesSolvedByPlayerId?: string | null;
  wordCategory?: string;
  targetLetter?: string;
  roundResults?: GameRoundResults | null;
}

interface RoomInternal {
  pin: string;
  hostToken: string;
  hostWs: WebSocket | null;
  licenseCode: string;
  phase: RoomPhase;
  players: Map<string, InternalPlayer>;
  selectedGameId: GameId | null;
  configuredRounds: number;
  activeRound: ActiveRoundInternal | null;
  usedQuestionIndices: Set<number>;
  rotationCursor: number;
  tickInterval: ReturnType<typeof setInterval> | null;
  createdAt: number;
  lastActivityAt: number;
  notification: { id: string; text: string } | null;
}

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function normalizeGuess(str: string): string {
  return str
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function isCharadesGuessMatch(guess: string, target: string): boolean {
  const g = normalizeGuess(guess);
  const t = normalizeGuess(target);
  if (!g || g.length < 3) return false;
  if (g === t) return true;
  if (t.includes(g) && g.length >= Math.max(4, Math.floor(t.length * 0.6))) return true;
  const targetWords = t.split(' ').filter((w) => w.length >= 3);
  const guessWords = g.split(' ').filter((w) => w.length >= 3);
  const overlap = targetWords.filter((w) => guessWords.includes(w));
  return targetWords.length > 0 && overlap.length >= Math.min(2, targetWords.length);
}

export class RoomManager {
  private rooms = new Map<string, RoomInternal>();
  private socketMeta = new WeakMap<
    WebSocket,
    { pin: string; role: 'host' | 'player'; playerId?: string }
  >();

  constructor() {
    // Cleanup idle rooms older than 2 hours every 5 minutes
    setInterval(() => {
      const cutoff = Date.now() - 2 * 60 * 60 * 1000;
      for (const [pin, room] of this.rooms.entries()) {
        if (room.lastActivityAt < cutoff) {
          this.destroyRoom(pin, 'Room expired due to inactivity.');
        }
      }
    }, 5 * 60 * 1000);
  }

  private generatePin(): string {
    for (let i = 0; i < 50; i++) {
      const pin = String(crypto.randomInt(100000, 999999));
      if (!this.rooms.has(pin)) return pin;
    }
    return String(crypto.randomInt(100000, 999999));
  }

  getRoomSummary(pin: string): { exists: boolean; playerCount: number; phase: RoomPhase | null } {
    const room = this.rooms.get(pin);
    if (!room) return { exists: false, playerCount: 0, phase: null };
    return {
      exists: true,
      playerCount: room.players.size,
      phase: room.phase,
    };
  }

  private buildPublicState(room: RoomInternal): RoomPublicState {
    const players: PlayerInfo[] = Array.from(room.players.values()).map((p) => ({
      id: p.id,
      nickname: p.nickname,
      avatar: p.avatar,
      color: p.color,
      score: p.score,
      connected: p.connected,
      joinedAt: p.joinedAt,
    }));

    let gameState: GameStateSnapshot | null = null;
    if (room.activeRound) {
      const ar = room.activeRound;
      const targetPlayer = ar.targetPlayerId ? room.players.get(ar.targetPlayerId) : undefined;
      const actorPlayer = ar.actorPlayerId ? room.players.get(ar.actorPlayerId) : undefined;
      const solver = ar.charadesSolvedByPlayerId
        ? room.players.get(ar.charadesSolvedByPlayerId)
        : undefined;

      gameState = {
        gameId: ar.gameId,
        round: ar.round,
        totalRounds: ar.totalRounds,
        timerRemaining: ar.timerRemaining,
        timerTotal: ar.timerTotal,
        paused: ar.paused,
        submittedPlayerIds: Array.from(ar.submissions.keys()),
        category:
          ar.triviaQuestion?.category ||
          ar.wouldYouRatherPrompt?.category ||
          ar.charadesPrompt?.category,
        question:
          ar.triviaQuestion?.question ||
          (ar.whoKnowsPrompt && targetPlayer
            ? ar.whoKnowsPrompt.questionTemplate.replace(/\{player\}/g, targetPlayer.nickname)
            : undefined),
        options: ar.triviaQuestion?.options || ar.whoKnowsPrompt?.options,
        targetPlayerId: ar.targetPlayerId,
        targetPlayerName: targetPlayer?.nickname,
        optionA: ar.wouldYouRatherPrompt?.optionA,
        optionB: ar.wouldYouRatherPrompt?.optionB,
        prompt: ar.mostLikelyPrompt,
        actorPlayerId: ar.actorPlayerId,
        actorPlayerName: actorPlayer?.nickname,
        charadesGuessedByName: solver ? solver.nickname : null,
        wordCategory: ar.wordCategory,
        targetLetter: ar.targetLetter,
        roundResults: ar.roundResults || null,
        // CRITICAL: charadesPrompt.word is NEVER sent in broadcast state!
      };
    }

    return {
      pin: room.pin,
      hostConnected: Boolean(room.hostWs && room.hostWs.readyState === 1),
      phase: room.phase,
      players,
      selectedGameId: room.selectedGameId,
      configuredRounds: room.configuredRounds,
      gameState,
      createdAt: room.createdAt,
      notification: room.notification,
    };
  }

  private sendJson(ws: WebSocket | null, payload: unknown): void {
    if (ws && ws.readyState === 1) {
      ws.send(JSON.stringify(payload));
    }
  }

  private broadcastState(room: RoomInternal): void {
    const state = this.buildPublicState(room);
    this.sendJson(room.hostWs, { type: 'room:state', state });
    for (const player of room.players.values()) {
      this.sendJson(player.ws, { type: 'room:state', state });
    }
  }

  private notifyRoom(room: RoomInternal, text: string): void {
    room.notification = { id: crypto.randomUUID().slice(0, 8), text };
    this.broadcastState(room);
  }

  private stopTimer(room: RoomInternal): void {
    if (room.tickInterval) {
      clearInterval(room.tickInterval);
      room.tickInterval = null;
    }
  }

  private startTimer(room: RoomInternal): void {
    this.stopTimer(room);
    room.tickInterval = setInterval(() => {
      const ar = room.activeRound;
      if (!ar || room.phase !== 'playing' || ar.paused) return;

      ar.timerRemaining = Math.max(0, ar.timerRemaining - 1);
      if (ar.timerRemaining <= 0) {
        this.finalizeRound(room);
      } else {
        this.broadcastState(room);
      }
    }, 1000);
  }

  private destroyRoom(pin: string, reason: string): void {
    const room = this.rooms.get(pin);
    if (!room) return;
    this.stopTimer(room);
    this.sendJson(room.hostWs, { type: 'room:closed', reason });
    for (const p of room.players.values()) {
      this.sendJson(p.ws, { type: 'room:closed', reason });
    }
    this.rooms.delete(pin);
  }

  handleMessage(ws: WebSocket, raw: string): void {
    let msg: { type: string; [key: string]: unknown };
    try {
      msg = JSON.parse(raw);
    } catch {
      this.sendJson(ws, { type: 'error', message: 'Invalid message format.' });
      return;
    }

    switch (msg.type) {
      case 'host:create':
        this.onHostCreate(ws, msg);
        break;
      case 'host:reconnect':
        this.onHostReconnect(ws, msg);
        break;
      case 'player:join':
        this.onPlayerJoin(ws, msg);
        break;
      case 'player:reconnect':
        this.onPlayerReconnect(ws, msg);
        break;
      case 'host:select_game':
        this.onHostSelectGame(ws, msg);
        break;
      case 'host:start_game':
        this.onHostStartGame(ws);
        break;
      case 'host:toggle_pause':
        this.onHostTogglePause(ws);
        break;
      case 'host:skip_round':
        this.onHostSkipRound(ws);
        break;
      case 'host:next_round':
        this.onHostNextRound(ws);
        break;
      case 'host:return_lobby':
        this.onHostReturnLobby(ws);
        break;
      case 'host:replay':
        this.onHostReplay(ws);
        break;
      case 'host:kick_player':
        this.onHostKickPlayer(ws, msg);
        break;
      case 'game:submit':
        this.onPlayerSubmit(ws, msg);
        break;
      case 'charades:mark_guessed':
        this.onCharadesMarkGuessed(ws, msg);
        break;
      case 'ping':
        this.sendJson(ws, { type: 'pong' });
        break;
      default:
        this.sendJson(ws, { type: 'error', message: 'Unsupported action.' });
    }
  }

  handleDisconnect(ws: WebSocket): void {
    const meta = this.socketMeta.get(ws);
    if (!meta) return;
    const room = this.rooms.get(meta.pin);
    if (!room) return;

    if (meta.role === 'host' && room.hostWs === ws) {
      room.hostWs = null;
      this.broadcastState(room);
    } else if (meta.role === 'player' && meta.playerId) {
      const player = room.players.get(meta.playerId);
      if (player && player.ws === ws) {
        player.connected = false;
        player.ws = null;
        this.notifyRoom(room, `${player.nickname} disconnected`);
      }
    }
  }

  private onHostCreate(ws: WebSocket, msg: Record<string, unknown>): void {
    const activationToken = String(msg.activationToken || '');
    const deviceId = String(msg.deviceId || '');
    const verified = licenseStore.verifyActivationToken(activationToken, deviceId);
    if (!verified.ok) {
      this.sendJson(ws, { type: 'error', message: verified.error, code: 'LICENSE_INVALID' });
      return;
    }

    const pin = this.generatePin();
    const hostToken = crypto.randomBytes(24).toString('hex');
    const room: RoomInternal = {
      pin,
      hostToken,
      hostWs: ws,
      licenseCode: verified.license.code,
      phase: 'lobby',
      players: new Map(),
      selectedGameId: null,
      configuredRounds: 5,
      activeRound: null,
      usedQuestionIndices: new Set(),
      rotationCursor: 0,
      tickInterval: null,
      createdAt: Date.now(),
      lastActivityAt: Date.now(),
      notification: null,
    };

    this.rooms.set(pin, room);
    this.socketMeta.set(ws, { pin, role: 'host' });
    this.sendJson(ws, {
      type: 'host:created',
      pin,
      hostToken,
      state: this.buildPublicState(room),
    });
  }

  private onHostReconnect(ws: WebSocket, msg: Record<string, unknown>): void {
    const pin = String(msg.pin || '').trim();
    const hostToken = String(msg.hostToken || '');
    const room = this.rooms.get(pin);
    if (!room || room.hostToken !== hostToken) {
      this.sendJson(ws, {
        type: 'error',
        message: 'Previous room session expired. Please create a new room.',
        code: 'ROOM_NOT_FOUND',
      });
      return;
    }
    room.hostWs = ws;
    room.lastActivityAt = Date.now();
    this.socketMeta.set(ws, { pin, role: 'host' });
    this.sendJson(ws, {
      type: 'host:created',
      pin,
      hostToken,
      state: this.buildPublicState(room),
    });
    this.broadcastState(room);
  }

  private onPlayerJoin(ws: WebSocket, msg: Record<string, unknown>): void {
    const pin = String(msg.pin || '').trim();
    const nicknameRaw = String(msg.nickname || '').trim();
    const avatarId = String(msg.avatar || 'fox');

    const room = this.rooms.get(pin);
    if (!room) {
      this.sendJson(ws, {
        type: 'error',
        message: 'Room PIN not found. Double-check the 6-digit code on the TV.',
      });
      return;
    }

    if (room.players.size >= 20) {
      this.sendJson(ws, {
        type: 'error',
        message: 'This game room is full (20 players maximum).',
      });
      return;
    }

    const nickname = nicknameRaw.slice(0, 18);
    if (nickname.length < 1) {
      this.sendJson(ws, { type: 'error', message: 'Please enter a nickname to join.' });
      return;
    }

    const duplicate = Array.from(room.players.values()).find(
      (p) => p.nickname.toLowerCase() === nickname.toLowerCase()
    );
    if (duplicate) {
      this.sendJson(ws, {
        type: 'error',
        message: `"${nickname}" is already in this room. Pick another nickname!`,
      });
      return;
    }

    const avatarMeta = AVATAR_OPTIONS.find((a) => a.id === avatarId) || AVATAR_OPTIONS[0];
    const playerId = `plr_${crypto.randomUUID().slice(0, 8)}`;
    const playerToken = crypto.randomBytes(16).toString('hex');

    const player: InternalPlayer = {
      id: playerId,
      nickname,
      avatar: avatarMeta.emoji,
      color: avatarMeta.color,
      score: 0,
      connected: true,
      joinedAt: Date.now(),
      token: playerToken,
      ws,
    };

    room.players.set(playerId, player);
    room.lastActivityAt = Date.now();
    this.socketMeta.set(ws, { pin, role: 'player', playerId });

    this.sendJson(ws, {
      type: 'player:joined',
      pin,
      playerId,
      playerToken,
      state: this.buildPublicState(room),
    });
    this.notifyRoom(room, `${player.avatar} ${player.nickname} joined the party!`);
  }

  private onPlayerReconnect(ws: WebSocket, msg: Record<string, unknown>): void {
    const pin = String(msg.pin || '').trim();
    const playerId = String(msg.playerId || '');
    const playerToken = String(msg.playerToken || '');
    const room = this.rooms.get(pin);
    if (!room) {
      this.sendJson(ws, {
        type: 'error',
        message: 'Game room no longer exists.',
        code: 'ROOM_NOT_FOUND',
      });
      return;
    }

    const player = room.players.get(playerId);
    if (!player || player.token !== playerToken) {
      this.sendJson(ws, {
        type: 'error',
        message: 'Session could not be restored. Please join again with the room PIN.',
        code: 'SESSION_EXPIRED',
      });
      return;
    }

    player.ws = ws;
    player.connected = true;
    room.lastActivityAt = Date.now();
    this.socketMeta.set(ws, { pin, role: 'player', playerId });

    this.sendJson(ws, {
      type: 'player:joined',
      pin,
      playerId,
      playerToken,
      state: this.buildPublicState(room),
    });

    // If reconnecting actor in Charades, privately re-send secret word
    if (
      room.phase === 'playing' &&
      room.activeRound?.gameId === 'charades' &&
      room.activeRound.actorPlayerId === playerId &&
      room.activeRound.charadesPrompt
    ) {
      this.sendJson(ws, {
        type: 'charades:secret',
        word: room.activeRound.charadesPrompt.word,
        category: room.activeRound.charadesPrompt.category,
      });
    }

    this.notifyRoom(room, `${player.avatar} ${player.nickname} reconnected`);
  }

  private getHostRoom(ws: WebSocket): RoomInternal | null {
    const meta = this.socketMeta.get(ws);
    if (!meta || meta.role !== 'host') {
      this.sendJson(ws, { type: 'error', message: 'Only the TV Host can perform this action.' });
      return null;
    }
    const room = this.rooms.get(meta.pin);
    if (!room) return null;
    room.lastActivityAt = Date.now();
    return room;
  }

  private onHostSelectGame(ws: WebSocket, msg: Record<string, unknown>): void {
    const room = this.getHostRoom(ws);
    if (!room) return;
    const gameId = msg.gameId as GameId;
    const rounds = Math.min(Math.max(1, Number(msg.rounds) || 5), 15);
    const validGames: GameId[] = [
      'trivia',
      'who_knows_who',
      'would_you_rather',
      'most_likely_to',
      'charades',
      'word_battle',
    ];
    if (!validGames.includes(gameId)) return;

    if (room.players.size < 2) {
      this.sendJson(ws, {
        type: 'error',
        message: 'At least 2 players must join the room before starting a game.',
      });
      return;
    }

    this.stopTimer(room);
    room.selectedGameId = gameId;
    room.configuredRounds = rounds;
    room.usedQuestionIndices.clear();
    room.rotationCursor = 0;
    for (const p of room.players.values()) {
      p.score = 0;
    }
    room.phase = 'instructions';
    room.activeRound = {
      gameId,
      round: 0,
      totalRounds: rounds,
      timerRemaining: 0,
      timerTotal: 20,
      paused: false,
      submissions: new Map(),
      roundResults: null,
    };
    this.broadcastState(room);
  }

  private onHostStartGame(ws: WebSocket): void {
    const room = this.getHostRoom(ws);
    if (!room || !room.selectedGameId) return;
    this.beginRound(room, 1);
  }

  private onHostNextRound(ws: WebSocket): void {
    const room = this.getHostRoom(ws);
    if (!room || !room.activeRound) return;
    const nextRound = room.activeRound.round + 1;
    if (nextRound > room.activeRound.totalRounds) {
      this.stopTimer(room);
      room.phase = 'final_leaderboard';
      this.broadcastState(room);
    } else {
      this.beginRound(room, nextRound);
    }
  }

  private onHostTogglePause(ws: WebSocket): void {
    const room = this.getHostRoom(ws);
    if (!room || !room.activeRound || room.phase !== 'playing') return;
    room.activeRound.paused = !room.activeRound.paused;
    this.broadcastState(room);
  }

  private onHostSkipRound(ws: WebSocket): void {
    const room = this.getHostRoom(ws);
    if (!room || !room.activeRound) return;
    if (room.phase === 'playing') {
      this.finalizeRound(room);
    } else if (room.phase === 'instructions') {
      this.beginRound(room, 1);
    }
  }

  private onHostReturnLobby(ws: WebSocket): void {
    const room = this.getHostRoom(ws);
    if (!room) return;
    this.stopTimer(room);
    room.phase = 'lobby';
    room.selectedGameId = null;
    room.activeRound = null;
    for (const p of room.players.values()) {
      p.score = 0;
    }
    this.broadcastState(room);
  }

  private onHostReplay(ws: WebSocket): void {
    const room = this.getHostRoom(ws);
    if (!room || !room.selectedGameId) return;
    this.stopTimer(room);
    room.usedQuestionIndices.clear();
    for (const p of room.players.values()) {
      p.score = 0;
    }
    this.beginRound(room, 1);
  }

  private onHostKickPlayer(ws: WebSocket, msg: Record<string, unknown>): void {
    const room = this.getHostRoom(ws);
    if (!room) return;
    const playerId = String(msg.playerId || '');
    const target = room.players.get(playerId);
    if (!target) return;

    this.sendJson(target.ws, {
      type: 'room:kicked',
      reason: 'You were removed from the room by the host.',
    });
    room.players.delete(playerId);
    this.notifyRoom(room, `${target.nickname} was removed from the room`);
  }

  private pickRandomUnusedIndex(room: RoomInternal, poolLength: number): number {
    if (room.usedQuestionIndices.size >= poolLength) {
      room.usedQuestionIndices.clear();
    }
    const candidates: number[] = [];
    for (let i = 0; i < poolLength; i++) {
      if (!room.usedQuestionIndices.has(i)) candidates.push(i);
    }
    const chosen = candidates[Math.floor(Math.random() * candidates.length)];
    room.usedQuestionIndices.add(chosen);
    return chosen;
  }

  private beginRound(room: RoomInternal, roundNumber: number): void {
    const gameId = room.selectedGameId;
    if (!gameId) return;

    const playerIds = Array.from(room.players.keys());
    if (playerIds.length === 0) return;

    const totalRounds = room.configuredRounds;
    const roundTimer = gameId === 'charades' ? 60 : gameId === 'word_battle' ? 30 : 20;

    const ar: ActiveRoundInternal = {
      gameId,
      round: roundNumber,
      totalRounds,
      timerRemaining: roundTimer,
      timerTotal: roundTimer,
      paused: false,
      submissions: new Map(),
      roundResults: null,
    };

    if (gameId === 'trivia') {
      const idx = this.pickRandomUnusedIndex(room, TRIVIA_QUESTIONS.length);
      ar.triviaQuestion = TRIVIA_QUESTIONS[idx];
    } else if (gameId === 'who_knows_who') {
      const idx = this.pickRandomUnusedIndex(room, WHO_KNOWS_WHO_PROMPTS.length);
      ar.whoKnowsPrompt = WHO_KNOWS_WHO_PROMPTS[idx];
      ar.targetPlayerId = playerIds[room.rotationCursor % playerIds.length];
      room.rotationCursor += 1;
    } else if (gameId === 'would_you_rather') {
      const idx = this.pickRandomUnusedIndex(room, WOULD_YOU_RATHER_PROMPTS.length);
      ar.wouldYouRatherPrompt = WOULD_YOU_RATHER_PROMPTS[idx];
    } else if (gameId === 'most_likely_to') {
      const idx = this.pickRandomUnusedIndex(room, MOST_LIKELY_TO_PROMPTS.length);
      ar.mostLikelyPrompt = MOST_LIKELY_TO_PROMPTS[idx];
    } else if (gameId === 'charades') {
      const idx = this.pickRandomUnusedIndex(room, CHARADES_PROMPTS.length);
      ar.charadesPrompt = CHARADES_PROMPTS[idx];
      ar.actorPlayerId = playerIds[room.rotationCursor % playerIds.length];
      ar.charadesSolvedByPlayerId = null;
      room.rotationCursor += 1;
    } else if (gameId === 'word_battle') {
      const idx = this.pickRandomUnusedIndex(room, WORD_BATTLE_PROMPTS.length);
      const wb: WordBattlePrompt = WORD_BATTLE_PROMPTS[idx];
      ar.wordCategory = wb.category;
      ar.targetLetter = wb.letters[Math.floor(Math.random() * wb.letters.length)];
    }

    room.activeRound = ar;
    room.phase = 'playing';
    room.notification = null;
    this.broadcastState(room);

    // Send private Charades secret word ONLY to the actor's WebSocket
    if (gameId === 'charades' && ar.actorPlayerId && ar.charadesPrompt) {
      const actor = room.players.get(ar.actorPlayerId);
      if (actor) {
        this.sendJson(actor.ws, {
          type: 'charades:secret',
          word: ar.charadesPrompt.word,
          category: ar.charadesPrompt.category,
        });
      }
    }

    this.startTimer(room);
  }

  private onPlayerSubmit(ws: WebSocket, msg: Record<string, unknown>): void {
    const meta = this.socketMeta.get(ws);
    if (!meta || meta.role !== 'player' || !meta.playerId) return;
    const room = this.rooms.get(meta.pin);
    if (!room || room.phase !== 'playing' || !room.activeRound) return;

    const ar = room.activeRound;
    const playerId = meta.playerId;
    const player = room.players.get(playerId);
    if (!player) return;

    room.lastActivityAt = Date.now();

    // Special case: Charades allows multiple guesses from non-actors until solved
    if (ar.gameId === 'charades') {
      if (playerId === ar.actorPlayerId) return;
      const guessText = String(msg.value || '').trim().slice(0, 60);
      if (!guessText || !ar.charadesPrompt) return;

      if (isCharadesGuessMatch(guessText, ar.charadesPrompt.word)) {
        ar.charadesSolvedByPlayerId = playerId;
        ar.submissions.set(playerId, {
          value: guessText,
          remainingAtSubmit: ar.timerRemaining,
        });
        this.finalizeRound(room);
      } else {
        this.sendJson(ws, {
          type: 'charades:guess_feedback',
          matched: false,
          guess: guessText,
        });
        this.notifyRoom(room, `${player.nickname} guessed "${guessText}"`);
      }
      return;
    }

    // Anti-duplicate guard for all turn-locked games
    if (ar.submissions.has(playerId)) {
      return;
    }

    ar.submissions.set(playerId, {
      value: msg.value,
      remainingAtSubmit: ar.timerRemaining,
    });

    const connectedPlayers = Array.from(room.players.values()).filter((p) => p.connected);
    const allSubmitted = connectedPlayers.every((p) => ar.submissions.has(p.id));
    if (allSubmitted && connectedPlayers.length > 0) {
      this.finalizeRound(room);
    } else {
      this.broadcastState(room);
    }
  }

  private onCharadesMarkGuessed(ws: WebSocket, msg: Record<string, unknown>): void {
    const meta = this.socketMeta.get(ws);
    if (!meta) return;
    const room = this.rooms.get(meta.pin);
    if (!room || room.phase !== 'playing' || !room.activeRound) return;
    const ar = room.activeRound;
    if (ar.gameId !== 'charades') return;

    const isAllowed = meta.role === 'host' || meta.playerId === ar.actorPlayerId;
    if (!isAllowed) return;

    const guesserId = msg.guesserId ? String(msg.guesserId) : null;
    ar.charadesSolvedByPlayerId =
      guesserId && room.players.has(guesserId) ? guesserId : 'group_solved';
    this.finalizeRound(room);
  }

  private finalizeRound(room: RoomInternal): void {
    this.stopTimer(room);
    const ar = room.activeRound;
    if (!ar) return;

    const players = Array.from(room.players.values());
    const breakdowns: RoundBreakdownItem[] = [];
    let results: GameRoundResults;

    if (ar.gameId === 'trivia' && ar.triviaQuestion) {
      const q = ar.triviaQuestion;
      const counts = [0, 0, 0, 0];
      const voterLists: string[][] = [[], [], [], []];

      for (const p of players) {
        const sub = ar.submissions.get(p.id);
        const choice = typeof sub?.value === 'number' ? sub.value : -1;
        let pts = 0;
        if (choice >= 0 && choice < 4) {
          counts[choice] += 1;
          voterLists[choice].push(p.nickname);
        }
        if (choice === q.correctIndex && sub) {
          const speedBonus = Math.round((sub.remainingAtSubmit / ar.timerTotal) * 500);
          pts = 500 + speedBonus;
          p.score += pts;
        }
        breakdowns.push({
          playerId: p.id,
          nickname: p.nickname,
          avatar: p.avatar,
          pointsEarned: pts,
          submissionLabel: choice >= 0 && choice < 4 ? q.options[choice] : 'No answer',
          isWinner: choice === q.correctIndex,
        });
      }

      const totalVotes = counts.reduce((a, b) => a + b, 0) || 1;
      const voteBars: VoteResultBar[] = q.options.map((opt, idx) => ({
        id: String(idx),
        label: opt,
        count: counts[idx],
        percentage: Math.round((counts[idx] / totalVotes) * 100),
        voterNames: voterLists[idx],
        isWinner: idx === q.correctIndex,
      }));

      results = {
        headline: `Correct Answer: ${q.options[q.correctIndex]}`,
        subheadline: q.funFact,
        correctOptionIndex: q.correctIndex,
        correctAnswerText: q.options[q.correctIndex],
        funFact: q.funFact,
        voteBars,
        playerBreakdowns: breakdowns.sort((a, b) => b.pointsEarned - a.pointsEarned),
      };
    } else if (ar.gameId === 'who_knows_who' && ar.whoKnowsPrompt && ar.targetPlayerId) {
      const target = room.players.get(ar.targetPlayerId);
      const targetSub = ar.submissions.get(ar.targetPlayerId);
      const targetChoice =
        typeof targetSub?.value === 'number' ? targetSub.value : 0;
      const options = ar.whoKnowsPrompt.options;
      const counts = [0, 0, 0, 0];
      const voterLists: string[][] = [[], [], [], []];
      let correctFriends = 0;

      for (const p of players) {
        if (p.id === ar.targetPlayerId) continue;
        const sub = ar.submissions.get(p.id);
        const choice = typeof sub?.value === 'number' ? sub.value : -1;
        if (choice >= 0 && choice < 4) {
          counts[choice] += 1;
          voterLists[choice].push(p.nickname);
        }
        let pts = 0;
        if (choice === targetChoice && sub) {
          const speedBonus = Math.round((sub.remainingAtSubmit / ar.timerTotal) * 200);
          pts = 600 + speedBonus;
          p.score += pts;
          correctFriends += 1;
        }
        breakdowns.push({
          playerId: p.id,
          nickname: p.nickname,
          avatar: p.avatar,
          pointsEarned: pts,
          submissionLabel: choice >= 0 && choice < 4 ? options[choice] : 'No guess',
          isWinner: choice === targetChoice,
        });
      }

      if (target) {
        const targetPts = correctFriends * 150;
        target.score += targetPts;
        breakdowns.unshift({
          playerId: target.id,
          nickname: `${target.nickname} (Spotlight)`,
          avatar: target.avatar,
          pointsEarned: targetPts,
          submissionLabel: options[targetChoice],
          isWinner: true,
        });
      }

      const totalVotes = counts.reduce((a, b) => a + b, 0) || 1;
      const voteBars: VoteResultBar[] = options.map((opt, idx) => ({
        id: String(idx),
        label: opt,
        count: counts[idx],
        percentage: Math.round((counts[idx] / totalVotes) * 100),
        voterNames: voterLists[idx],
        isWinner: idx === targetChoice,
      }));

      results = {
        headline: `${target?.nickname || 'Player'} picked: ${options[targetChoice]}`,
        subheadline: `${correctFriends} player${correctFriends === 1 ? '' : 's'} predicted right!`,
        correctOptionIndex: targetChoice,
        correctAnswerText: options[targetChoice],
        voteBars,
        playerBreakdowns: breakdowns,
      };
    } else if (ar.gameId === 'would_you_rather' && ar.wouldYouRatherPrompt) {
      const pmt = ar.wouldYouRatherPrompt;
      const votersA: string[] = [];
      const votersB: string[] = [];

      for (const p of players) {
        const sub = ar.submissions.get(p.id);
        if (sub?.value === 'A') votersA.push(p.nickname);
        else if (sub?.value === 'B') votersB.push(p.nickname);
      }

      const total = votersA.length + votersB.length || 1;
      const winnerSide =
        votersA.length > votersB.length ? 'A' : votersB.length > votersA.length ? 'B' : 'TIE';

      for (const p of players) {
        const sub = ar.submissions.get(p.id);
        const choice = sub?.value === 'A' ? 'A' : sub?.value === 'B' ? 'B' : null;
        const pts = choice && (winnerSide === 'TIE' || choice === winnerSide) ? 250 : 50;
        if (choice) p.score += pts;
        breakdowns.push({
          playerId: p.id,
          nickname: p.nickname,
          avatar: p.avatar,
          pointsEarned: choice ? pts : 0,
          submissionLabel:
            choice === 'A' ? pmt.optionA : choice === 'B' ? pmt.optionB : 'Abstained',
          isWinner: Boolean(choice && (winnerSide === 'TIE' || choice === winnerSide)),
        });
      }

      results = {
        headline:
          winnerSide === 'TIE'
            ? 'It’s a Dead Tie!'
            : `Majority Picked: ${winnerSide === 'A' ? pmt.optionA : pmt.optionB}`,
        subheadline: `${Math.round((votersA.length / total) * 100)}% vs ${Math.round(
          (votersB.length / total) * 100
        )}%`,
        voteBars: [
          {
            id: 'A',
            label: pmt.optionA,
            count: votersA.length,
            percentage: Math.round((votersA.length / total) * 100),
            voterNames: votersA,
            isWinner: winnerSide === 'A' || winnerSide === 'TIE',
          },
          {
            id: 'B',
            label: pmt.optionB,
            count: votersB.length,
            percentage: Math.round((votersB.length / total) * 100),
            voterNames: votersB,
            isWinner: winnerSide === 'B' || winnerSide === 'TIE',
          },
        ],
        playerBreakdowns: breakdowns,
      };
    } else if (ar.gameId === 'most_likely_to') {
      const voteCounts = new Map<string, string[]>();
      for (const p of players) voteCounts.set(p.id, []);

      for (const p of players) {
        const sub = ar.submissions.get(p.id);
        const votedForId = typeof sub?.value === 'string' ? sub.value : '';
        if (voteCounts.has(votedForId)) {
          voteCounts.get(votedForId)!.push(p.nickname);
        }
      }

      let maxVotes = 0;
      for (const voters of voteCounts.values()) {
        if (voters.length > maxVotes) maxVotes = voters.length;
      }

      const winnerIds = new Set<string>();
      if (maxVotes > 0) {
        for (const [pid, voters] of voteCounts.entries()) {
          if (voters.length === maxVotes) winnerIds.add(pid);
        }
      }

      const totalVotes =
        Array.from(voteCounts.values()).reduce((sum, arr) => sum + arr.length, 0) || 1;

      const voteBars: VoteResultBar[] = players
        .map((p) => {
          const voters = voteCounts.get(p.id) || [];
          return {
            id: p.id,
            label: `${p.avatar} ${p.nickname}`,
            count: voters.length,
            percentage: Math.round((voters.length / totalVotes) * 100),
            voterNames: voters,
            isWinner: winnerIds.has(p.id),
          };
        })
        .sort((a, b) => b.count - a.count);

      for (const p of players) {
        const sub = ar.submissions.get(p.id);
        const votedForId = typeof sub?.value === 'string' ? sub.value : '';
        let pts = 0;
        if (winnerIds.has(p.id)) pts += 350;
        if (winnerIds.has(votedForId)) pts += 200;
        p.score += pts;
        const picked = room.players.get(votedForId);
        breakdowns.push({
          playerId: p.id,
          nickname: p.nickname,
          avatar: p.avatar,
          pointsEarned: pts,
          submissionLabel: picked ? `Voted: ${picked.nickname}` : 'No vote',
          isWinner: winnerIds.has(p.id),
        });
      }

      const winnerNames = players
        .filter((p) => winnerIds.has(p.id))
        .map((p) => p.nickname)
        .join(' & ');

      results = {
        headline: winnerNames
          ? `Crowned: ${winnerNames}!`
          : 'No votes cast this round',
        subheadline: ar.mostLikelyPrompt,
        voteBars,
        playerBreakdowns: breakdowns.sort((a, b) => b.pointsEarned - a.pointsEarned),
      };
    } else if (ar.gameId === 'charades' && ar.charadesPrompt) {
      const actor = ar.actorPlayerId ? room.players.get(ar.actorPlayerId) : undefined;
      const solverId = ar.charadesSolvedByPlayerId;
      const solver = solverId && solverId !== 'group_solved' ? room.players.get(solverId) : undefined;
      const solved = Boolean(solverId);

      for (const p of players) {
        let pts = 0;
        if (solved) {
          if (p.id === ar.actorPlayerId) {
            pts = 500;
          } else if (p.id === solverId) {
            const speedBonus = Math.round((ar.timerRemaining / ar.timerTotal) * 300);
            pts = 500 + speedBonus;
          } else if (solverId === 'group_solved') {
            pts = 250;
          }
        }
        p.score += pts;
        breakdowns.push({
          playerId: p.id,
          nickname: p.nickname,
          avatar: p.avatar,
          pointsEarned: pts,
          submissionLabel:
            p.id === ar.actorPlayerId
              ? 'Actor'
              : p.id === solverId
              ? 'Guessed It!'
              : solved && solverId === 'group_solved'
              ? 'Group Guess'
              : '—',
          isWinner: pts >= 500,
        });
      }

      results = {
        headline: `The Word Was: "${ar.charadesPrompt.word}"`,
        subheadline: solved
          ? solver
            ? `${solver.nickname} guessed ${actor?.nickname || 'the actor'}’s performance!`
            : `The living room guessed ${actor?.nickname || 'the actor'}’s performance!`
          : `Time’s up! Better luck next act, ${actor?.nickname || 'actor'}!`,
        correctAnswerText: ar.charadesPrompt.word,
        playerBreakdowns: breakdowns.sort((a, b) => b.pointsEarned - a.pointsEarned),
      };
    } else {
      // Word Battle
      const targetLetter = (ar.targetLetter || 'A').toUpperCase();
      const rawWords = new Map<string, string>();
      const wordCounts = new Map<string, number>();

      for (const p of players) {
        const sub = ar.submissions.get(p.id);
        const word = typeof sub?.value === 'string' ? sub.value.trim().slice(0, 40) : '';
        rawWords.set(p.id, word);
        const normalized = word.toLowerCase().replace(/[^a-z0-9]/g, '');
        const isValid =
          word.length >= 2 &&
          /^[a-zA-Z0-9\s\-']+$/.test(word) &&
          word[0].toUpperCase() === targetLetter;
        if (isValid && normalized) {
          wordCounts.set(normalized, (wordCounts.get(normalized) || 0) + 1);
        }
      }

      for (const p of players) {
        const word = rawWords.get(p.id) || '';
        const normalized = word.toLowerCase().replace(/[^a-z0-9]/g, '');
        const isValid =
          word.length >= 2 &&
          /^[a-zA-Z0-9\s\-']+$/.test(word) &&
          word[0].toUpperCase() === targetLetter;
        const count = wordCounts.get(normalized) || 0;
        const isUnique = isValid && count === 1;
        const pts = isValid ? (isUnique ? 500 : 250) : 0;
        p.score += pts;

        breakdowns.push({
          playerId: p.id,
          nickname: p.nickname,
          avatar: p.avatar,
          pointsEarned: pts,
          submissionLabel: word || 'No word',
          isValid,
          isUnique,
          isWinner: isUnique,
        });
      }

      results = {
        headline: `${ar.wordCategory} starting with "${targetLetter}"`,
        subheadline: 'Unique valid words earned 500 pts · Shared words earned 250 pts',
        playerBreakdowns: breakdowns.sort((a, b) => b.pointsEarned - a.pointsEarned),
      };
    }

    ar.roundResults = results;
    room.phase = 'round_results';
    this.broadcastState(room);
  }
}

export const roomManager = new RoomManager();
