/**
 * Krabbels uit het ontwerp "Zonnig papier": puur decoratie, dus altijd aria-hidden.
 * Kleuren via tokens; plaatsing en grootte via className.
 */

/** Vierpuntige fonkel. */
export function Sparkle({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" focusable="false">
      <path
        d="M12 1 C13 8 16 11 23 12 C16 13 13 16 12 23 C11 16 8 13 1 12 C8 11 11 8 12 1Z"
        fill="var(--color-sun)"
      />
    </svg>
  );
}

/** Drie streepjes, zoals je naast een woord tekent dat je wilt laten opvallen. */
export function Rays({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true" focusable="false">
      <g stroke="var(--color-sun)" strokeWidth="4.5" strokeLinecap="round" fill="none">
        <path d="M6 30 L15 25" />
        <path d="M9 14 L17 17" />
        <path d="M22 4 L24 13" />
      </g>
    </svg>
  );
}

/** Dunne lijn met een lus, als een losse pennenstreek. */
export function Squiggle({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 220 90" className={className} aria-hidden="true" focusable="false">
      <path
        d="M4 70 C40 20 78 18 96 44 C108 62 92 78 80 64 C66 46 96 14 136 22 C170 28 196 44 216 78"
        fill="none"
        stroke="var(--color-navy)"
        strokeOpacity="0.28"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Kalenderblaadje als sticker. */
export function CalendarSticker({ className = '' }: { className?: string }) {
  const dots = [0, 1, 2, 3].flatMap((row) => [0, 1, 2, 3, 4].map((col) => ({ row, col })));
  return (
    <svg viewBox="0 0 96 96" className={className} aria-hidden="true" focusable="false">
      <g transform="rotate(8 48 48)">
        <rect
          x="12"
          y="20"
          width="72"
          height="64"
          rx="12"
          fill="var(--color-navy)"
          opacity="0.12"
          transform="translate(0 4)"
        />
        <rect
          x="12"
          y="18"
          width="72"
          height="64"
          rx="12"
          fill="var(--color-card)"
          stroke="var(--color-line)"
          strokeWidth="2"
        />
        <path d="M12 30a12 12 0 0 1 12-12h48a12 12 0 0 1 12 12v8H12Z" fill="var(--color-coral)" />
        <rect x="28" y="10" width="7" height="18" rx="3.5" fill="var(--color-navy)" />
        <rect x="61" y="10" width="7" height="18" rx="3.5" fill="var(--color-navy)" />
        {dots.map(({ row, col }) => {
          const picked = (row === 1 && col === 3) || (row === 2 && col === 1);
          return (
            <circle
              key={`${row}-${col}`}
              cx={24 + col * 12}
              cy={48 + row * 9}
              r={picked ? 4 : 2.6}
              fill={picked ? 'var(--color-coral)' : 'var(--color-line)'}
            />
          );
        })}
      </g>
    </svg>
  );
}
