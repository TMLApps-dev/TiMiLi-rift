import React from 'react';

interface TiMiLiRiftLogoProps {
  compact?: boolean;
  label?: string;
}

export const TiMiLiRiftLogo: React.FC<TiMiLiRiftLogoProps> = ({
  compact = false,
  label = 'TiMiLi Rift',
}) => {
  return (
    <div className="flex flex-col items-center select-none" aria-label={label}>
      <svg
        viewBox="0 0 440 156"
        className={compact ? 'w-56 h-auto' : 'w-72 sm:w-96 md:w-[420px] h-auto'}
        role="img"
        aria-label={label}
      >
        <defs>
          <linearGradient id="timiliHornGold" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FEF9C3" />
            <stop offset="45%" stopColor="#FACC15" />
            <stop offset="100%" stopColor="#D97706" />
          </linearGradient>
          <linearGradient id="timiliWordCyan" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="42%" stopColor="#BAE6FD" />
            <stop offset="82%" stopColor="#38BDF8" />
            <stop offset="100%" stopColor="#0284C7" />
          </linearGradient>
          <linearGradient id="timiliRiftGold" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#FEF08A" />
            <stop offset="55%" stopColor="#FACC15" />
            <stop offset="100%" stopColor="#EA580C" />
          </linearGradient>
          <filter id="timiliGlow" x="-15%" y="-15%" width="130%" height="130%">
            <feDropShadow dx="0" dy="0" stdDeviation="4" floodColor="#38BDF8" floodOpacity="0.45" />
          </filter>
        </defs>

        {/* Flanking cyan rift wings above crest */}
        <path
          d="M126 30 L186 20 L174 34 L190 42 Z"
          fill="#38BDF8"
          opacity="0.92"
        />
        <path
          d="M314 30 L254 20 L266 34 L250 42 Z"
          fill="#38BDF8"
          opacity="0.92"
        />

        {/* Central golden unicorn horn emblem */}
        <path
          d="M220 4 L235 44 L205 44 Z"
          fill="url(#timiliHornGold)"
          stroke="#09132B"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <path
          d="M213 31 L227 25 M210 38 L230 32"
          stroke="#92400E"
          strokeWidth="2.2"
          strokeLinecap="round"
        />

        {/* Primary Wordmark: TiMiLi (subtle magical glow + dark contrast plaque) */}
        <g filter="url(#timiliGlow)">
          <text
            x="220"
            y="102"
            textAnchor="middle"
            fontFamily="Avenir Next, Segoe UI, Trebuchet MS, system-ui, sans-serif"
            fontWeight="900"
            fontSize="60"
            letterSpacing="2"
            fill="#09132B"
            stroke="#09132B"
            strokeWidth="13"
            strokeLinejoin="round"
          >
            TiMiLi
          </text>
          <text
            x="220"
            y="102"
            textAnchor="middle"
            fontFamily="Avenir Next, Segoe UI, Trebuchet MS, system-ui, sans-serif"
            fontWeight="900"
            fontSize="60"
            letterSpacing="2"
            fill="url(#timiliWordCyan)"
          >
            TiMiLi
          </text>
        </g>

        {/* Subtitle / Extension: Rift framed by glowing accent dividers */}
        <line
          x1="120"
          y1="133"
          x2="174"
          y2="133"
          stroke="#38BDF8"
          strokeWidth="2.5"
          strokeLinecap="round"
          opacity="0.85"
        />
        <line
          x1="266"
          y1="133"
          x2="320"
          y2="133"
          stroke="#38BDF8"
          strokeWidth="2.5"
          strokeLinecap="round"
          opacity="0.85"
        />

        <text
          x="220"
          y="142"
          textAnchor="middle"
          fontFamily="Avenir Next, Segoe UI, Trebuchet MS, system-ui, sans-serif"
          fontWeight="900"
          fontSize="30"
          letterSpacing="5"
          fill="#09132B"
          stroke="#09132B"
          strokeWidth="9"
          strokeLinejoin="round"
        >
          Rift
        </text>
        <text
          x="220"
          y="142"
          textAnchor="middle"
          fontFamily="Avenir Next, Segoe UI, Trebuchet MS, system-ui, sans-serif"
          fontWeight="900"
          fontSize="30"
          letterSpacing="5"
          fill="url(#timiliRiftGold)"
        >
          Rift
        </text>
      </svg>
    </div>
  );
};
