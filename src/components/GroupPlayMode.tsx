import { useCallback, useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  Check,
  Eye,
  EyeOff,
  Maximize2,
  Minimize2,
  Pause,
  PenLine,
  Play,
  Plus,
  RotateCcw,
  SkipForward,
  Sparkles,
  Trash2,
  Trophy,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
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
  type WouldYouRatherPrompt,
} from '../data/gamesContent';
import { soundFx } from '../lib/soundFx';
import { AVATAR_OPTIONS, GAME_CATALOG, type GameId } from '../types/partyplay';
import type { AppRoute } from './Header';
import { MostLikelyArtwork } from './MostLikelyArtwork';

interface TurnPlayer {
  id: string;
  name: string;
  avatar: string;
}

type TvPhase = 'setup' | 'instructions' | 'playing' | 'final';
type RoundStage = 'actor_prep' | 'actor_peek' | 'writing' | 'reveal';

interface TvRoundData {
  round: number;
  stage: RoundStage;
  stageTotalSeconds: number;
  trivia?: TriviaQuestion;
  whoKnows?: WhoKnowsPrompt;
  targetPlayerName?: string;
  targetPlayerAvatar?: string;
  wouldYouRather?: WouldYouRatherPrompt;
  mostLikelyPrompt?: string;
  charades?: CharadesPrompt;
  actorPlayerName?: string;
  actorPlayerAvatar?: string;
  wordCategory?: string;
  targetLetter?: string;
}

interface GroupPlayModeProps {
  initialGameId: GameId | null;
  onNavigate: (route: AppRoute) => void;
}

const OPTION_STYLES = [
  'bg-violet-600/20 border-violet-400/45',
  'bg-sky-600/20 border-sky-400/45',
  'bg-orange-600/20 border-orange-400/45',
  'bg-pink-600/20 border-pink-400/45',
];

const REVEAL_SECONDS_STANDARD = 8;
const REVEAL_SECONDS_WORD_BATTLE = 10;
const INTRO_SECONDS = 5;

