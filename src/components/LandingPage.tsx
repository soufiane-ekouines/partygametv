import { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Gamepad2,
  KeyRound,
  Mail,
  Play,
  ShieldCheck,
  Tv,
  Users,
} from 'lucide-react';
import { GAME_CATALOG, type GameCatalogItem, type GameId, type PublicLicenseInfo } from '../types/partyplay';
import type { AppRoute } from './Header';
import { MostLikelyArtwork } from './MostLikelyArtwork';

interface LandingPageProps {
  onNavigate: (route: AppRoute, sectionId?: string) => void;
  onQuickTvGame: (gameId: GameId) => void;
  license: PublicLicenseInfo | null;
}

const CATEGORIES = ['All', 'Quiz', 'Social', 'Action', 'Word'] as const;

const FAQS = [
  {
    q: 'Do players need smartphones, apps, or accounts to play?',
    a: 'No! Everyone simply watches the TV together and writes their answers on paper—no phones, no clicking, no downloads, and no accounts needed.',
  },
  {
    q: 'How do I receive my activation code after purchasing on Etsy?',
    a: 'Once your Etsy order completes, you receive a digital PDF containing your unique PartyPlay license key (for example, PPLAY-XXXX-XXXX-XXXX). Enter that code on the Activate Code page.',
  },
  {
    q: 'What is the difference between Personal, Family, and Lifetime licenses?',
    a: 'Personal licenses activate 1 TV or computer, Family licenses allow up to 3 installations across households, and Lifetime licenses never expire under your purchased terms.',
  },
  {
    q: 'What happens if I clear my browser cache or switch computers?',
    a: 'Every activation issues a personal Recovery Code. Visit the Activate page, switch to the Recover tab, and enter your license key plus recovery code to restore your existing device slot.',
  },
  {
    q: 'How many people can play at the same time?',
    a: 'TV Mode supports 2 to 20 players in the same room—ideal for family dinners, birthdays, holidays, and game nights.',
  },
];

