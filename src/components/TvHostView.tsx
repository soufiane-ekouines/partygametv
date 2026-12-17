import { useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  CheckCircle2,
  Crown,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  SkipForward,
  Sparkles,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { getOrCreateDeviceId } from '../lib/licenseClient';
import { soundFx } from '../lib/soundFx';
import {
  GAME_CATALOG,
  type GameId,
  type PublicLicenseInfo,
  type RoomPublicState,
} from '../types/partyplay';
import type { AppRoute } from './Header';
import { MostLikelyArtwork } from './MostLikelyArtwork';

interface TvHostViewProps {
  license: PublicLicenseInfo | null;
  initialGameId: GameId | null;
  onNavigate: (route: AppRoute) => void;
}

const OPTION_COLORS = [
  'bg-violet-600/25 border-violet-400/50 text-white',
  'bg-sky-600/25 border-sky-400/50 text-white',
  'bg-orange-600/25 border-orange-400/50 text-white',
  'bg-pink-600/25 border-pink-400/50 text-white',
];

const OPTION_LETTERS = ['A', 'B', 'C', 'D'];

export function TvHostView({ license, initialGameId, onNavigate }: TvHostViewProps) {
  const [roomState, setRoomState] = useState<RoomPublicState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [roundsConfig, setRoundsConfig] = useState<number>(5);
  const [highlightedGame, setHighlightedGame] = useState<GameId | null>(initialGameId);
  const [muted, setMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showCharadesPicker, setShowCharadesPicker] = useState(false);

  const wsRef = useRef<WebSocket | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const lastPhaseRef = useRef<string | null>(null);

  useEffect(() => {
    setHighlightedGame(initialGameId);
  }, [initialGameId]);

  useEffect(() => {
    if (!license) return;

    let cancelled = false;
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${protocol}//${window.location.host}/ws`);
    wsRef.current = ws;

    const savedPin = sessionStorage.getItem('partyplay_host_pin');
    const savedHostToken = sessionStorage.getItem('partyplay_host_token');

    ws.onopen = () => {
      if (cancelled) return;
      if (savedPin && savedHostToken) {
        ws.send(
          JSON.stringify({
            type: 'host:reconnect',
            pin: savedPin,
            hostToken: savedHostToken,
          })
        );
      } else {
        ws.send(
          JSON.stringify({
            type: 'host:create',
            activationToken: license.activationToken,
            deviceId: getOrCreateDeviceId(),
          })
        );
      }
    };

    ws.onmessage = (event) => {
      if (cancelled) return;
      try {
        const msg = JSON.parse(event.data);
        if (msg.type === 'host:created') {
          sessionStorage.setItem('partyplay_host_pin', msg.pin);
          sessionStorage.setItem('partyplay_host_token', msg.hostToken);
          setRoomState(msg.state);
          setError(null);
        } else if (msg.type === 'room:state') {
          setRoomState(msg.state);
        } else if (msg.type === 'error') {
          if (msg.code === 'ROOM_NOT_FOUND') {
            sessionStorage.removeItem('partyplay_host_pin');
            sessionStorage.removeItem('partyplay_host_token');
            ws.send(
              JSON.stringify({
                type: 'host:create',
                activationToken: license.activationToken,
                deviceId: getOrCreateDeviceId(),
              })
            );
          } else {
            setError(msg.message || 'Room connection error.');
          }
        }
      } catch {
        // Ignore malformed packets
      }
    };

    ws.onerror = () => {
      if (!cancelled) setError('Connection to game server interrupted.');
    };

    return () => {
      cancelled = true;
      ws.close();
    };
  }, [license]);

  // Sound & celebratory confetti effects on phase transitions
  useEffect(() => {
    if (!roomState) return;
    const prev = lastPhaseRef.current;
    lastPhaseRef.current = roomState.phase;

    if (roomState.phase === 'round_results' && prev !== 'round_results') {
      soundFx.playReveal();
      setShowCharadesPicker(false);
    } else if (roomState.phase === 'final_leaderboard' && prev !== 'final_leaderboard') {
      soundFx.playFanfare();
      confetti({
        particleCount: 110,
        spread: 85,
        origin: { y: 0.6 },
      });
    } else if (
      roomState.phase === 'playing' &&
      roomState.gameState &&
      roomState.gameState.timerRemaining <= 5 &&
      roomState.gameState.timerRemaining > 0 &&
      !roomState.gameState.paused
    ) {
      soundFx.playTick();
    }
  }, [roomState]);

  function sendHostAction(payload: Record<string, unknown>) {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(payload));
    }
  }

  function toggleMute() {
    const next = !muted;
    setMuted(next);
    soundFx.muted = next;
  }

  function toggleFullscreen() {
    if (!document.fullscreenElement && containerRef.current) {
      containerRef.current.requestFullscreen().then(() => setIsFullscreen(true)).catch(() => {});
    } else if (document.fullscreenElement) {
      document.exitFullscreen().then(() => setIsFullscreen(false)).catch(() => {});
    }
  }

  if (!license) {
    return (
      <div className="min-h-[calc(100vh-73px)] bg-[#0B0718] flex items-center justify-center p-6">
        <div className="max-w-lg w-full bg-[#140E29] border border-white/10 rounded-3xl p-10 text-center">
          <h1 className="font-display text-3xl font-bold text-white mb-3">
            Activation Required to Host
          </h1>
          <p className="text-slate-300 text-sm mb-8">
            Activate your PartyPlay Etsy license key (or try the preview demo key) to create a
            live TV game room.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('activate')}
            className="px-7 py-3.5 bg-violet-600 hover:bg-violet-500 text-white font-semibold rounded-xl transition-colors cursor-pointer"
          >
            Enter Activation Code
          </button>
        </div>
      </div>
    );
  }

  if (!roomState) {
    return (
      <div className="min-h-[calc(100vh-73px)] bg-[#0B0718] flex items-center justify-center p-6">
        <div className="text-center">
          <div className="w-12 h-12 rounded-2xl border-2 border-violet-500 border-t-transparent animate-spin mx-auto mb-4" />
          <p className="font-display text-xl font-bold text-white">
            Creating Living Room Console...
          </p>
          {error && <p className="text-rose-400 text-sm mt-2">{error}</p>}
        </div>
      </div>
    );
  }

  const joinUrl = `${window.location.origin}/?join=${roomState.pin}`;
  const currentGameMeta = GAME_CATALOG.find((g) => g.id === roomState.selectedGameId);
  const sortedPlayers = [...roomState.players].sort((a, b) => b.score - a.score);
  const gs = roomState.gameState;

  return (
    <div
      ref={containerRef}
      className="min-h-screen bg-[#0B0718] text-slate-50 flex flex-col justify-between"
    >
      {/* TV Control Strip */}
      <div className="border-b border-white/10 bg-[#110B24] px-6 py-3.5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <span className="font-display text-xl font-extrabold text-white">
            PartyPlay TV
          </span>
          <span className="text-slate-600" aria-hidden="true">
            ·
          </span>
          <span className="font-mono text-sm font-bold text-amber-300 tracking-wider tabular-nums">
            PIN {roomState.pin}
          </span>
          <span className="text-slate-600" aria-hidden="true">
            ·
          </span>
          <span className="text-sm text-slate-300 tabular-nums">
            {roomState.players.length} / 20 Players
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          {roomState.notification && (
            <span className="hidden lg:inline-block text-xs font-medium text-sky-300 mr-2">
              {roomState.notification.text}
            </span>
          )}

          {roomState.phase !== 'lobby' && (
            <button
              type="button"
              onClick={() => sendHostAction({ type: 'host:return_lobby' })}
              className="px-3.5 py-2 bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-200 rounded-lg transition-colors cursor-pointer"
            >
              Change Game
            </button>
          )}

          <button
            type="button"
            onClick={toggleMute}
            aria-label={muted ? 'Unmute sound effects' : 'Mute sound effects'}
            className="p-2.5 bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg text-slate-200 transition-colors cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={toggleFullscreen}
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
            className="p-2.5 bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg text-slate-200 transition-colors cursor-pointer"
          >
            {isFullscreen ? (
              <Minimize2 className="w-4 h-4" />
            ) : (
              <Maximize2 className="w-4 h-4" />
            )}
          </button>

          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="px-3.5 py-2 bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-300 rounded-lg transition-colors cursor-pointer"
          >
            Exit TV
          </button>
        </div>
      </div>

      {error && (
        <div className="bg-rose-500/15 border-b border-rose-500/30 px-6 py-3 text-sm text-rose-200 flex items-center justify-between">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setError(null)}
            className="text-rose-200 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Main TV Stage */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-8 flex flex-col justify-center">
        {/* PHASE 1: LOBBY */}
        {roomState.phase === 'lobby' && (
          <div className="grid lg:grid-cols-12 gap-8 items-start">
            {/* Left: Join Code, QR & Connected Players */}
            <div className="lg:col-span-5 bg-[#140E29] border border-white/10 rounded-3xl p-8">
              <div className="flex flex-col sm:flex-row lg:flex-col xl:flex-row items-center gap-6 mb-8 pb-8 border-b border-white/10">
                <div className="bg-white p-3.5 rounded-2xl shrink-0">
                  <QRCodeSVG value={joinUrl} size={148} level="M" />
                </div>
                <div className="text-center sm:text-left lg:text-center xl:text-left">
                  <p className="text-xs font-semibold text-sky-300 mb-1">
                    Scan QR or Visit Join Page
                  </p>
                  <p className="font-mono text-5xl sm:text-6xl font-extrabold tracking-widest text-white tabular-nums mb-2">
                    {roomState.pin}
                  </p>
                  <p className="text-xs text-slate-400 break-all">
                    {window.location.host}/?join={roomState.pin}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between mb-4">
                <h2 className="font-display text-xl font-bold text-white flex items-center gap-2">
                  <Users className="w-5 h-5 text-violet-400" />
                  Players Ready ({roomState.players.length}/20)
                </h2>
                <span className="text-xs text-slate-400">Min 2 to start</span>
              </div>

              {roomState.players.length === 0 ? (
                <div className="bg-[#0E091E] border border-dashed border-white/15 rounded-2xl p-8 text-center">
                  <p className="text-slate-300 font-medium mb-1">
                    Waiting for players to scan and join...
                  </p>
                  <p className="text-xs text-slate-500">
                    Open this page on a phone or second tab using Join Game to test live play.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3 max-h-[320px] overflow-y-auto pr-1">
                  {roomState.players.map((player) => (
                    <div
                      key={player.id}
                      className="flex items-center justify-between gap-2 px-3.5 py-2.5 bg-[#0E091E] border border-white/10 rounded-xl"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="text-xl shrink-0">{player.avatar}</span>
                        <span className="text-sm font-semibold text-white truncate">
                          {player.nickname}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          sendHostAction({ type: 'host:kick_player', playerId: player.id })
                        }
                        aria-label={`Remove ${player.nickname}`}
                        className="text-slate-500 hover:text-rose-400 p-1 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Right: Game Selection & Rounds Configuration */}
            <div className="lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
                <div>
                  <h1 className="font-display text-3xl font-bold text-white">
                    Choose Tonight’s Game
                  </h1>
                  <p className="text-sm text-slate-400 mt-1">
                    Select any game once at least 2 players have joined the room.
                  </p>
                </div>

                <div className="flex items-center gap-2 bg-[#140E29] border border-white/10 p-1.5 rounded-xl">
                  <span className="text-xs text-slate-400 pl-2 pr-1">Rounds</span>
                  {[3, 5, 7, 10].map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setRoundsConfig(r)}
                      className={`px-3 py-1.5 text-xs font-mono font-bold rounded-lg transition-colors cursor-pointer ${
                        roundsConfig === r
                          ? 'bg-violet-600 text-white'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                {GAME_CATALOG.map((game) => {
                  const isHighlighted = highlightedGame === game.id;
                  const canStart = roomState.players.length >= 2;
                  return (
                    <button
                      key={game.id}
                      type="button"
                      onClick={() => {
                        if (!canStart) {
                          setError('At least 2 players must join before launching a game.');
                          return;
                        }
                        soundFx.playPop();
                        sendHostAction({
                          type: 'host:select_game',
                          gameId: game.id,
                          rounds: roundsConfig,
                        });
                      }}
                      className={`text-left bg-[#140E29] hover:bg-[#1B1338] border rounded-2xl overflow-hidden transition-all cursor-pointer flex flex-col ${
                        isHighlighted
                          ? 'border-amber-400 ring-2 ring-amber-400/30'
                          : 'border-white/10 hover:border-violet-400/50'
                      }`}
                    >
                      <div className="h-28 w-full overflow-hidden bg-[#1D153B]">
                        {game.imagePath ? (
                          <img
                            src={game.imagePath}
                            alt={game.title}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <MostLikelyArtwork />
                        )}
                      </div>
                      <div className="p-4 flex-1 flex flex-col justify-between">
                        <div>
                          <p className="text-xs text-slate-400 mb-1">
                            {game.category} · {game.durationLabel}
                          </p>
                          <h3 className="font-display text-lg font-bold text-white">
                            {game.title}
                          </h3>
                          <p className="text-xs text-slate-300 mt-1 line-clamp-2">
                            {game.tagline}
                          </p>
                        </div>
                        <p
                          className={`text-xs font-semibold mt-3 ${
                            canStart ? 'text-violet-300' : 'text-slate-500'
                          }`}
                        >
                          {canStart ? 'Click to Launch →' : 'Waiting for 2+ players'}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* PHASE 2: INSTRUCTIONS */}
        {roomState.phase === 'instructions' && currentGameMeta && (
          <div className="max-w-4xl mx-auto w-full bg-[#140E29] border border-white/10 rounded-3xl p-10 sm:p-14 text-center animate-settle">
            <p className="text-sm font-semibold text-amber-300 mb-2">
              {currentGameMeta.category} · {roomState.configuredRounds} Rounds
            </p>
            <h1 className="font-display text-4xl sm:text-6xl font-extrabold text-white mb-4">
              {currentGameMeta.title}
            </h1>
            <p className="text-lg text-slate-300 mb-10 max-w-2xl mx-auto">
              {currentGameMeta.description}
            </p>

            <div className="grid sm:grid-cols-3 gap-5 text-left mb-10">
              {currentGameMeta.howToPlay.map((step, idx) => (
                <div
                  key={step}
                  className="bg-[#0E091E] border border-white/10 rounded-2xl p-5"
                >
                  <span className="font-mono text-2xl font-extrabold text-violet-400 block mb-2">
                    0{idx + 1}
                  </span>
                  <p className="text-sm text-slate-200 leading-relaxed">{step}</p>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                soundFx.playPop();
                sendHostAction({ type: 'host:start_game' });
              }}
              className="inline-flex items-center gap-3 px-10 py-5 bg-gradient-to-r from-violet-600 via-fuchsia-600 to-orange-500 hover:brightness-110 text-white font-display text-2xl font-bold rounded-2xl shadow-2xl transition-all active:scale-[0.98] cursor-pointer"
            >
              <Play className="w-7 h-7 fill-current" />
              Start Round 1
            </button>
          </div>
        )}

        {/* PHASE 3: ACTIVE PLAYING */}
        {roomState.phase === 'playing' && gs && currentGameMeta && (
          <div className="w-full space-y-8 animate-settle">
            {/* Top TV HUD */}
            <div className="flex flex-wrap items-center justify-between gap-4 bg-[#140E29] border border-white/10 rounded-2xl px-6 py-4">
              <div>
                <p className="text-xs font-semibold text-violet-300">
                  {currentGameMeta.title} · Round {gs.round} of {gs.totalRounds}
                </p>
                <p className="text-sm text-slate-300 tabular-nums mt-0.5">
                  {gs.submittedPlayerIds.length} of {roomState.players.length} locked in
                </p>
              </div>

              <div className="flex items-center gap-4">
                <div
                  className={`font-mono text-4xl sm:text-5xl font-extrabold tabular-nums px-5 py-2 rounded-2xl border ${
                    gs.timerRemaining <= 5
                      ? 'bg-rose-500/20 border-rose-400/50 text-rose-300'
                      : 'bg-[#0E091E] border-white/15 text-white'
                  }`}
                >
                  {gs.paused ? 'PAUSED' : `${gs.timerRemaining}s`}
                </div>

                <button
                  type="button"
                  onClick={() => sendHostAction({ type: 'host:toggle_pause' })}
                  className="p-3 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-white cursor-pointer"
                  aria-label={gs.paused ? 'Resume timer' : 'Pause timer'}
                >
                  {gs.paused ? <Play className="w-5 h-5" /> : <Pause className="w-5 h-5" />}
                </button>

                <button
                  type="button"
                  onClick={() => sendHostAction({ type: 'host:skip_round' })}
                  className="inline-flex items-center gap-2 px-4 py-3 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-sm font-semibold text-white cursor-pointer"
                >
                  <SkipForward className="w-4 h-4" />
                  Reveal Now
                </button>
              </div>
            </div>

            {/* Game-Specific Big Screen Stage */}
            {(gs.gameId === 'trivia' || gs.gameId === 'who_knows_who') && (
              <div className="space-y-6">
                <div className="bg-[#150F2B] border border-white/15 rounded-3xl p-10 text-center">
                  <p className="text-sm font-semibold text-amber-300 mb-3">
                    {gs.gameId === 'who_knows_who'
                      ? `Spotlight Player: ${gs.targetPlayerName}`
                      : gs.category}
                  </p>
                  <h2 className="font-display text-3xl sm:text-5xl font-extrabold text-white leading-tight text-balance">
                    {gs.question}
                  </h2>
                </div>

                <div className="grid sm:grid-cols-2 gap-5">
                  {(gs.options || []).map((opt, idx) => (
                    <div
                      key={opt}
                      className={`p-7 rounded-3xl border-2 flex items-center gap-5 ${OPTION_COLORS[idx]}`}
                    >
                      <span className="font-mono text-2xl font-extrabold w-12 h-12 rounded-2xl bg-black/30 flex items-center justify-center shrink-0">
                        {OPTION_LETTERS[idx]}
                      </span>
                      <span className="font-display text-2xl font-bold text-white">
                        {opt}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {gs.gameId === 'would_you_rather' && (
              <div className="space-y-6">
                <div className="text-center">
                  <p className="text-sm font-semibold text-amber-300 mb-2">
                    {gs.category} · Vote on Your Phone
                  </p>
                  <h2 className="font-display text-4xl sm:text-5xl font-extrabold text-white">
                    Would You Rather...
                  </h2>
                </div>
                <div className="grid md:grid-cols-2 gap-6">
                  <div className="bg-sky-600/20 border-2 border-sky-400/50 rounded-3xl p-10 flex flex-col justify-center text-center min-h-[240px]">
                    <span className="font-mono text-sm font-bold text-sky-300 mb-3">
                      CHOICE A
                    </span>
                    <p className="font-display text-3xl font-bold text-white">
                      {gs.optionA}
                    </p>
                  </div>
                  <div className="bg-orange-600/20 border-2 border-orange-400/50 rounded-3xl p-10 flex flex-col justify-center text-center min-h-[240px]">
                    <span className="font-mono text-sm font-bold text-orange-300 mb-3">
                      CHOICE B
                    </span>
                    <p className="font-display text-3xl font-bold text-white">
                      {gs.optionB}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {gs.gameId === 'most_likely_to' && (
              <div className="bg-[#150F2B] border border-white/15 rounded-3xl p-12 text-center">
                <p className="text-sm font-semibold text-pink-400 mb-4">
                  Group Vote · Pick a Player on Your Phone
                </p>
                <h2 className="font-display text-4xl sm:text-5xl font-extrabold text-white leading-tight text-balance">
                  {gs.prompt}
                </h2>
              </div>
            )}

            {gs.gameId === 'charades' && (
              <div className="bg-[#150F2B] border border-amber-400/30 rounded-3xl p-12 text-center space-y-6">
                <p className="text-sm font-semibold text-amber-300">
                  Secret Category: {gs.category}
                </p>
                <h2 className="font-display text-4xl sm:text-6xl font-extrabold text-white">
                  Eyes on {gs.actorPlayerName}!
                </h2>
                <p className="text-xl text-slate-300 max-w-2xl mx-auto">
                  {gs.actorPlayerName} has the secret prompt on their phone. Shout out guesses in
                  the living room or type them on your phone!
                </p>

                <div className="pt-4">
                  {!showCharadesPicker ? (
                    <button
                      type="button"
                      onClick={() => setShowCharadesPicker(true)}
                      className="px-7 py-4 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-lg rounded-2xl transition-colors cursor-pointer"
                    >
                      Someone Guessed It! Award Points
                    </button>
                  ) : (
                    <div className="bg-[#0E091E] border border-white/10 rounded-2xl p-6 max-w-xl mx-auto">
                      <p className="text-sm font-semibold text-white mb-4">
                        Who guessed {gs.actorPlayerName}’s act?
                      </p>
                      <div className="flex flex-wrap justify-center gap-2.5 mb-4">
                        {roomState.players
                          .filter((p) => p.id !== gs.actorPlayerId)
                          .map((p) => (
                            <button
                              key={p.id}
                              type="button"
                              onClick={() =>
                                sendHostAction({
                                  type: 'charades:mark_guessed',
                                  guesserId: p.id,
                                })
                              }
                              className="px-4 py-2.5 bg-violet-600 hover:bg-violet-500 text-white text-sm font-semibold rounded-xl cursor-pointer"
                            >
                              {p.avatar} {p.nickname}
                            </button>
                          ))}
                      </div>
                      <button
                        type="button"
                        onClick={() => sendHostAction({ type: 'charades:mark_guessed' })}
                        className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold rounded-xl cursor-pointer"
                      >
                        Everyone / Room Guessed It
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}

            {gs.gameId === 'word_battle' && (
              <div className="bg-[#150F2B] border border-white/15 rounded-3xl p-12 text-center space-y-6">
                <p className="text-sm font-semibold text-cyan-300">
                  Word Battle · Type Fast on Your Phone
                </p>
                <h2 className="font-display text-3xl sm:text-5xl font-extrabold text-white">
                  Category: {gs.wordCategory}
                </h2>
                <div className="inline-flex flex-col items-center bg-[#0E091E] border-2 border-cyan-400/50 rounded-3xl px-12 py-6">
                  <span className="text-xs font-semibold text-cyan-300 mb-1">
                    MUST START WITH
                  </span>
                  <span className="font-mono text-7xl font-extrabold text-white">
                    {gs.targetLetter}
                  </span>
                </div>
              </div>
            )}

            {/* Player Readiness Strip */}
            <div className="flex flex-wrap items-center justify-center gap-3">
              {roomState.players.map((p) => {
                const locked = gs.submittedPlayerIds.includes(p.id);
                return (
                  <div
                    key={p.id}
                    className={`flex items-center gap-2 px-4 py-2 rounded-xl border text-sm font-semibold transition-colors ${
                      locked
                        ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                        : 'bg-[#140E29] border-white/10 text-slate-400'
                    }`}
                  >
                    <span>{p.avatar}</span>
                    <span>{p.nickname}</span>
                    {locked && <CheckCircle2 className="w-4 h-4 text-emerald-400" />}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* PHASE 4: ROUND RESULTS */}
        {roomState.phase === 'round_results' && gs?.roundResults && (
          <div className="w-full space-y-8 animate-settle">
            <div className="bg-[#150F2B] border border-white/15 rounded-3xl p-8 sm:p-10 text-center">
              <p className="text-xs font-semibold text-amber-300 mb-2">
                Round {gs.round} of {gs.totalRounds} Results
              </p>
              <h2 className="font-display text-3xl sm:text-5xl font-extrabold text-white mb-3 text-balance">
                {gs.roundResults.headline}
              </h2>
              {gs.roundResults.subheadline && (
                <p className="text-lg text-slate-300 max-w-3xl mx-auto">
                  {gs.roundResults.subheadline}
                </p>
              )}
            </div>

            {/* Vote Bars if present */}
            {gs.roundResults.voteBars && gs.roundResults.voteBars.length > 0 && (
              <div className="grid sm:grid-cols-2 gap-4">
                {gs.roundResults.voteBars.map((bar) => (
                  <div
                    key={bar.id}
                    className={`p-5 rounded-2xl border ${
                      bar.isWinner
                        ? 'bg-emerald-500/15 border-emerald-400/50'
                        : 'bg-[#140E29] border-white/10'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-4 mb-2">
                      <span className="font-semibold text-white">{bar.label}</span>
                      <span className="font-mono text-sm font-bold text-white tabular-nums">
                        {bar.percentage}% ({bar.count})
                      </span>
                    </div>
                    <div className="w-full h-3 bg-[#0B0718] rounded-full overflow-hidden mb-2">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          bar.isWinner ? 'bg-emerald-400' : 'bg-violet-500'
                        }`}
                        style={{ width: `${bar.percentage}%` }}
                      />
                    </div>
                    {bar.voterNames.length > 0 && (
                      <p className="text-xs text-slate-300">
                        Picked by: {bar.voterNames.join(', ')}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Player Round Breakdown */}
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {gs.roundResults.playerBreakdowns.map((item) => (
                <div
                  key={item.playerId}
                  className={`p-4 rounded-2xl border flex items-center justify-between gap-3 ${
                    item.isWinner
                      ? 'bg-violet-600/20 border-violet-400/40'
                      : 'bg-[#140E29] border-white/10'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="text-2xl shrink-0">{item.avatar}</span>
                    <div className="min-w-0">
                      <p className="font-semibold text-white truncate">{item.nickname}</p>
                      {item.submissionLabel && (
                        <p className="text-xs text-slate-400 truncate">
                          {item.submissionLabel}
                        </p>
                      )}
                    </div>
                  </div>
                  <span
                    className={`font-mono text-sm font-bold tabular-nums shrink-0 ${
                      item.pointsEarned > 0 ? 'text-emerald-300' : 'text-slate-500'
                    }`}
                  >
                    +{item.pointsEarned}
                  </span>
                </div>
              ))}
            </div>

            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={() => {
                  soundFx.playPop();
                  sendHostAction({ type: 'host:next_round' });
                }}
                className="px-9 py-4 bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:brightness-110 text-white font-display text-xl font-bold rounded-2xl shadow-xl cursor-pointer"
              >
                {gs.round >= gs.totalRounds ? 'Show Final Leaderboard →' : 'Next Round →'}
              </button>
            </div>
          </div>
        )}

        {/* PHASE 5: FINAL LEADERBOARD */}
        {roomState.phase === 'final_leaderboard' && (
          <div className="max-w-4xl mx-auto w-full text-center space-y-8 animate-settle">
            <div>
              <div className="w-16 h-16 rounded-3xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center mx-auto mb-4">
                <Trophy className="w-9 h-9 text-amber-300" />
              </div>
              <h1 className="font-display text-4xl sm:text-6xl font-extrabold text-white mb-2">
                Final Standings
              </h1>
              <p className="text-lg text-slate-300">
                {sortedPlayers[0]
                  ? `${sortedPlayers[0].avatar} ${sortedPlayers[0].nickname} takes tonight’s crown!`
                  : 'Great game everyone!'}
              </p>
            </div>

            <div className="space-y-3 text-left">
              {sortedPlayers.map((player, index) => (
                <div
                  key={player.id}
                  className={`flex items-center justify-between gap-4 px-6 py-4 rounded-2xl border ${
                    index === 0
                      ? 'bg-gradient-to-r from-amber-500/20 to-orange-500/15 border-amber-400/50'
                      : 'bg-[#140E29] border-white/10'
                  }`}
                >
                  <div className="flex items-center gap-4">
                    <span className="font-mono text-2xl font-extrabold text-slate-400 w-8 tabular-nums">
                      #{index + 1}
                    </span>
                    <span className="text-3xl">{player.avatar}</span>
                    <span className="font-display text-2xl font-bold text-white flex items-center gap-2">
                      {player.nickname}
                      {index === 0 && <Crown className="w-5 h-5 text-amber-300" />}
                    </span>
                  </div>
                  <span className="font-mono text-2xl font-extrabold text-amber-300 tabular-nums">
                    {player.score.toLocaleString()} pts
                  </span>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-center gap-4 pt-4">
              <button
                type="button"
                onClick={() => {
                  soundFx.playPop();
                  sendHostAction({ type: 'host:replay' });
                }}
                className="inline-flex items-center gap-2 px-7 py-4 bg-violet-600 hover:bg-violet-500 text-white font-semibold rounded-2xl transition-colors cursor-pointer"
              >
                <RotateCcw className="w-5 h-5" />
                Play Again
              </button>
              <button
                type="button"
                onClick={() => sendHostAction({ type: 'host:return_lobby' })}
                className="inline-flex items-center gap-2 px-7 py-4 bg-white/5 hover:bg-white/10 border border-white/15 text-white font-semibold rounded-2xl transition-colors cursor-pointer"
              >
                <Sparkles className="w-5 h-5 text-amber-300" />
                Pick Another Game
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
