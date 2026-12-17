export type AppRoute = 'home' | 'tv' | 'activate' | 'guide' | 'admin';

interface HeaderProps {
  currentRoute: AppRoute;
  onNavigate: (route: AppRoute, sectionId?: string) => void;
  hasLicense: boolean;
}

export function Header({ currentRoute, onNavigate, hasLicense }: HeaderProps) {
  return (
    <header className="sticky top-0 z-40 w-full bg-[#0B0718]/90 backdrop-blur-md border-b border-white/10">
      <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between gap-8">
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="font-display text-2xl font-extrabold tracking-tight text-white hover:text-violet-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          PartyPlay
        </button>

        {/* Zone 2: 4 concise single-line nav links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-300"
        >
          <button
            type="button"
            onClick={() => onNavigate('home', 'games')}
            className="hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Games
          </button>
          <button
            type="button"
            onClick={() => onNavigate('home', 'how-to-play')}
            className="hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            How to Play
          </button>
          <button
            type="button"
            onClick={() => onNavigate('activate')}
            className={`hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              currentRoute === 'activate' ? 'text-white underline' : ''
            }`}
          >
            Activate Code
          </button>
          <button
            type="button"
            onClick={() => onNavigate('guide')}
            className={`hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              currentRoute === 'guide' ? 'text-white underline' : ''
            }`}
          >
            Setup Guide
          </button>
        </nav>

        {/* Zone 3: Single primary action button */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('tv')}
            className="px-5 py-2.5 text-sm font-semibold text-white bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-500 hover:to-fuchsia-500 rounded-xl shadow-lg shadow-violet-600/20 transition-all active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer"
          >
            {hasLicense ? 'Open TV Mode' : 'Start TV Mode'}
          </button>
        </div>
      </div>
    </header>
  );
}