export function GroupPlayMode({ initialGameId, onNavigate }: GroupPlayModeProps) {
  const [players, setPlayers] = useState<TurnPlayer[]>([
    { id: 'gp_1', name: 'Player 1', avatar: AVATAR_OPTIONS[0].emoji },
    { id: 'gp_2', name: 'Player 2', avatar: AVATAR_OPTIONS[1].emoji },
    { id: 'gp_3', name: 'Player 3', avatar: AVATAR_OPTIONS[2].emoji },
    { id: 'gp_4', name: 'Player 4', avatar: AVATAR_OPTIONS[3].emoji },
  ]);
  const [showPlayersEditor, setShowPlayersEditor] = useState<boolean>(false);
  const [selectedGameId, setSelectedGameId] = useState<GameId>(initialGameId || 'trivia');
  const [totalRounds, setTotalRounds] = useState<number>(8);
  const [baseWritingSeconds, setBaseWritingSeconds] = useState<number>(20);
  const [autoAdvance, setAutoAdvance] = useState<boolean>(true);
  const [phase, setPhase] = useState<TvPhase>('setup');
  const [roundData, setRoundData] = useState<TvRoundData | null>(null);
  const [timerRemaining, setTimerRemaining] = useState<number>(20);
  const [paused, setPaused] = useState<boolean>(false);
  const [muted, setMuted] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  const usedIndicesRef = useRef<Set<number>>(new Set());
  const rotationCursorRef = useRef<number>(0);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (initialGameId) {
      setSelectedGameId(initialGameId);
    }
  }, [initialGameId]);

  const getWritingDuration = useCallback(
    (gameId: GameId) => {
      if (gameId === 'word_battle') {
        if (baseWritingSeconds <= 15) return 30;
        if (baseWritingSeconds >= 30) return 55;
        return 40;
      }
      if (gameId === 'charades') {
        if (baseWritingSeconds <= 15) return 45;
        if (baseWritingSeconds >= 30) return 75;
        return 60;
      }
      return baseWritingSeconds;
    },
    [baseWritingSeconds]
  );

  const getRevealDuration = useCallback((gameId: GameId) => {
    return gameId === 'word_battle' ? REVEAL_SECONDS_WORD_BATTLE : REVEAL_SECONDS_STANDARD;
  }, []);

  function pickUnusedIndex(poolLength: number): number {
    if (usedIndicesRef.current.size >= poolLength) {
      usedIndicesRef.current.clear();
    }
    const candidates: number[] = [];
    for (let i = 0; i < poolLength; i++) {
      if (!usedIndicesRef.current.has(i)) candidates.push(i);
    }
    const idx = candidates[Math.floor(Math.random() * candidates.length)];
    usedIndicesRef.current.add(idx);
    return idx;
  }

  const startRound = useCallback(
    (roundNum: number, gameIdOverride?: GameId) => {
      const gameId = gameIdOverride || selectedGameId;
      soundFx.playPop();
      setPaused(false);

      const safePlayers = players.map((p, i) => ({
        ...p,
        name: p.name.trim() || `Player ${i + 1}`,
      }));

      const firstStage: RoundStage = gameId === 'charades' ? 'actor_prep' : 'writing';
      const initialDuration = gameId === 'charades' ? 5 : getWritingDuration(gameId);

      const nextRound: TvRoundData = {
        round: roundNum,
        stage: firstStage,
        stageTotalSeconds: initialDuration,
      };

      if (gameId === 'trivia') {
        nextRound.trivia = TRIVIA_QUESTIONS[pickUnusedIndex(TRIVIA_QUESTIONS.length)];
      } else if (gameId === 'who_knows_who') {
        nextRound.whoKnows =
          WHO_KNOWS_WHO_PROMPTS[pickUnusedIndex(WHO_KNOWS_WHO_PROMPTS.length)];
        const spotlight = safePlayers[rotationCursorRef.current % safePlayers.length];
        nextRound.targetPlayerName = spotlight.name;
        nextRound.targetPlayerAvatar = spotlight.avatar;
        rotationCursorRef.current += 1;
      } else if (gameId === 'would_you_rather') {
        nextRound.wouldYouRather =
          WOULD_YOU_RATHER_PROMPTS[pickUnusedIndex(WOULD_YOU_RATHER_PROMPTS.length)];
      } else if (gameId === 'most_likely_to') {
        nextRound.mostLikelyPrompt =
          MOST_LIKELY_TO_PROMPTS[pickUnusedIndex(MOST_LIKELY_TO_PROMPTS.length)];
      } else if (gameId === 'charades') {
        nextRound.charades = CHARADES_PROMPTS[pickUnusedIndex(CHARADES_PROMPTS.length)];
        const actor = safePlayers[rotationCursorRef.current % safePlayers.length];
        nextRound.actorPlayerName = actor.name;
        nextRound.actorPlayerAvatar = actor.avatar;
        rotationCursorRef.current += 1;
      } else if (gameId === 'word_battle') {
        const wb = WORD_BATTLE_PROMPTS[pickUnusedIndex(WORD_BATTLE_PROMPTS.length)];
        nextRound.wordCategory = wb.category;
        nextRound.targetLetter = wb.letters[Math.floor(Math.random() * wb.letters.length)];
      }

      setRoundData(nextRound);
      setTimerRemaining(initialDuration);
      setPhase('playing');
    },
    [getWritingDuration, players, selectedGameId]
  );

  function launchGame(gameId: GameId) {
    soundFx.playPop();
    setSelectedGameId(gameId);
    usedIndicesRef.current.clear();
    rotationCursorRef.current = 0;
    setPaused(false);
    setTimerRemaining(INTRO_SECONDS);
    setPhase('instructions');
  }

  const advanceStage = useCallback(() => {
    if (phase === 'instructions') {
      startRound(1);
      return;
    }

    if (phase !== 'playing' || !roundData) return;

    if (roundData.stage === 'actor_prep') {
      soundFx.playPop();
      setRoundData({ ...roundData, stage: 'actor_peek', stageTotalSeconds: 5 });
      setTimerRemaining(5);
      return;
    }

    if (roundData.stage === 'actor_peek') {
      soundFx.playPop();
      const actSec = getWritingDuration('charades');
      setRoundData({ ...roundData, stage: 'writing', stageTotalSeconds: actSec });
      setTimerRemaining(actSec);
      return;
    }

    if (roundData.stage === 'writing') {
      soundFx.playReveal();
      const revSec = getRevealDuration(selectedGameId);
      setRoundData({ ...roundData, stage: 'reveal', stageTotalSeconds: revSec });
      setTimerRemaining(revSec);
      return;
    }

    if (roundData.stage === 'reveal') {
      if (roundData.round >= totalRounds) {
        setPhase('final');
        soundFx.playFanfare();
        confetti({ particleCount: 110, spread: 85, origin: { y: 0.6 } });
      } else {
        startRound(roundData.round + 1);
      }
    }
  }, [getRevealDuration, getWritingDuration, phase, roundData, selectedGameId, startRound, totalRounds]);

  // Hands-free countdown tick
  useEffect(() => {
    if (paused) return;
    if (phase !== 'instructions' && phase !== 'playing') return;
    if (phase === 'playing' && roundData?.stage === 'reveal' && !autoAdvance) return;

    const id = setInterval(() => {
      setTimerRemaining((prev) => {
        if (prev <= 1) {
          return 0;
        }
        if (prev <= 4) {
          soundFx.playTick();
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(id);
  }, [autoAdvance, paused, phase, roundData?.stage]);

  // Automatically transition stages when countdown hits 0
  useEffect(() => {
    if (paused || timerRemaining !== 0) return;
    if (phase !== 'instructions' && phase !== 'playing') return;
    if (phase === 'playing' && roundData?.stage === 'reveal' && !autoAdvance) return;

    const timeout = setTimeout(() => {
      advanceStage();
    }, 350);

    return () => clearTimeout(timeout);
  }, [advanceStage, autoAdvance, paused, phase, roundData?.stage, timerRemaining]);

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      soundFx.muted = next;
      return next;
    });
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement && containerRef.current) {
      containerRef.current
        .requestFullscreen()
        .then(() => setIsFullscreen(true))
        .catch(() => {});
    } else if (document.fullscreenElement) {
      document
        .exitFullscreen()
        .then(() => setIsFullscreen(false))
        .catch(() => {});
    }
  }, []);

  // Optional TV remote / keyboard shortcuts (Space, Right Arrow, M, F)
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === 'Space' && (phase === 'playing' || phase === 'instructions')) {
        e.preventDefault();
        setPaused((v) => !v);
      } else if (e.code === 'ArrowRight' && (phase === 'playing' || phase === 'instructions')) {
        e.preventDefault();
        advanceStage();
      } else if (e.key.toLowerCase() === 'm') {
        toggleMute();
      } else if (e.key.toLowerCase() === 'f') {
        toggleFullscreen();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [advanceStage, phase, toggleFullscreen, toggleMute]);

  function addPlayer() {
    if (players.length >= 20) return;
    const nextIdx = players.length;
    const av = AVATAR_OPTIONS[nextIdx % AVATAR_OPTIONS.length];
    setPlayers((prev) => [
      ...prev,
      {
        id: `gp_${Date.now()}_${nextIdx}`,
        name: `Player ${nextIdx + 1}`,
        avatar: av.emoji,
      },
    ]);
  }

  function removePlayer(id: string) {
    if (players.length <= 2) return;
    setPlayers((prev) => prev.filter((p) => p.id !== id));
  }

  function updatePlayerName(id: string, name: string) {
    setPlayers((prev) =>
      prev.map((p) => (p.id === id ? { ...p, name: name.slice(0, 18) } : p))
    );
  }

  const currentGameMeta = GAME_CATALOG.find((g) => g.id === selectedGameId) || GAME_CATALOG[0];
  const progressPct =
    phase === 'instructions'
      ? Math.round((timerRemaining / INTRO_SECONDS) * 100)
      : roundData && roundData.stageTotalSeconds > 0
      ? Math.round((timerRemaining / roundData.stageTotalSeconds) * 100)
      : 0;

  return (
    <div ref={containerRef} className="min-h-screen bg-[#0B0718] text-slate-50 flex flex-col">
      {/* Top Bar */}
      <div className="border-b border-white/10 bg-[#110B24] px-6 py-3.5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="font-display text-xl font-extrabold text-white hover:text-violet-300 whitespace-nowrap shrink-0 cursor-pointer"
          >
            PartyPlay
          </button>
          <span className="text-slate-600" aria-hidden="true">
            ·
          </span>
          <span className="text-sm font-semibold text-emerald-300 whitespace-nowrap">
            TV Mode · Watch &amp; Write on Paper
          </span>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {phase !== 'setup' && (
            <button
              type="button"
              onClick={() => setPhase('setup')}
              className="px-3.5 py-2 bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-200 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
            >
              Change Game
            </button>
          )}
          <button
            type="button"
            onClick={toggleMute}
            aria-label={muted ? 'Unmute sounds' : 'Mute sounds'}
            className="p-2.5 bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg text-slate-200 cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={toggleFullscreen}
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
            className="p-2.5 bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg text-slate-200 cursor-pointer"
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
            className="px-3.5 py-2 bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-300 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
          >
            Exit TV
          </button>
        </div>
      </div>

      {/* Main TV Stage */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-8 flex flex-col justify-center">
        {/* SETUP PHASE */}
        {phase === 'setup' && (
          <div className="grid lg:grid-cols-12 gap-8 items-start animate-settle">
            {/* Left: Pen & Paper TV Settings */}
            <div className="lg:col-span-5 bg-[#140E29] border border-white/10 rounded-3xl p-6 sm:p-8 space-y-6">
              <div>
                <p className="text-xs font-semibold text-amber-300 mb-1">
                  Hands-Free Living Room Show
                </p>
                <h1 className="font-display text-2xl font-bold text-white flex items-center gap-2.5">
                  <PenLine className="w-6 h-6 text-violet-400 shrink-0" />
                  Watch &amp; Write Setup
                </h1>
                <p className="text-sm text-slate-300 mt-2 leading-relaxed">
                  Players don’t click anything—just grab paper and pens, watch the TV, and write
                  your answers before each countdown ends.
                </p>
              </div>

              {/* Rounds */}
              <div>
                <p className="text-xs font-semibold text-slate-400 mb-2">Number of Rounds</p>
                <div className="grid grid-cols-4 gap-2 bg-[#0E091E] border border-white/10 p-1.5 rounded-xl">
                  {[5, 8, 10, 15].map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setTotalRounds(r)}
                      className={`py-2 text-sm font-mono font-bold tabular-nums rounded-lg transition-colors cursor-pointer ${
                        totalRounds === r
                          ? 'bg-violet-600 text-white'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>

              {/* Writing Pace */}
              <div>
                <p className="text-xs font-semibold text-slate-400 mb-2">
                  Writing Time per Question
                </p>
                <div className="grid grid-cols-3 gap-2 bg-[#0E091E] border border-white/10 p-1.5 rounded-xl">
                  {[
                    { label: '15s Fast', sec: 15 },
                    { label: '20s Classic', sec: 20 },
                    { label: '30s Relaxed', sec: 30 },
                  ].map((opt) => (
                    <button
                      key={opt.sec}
                      type="button"
                      onClick={() => setBaseWritingSeconds(opt.sec)}
                      className={`py-2 px-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                        baseWritingSeconds === opt.sec
                          ? 'bg-violet-600 text-white'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Auto-Advance Toggle */}
              <div>
                <p className="text-xs font-semibold text-slate-400 mb-2">TV Flow Mode</p>
                <div className="grid grid-cols-2 gap-2 bg-[#0E091E] border border-white/10 p-1.5 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setAutoAdvance(true)}
                    className={`py-2 px-3 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                      autoAdvance
                        ? 'bg-emerald-600 text-white'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    Auto-Play (Zero Clicks)
                  </button>
                  <button
                    type="button"
                    onClick={() => setAutoAdvance(false)}
                    className={`py-2 px-3 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                      !autoAdvance
                        ? 'bg-violet-600 text-white'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    Wait on Reveal
                  </button>
                </div>
              </div>

              {/* Optional Spotlight Turn Names */}
              <div className="pt-4 border-t border-white/10">
                <div className="flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setShowPlayersEditor((v) => !v)}
                    className="text-xs font-semibold text-slate-300 hover:text-white inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Users className="w-4 h-4 text-violet-400" />
                    Optional Turn Names ({players.length}) ·{' '}
                    <span className="text-violet-300 underline">
                      {showPlayersEditor ? 'Hide' : 'Edit'}
                    </span>
                  </button>
                </div>
                <p className="text-xs text-slate-400 mt-1">
                  Only used so TV announces whose turn it is in Charades &amp; Who Knows Who.
                </p>

                {showPlayersEditor && (
                  <div className="mt-4 space-y-2 max-h-56 overflow-y-auto pr-1">
                    {players.map((p) => (
                      <div
                        key={p.id}
                        className="flex items-center gap-2 bg-[#0E091E] border border-white/10 rounded-xl px-3 py-1.5"
                      >
                        <span className="text-lg">{p.avatar}</span>
                        <input
                          type="text"
                          value={p.name}
                          onChange={(e) => updatePlayerName(p.id, e.target.value)}
                          maxLength={18}
                          aria-label="Player name"
                          className="flex-1 bg-transparent text-xs font-semibold text-white focus:outline-none min-w-0"
                        />
                        {players.length > 2 && (
                          <button
                            type="button"
                            onClick={() => removePlayer(p.id)}
                            aria-label={`Remove ${p.name}`}
                            className="p-1 text-slate-500 hover:text-rose-400 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                    {players.length < 20 && (
                      <button
                        type="button"
                        onClick={addPlayer}
                        className="w-full py-2 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-xs font-semibold text-slate-200 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Add Name
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Right: Instant Game Picker */}
            <div className="lg:col-span-7 space-y-6">
              <div>
                <h2 className="font-display text-3xl font-bold text-white">
                  Pick a Game to Start TV Show
                </h2>
                <p className="text-sm text-slate-400 mt-1">
                  Click any game once, put the remote down, and watch &amp; write on your paper.
                </p>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                {GAME_CATALOG.map((game) => {
                  const isSelected = selectedGameId === game.id;
                  return (
                    <button
                      key={game.id}
                      type="button"
                      onClick={() => launchGame(game.id)}
                      className={`text-left bg-[#140E29] hover:bg-[#1B1338] border rounded-2xl overflow-hidden transition-all cursor-pointer flex flex-col ${
                        isSelected
                          ? 'border-amber-400 ring-2 ring-amber-400/25'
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
                        <p className="text-xs font-semibold text-amber-300 mt-3">
                          Start TV Show →
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* INSTRUCTIONS / GRAB PEN & PAPER INTRO */}
        {phase === 'instructions' && (
          <div className="max-w-4xl mx-auto w-full bg-[#140E29] border border-white/10 rounded-3xl p-10 sm:p-14 text-center space-y-8 animate-settle">
            <div>
              <p className="text-sm font-semibold text-amber-300 mb-2">
                {currentGameMeta.category} · {totalRounds} Rounds · Pen &amp; Paper TV Mode
              </p>
              <h1 className="font-display text-4xl sm:text-6xl font-extrabold text-white text-balance mb-4">
                {currentGameMeta.title}
              </h1>
              <p className="text-lg sm:text-xl text-slate-200 max-w-2xl mx-auto leading-relaxed">
                {currentGameMeta.description}
              </p>
            </div>

            <div className="max-w-xl mx-auto bg-[#0E091E] border border-white/10 rounded-2xl p-6 text-left space-y-3">
              <p className="text-xs font-semibold text-emerald-300 flex items-center gap-2">
                <PenLine className="w-4 h-4" />
                Grab Paper &amp; a Pen — Put the Mouse Down!
              </p>
              <ul className="space-y-2 text-sm text-slate-300">
                {currentGameMeta.howToPlay.map((step, i) => (
                  <li key={step} className="flex gap-2.5">
                    <span className="font-mono font-bold text-violet-300">{i + 1}.</span>
                    <span>{step}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-4">
              <p className="font-mono text-2xl font-extrabold text-amber-300 tabular-nums">
                {paused ? 'PAUSED' : `Starting Round 1 in ${timerRemaining}s...`}
              </p>
              <div className="flex flex-wrap justify-center gap-3">
                <button
                  type="button"
                  onClick={() => startRound(1)}
                  className="inline-flex items-center gap-2.5 px-8 py-4 bg-gradient-to-r from-violet-600 via-fuchsia-600 to-orange-500 hover:brightness-110 text-white font-display text-xl font-bold rounded-2xl shadow-xl cursor-pointer whitespace-nowrap"
                >
                  <Play className="w-6 h-6 fill-current" />
                  Start Right Now
                </button>
              </div>
            </div>
          </div>
        )}

        {/* PLAYING PHASE — ZERO CLICKING BY PLAYERS */}
        {phase === 'playing' && roundData && (
          <div className="space-y-6 animate-settle">
            {/* Broadcast HUD */}
            <div className="bg-[#140E29] border border-white/10 rounded-2xl overflow-hidden">
              <div className="px-6 py-4 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-violet-300 tabular-nums">
                    {currentGameMeta.title} · Round {roundData.round} of {totalRounds}
                  </p>
                  <p className="text-base font-medium text-slate-200 mt-0.5 flex items-center gap-2">
                    <PenLine className="w-4 h-4 text-amber-300 shrink-0" />
                    {roundData.stage === 'reveal'
                      ? 'Pens Down — Check & Score Your Paper!'
                      : roundData.stage === 'actor_prep'
                      ? 'Look Away From the TV Screen!'
                      : roundData.stage === 'actor_peek'
                      ? 'Secret Actor Memorizing Prompt...'
                      : 'Watch the TV & Write Your Answer on Paper'}
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <div
                    className={`font-mono text-3xl sm:text-4xl font-extrabold tabular-nums px-5 py-2 rounded-2xl border ${
                      roundData.stage === 'reveal'
                        ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
                        : timerRemaining <= 5
                        ? 'bg-rose-500/20 border-rose-400/50 text-rose-300'
                        : 'bg-[#0E091E] border-white/15 text-white'
                    }`}
                  >
                    {paused
                      ? 'PAUSED'
                      : roundData.stage === 'reveal' && !autoAdvance
                      ? 'REVEAL'
                      : `${timerRemaining}s`}
                  </div>

                  {/* Optional Remote / Host Controls */}
                  <button
                    type="button"
                    onClick={() => setPaused((v) => !v)}
                    title="Pause / Resume (Space)"
                    aria-label={paused ? 'Resume timer' : 'Pause timer'}
                    className="p-3 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-white cursor-pointer"
                  >
                    {paused ? <Play className="w-5 h-5" /> : <Pause className="w-5 h-5" />}
                  </button>
                  <button
                    type="button"
                    onClick={advanceStage}
                    title="Next Step (Right Arrow)"
                    aria-label="Advance to next step"
                    className="px-4 py-3 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-xs font-semibold text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <span>
                      {roundData.stage === 'reveal'
                        ? roundData.round >= totalRounds
                          ? 'Finish'
                          : 'Next Round'
                        : 'Reveal Now'}
                    </span>
                    <SkipForward className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Clean Progress Strip */}
              <div className="h-1.5 w-full bg-white/5">
                <div
                  className={`h-full transition-all duration-500 ${
                    roundData.stage === 'reveal'
                      ? 'bg-emerald-400'
                      : timerRemaining <= 5
                      ? 'bg-rose-400'
                      : 'bg-gradient-to-r from-violet-500 to-amber-400'
                  }`}
                  style={{ width: `${Math.max(0, Math.min(100, progressPct))}%` }}
                />
              </div>
            </div>

            {/* 1. TRIVIA BATTLE (NON-CLICKABLE TV DISPLAY) */}
            {selectedGameId === 'trivia' && roundData.trivia && (
              <div className="space-y-6">
                <div className="bg-[#150F2B] border border-white/15 rounded-3xl p-8 sm:p-12 text-center">
                  <p className="text-sm font-semibold text-amber-300 mb-3">
                    {roundData.trivia.category}
                  </p>
                  <h2 className="font-display text-3xl sm:text-5xl font-extrabold text-white text-balance leading-tight">
                    {roundData.trivia.question}
                  </h2>
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  {roundData.trivia.options.map((opt, idx) => {
                    const isCorrect = idx === roundData.trivia!.correctIndex;
                    const revealed = roundData.stage === 'reveal';
                    return (
                      <div
                        key={opt}
                        className={`p-6 sm:p-7 rounded-2xl border-2 text-left flex items-center justify-between gap-4 transition-all ${
                          revealed
                            ? isCorrect
                              ? 'bg-emerald-500/25 border-emerald-400 scale-[1.01]'
                              : 'bg-[#120D24] border-white/10 opacity-45'
                            : OPTION_STYLES[idx]
                        }`}
                      >
                        <div className="flex items-center gap-4">
                          <span className="font-mono text-2xl font-extrabold w-12 h-12 rounded-xl bg-black/35 flex items-center justify-center shrink-0">
                            {['A', 'B', 'C', 'D'][idx]}
                          </span>
                          <span className="font-display text-2xl font-bold text-white">
                            {opt}
                          </span>
                        </div>
                        {revealed && isCorrect && (
                          <span className="inline-flex items-center gap-1.5 text-sm font-bold text-emerald-300 shrink-0">
                            <Check className="w-5 h-5" />
                            Correct Answer
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="bg-[#140E29] border border-white/10 rounded-2xl p-6 text-center">
                  {roundData.stage === 'writing' ? (
                    <p className="font-display text-xl sm:text-2xl font-bold text-amber-300">
                      Write A, B, C, or D on your paper!
                    </p>
                  ) : (
                    <div className="space-y-2">
                      <p className="font-display text-2xl font-extrabold text-emerald-300">
                        Correct Answer: {['A', 'B', 'C', 'D'][roundData.trivia.correctIndex]} —{' '}
                        {roundData.trivia.options[roundData.trivia.correctIndex]} (+1 pt on your
                        paper!)
                      </p>
                      <p className="text-base text-slate-300 max-w-3xl mx-auto">
                        {roundData.trivia.funFact}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* 2. WHO KNOWS WHO BEST (NON-CLICKABLE TV DISPLAY) */}
            {selectedGameId === 'who_knows_who' && roundData.whoKnows && (
              <div className="space-y-6">
                <div className="bg-[#150F2B] border border-white/15 rounded-3xl p-8 sm:p-12 text-center">
                  <p className="text-base font-semibold text-amber-300 mb-3">
                    Hot Seat: {roundData.targetPlayerAvatar} {roundData.targetPlayerName}
                  </p>
                  <h2 className="font-display text-3xl sm:text-5xl font-extrabold text-white text-balance leading-tight">
                    {roundData.whoKnows.questionTemplate.replace(
                      /\{player\}/g,
                      roundData.targetPlayerName || 'Spotlight Player'
                    )}
                  </h2>
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  {roundData.whoKnows.options.map((opt, idx) => (
                    <div
                      key={opt}
                      className={`p-6 rounded-2xl border-2 text-left flex items-center gap-4 ${OPTION_STYLES[idx]}`}
                    >
                      <span className="font-mono text-2xl font-extrabold w-11 h-11 rounded-xl bg-black/35 flex items-center justify-center shrink-0">
                        {['A', 'B', 'C', 'D'][idx]}
                      </span>
                      <span className="font-display text-xl sm:text-2xl font-bold text-white">
                        {opt}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="bg-[#140E29] border border-white/10 rounded-2xl p-6 text-center">
                  {roundData.stage === 'writing' ? (
                    <p className="font-display text-xl sm:text-2xl font-bold text-sky-300">
                      {roundData.targetPlayerName}: write your real choice (A–D) on paper! Everyone
                      else: write what you think {roundData.targetPlayerName} picked!
                    </p>
                  ) : (
                    <p className="font-display text-2xl font-extrabold text-emerald-300">
                      Pens Down! {roundData.targetPlayerName}, read your paper out loud — everyone
                      who matched gets +1 point on their paper!
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* 3. WOULD YOU RATHER (NON-CLICKABLE TV DISPLAY) */}
            {selectedGameId === 'would_you_rather' && roundData.wouldYouRather && (
              <div className="space-y-6">
                <div className="text-center">
                  <p className="text-sm font-semibold text-amber-300">
                    {roundData.wouldYouRather.category} · Would You Rather...
                  </p>
                </div>

                <div className="grid md:grid-cols-2 gap-6">
                  <div className="bg-sky-600/20 border-2 border-sky-400/50 rounded-3xl p-10 sm:p-12 text-center flex flex-col justify-center min-h-[240px]">
                    <span className="font-mono text-lg font-extrabold text-sky-300 block mb-3">
                      Choice A
                    </span>
                    <p className="font-display text-3xl sm:text-4xl font-extrabold text-white text-balance">
                      {roundData.wouldYouRather.optionA}
                    </p>
                  </div>

                  <div className="bg-orange-600/20 border-2 border-orange-400/50 rounded-3xl p-10 sm:p-12 text-center flex flex-col justify-center min-h-[240px]">
                    <span className="font-mono text-lg font-extrabold text-orange-300 block mb-3">
                      Choice B
                    </span>
                    <p className="font-display text-3xl sm:text-4xl font-extrabold text-white text-balance">
                      {roundData.wouldYouRather.optionB}
                    </p>
                  </div>
                </div>

                <div className="bg-[#140E29] border border-white/10 rounded-2xl p-6 text-center">
                  {roundData.stage === 'writing' ? (
                    <p className="font-display text-xl sm:text-2xl font-bold text-amber-300">
                      Write A or B secretly on your paper!
                    </p>
                  ) : (
                    <p className="font-display text-2xl font-extrabold text-emerald-300">
                      Pens Down! Hold up your papers on 3... 2... 1! Match the room majority for +1
                      point!
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* 4. MOST LIKELY TO (NON-CLICKABLE TV DISPLAY) */}
            {selectedGameId === 'most_likely_to' && (
              <div className="space-y-6">
                <div className="bg-[#150F2B] border border-pink-400/35 rounded-3xl p-10 sm:p-16 text-center">
                  <p className="text-base font-semibold text-pink-300 mb-4">
                    Group Vote on Paper
                  </p>
                  <h2 className="font-display text-3xl sm:text-5xl font-extrabold text-white text-balance leading-tight">
                    {roundData.mostLikelyPrompt}
                  </h2>
                </div>

                <div className="bg-[#140E29] border border-white/10 rounded-2xl p-6 text-center">
                  {roundData.stage === 'writing' ? (
                    <p className="font-display text-xl sm:text-2xl font-bold text-amber-300">
                      Write one friend or family member’s name on your paper!
                    </p>
                  ) : (
                    <p className="font-display text-2xl font-extrabold text-emerald-300">
                      Pens Down! Hold up your papers together — anyone who picked the room’s winner
                      scores +1 point!
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* 5. CHARADES (100% HANDS-FREE TIMED PEEK SEQUENCE) */}
            {selectedGameId === 'charades' && roundData.charades && (
              <div className="bg-[#150F2B] border border-amber-400/35 rounded-3xl p-10 sm:p-16 text-center space-y-6">
                <p className="text-base font-semibold text-amber-300">
                  Category: {roundData.charades.category}
                </p>

                {roundData.stage === 'actor_prep' && (
                  <div className="space-y-5 py-6">
                    <EyeOff className="w-16 h-16 text-amber-300 mx-auto" />
                    <h2 className="font-display text-4xl sm:text-6xl font-extrabold text-white text-balance">
                      Everyone Close Your Eyes Except {roundData.actorPlayerAvatar}{' '}
                      {roundData.actorPlayerName}!
                    </h2>
                    <p className="font-mono text-2xl font-bold text-amber-300 tabular-nums">
                      Secret word appears in {timerRemaining}s...
                    </p>
                  </div>
                )}

                {roundData.stage === 'actor_peek' && (
                  <div className="space-y-5 py-6 bg-[#0B0718] border-2 border-amber-400 rounded-3xl p-8">
                    <p className="text-sm font-semibold text-amber-300 flex items-center justify-center gap-2">
                      <Eye className="w-5 h-5" />
                      Only {roundData.actorPlayerName} look at the TV!
                    </p>
                    <h2 className="font-display text-4xl sm:text-6xl font-extrabold text-white text-balance">
                      {roundData.charades.word}
                    </h2>
                    <p className="font-mono text-lg font-bold text-slate-300 tabular-nums">
                      Hiding automatically in {timerRemaining}s...
                    </p>
                  </div>
                )}

                {roundData.stage === 'writing' && (
                  <div className="space-y-5 py-6">
                    <h2 className="font-display text-4xl sm:text-6xl font-extrabold text-white">
                      {roundData.actorPlayerAvatar} {roundData.actorPlayerName} Is Acting!
                    </h2>
                    <p className="text-xl sm:text-2xl text-slate-200 max-w-2xl mx-auto">
                      Open your eyes! Watch silently and write your guess on paper (or shout it out)
                      before time runs out!
                    </p>
                  </div>
                )}

                {roundData.stage === 'reveal' && (
                  <div className="space-y-4 py-6">
                    <p className="text-sm font-semibold text-emerald-300">
                      Time’s Up! Secret Prompt Revealed
                    </p>
                    <h2 className="font-display text-4xl sm:text-6xl font-extrabold text-emerald-300 text-balance">
                      “{roundData.charades.word}”
                    </h2>
                    <p className="text-lg text-slate-200">
                      If someone guessed it, give +1 point to both {roundData.actorPlayerName} and
                      the guesser on your papers!
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* 6. WORD BATTLE (NON-CLICKABLE TV DISPLAY) */}
            {selectedGameId === 'word_battle' && (
              <div className="space-y-6">
                <div className="bg-[#150F2B] border border-cyan-400/35 rounded-3xl p-10 sm:p-14 text-center space-y-6">
                  <p className="text-base font-semibold text-cyan-300">
                    Write Matching Words on Your Paper Before Time Runs Out!
                  </p>
                  <h2 className="font-display text-3xl sm:text-5xl font-extrabold text-white text-balance">
                    Category: {roundData.wordCategory}
                  </h2>
                  <div className="inline-flex flex-col items-center bg-[#0E091E] border-2 border-cyan-400/50 rounded-3xl px-12 py-5">
                    <span className="text-xs font-semibold text-cyan-300 mb-1">
                      Starting Letter
                    </span>
                    <span className="font-mono text-7xl font-extrabold text-white">
                      {roundData.targetLetter}
                    </span>
                  </div>
                </div>

                <div className="bg-[#140E29] border border-white/10 rounded-2xl p-6 text-center">
                  {roundData.stage === 'writing' ? (
                    <p className="font-display text-xl sm:text-2xl font-bold text-amber-300">
                      Write as many “{roundData.wordCategory}” starting with “
                      {roundData.targetLetter}” on your paper!
                    </p>
                  ) : (
                    <p className="font-display text-2xl font-extrabold text-emerald-300">
                      Pens Down! Read your lists out loud: +2 pts for every unique word · +1 pt for
                      shared words!
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* FINAL SCREEN */}
        {phase === 'final' && (
          <div className="max-w-3xl mx-auto w-full text-center space-y-8 bg-[#140E29] border border-white/10 rounded-3xl p-10 sm:p-14 animate-settle">
            <div className="w-20 h-20 rounded-3xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center mx-auto">
              <Trophy className="w-10 h-10 text-amber-300" />
            </div>
            <div>
              <p className="text-sm font-semibold text-amber-300 mb-2">
                {currentGameMeta.title} · {totalRounds} Rounds Complete
              </p>
              <h1 className="font-display text-4xl sm:text-5xl font-extrabold text-white mb-3">
                Tally Your Papers!
              </h1>
              <p className="text-lg text-slate-300 max-w-xl mx-auto leading-relaxed">
                Add up all the points on everyone’s paper to crown tonight’s PartyPlay champion!
              </p>
            </div>

            <div className="flex flex-wrap justify-center gap-4 pt-2">
              <button
                type="button"
                onClick={() => launchGame(selectedGameId)}
                className="inline-flex items-center gap-2 px-8 py-4 bg-violet-600 hover:bg-violet-500 text-white font-semibold rounded-2xl cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-5 h-5" />
                Play Again
              </button>
              <button
                type="button"
                onClick={() => setPhase('setup')}
                className="inline-flex items-center gap-2 px-8 py-4 bg-white/5 hover:bg-white/10 border border-white/15 text-white font-semibold rounded-2xl cursor-pointer whitespace-nowrap"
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
