import type { Answer } from '../../lib/types';
import { capFirst, formatDateParts } from '../../lib/format';
import { bestOptionIds, summarize, type OptionSummary } from './summary';
import type { QuickPoll } from './types';

const MARK: Record<Answer | 'none', { icon: string; label: string; cls: string }> = {
  yes: { icon: '✓', label: 'Ja', cls: 'text-yes-ink' },
  maybe: { icon: '?', label: 'Misschien', cls: 'text-maybe-ink' },
  no: { icon: '✗', label: 'Nee', cls: 'text-no-ink' },
  none: { icon: '–', label: 'Niet ingevuld', cls: 'text-muted' },
};

const GROUPS = [
  { key: 'yes', bar: 'bg-yes' },
  { key: 'maybe', bar: 'bg-maybe' },
  { key: 'no', bar: 'bg-no' },
] as const;

function DateCard({
  s,
  total,
  best,
  chosen,
  onChoose,
  busy,
}: {
  s: OptionSummary;
  total: number;
  best: boolean;
  chosen: boolean;
  onChoose?: () => void;
  busy: boolean;
}) {
  const p = formatDateParts(s.option.localDate);
  return (
    <li
      className={`flex flex-col rounded-2xl border bg-card shadow-card p-4 sm:p-5 ${
        chosen ? 'border-coral' : best ? 'border-yes' : 'border-line'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <h3 className="flex items-baseline gap-3 font-body text-base font-normal tracking-normal">
          <span className="font-display text-4xl font-extrabold">{p.day}</span>
          <span>
            {capFirst(p.weekday)}{' '}
            <span className="text-muted">
              {p.month}
              {s.option.startTime ? ` · ${s.option.startTime}` : ''}
            </span>
          </span>
        </h3>
        {chosen ? (
          <span className="chip shrink-0 whitespace-nowrap border-coral text-coral-deep">
            Gekozen
          </span>
        ) : (
          best && (
            <span className="chip shrink-0 whitespace-nowrap border-yes text-yes-ink">
              Beste optie
            </span>
          )
        )}
      </div>

      {total > 0 && (
        <div className="mt-4 flex h-3 overflow-hidden rounded-full bg-wash" aria-hidden="true">
          {GROUPS.map((g) => (
            <div
              key={g.key}
              className={g.bar}
              style={{ width: `${(s[g.key].length / total) * 100}%` }}
            />
          ))}
        </div>
      )}

      <dl className="mt-3 grid gap-1 text-sm">
        {GROUPS.map((g) => (
          <div key={g.key} className="flex gap-2">
            <dt className={`w-28 shrink-0 font-semibold ${MARK[g.key].cls}`}>
              <span aria-hidden="true">{MARK[g.key].icon}</span> {MARK[g.key].label}{' '}
              <span className="tabular-nums">{s[g.key].length}</span>
            </dt>
            <dd className="text-muted">{s[g.key].join(', ') || '–'}</dd>
          </div>
        ))}
      </dl>

      {onChoose && !chosen && (
        <button
          type="button"
          className="btn mt-4 min-h-9 self-start px-4 text-sm"
          disabled={busy}
          onClick={onChoose}
        >
          Kies deze datum
        </button>
      )}
    </li>
  );
}

/** Uitslag per datum + wie wat heeft ingevuld (tabel vanaf md, lijst op mobiel). */
export function Overview({
  poll,
  myResponseId,
  busy,
  onChoose,
  onRemoveResponse,
}: {
  poll: QuickPoll;
  myResponseId?: string;
  busy: boolean;
  /** Alleen voor de organisator. */
  onChoose?: (optionId: string) => void;
  onRemoveResponse?: (responseId: string, name: string) => void;
}) {
  const summaries = summarize(poll);
  const best = poll.chosenOptionId ? new Set<string>() : bestOptionIds(summaries);
  const total = poll.responses.length;

  const removeButton = (id: string, name: string) =>
    onRemoveResponse && (
      <button
        type="button"
        className="btn min-h-9 px-3 text-sm"
        disabled={busy}
        onClick={() => onRemoveResponse(id, name)}
      >
        Verwijder<span className="sr-only"> reactie van {name}</span>
      </button>
    );

  return (
    <div className="grid gap-10">
      <ul className="grid gap-4 md:grid-cols-2">
        {summaries.map((s) => (
          <DateCard
            key={s.option.id}
            s={s}
            total={total}
            best={best.has(s.option.id)}
            chosen={poll.chosenOptionId === s.option.id}
            busy={busy}
            onChoose={onChoose && (() => onChoose(s.option.id))}
          />
        ))}
      </ul>

      {total > 0 && (
        <div>
          <h3 className="text-2xl">
            Reacties <span className="text-muted">({total})</span>
          </h3>

          {/* Mobiel: lijst met namen en opmerkingen. */}
          <ul className="mt-4 grid gap-2 md:hidden">
            {poll.responses.map((r) => (
              <li
                key={r.id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-card shadow-card px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="font-semibold">
                    {r.name}
                    {r.id === myResponseId && <span className="chip ml-2">jij</span>}
                  </p>
                  {r.comment && <p className="text-sm text-muted">{r.comment}</p>}
                </div>
                {removeButton(r.id, r.name)}
              </li>
            ))}
          </ul>

          {/* Vanaf md: het vertrouwde raster van namen × datums. */}
          <div className="mt-4 hidden overflow-x-auto rounded-2xl border border-line bg-card shadow-card md:block">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="bg-wash text-left">
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Naam
                  </th>
                  {poll.options.map((o) => (
                    <th
                      key={o.id}
                      scope="col"
                      className={`px-3 py-3 text-center font-semibold ${
                        poll.chosenOptionId === o.id
                          ? 'text-coral-deep'
                          : best.has(o.id)
                            ? 'text-yes-ink'
                            : ''
                      }`}
                    >
                      {formatDateParts(o.localDate).short}
                      {o.startTime && (
                        <span className="block font-normal text-muted">{o.startTime}</span>
                      )}
                    </th>
                  ))}
                  {onRemoveResponse && (
                    <th scope="col" className="sr-only">
                      Beheer
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {poll.responses.map((r) => (
                  <tr key={r.id} className="border-t border-line">
                    <th scope="row" className="px-4 py-3 text-left font-semibold">
                      {r.name}
                      {r.id === myResponseId && <span className="chip ml-2 font-normal">jij</span>}
                      {r.comment && (
                        <span className="block font-normal text-muted">{r.comment}</span>
                      )}
                    </th>
                    {poll.options.map((o) => {
                      const m = MARK[r.answers[o.id] ?? 'none'];
                      return (
                        <td
                          key={o.id}
                          className={`px-3 py-3 text-center text-lg font-bold ${m.cls}`}
                        >
                          <span aria-hidden="true">{m.icon}</span>
                          <span className="sr-only">{m.label}</span>
                        </td>
                      );
                    })}
                    {onRemoveResponse && (
                      <td className="px-3 py-2 text-right">{removeButton(r.id, r.name)}</td>
                    )}
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-line bg-wash">
                  <th scope="row" className="px-4 py-3 text-left font-semibold">
                    Kunnen
                  </th>
                  {summaries.map((s) => (
                    <td key={s.option.id} className="px-3 py-3 text-center tabular-nums">
                      <span className="font-bold text-yes-ink">
                        {s.yes.length}
                        <span className="sr-only"> ja</span>
                      </span>
                      {s.maybe.length > 0 && (
                        <span className="text-maybe-ink">
                          {' '}
                          +{s.maybe.length}
                          <span aria-hidden="true">?</span>
                          <span className="sr-only"> misschien</span>
                        </span>
                      )}
                    </td>
                  ))}
                  {onRemoveResponse && <td />}
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
