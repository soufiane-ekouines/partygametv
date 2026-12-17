export type GameId =
  | 'trivia'
  | 'who_knows_who'
  | 'would_you_rather'
  | 'most_likely_to'
  | 'charades'
  | 'word_battle';

export type LicenseType = 'Personal' | 'Family' | 'Lifetime';
export type LicenseStatus = 'active' | 'revoked' | 'expired';

export interface InstallationRecord {
  deviceId: string;
  deviceLabel: string;
  recoveryCode: string;
  activatedAt: string;
  lastSeenAt: string;
}

export interface ActivationHistoryEvent {
  id: string;
  licenseId: string;
  code: string;
  action:
    | 'created'
    | 'activated'
    | 'recovered'
    | 'revoked'
    | 'reactivated'
    | 'deleted'
    | 'denied';
  detail: string;
  deviceId?: string;
  deviceLabel?: string;
  timestamp: string;
}

export interface PublicLicenseInfo {
  valid: boolean;
  code: string;
  licenseType: LicenseType;
  status: LicenseStatus;
  maxInstallations: number;
  usedInstallations: number;
  isDemo: boolean;
  expiresAt: string | null;
  activatedAt: string;
  deviceId: string;
  recoveryCode: string;
  activationToken: string;
}

export interface AdminLicenseRecord {
  id: string;
  code: string;
  licenseType: LicenseType;
  status: LicenseStatus;
  maxInstallations: number;
  usedInstallations: number;
  installations: Omit<InstallationRecord, 'recoveryCode'>[];
  isDemo: boolean;
  customerLabel: string;
  createdAt: string;
  expiresAt: string | null;
  updatedAt: string;
}

export interface PlayerInfo {
  id: string;
  nickname: string;
  avatar: string;
  color: string;
  score: number;
  connected: boolean;
  joinedAt: number;
}

export type RoomPhase =
  | 'lobby'
  | 'instructions'
  | 'playing'
  | 'round_results'
  | 'final_leaderboard';

export interface RoundBreakdownItem {
  playerId: string;
  nickname: string;
  avatar: string;
  pointsEarned: number;
  submissionLabel?: string;
  isWinner?: boolean;
  isValid?: boolean;
  isUnique?: boolean;
}

export interface VoteResultBar {
  id: string;
  label: string;
  count: number;
  percentage: number;
  voterNames: string[];
  isWinner?: boolean;
}

export interface GameRoundResults {
  headline: string;
  subheadline?: string;
  correctOptionIndex?: number;
  correctAnswerText?: string;
  funFact?: string;
  voteBars?: VoteResultBar[];
  playerBreakdowns: RoundBreakdownItem[];
}

export interface GameStateSnapshot {
  gameId: GameId;
  round: number;
  totalRounds: number;
  timerRemaining: number;
  timerTotal: number;
  paused: boolean;
  submittedPlayerIds: string[];
  // Trivia & Who Knows Who
  category?: string;
  question?: string;
  options?: string[];
  // Who Knows Who target
  targetPlayerId?: string;
  targetPlayerName?: string;
  // Would You Rather
  optionA?: string;
  optionB?: string;
  // Most Likely To
  prompt?: string;
  // Charades
  actorPlayerId?: string;
  actorPlayerName?: string;
  charadesGuessedByName?: string | null;
  // Word Battle
  wordCategory?: string;
  targetLetter?: string;
  // Results
  roundResults?: GameRoundResults | null;
}

export interface RoomPublicState {
  pin: string;
  hostConnected: boolean;
  phase: RoomPhase;
  players: PlayerInfo[];
  selectedGameId: GameId | null;
  configuredRounds: number;
  gameState: GameStateSnapshot | null;
  createdAt: number;
  notification?: {
    id: string;
    text: string;
  } | null;
}

export interface GameCatalogItem {
  id: GameId;
  title: string;
  tagline: string;
  description: string;
  playersLabel: string;
  durationLabel: string;
  category: 'Quiz' | 'Social' | 'Action' | 'Word';
  accentColor: string;
  imagePath?: string;
  howToPlay: string[];
}

export const AVATAR_OPTIONS = [
  { id: 'fox', emoji: '🦊', label: 'Fox', color: '#F97316' },
  { id: 'octopus', emoji: '🐙', label: 'Octopus', color: '#EC4899' },
  { id: 'astronaut', emoji: '🧑‍🚀', label: 'Astronaut', color: '#3B82F6' },
  { id: 'dino', emoji: '🦖', label: 'Dino', color: '#10B981' },
  { id: 'crown', emoji: '👑', label: 'Royal', color: '#F59E0B' },
  { id: 'ghost', emoji: '👻', label: 'Phantom', color: '#8B5CF6' },
  { id: 'cat', emoji: '🐱', label: 'Cool Cat', color: '#06B6D4' },
  { id: 'rocket', emoji: '🚀', label: 'Rocket', color: '#EF4444' },
  { id: 'panda', emoji: '🐼', label: 'Panda', color: '#6366F1' },
  { id: 'unicorn', emoji: '🦄', label: 'Unicorn', color: '#D946EF' },
  { id: 'owl', emoji: '🦉', label: 'Night Owl', color: '#14B8A6' },
  { id: 'lion', emoji: '🦁', label: 'Lion', color: '#EAB308' },
] as const;

