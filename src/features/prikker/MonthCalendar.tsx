import { monthGrid, monthLabel, WEEKDAYS, type YearMonth } from './calendar';
import { capFirst, formatDateParts } from '../../lib/format';

/** Eén maand als rooster van aan/uit-knoppen. Dagen vóór `min` zijn uitgeschakeld. */
export function MonthCalendar({
  ym,
  selected,
  min,
  today,
  onToggle,
  className = '',
}: {
  ym: YearMonth;
  selected: ReadonlySet<string>;
  min: string;
  today: string;
  onToggle: (date: string) => void;
  className?: string;
}) {
  const label = capFirst(monthLabel(ym));
  return (
    <div className={className} role="group" aria-label={label}>
      <p className="font-display text-xl font-bold" aria-hidden="true">
        {label}
      </p>
      <div className="mt-3 grid grid-cols-7 gap-1 text-center">
        {WEEKDAYS.map((d) => (
          <span
            key={d.short}
            className="pb-1 text-xs font-extrabold uppercase tracking-wider text-yes-ink"
          >
            <span aria-hidden="true">{d.short}</span>
            <span className="sr-only">{d.long}</span>
          </span>
        ))}
        {monthGrid(ym)
          .flat()
          .map((date, i) =>
            date ? (
              <button
                key={date}
                type="button"
                className="cal-day"
                disabled={date < min}
                aria-pressed={selected.has(date)}
                aria-label={capFirst(formatDateParts(date).long)}
                data-today={date === today || undefined}
                onClick={() => onToggle(date)}
              >
                {Number(date.slice(8))}
              </button>
            ) : (
              <span key={`blank-${i}`} aria-hidden="true" />
            ),
          )}
      </div>
    </div>
  );
}