export function LandingPage({
  onNavigate,
  onQuickTvGame,
  license,
}: LandingPageProps) {
  const [selectedCategory, setSelectedCategory] = useState<(typeof CATEGORIES)[number]>('All');
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);
  const [selectedGameModal, setSelectedGameModal] = useState<GameCatalogItem | null>(null);
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const filteredGames =
    selectedCategory === 'All'
      ? GAME_CATALOG
      : GAME_CATALOG.filter((g) => g.category === selectedCategory);

  return (
    <div className="min-h-screen bg-[#0B0718] text-slate-50">
      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-white/10">
        <div className="max-w-7xl mx-auto px-6 py-16 lg:py-24 grid lg:grid-cols-12 gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <p className="text-sm font-medium text-violet-300 mb-4 tracking-wide">
              Watch &amp; Write TV Mode · Pen &amp; Paper · Zero Clicking
            </p>
            <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.75rem] font-extrabold leading-[1.08] tracking-tight text-white text-balance mb-6">
              Turn Your Living Room Into Game Night!
            </h1>
            <p className="text-lg text-slate-300 leading-relaxed max-w-xl mb-8">
              Laugh, compete and create unforgettable memories. Pick a game on your Smart TV, grab
              pen and paper, and watch the live show run automatically—no phones and no clicking
              needed.
            </p>

            <div className="flex flex-wrap items-center gap-4 mb-8">
              <button
                type="button"
                onClick={() => onNavigate('tv')}
                className="inline-flex items-center justify-center gap-2.5 px-7 py-4 bg-gradient-to-r from-violet-600 via-fuchsia-600 to-orange-500 hover:brightness-110 text-white font-semibold rounded-2xl shadow-xl shadow-violet-700/30 transition-all active:scale-[0.98] whitespace-nowrap cursor-pointer"
              >
                <Play className="w-5 h-5 fill-current" />
                Start TV Mode
              </button>

              <button
                type="button"
                onClick={() => onNavigate('activate')}
                className="inline-flex items-center justify-center gap-2 px-6 py-4 bg-[#16102E] hover:bg-[#1E163D] border border-white/15 text-slate-100 font-semibold rounded-2xl transition-colors whitespace-nowrap cursor-pointer"
              >
                <KeyRound className="w-4 h-4 text-amber-400" />
                Enter Activation Code
              </button>
            </div>

            {license && (
              <div className="text-sm text-emerald-300 flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>
                  Active {license.licenseType} License ({license.code}) · {license.usedInstallations}/
                  {license.maxInstallations} devices used
                </span>
              </div>
            )}
          </div>

          <div className="lg:col-span-6 flex">
            <div className="relative w-full min-h-[300px] lg:min-h-[420px] rounded-3xl overflow-hidden border border-white/10 bg-[#150F2B] shadow-2xl">
              {!heroImgFailed ? (
                <img
                  src="/src/assets/images/hero_party_living_room_1797527005102.jpg"
                  alt="Friends and family laughing together on a living room couch playing PartyPlay on a Smart TV"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-violet-900/60 via-[#150F2B] to-orange-900/40 flex flex-col items-center justify-center p-8 text-center">
                  <Tv className="w-16 h-16 text-violet-300 mb-4" />
                  <p className="font-display text-2xl font-bold text-white">
                    One Big Screen TV Console
                  </p>
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-[#0B0718]/85 via-[#0B0718]/20 to-transparent pointer-events-none" />
              <div className="absolute bottom-6 left-6 right-6 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-medium text-amber-300 mb-1">
                    Instant TV Console
                  </p>
                  <p className="font-display text-xl font-bold text-white">
                    Six Original Party Games Included
                  </p>
                </div>
                <span className="font-mono text-sm font-bold text-white bg-[#0B0718]/80 border border-white/15 px-4 py-2 rounded-xl tabular-nums">
                  NO PHONES NEEDED
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Games Library */}
      <section id="games" className="max-w-7xl mx-auto px-6 py-20">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
          <div>
            <p className="text-sm font-medium text-amber-400 mb-2">
              Game Library
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-white text-balance">
              Six Playable Games Built for Every Crowd
            </h2>
          </div>

          <div
            role="tablist"
            aria-label="Filter games by category"
            className="inline-flex items-center gap-1 p-1.5 bg-[#150F2B] border border-white/10 rounded-xl self-start"
          >
            {CATEGORIES.map((category) => (
              <button
                key={category}
                type="button"
                role="tab"
                aria-selected={selectedCategory === category}
                onClick={() => setSelectedCategory(category)}
                className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedCategory === category
                    ? 'bg-violet-600 text-white shadow-sm'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {category}
              </button>
            ))}
          </div>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-7">
          {filteredGames.map((game) => (
            <article
              key={game.id}
              className="group bg-[#140E29] border border-white/10 rounded-3xl overflow-hidden flex flex-col transition-transform duration-200 hover:-translate-y-1"
            >
              <div className="aspect-[4/3] w-full overflow-hidden bg-[#1D153B] relative">
                {game.imagePath ? (
                  <img
                    src={game.imagePath}
                    alt={`${game.title} game illustration`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                ) : (
                  <MostLikelyArtwork />
                )}
              </div>

              <div className="p-6 flex flex-col flex-1">
                <div className="flex items-center gap-2 text-xs text-slate-400 mb-2">
                  <span>{game.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>{game.playersLabel}</span>
                  <span aria-hidden="true">·</span>
                  <span>{game.durationLabel}</span>
                </div>

                <h3 className="font-display text-2xl font-bold text-white mb-2">
                  {game.title}
                </h3>

                <p className="text-sm text-slate-300 leading-relaxed mb-6 flex-1">
                  {game.description}
                </p>

                <div className="flex items-center gap-3 pt-4 border-t border-white/10">
                  <button
                    type="button"
                    onClick={() => onQuickTvGame(game.id)}
                    className="flex-1 px-4 py-2.5 bg-violet-600 hover:bg-violet-500 text-white text-sm font-semibold rounded-xl transition-colors whitespace-nowrap cursor-pointer"
                  >
                    Play on TV
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedGameModal(game)}
                    className="px-4 py-2.5 bg-white/5 hover:bg-white/10 text-slate-200 text-sm font-semibold rounded-xl transition-colors whitespace-nowrap cursor-pointer"
                  >
                    Rules
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* How to Play Section */}
      <section id="how-to-play" className="border-y border-white/10 bg-[#100B22]">
        <div className="max-w-7xl mx-auto px-6 py-20">
          <div className="max-w-2xl mb-12">
            <p className="text-sm font-medium text-sky-400 mb-2">
              Three-Step Setup
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-white text-balance">
              From Etsy Download to Living Room Laughs in Under a Minute
            </h2>
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            <div className="bg-[#16102E] border border-white/10 rounded-3xl p-8">
              <div className="w-12 h-12 rounded-2xl bg-violet-600/20 border border-violet-400/30 flex items-center justify-center mb-6">
                <Tv className="w-6 h-6 text-violet-300" />
              </div>
              <h3 className="font-display text-xl font-bold text-white mb-3">
                01. Open on Your TV or Laptop
              </h3>
              <p className="text-sm text-slate-300 leading-relaxed">
                Launch TV Mode directly on your Smart TV browser or laptop connected via HDMI—no
                external devices or phones required.
              </p>
            </div>

            <div className="bg-[#16102E] border border-white/10 rounded-3xl p-8">
              <div className="w-12 h-12 rounded-2xl bg-sky-500/20 border border-sky-400/30 flex items-center justify-center mb-6">
                <Users className="w-6 h-6 text-sky-300" />
              </div>
              <h3 className="font-display text-xl font-bold text-white mb-3">
                02. Grab Pen &amp; Paper
              </h3>
              <p className="text-sm text-slate-300 leading-relaxed">
                Hand everyone a sheet of paper and a pen. Players just watch the TV screen and
                write their answers—no phones, apps, or screen clicking needed.
              </p>
            </div>

            <div className="bg-[#16102E] border border-white/10 rounded-3xl p-8">
              <div className="w-12 h-12 rounded-2xl bg-orange-500/20 border border-orange-400/30 flex items-center justify-center mb-6">
                <Gamepad2 className="w-6 h-6 text-orange-300" />
              </div>
              <h3 className="font-display text-xl font-bold text-white mb-3">
                03. Watch &amp; Score Live
              </h3>
              <p className="text-sm text-slate-300 leading-relaxed">
                Countdowns, answer reveals, fun facts, and round transitions play automatically on
                your TV so everyone stays on the couch.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Etsy License Tiers Overview */}
      <section className="max-w-7xl mx-auto px-6 py-20">
        <div className="max-w-2xl mb-12">
          <p className="text-sm font-medium text-pink-400 mb-2">
            Digital Edition Licensing
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-bold text-white text-balance">
            Built for Etsy Digital Buyers
          </h2>
          <p className="text-slate-300 mt-3">
            Every Etsy purchase includes an individual activation code. Choose the tier included
            with your order.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-6">
          <div className="bg-[#140E29] border border-white/10 rounded-3xl p-8 flex flex-col">
            <p className="text-sm font-semibold text-sky-300 mb-2">Personal Edition</p>
            <h3 className="font-display text-2xl font-bold text-white mb-3">
              1 Active Installation
            </h3>
            <p className="text-sm text-slate-300 leading-relaxed flex-1 mb-6">
              Ideal for a single household Smart TV or living room laptop. Includes all six games
              and recovery code protection.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('activate')}
              className="w-full py-3 bg-white/5 hover:bg-white/10 border border-white/10 text-white text-sm font-semibold rounded-xl transition-colors cursor-pointer"
            >
              Activate Personal Key
            </button>
          </div>

          <div className="bg-[#191136] border border-violet-500/40 rounded-3xl p-8 flex flex-col">
            <p className="text-sm font-semibold text-amber-300 mb-2">Family Edition</p>
            <h3 className="font-display text-2xl font-bold text-white mb-3">
              Up to 3 Installations
            </h3>
            <p className="text-sm text-slate-300 leading-relaxed flex-1 mb-6">
              Share across your home TV, travel laptop, and relatives’ houses during holidays and
              birthdays.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('activate')}
              className="w-full py-3 bg-violet-600 hover:bg-violet-500 text-white text-sm font-semibold rounded-xl transition-colors cursor-pointer"
            >
              Activate Family Key
            </button>
          </div>

          <div className="bg-[#140E29] border border-white/10 rounded-3xl p-8 flex flex-col">
            <p className="text-sm font-semibold text-pink-300 mb-2">Lifetime Edition</p>
            <h3 className="font-display text-2xl font-bold text-white mb-3">
              No Expiration
            </h3>
            <p className="text-sm text-slate-300 leading-relaxed flex-1 mb-6">
              Permanent game night access with zero expiration date, subject to your purchased
              license terms.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('activate')}
              className="w-full py-3 bg-white/5 hover:bg-white/10 border border-white/10 text-white text-sm font-semibold rounded-xl transition-colors cursor-pointer"
            >
              Activate Lifetime Key
            </button>
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section id="faq" className="border-t border-white/10 bg-[#100B22]">
        <div className="max-w-4xl mx-auto px-6 py-20">
          <div className="mb-10">
            <p className="text-sm font-medium text-violet-300 mb-2">Questions & Support</p>
            <h2 className="font-display text-3xl font-bold text-white">
              Frequently Asked Questions
            </h2>
          </div>

          <div className="divide-y divide-white/10 border border-white/10 rounded-3xl bg-[#150F2B] overflow-hidden">
            {FAQS.map((item, idx) => {
              const isOpen = openFaqIndex === idx;
              return (
                <div key={item.q}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                    className="w-full px-6 py-5 text-left flex items-center justify-between gap-4 hover:bg-white/[0.03] transition-colors cursor-pointer"
                  >
                    <span className="font-semibold text-white">{item.q}</span>
                    {isOpen ? (
                      <ChevronUp className="w-5 h-5 text-violet-300 shrink-0" />
                    ) : (
                      <ChevronDown className="w-5 h-5 text-slate-400 shrink-0" />
                    )}
                  </button>
                  {isOpen && (
                    <div className="px-6 pb-6 text-sm text-slate-300 leading-relaxed">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Quiet Commercial Footer */}
      <footer className="border-t border-white/10 bg-[#080512]">
        <div className="max-w-7xl mx-auto px-6 py-12 flex flex-col md:flex-row items-start md:items-center justify-between gap-8">
          <div>
            <p className="font-display text-xl font-bold text-white mb-1">PartyPlay</p>
            <p className="text-sm text-slate-400">
              Living room TV party game console for families and friends.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-sm text-slate-300">
            <button
              type="button"
              onClick={() => onNavigate('tv')}
              className="hover:text-white transition-colors cursor-pointer"
            >
              TV Mode
            </button>
            <button
              type="button"
              onClick={() => onNavigate('activate')}
              className="hover:text-white transition-colors cursor-pointer"
            >
              Activate License
            </button>
            <button
              type="button"
              onClick={() => onNavigate('guide')}
              className="hover:text-white transition-colors cursor-pointer"
            >
              Setup & Support
            </button>
            <a
              href="mailto:support@partyplay.studio"
              className="inline-flex items-center gap-1.5 hover:text-white transition-colors"
            >
              <Mail className="w-4 h-4" />
              support@partyplay.studio
            </a>
            <button
              type="button"
              onClick={() => onNavigate('admin')}
              className="text-slate-500 hover:text-slate-300 transition-colors cursor-pointer"
            >
              Admin
            </button>
          </div>
        </div>
      </footer>

      {/* Game Rules Modal */}
      {selectedGameModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="game-modal-title"
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="max-w-lg w-full bg-[#150F2B] border border-white/15 rounded-3xl p-8 animate-settle">
            <div className="flex items-center justify-between gap-4 mb-4">
              <div>
                <p className="text-xs text-slate-400 mb-1">
                  {selectedGameModal.category} · {selectedGameModal.playersLabel}
                </p>
                <h3 id="game-modal-title" className="font-display text-2xl font-bold text-white">
                  {selectedGameModal.title}
                </h3>
              </div>
              <Gamepad2 className="w-7 h-7 text-violet-400 shrink-0" />
            </div>

            <p className="text-sm text-slate-300 leading-relaxed mb-6">
              {selectedGameModal.description}
            </p>

            <h4 className="text-sm font-semibold text-white mb-3">How to Play</h4>
            <ol className="space-y-2.5 text-sm text-slate-300 mb-8">
              {selectedGameModal.howToPlay.map((step, i) => (
                <li key={step} className="flex gap-3">
                  <span className="font-mono text-violet-300 font-bold">{i + 1}.</span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>

            <div className="flex flex-wrap items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setSelectedGameModal(null)}
                className="px-4 py-2.5 bg-white/5 hover:bg-white/10 text-slate-200 text-sm font-semibold rounded-xl transition-colors cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  const id = selectedGameModal.id;
                  setSelectedGameModal(null);
                  onQuickTvGame(id);
                }}
                className="px-5 py-2.5 bg-violet-600 hover:bg-violet-500 text-white text-sm font-semibold rounded-xl transition-colors cursor-pointer"
              >
                Play on TV
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
