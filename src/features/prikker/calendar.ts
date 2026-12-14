/** Kalenderhulpjes voor de datumkiezer. Maanden zijn 0–11, datums 'YYYY-MM-DD' zonder tijdzone. */

export interface YearMonth {
  year: number;
  month: number;
}

const pad = (n: number) => String(n).padStart(2, '0');

export const isoDate = (year: number, month: number, day: number) =>
  `${year}-${pad(month + 1)}-${pad(day)}`;

/** De kalenderdatum van vandaag op het apparaat van de gebruiker. */
export function todayIso(now = new Date()): string {
  return isoDate(now.getFullYear(), now.getMonth(), now.getDate());
}

export function addMonths({ year, month }: YearMonth, n: number): YearMonth {
  const total = year * 12 + month + n;
  return { year: Math.floor(total / 12), month: ((total % 12) + 12) % 12 };
}

/** Weken van maandag t/m zondag; `null` is een dag buiten de maand. */
export function monthGrid({ year, month }: YearMonth): (string | null)[][] {
  const lead = (new Date(Date.UTC(year, month, 1)).getUTCDay() + 6) % 7;
  const days = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const cells: (string | null)[] = [
    ...Array.from({ length: lead }, () => null),
    ...Array.from({ length: days }, (_, i) => isoDate(year, month, i + 1)),
  ];
  while (cells.length % 7) cells.push(null);
  const weeks: (string | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

export function monthLabel({ year, month }: YearMonth): string {
  return new Intl.DateTimeFormat('nl-NL', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(year, month, 1)));
}

export const WEEKDAYS = [
  { short: 'ma', long: 'maandag' },
  { short: 'di', long: 'dinsdag' },
  { short: 'wo', long: 'woensdag' },
  { short: 'do', long: 'donderdag' },
  { short: 'vr', long: 'vrijdag' },
  { short: 'za', long: 'zaterdag' },
  { short: 'zo', long: 'zondag' },
] as const;
