import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  EyeOff,
  Send,
  Smartphone,
  Trophy,
} from 'lucide-react';
import {
  AVATAR_OPTIONS,
  GAME_CATALOG,
  type RoomPublicState,
} from '../types/partyplay';
import type { AppRoute } from './Header';

interface PlayerMobileViewProps {
  initialPin?: string;
  onNavigate: (route: AppRoute) => void;
}

const CHOICE_STYLES = [
  'bg-violet-600 hover:bg-violet-500 border-violet-400/50',
  'bg-sky-600 hover:bg-sky-500 border-sky-400/50',
  'bg-orange-600 hover:bg-orange-500 border-orange-400/50',
  'bg-pink-600 hover:bg-pink-500 border-pink-400/50',
];

export function PlayerMobileView({ initialPin = '', onNavigate }: PlayerMobileViewProps) {
  const [pin, setPin] = useState(initialPin);
  const [nickname, setNickname] = useState('');
  const [avatarId, setAvatarId] = useState<string>(AVATAR_OPTIONS[0].id);
  const [playerId, setPlayerId] = useState<string | null>(null);
  const [roomState, setRoomState] = useState<RoomPublicState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);

  // Private Charades word (only sent to actor!)
  const [secretCharades, setSecretCharades] = useState<{
    word: string;
    category: string;
  } | null>(null);
  const [wordInput, setWordInput] = useState('');
  const [charadesGuessInput, setCharadesGuessInput] = useState('');
  const [guessFeedback, setGuessFeedback] = useState<string | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const lastRoundKeyRef = useRef<string>('');

  function connectSocket(onOpenPayload: Record<string, unknown>) {
    if (wsRef.current) {
      wsRef.current.close();
    }
    setConnecting(true);
    setError(null);

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${protocol}//${window.location.host}/ws`);
    wsRef.current = ws;

    ws.onopen = () => {
      ws.send(JSON.stringify(onOpenPayload));
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        if (msg.type === 'player:joined') {
          setConnecting(false);
          setPlayerId(msg.playerId);
          setRoomState(msg.state);
          sessionStorage.setItem('partyplay_player_pin', msg.pin);
          sessionStorage.setItem('partyplay_player_id', msg.playerId);
          sessionStorage.setItem('partyplay_player_token', msg.playerToken);
        } else if (msg.type === 'room:state') {
          setRoomState(msg.state);
        } else if (msg.type === 'charades:secret') {
          setSecretCharades({ word: msg.word, category: msg.category });
        } else if (msg.type === 'charades:guess_feedback') {
          setGuessFeedback(`"${msg.guess}" wasn’t it — keep trying!`);
        } else if (msg.type === 'room:kicked' || msg.type === 'room:closed') {
          sessionStorage.removeItem('partyplay_player_pin');
          sessionStorage.removeItem('partyplay_player_id');
          sessionStorage.removeItem('partyplay_player_token');
          setRoomState(null);
          setPlayerId(null);
          setError(msg.reason || 'Disconnected from room.');
        } else if (msg.type === 'error') {
          setConnecting(false);
          if (msg.code === 'ROOM_NOT_FOUND' || msg.code === 'SESSION_EXPIRED') {
            sessionStorage.removeItem('partyplay_player_pin');
            sessionStorage.removeItem('partyplay_player_id');
            sessionStorage.removeItem('partyplay_player_token');
            setRoomState(null);
            setPlayerId(null);
          }
          setError(msg.message || 'Could not join room.');
        }
      } catch {
        // Ignore parse failures
      }
    };

    ws.onerror = () => {
      setConnecting(false);
      setError('Connection error. Please try again.');
    };
  }

  // Attempt automatic session recovery on load if player refreshed
  useEffect(() => {
    const savedPin = sessionStorage.getItem('partyplay_player_pin');
    const savedId = sessionStorage.getItem('partyplay_player_id');
    const savedToken = sessionStorage.getItem('partyplay_player_token');

    if (savedPin && savedId && savedToken && (!initialPin || initialPin === savedPin)) {
      connectSocket({
        type: 'player:reconnect',
        pin: savedPin,
        playerId: savedId,
        playerToken: savedToken,
      });
    }

    return () => {
      wsRef.current?.close();
    };
  }, []);

  // Reset per-round local inputs when round changes
  useEffect(() => {
    const gs = roomState?.gameState;
    const key = gs ? `${gs.gameId}-${gs.round}-${roomState?.phase}` : '';
    if (key !== lastRoundKeyRef.current) {
      lastRoundKeyRef.current = key;
      setWordInput('');
      setCharadesGuessInput('');
      setGuessFeedback(null);
      if (roomState?.phase !== 'playing') {
        setSecretCharades(null);
      }
    }
  }, [roomState]);

  function handleJoinSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cleanPin = pin.trim();
    if (!/^\d{6}$/.test(cleanPin)) {
      setError('Enter the 6-digit numeric PIN displayed on the TV.');
      return;
    }
    connectSocket({
      type: 'player:join',
      pin: cleanPin,
      nickname: nickname.trim(),
      avatar: avatarId,
    });
  }

  function submitAnswer(value: unknown) {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'game:submit', value }));
    }
  }

  function leaveRoom() {
    sessionStorage.removeItem('partyplay_player_pin');
    sessionStorage.removeItem('partyplay_player_id');
    sessionStorage.removeItem('partyplay_player_token');
    wsRef.current?.close();
    setRoomState(null);
    setPlayerId(null);
  }

  // Not yet joined -> Clean Mobile-First Join Form
  if (!roomState || !playerId) {
    return (
      <div className="min-h-[calc(100vh-73px)] bg-[#0B0718] py-10 px-4 flex items-center justify-center">
        <div className="max-w-md w-full bg-[#140E29] border border-white/10 rounded-3xl p-6 sm:p-8 shadow-2xl animate-settle">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-11 h-11 rounded-2xl bg-sky-500/20 border border-sky-400/30 flex items-center justify-center">
              <Smartphone className="w-5 h-5 text-sky-300" />
            </div>
            <div>
              <h1 className="font-display text-2xl font-bold text-white">Join Game Room</h1>
              <p className="text-xs text-slate-400">
                No account required. Enter the TV PIN to play.
              </p>
            </div>
          </div>

          <form onSubmit={handleJoinSubmit} className="space-y-5">
            <div>
              <label
                htmlFor="room-pin-input"
                className="block text-sm font-medium text-slate-200 mb-1.5"
              >
                6-Digit Room PIN
              </label>
              <input
                id="room-pin-input"
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
                placeholder="123456"
                required
                className="w-full px-4 py-3.5 bg-[#0E091E] border border-white/15 focus:border-sky-400 focus:outline-none rounded-2xl font-mono text-2xl font-bold tracking-[0.25em] text-center text-white placeholder:text-slate-600"
              />
            </div>

            <div>
              <label
                htmlFor="player-nickname-input"
                className="block text-sm font-medium text-slate-200 mb-1.5"
              >
                Your Nickname
              </label>
              <input
                id="player-nickname-input"
                type="text"
                maxLength={18}
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                placeholder="Alex"
                required
                className="w-full px-4 py-3.5 bg-[#0E091E] border border-white/15 focus:border-sky-400 focus:outline-none rounded-2xl text-base text-white placeholder:text-slate-600"
              />
            </div>

            <div>
              <p className="block text-sm font-medium text-slate-200 mb-2">
                Choose Your Avatar
              </p>
              <div className="grid grid-cols-6 gap-2">
                {AVATAR_OPTIONS.map((av) => (
                  <button
                    key={av.id}
                    type="button"
                    onClick={() => setAvatarId(av.id)}
                    aria-label={av.label}
                    className={`min-h-[46px] rounded-xl text-2xl flex items-center justify-center border transition-all cursor-pointer ${
                      avatarId === av.id
                        ? 'bg-violet-600/35 border-violet-400 scale-105'
                        : 'bg-[#0E091E] border-white/10 hover:border-white/25'
                    }`}
                  >
                    {av.emoji}
                  </button>
                ))}
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2.5 p-3.5 bg-rose-500/10 border border-rose-500/30 rounded-xl text-sm text-rose-200"
              >
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={connecting}
              className="w-full min-h-[52px] bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:brightness-110 disabled:opacity-50 text-white font-semibold rounded-2xl transition-all active:scale-[0.98] cursor-pointer"
            >
              {connecting ? 'Connecting to Room...' : 'Join Party'}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-white/10 text-center">
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="text-xs text-slate-400 hover:text-white cursor-pointer"
            >
              ← Back to PartyPlay Home
            </button>
          </div>
        </div>
      </div>
    );
  }

  const me = roomState.players.find((p) => p.id === playerId);
  const gs = roomState.gameState;
  const hasSubmitted = Boolean(gs?.submittedPlayerIds.includes(playerId));
  const currentGame = GAME_CATALOG.find((g) => g.id === roomState.selectedGameId);
  const myBreakdown = gs?.roundResults?.playerBreakdowns.find(
    (b) => b.playerId === playerId
  );

  return (
    <div className="min-h-screen bg-[#0B0718] text-slate-50 flex flex-col">
      {/* Compact Sticky Mobile Top Bar (<= 56px) */}
      <div className="sticky top-0 z-30 h-14 px-4 bg-[#120D24]/95 backdrop-blur-md border-b border-white/10 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="text-xl shrink-0">{me?.avatar || '🎮'}</span>
          <span className="font-semibold text-white truncate">
            {me?.nickname || 'Player'}
          </span>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <span className="font-mono text-sm font-bold text-amber-300 tabular-nums">
            {(me?.score ?? 0).toLocaleString()} pts
          </span>
          <button
            type="button"
            onClick={leaveRoom}
            className="text-xs text-slate-400 hover:text-white px-2.5 py-1.5 rounded-lg bg-white/5 cursor-pointer"
          >
            Leave
          </button>
        </div>
      </div>

      {/* Controller Body */}
      <main className="flex-1 max-w-lg w-full mx-auto px-4 py-6 flex flex-col justify-center">
        {/* Lobby / Instructions Waiting */}
        {(roomState.phase === 'lobby' || roomState.phase === 'instructions') && (
          <div className="bg-[#140E29] border border-white/10 rounded-3xl p-8 text-center space-y-4 animate-settle">
            <span className="text-5xl block">{me?.avatar}</span>
            <h1 className="font-display text-2xl font-bold text-white">
              {roomState.phase === 'lobby'
                ? 'You’re in the Lobby!'
                : `Get Ready for ${currentGame?.title || 'the Game'}!`}
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              {roomState.phase === 'lobby'
                ? `Connected to Room ${roomState.pin} with ${roomState.players.length} players. Watch the TV screen to see when the host starts.`
                : currentGame?.tagline}
            </p>
          </div>
        )}

        {/* Active Round Controller */}
        {roomState.phase === 'playing' && gs && (
          <div className="space-y-5 animate-settle">
            {/* Timer & Round Strip */}
            <div className="flex items-center justify-between bg-[#140E29] border border-white/10 rounded-2xl px-4 py-3">
              <span className="text-xs font-semibold text-violet-300">
                Round {gs.round} / {gs.totalRounds}
              </span>
              <span
                className={`font-mono text-lg font-extrabold tabular-nums ${
                  gs.timerRemaining <= 5 ? 'text-rose-400' : 'text-white'
                }`}
              >
                {gs.paused ? 'PAUSED' : `${gs.timerRemaining}s`}
              </span>
            </div>

            {/* Locked-in Confirmation */}
            {hasSubmitted && gs.gameId !== 'charades' ? (
              <div className="bg-emerald-500/10 border border-emerald-400/30 rounded-3xl p-8 text-center space-y-3">
                <CheckCircle2 className="w-12 h-12 text-emerald-400 mx-auto" />
                <h2 className="font-display text-2xl font-bold text-white">
                  Response Locked In!
                </h2>
                <p className="text-sm text-slate-300">
                  Keep your eyes on the TV for the reveal once everyone answers.
                </p>
              </div>
            ) : (
              <>
                {/* TRIVIA & WHO KNOWS WHO */}
                {(gs.gameId === 'trivia' || gs.gameId === 'who_knows_who') && (
                  <div className="space-y-3">
                    <div className="bg-[#140E29] border border-white/10 rounded-2xl p-4">
                      {gs.gameId === 'who_knows_who' && (
                        <p className="text-xs font-semibold text-amber-300 mb-1">
                          {gs.targetPlayerId === playerId
                            ? 'Spotlight on YOU — pick your real answer!'
                            : `Predict what ${gs.targetPlayerName} will pick:`}
                        </p>
                      )}
                      <p className="text-sm font-semibold text-white">{gs.question}</p>
                    </div>

                    <div className="grid gap-3">
                      {(gs.options || []).map((opt, idx) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => submitAnswer(idx)}
                          className={`min-h-[58px] w-full px-5 py-4 rounded-2xl border text-left flex items-center gap-4 text-white font-semibold transition-transform active:scale-[0.98] cursor-pointer ${CHOICE_STYLES[idx]}`}
                        >
                          <span className="font-mono text-lg font-extrabold w-8 h-8 rounded-xl bg-black/25 flex items-center justify-center shrink-0">
                            {['A', 'B', 'C', 'D'][idx]}
                          </span>
                          <span className="text-base">{opt}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* WOULD YOU RATHER */}
                {gs.gameId === 'would_you_rather' && (
                  <div className="space-y-3">
                    <p className="text-center text-sm font-semibold text-slate-300">
                      Tap your choice:
                    </p>
                    <button
                      type="button"
                      onClick={() => submitAnswer('A')}
                      className="min-h-[92px] w-full p-6 rounded-3xl bg-sky-600 hover:bg-sky-500 border border-sky-300/40 text-left transition-transform active:scale-[0.98] cursor-pointer"
                    >
                      <span className="font-mono text-xs font-bold text-sky-100 block mb-1">
                        CHOICE A
                      </span>
                      <span className="font-display text-xl font-bold text-white">
                        {gs.optionA}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => submitAnswer('B')}
                      className="min-h-[92px] w-full p-6 rounded-3xl bg-orange-600 hover:bg-orange-500 border border-orange-300/40 text-left transition-transform active:scale-[0.98] cursor-pointer"
                    >
                      <span className="font-mono text-xs font-bold text-orange-100 block mb-1">
                        CHOICE B
                      </span>
                      <span className="font-display text-xl font-bold text-white">
                        {gs.optionB}
                      </span>
                    </button>
                  </div>
                )}

                {/* MOST LIKELY TO */}
                {gs.gameId === 'most_likely_to' && (
                  <div className="space-y-3">
                    <div className="bg-[#140E29] border border-white/10 rounded-2xl p-4">
                      <p className="text-xs font-semibold text-pink-400 mb-1">
                        Vote for a player:
                      </p>
                      <p className="text-sm font-semibold text-white">{gs.prompt}</p>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      {roomState.players.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => submitAnswer(p.id)}
                          className="min-h-[56px] p-4 rounded-2xl bg-[#181132] hover:bg-violet-600/40 border border-white/15 flex items-center gap-3 text-left transition-transform active:scale-[0.97] cursor-pointer"
                        >
                          <span className="text-2xl shrink-0">{p.avatar}</span>
                          <span className="font-semibold text-white truncate">
                            {p.nickname}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* CHARADES (STRICTLY PRIVATE PROMPT FOR ACTOR) */}
                {gs.gameId === 'charades' && (
                  <div>
                    {gs.actorPlayerId === playerId ? (
                      <div className="bg-gradient-to-br from-amber-500/20 to-orange-600/20 border-2 border-amber-400/50 rounded-3xl p-7 text-center space-y-5">
                        <div className="inline-flex items-center gap-2 text-xs font-semibold text-amber-200">
                          <EyeOff className="w-4 h-4" />
                          Secret Word — Keep Hidden from TV & Players!
                        </div>

                        <div className="bg-[#0B0718]/80 border border-white/10 rounded-2xl p-6">
                          <p className="text-xs text-slate-400 mb-1">
                            {secretCharades?.category || gs.category}
                          </p>
                          <p className="font-display text-3xl font-extrabold text-white">
                            {secretCharades?.word || 'Loading secret prompt...'}
                          </p>
                        </div>

                        <p className="text-xs text-slate-200">
                          Act this out silently! If someone in the room shouts the right answer,
                          tap their name below:
                        </p>

                        <div className="flex flex-wrap justify-center gap-2">
                          {roomState.players
                            .filter((p) => p.id !== playerId)
                            .map((p) => (
                              <button
                                key={p.id}
                                type="button"
                                onClick={() =>
                                  wsRef.current?.send(
                                    JSON.stringify({
                                      type: 'charades:mark_guessed',
                                      guesserId: p.id,
                                    })
                                  )
                                }
                                className="min-h-[44px] px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold rounded-xl cursor-pointer"
                              >
                                {p.avatar} {p.nickname} Got It!
                              </button>
                            ))}
                        </div>
                      </div>
                    ) : (
                      <div className="bg-[#140E29] border border-white/10 rounded-3xl p-6 space-y-4">
                        <div>
                          <p className="text-xs font-semibold text-amber-300 mb-1">
                            Category: {gs.category}
                          </p>
                          <h2 className="font-display text-xl font-bold text-white">
                            Watch {gs.actorPlayerName} act!
                          </h2>
                          <p className="text-xs text-slate-400 mt-1">
                            Type your guess below or shout it out in the room.
                          </p>
                        </div>

                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            if (!charadesGuessInput.trim()) return;
                            submitAnswer(charadesGuessInput.trim());
                            setCharadesGuessInput('');
                          }}
                          className="space-y-3"
                        >
                          <input
                            type="text"
                            value={charadesGuessInput}
                            onChange={(e) => setCharadesGuessInput(e.target.value)}
                            placeholder="Type your guess..."
                            className="w-full min-h-[48px] px-4 py-3 bg-[#0E091E] border border-white/15 focus:border-amber-400 focus:outline-none rounded-xl text-white placeholder:text-slate-600"
                          />
                          {guessFeedback && (
                            <p className="text-xs text-amber-300">{guessFeedback}</p>
                          )}
                          <button
                            type="submit"
                            className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-xl cursor-pointer"
                          >
                            <Send className="w-4 h-4" />
                            Submit Guess
                          </button>
                        </form>
                      </div>
                    )}
                  </div>
                )}

                {/* WORD BATTLE */}
                {gs.gameId === 'word_battle' && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!wordInput.trim()) return;
                      submitAnswer(wordInput.trim());
                    }}
                    className="bg-[#140E29] border border-white/10 rounded-3xl p-6 space-y-5"
                  >
                    <div className="flex items-center justify-between gap-4">
                      <div>
                        <p className="text-xs font-semibold text-cyan-300">Category</p>
                        <p className="font-display text-xl font-bold text-white">
                          {gs.wordCategory}
                        </p>
                      </div>
                      <div className="px-4 py-2 bg-cyan-500/20 border border-cyan-400/40 rounded-2xl text-center">
                        <span className="text-[10px] text-cyan-200 block">LETTER</span>
                        <span className="font-mono text-2xl font-extrabold text-white">
                          {gs.targetLetter}
                        </span>
                      </div>
                    </div>

                    <input
                      type="text"
                      value={wordInput}
                      onChange={(e) => setWordInput(e.target.value)}
                      placeholder={`Starts with "${gs.targetLetter}"...`}
                      maxLength={40}
                      required
                      className="w-full min-h-[52px] px-4 py-3.5 bg-[#0E091E] border border-white/15 focus:border-cyan-400 focus:outline-none rounded-2xl text-lg font-semibold text-white placeholder:text-slate-600"
                    />

                    <button
                      type="submit"
                      className="w-full min-h-[52px] bg-gradient-to-r from-cyan-500 to-blue-600 hover:brightness-110 text-white font-bold rounded-2xl cursor-pointer"
                    >
                      Lock In Word
                    </button>
                  </form>
                )}
              </>
            )}
          </div>
        )}

        {/* Round Results Mobile Summary */}
        {roomState.phase === 'round_results' && (
          <div className="bg-[#140E29] border border-white/10 rounded-3xl p-8 text-center space-y-4 animate-settle">
            <p className="text-xs font-semibold text-amber-300">Round Complete</p>
            <h2 className="font-display text-3xl font-extrabold text-white">
              {myBreakdown && myBreakdown.pointsEarned > 0
                ? `+${myBreakdown.pointsEarned} pts!`
                : '+0 pts this round'}
            </h2>
            {myBreakdown?.submissionLabel && (
              <p className="text-sm text-slate-300">
                Your entry: {myBreakdown.submissionLabel}
              </p>
            )}
            <p className="text-xs text-slate-400 pt-2">
              Total Score: <span className="font-mono text-white font-bold">{me?.score ?? 0} pts</span> · Watch the TV for the next round!
            </p>
          </div>
        )}

        {/* Final Leaderboard Mobile Summary */}
        {roomState.phase === 'final_leaderboard' && (
          <div className="bg-[#140E29] border border-amber-400/30 rounded-3xl p-8 text-center space-y-4 animate-settle">
            <Trophy className="w-12 h-12 text-amber-300 mx-auto" />
            <h2 className="font-display text-3xl font-extrabold text-white">
              Game Over!
            </h2>
            <p className="text-sm text-slate-300">
              You finished with{' '}
              <span className="font-mono text-amber-300 font-bold">
                {(me?.score ?? 0).toLocaleString()} pts
              </span>
              . Waiting for the host to start another round!
            </p>
          </div>
        )}
      </main>
    </div>
  );
}
