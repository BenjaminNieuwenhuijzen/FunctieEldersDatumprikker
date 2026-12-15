import { cuisineFamily, type Family } from './cuisines';

/**
 * Gestileerde "foto": een bord met een motief per keukenfamilie en de beginletter van de naam.
 * Geen stockfoto's (rechten) en geen Google-foto's (vereist betaalde API).
 */
const ART: Record<Family, { bg: string; ink: string; motif: (c: string) => React.ReactNode }> = {
  asian: {
    bg: '#fbd3dc',
    ink: '#b4315a',
    motif: (c) => (
      <>
        <path d="M30 62 h60 a30 22 0 0 1 -60 0z" fill={c} opacity=".9" />
        <path d="M72 24 L52 60 M82 26 L58 61" stroke={c} strokeWidth="3" strokeLinecap="round" />
      </>
    ),
  },
  italian: {
    bg: '#fce8a2',
    ink: '#b8650a',
    motif: (c) => (
      <>
        <path d="M60 22 L90 78 Q60 90 30 78 Z" fill={c} opacity=".9" />
        <circle cx="58" cy="55" r="5" fill="#d93a1e" opacity=".85" />
        <circle cx="70" cy="68" r="4" fill="#d93a1e" opacity=".85" />
        <circle cx="50" cy="70" r="4" fill="#d93a1e" opacity=".85" />
      </>
    ),
  },
  shared: {
    bg: '#cfeeee',
    ink: '#12727a',
    motif: (c) => (
      <>
        <circle cx="42" cy="48" r="14" fill="none" stroke={c} strokeWidth="4" />
        <circle cx="78" cy="48" r="14" fill="none" stroke={c} strokeWidth="4" />
        <circle cx="60" cy="76" r="14" fill="none" stroke={c} strokeWidth="4" />
      </>
    ),
  },
  grill: {
    bg: '#ffe3d8',
    ink: '#d93a1e',
    motif: (c) => (
      <path
        d="M60 20 C74 40 86 50 80 70 A20 20 0 0 1 40 70 C36 56 46 50 50 38 C54 50 60 52 60 20Z"
        fill={c}
        opacity=".9"
      />
    ),
  },
  green: {
    bg: '#cdefd6',
    ink: '#177a43',
    motif: (c) => (
      <>
        <path d="M30 80 C30 40 70 24 92 26 C92 56 72 82 30 80Z" fill={c} opacity=".9" />
        <path d="M34 78 L80 34" stroke="#ffffff" strokeWidth="3" opacity=".8" />
      </>
    ),
  },
  world: {
    bg: '#e2dcff',
    ink: '#5a45c2',
    motif: (c) => (
      <>
        <circle cx="60" cy="54" r="30" fill="none" stroke={c} strokeWidth="4" />
        <path
          d="M30 54 h60 M60 24 c-16 18 -16 42 0 60 c16 -18 16 -42 0 -60"
          fill="none"
          stroke={c}
          strokeWidth="3"
        />
      </>
    ),
  },
  european: {
    bg: '#d9e6ff',
    ink: '#2c56b0',
    motif: (c) => (
      <>
        <path
          d="M44 22 v26 a6 6 0 0 0 12 0 v-26 M50 48 v40"
          stroke={c}
          strokeWidth="4"
          fill="none"
          strokeLinecap="round"
        />
        <path
          d="M74 22 c-10 10 -10 30 0 34 v32"
          stroke={c}
          strokeWidth="4"
          fill="none"
          strokeLinecap="round"
        />
      </>
    ),
  },
  quick: {
    bg: '#efe7d6',
    ink: '#6b6250',
    motif: (c) => <circle cx="60" cy="54" r="24" fill={c} opacity=".7" />,
  },
};

export function CuisineArt({ name, cuisine }: { name: string; cuisine?: string }) {
  const a = ART[cuisineFamily(cuisine)];
  const letter =
    name
      .replace(/^[^A-Za-zÀ-ÿ0-9]+/, '')
      .charAt(0)
      .toUpperCase() || '·';
  return (
    <svg
      viewBox="0 0 120 120"
      className="h-28 w-28 shrink-0 rounded-2xl sm:h-32 sm:w-32"
      aria-hidden="true"
      focusable="false"
    >
      <rect width="120" height="120" fill={a.bg} />
      <circle cx="60" cy="56" r="44" fill="#ffffff" opacity=".65" />
      {a.motif(a.ink)}
      <text
        x="104"
        y="108"
        textAnchor="end"
        fontFamily="Fredoka Variable, sans-serif"
        fontWeight="700"
        fontSize="30"
        fill={a.ink}
      >
        {letter}
      </text>
    </svg>
  );
}