export const GAME_CATALOG: GameCatalogItem[] = [
  {
    id: 'trivia',
    title: 'Trivia Battle',
    tagline: 'Fast-paced quiz showdown for pen & paper',
    description:
      'Compete across pop culture, science, movies, and wild world facts. Watch the TV screen, write your answer on paper, and score points when the answer reveals.',
    playersLabel: '2–20 players',
    durationLabel: '8–12 min',
    category: 'Quiz',
    accentColor: '#8B5CF6',
    imagePath: '/src/assets/images/game_trivia_battle_1797527004921.jpg',
    howToPlay: [
      'A multiple-choice question (A, B, C, D) appears on the TV screen.',
      'Everyone writes their chosen letter on paper before the countdown ends.',
      'The TV reveals the correct answer and fun fact automatically—score +1 point on your paper for each right answer.',
    ],
  },
  {
    id: 'who_knows_who',
    title: 'Who Knows Who Best?',
    tagline: 'Predict your friends and family on paper',
    description:
      'One player takes the hot seat each round. Everyone else watches the TV prompt and writes down which option they think the spotlight player picked.',
    playersLabel: '2–20 players',
    durationLabel: '10–15 min',
    category: 'Social',
    accentColor: '#3B82F6',
    imagePath: '/src/assets/images/game_who_knows_who_1797527005894.jpg',
    howToPlay: [
      'One spotlight player is announced on the TV screen.',
      'The spotlight player writes their real answer (A–D) on paper while everyone else writes their prediction.',
      'When time runs out, the spotlight player reads their paper aloud—matching friends score +1 point.',
    ],
  },
  {
    id: 'would_you_rather',
    title: 'Would You Rather?',
    tagline: 'Impossible dilemmas and instant crowd reveals',
    description:
      'Tackle wild, funny, and agonizing choices. Write A or B secretly on paper, then hold up your papers together when the TV countdown ends.',
    playersLabel: '2–20 players',
    durationLabel: '8–10 min',
    category: 'Social',
    accentColor: '#F97316',
    imagePath: '/src/assets/images/game_would_you_rather_1797527007168.jpg',
    howToPlay: [
      'Two wild choices (A and B) appear side by side on the TV.',
      'Write A or B secretly on your paper before the timer hits zero.',
      'Everyone holds up their paper together—players in the majority score +1 point on their paper.',
    ],
  },
  {
    id: 'most_likely_to',
    title: 'Most Likely To',
    tagline: 'Crown the group legends and hilarious culprits',
    description:
      'Read the funny prompt on the TV and write down which friend or family member fits best, then reveal papers at the same time.',
    playersLabel: '2–20 players',
    durationLabel: '8–12 min',
    category: 'Social',
    accentColor: '#EC4899',
    howToPlay: [
      'A cheeky "Who is most likely to..." prompt lights up the TV.',
      'Write one person’s name secretly on your paper before time expires.',
      'Show your papers together—anyone who picked the room’s top choice scores +1 point.',
    ],
  },
  {
    id: 'charades',
    title: 'Charades',
    tagline: 'Hands-free secret actor reveal and living room chaos',
    description:
      'Everyone closes their eyes while the TV flashes the secret prompt for the actor, then opens them for a live countdown while the actor performs silently.',
    playersLabel: '2–20 players',
    durationLabel: '10–15 min',
    category: 'Action',
    accentColor: '#F59E0B',
    imagePath: '/src/assets/images/game_charades_stage_1797527007800.jpg',
    howToPlay: [
      'The TV gives everyone 5 seconds to look away, then briefly shows the secret prompt to the actor.',
      'The prompt hides automatically and the acting timer begins—act it out without speaking.',
      'Other players write their guess on paper or shout it out before the TV reveals the answer.',
    ],
  },
  {
    id: 'word_battle',
    title: 'Word Battle',
    tagline: 'Beat the clock with pen, paper, and a starting letter',
    description:
      'Think fast! Given a category and a random starting letter on the TV, write matching words on your paper before the buzzer. Unique words earn double.',
    playersLabel: '2–20 players',
    durationLabel: '8–12 min',
    category: 'Word',
    accentColor: '#06B6D4',
    imagePath: '/src/assets/images/game_word_battle_1797527006994.jpg',
    howToPlay: [
      'A category and a single starting letter appear in huge type on the TV.',
      'Write as many matching words starting with that letter on your paper before time expires.',
      'Read answers aloud when time ends: +2 points per unique word, +1 point per shared word.',
    ],
  },
];
