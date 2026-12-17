export function MostLikelyArtwork() {
  return (
    <div className="relative w-full h-full bg-gradient-to-br from-[#1C123B] via-[#2B124C] to-[#110B29] flex items-center justify-center overflow-hidden p-6">
      <svg
        viewBox="0 0 320 240"
        className="w-full h-full max-w-[260px]"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="mlCrown" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#F59E0B" />
            <stop offset="100%" stopColor="#EC4899" />
          </linearGradient>
          <linearGradient id="mlCard" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#3B82F6" stopOpacity="0.25" />
            <stop offset="100%" stopColor="#EC4899" stopOpacity="0.3" />
          </linearGradient>
        </defs>
        <rect
          x="24"
          y="36"
          width="272"
          height="168"
          rx="20"
          fill="url(#mlCard)"
          stroke="rgba(255,255,255,0.14)"
          strokeWidth="1.5"
        />
        <path
          d="M112 108 L126 68 L160 92 L194 68 L208 108 Z"
          fill="url(#mlCrown)"
        />
        <circle cx="126" cy="62" r="5" fill="#FDE68A" />
        <circle cx="160" cy="54" r="6" fill="#FDE68A" />
        <circle cx="194" cy="62" r="5" fill="#FDE68A" />
        <circle cx="90" cy="154" r="18" fill="#8B5CF6" opacity="0.85" />
        <circle cx="160" cy="148" r="24" fill="#EC4899" />
        <circle cx="230" cy="154" r="18" fill="#3B82F6" opacity="0.85" />
        <rect x="74" y="180" width="32" height="6" rx="3" fill="rgba(255,255,255,0.4)" />
        <rect x="136" y="180" width="48" height="6" rx="3" fill="#FDE68A" />
        <rect x="214" y="180" width="32" height="6" rx="3" fill="rgba(255,255,255,0.4)" />
      </svg>
    </div>
  );
}
