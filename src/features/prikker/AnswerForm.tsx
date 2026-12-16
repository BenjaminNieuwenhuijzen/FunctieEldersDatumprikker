import { useState, type FormEvent } from 'react';
import type { Answer } from '../../lib/types';
import { capFirst, formatDateParts } from '../../lib/format';
import { QUICK_LIMITS, type QuickPoll, type QuickResponse } from './types';

export const ANSWERS: { value: Answer; label: string; icon: string; cls: string }[] = [
  { value: 'yes', label: 'Ja', icon: '✓', cls: 'answer-yes' },
  { value: 'maybe', label: 'Misschien', icon: '?', cls: 'answer-maybe' },
  { value: 'no', label: 'Nee', icon: '✗', cls: 'answer-no' },
];

export interface AnswerValues {
  name: string;
  answers: Record<string, Answer>;
  comment?: string;
}

/** Naam + ja/misschien/nee per datum. `mine` vult het formulier met het eigen eerdere antwoord. */
export function AnswerForm({
  poll,
  mine,
  defaultName,
  onSubmit,
  onRemove,
}: {
  poll: QuickPoll;
  mine?: QuickResponse;
  defaultName: string;
  onSubmit: (values: AnswerValues) => Promise<void>;
  onRemove?: () => Promise<void>;
}) {
  const [name, setName] = useState(mine?.name ?? defaultName);
  const [answers, setAnswers] = useState<Record<string, Answer>>(mine?.answers ?? {});
  const [comment, setComment] = useState(mine?.comment ?? '');
  const [errors, setErrors] = useState<{ name?: string; answers?: string }>({});
  const [failure, setFailure] = useState('');
  const [busy, setBusy] = useState(false);

  const answered = poll.options.filter((o) => answers[o.id]).length;

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setFailure('');
    try {
      await action();
    } catch (err) {
      setFailure(err instanceof Error ? err.message : 'Opslaan is mislukt.');
    } finally {
      setBusy(false);
    }
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    const found = {
      name: name.trim() ? undefined : 'Vul je naam in, zodat de anderen weten wie je bent.',
      answers: answered ? undefined : 'Geef bij minstens één datum aan of je kunt.',
    };
    setErrors(found);
    if (found.name) return document.getElementById('af-name')?.focus();
    if (found.answers) return;
    // Alleen antwoorden op datums die (nog) bij de prikker horen.
    const valid = Object.fromEntries(
      poll.options.flatMap((o) => (answers[o.id] ? [[o.id, answers[o.id]!]] : [])),
    );
    void run(() =>
      onSubmit({ name: name.trim(), answers: valid, comment: comment.trim() || undefined }),
    );
  }

  return (
    <form onSubmit={submit} noValidate className="grid gap-6">
      <div className="max-w-sm">
        <label htmlFor="af-name" className="mb-1 block font-bold">
          Je naam
        </label>
        <input
          id="af-name"
          className="field"
          value={name}
          maxLength={QUICK_LIMITS.name}
          autoComplete="given-name"
          placeholder="Voornaam"
          aria-invalid={!!errors.name}
          aria-describedby={errors.name ? 'af-name-err' : undefined}
          onChange={(e) => {
            setName(e.target.value);
            setErrors((x) => ({ ...x, name: undefined }));
          }}
        />
        {errors.name && (
          <p id="af-name-err" className="error-text mt-1">
            {errors.name}
          </p>
        )}
      </div>

      <fieldset>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <legend className="float-left text-lg font-semibold">Wanneer kun je?</legend>
          {poll.options.length > 2 && (
            <button
              type="button"
              className="btn min-h-9 px-4 text-sm"
              onClick={() => {
                setAnswers(Object.fromEntries(poll.options.map((o) => [o.id, 'yes' as const])));
                setErrors((x) => ({ ...x, answers: undefined }));
              }}
            >
              Ik kan op alle datums
            </button>
          )}
        </div>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          {poll.options.map((o) => {
            const p = formatDateParts(o.localDate);
            return (
              <div
                key={o.id}
                role="radiogroup"
                aria-label={`Beschikbaarheid ${p.long}${o.startTime ? `, ${o.startTime}` : ''}`}
                className="rounded-2xl border border-line bg-card shadow-card p-4"
              >
                <p className="mb-3 flex items-baseline gap-3">
                  <span className="font-display text-4xl font-extrabold">{p.day}</span>
                  <span>
                    {capFirst(p.weekday)}{' '}
                    <span className="text-muted">
                      {p.month}
                      {o.startTime ? ` · ${o.startTime}` : ''}
                    </span>
                  </span>
                </p>
                <div className="flex gap-1.5 text-[0.9375rem] sm:gap-2 sm:text-base">
                  {ANSWERS.map((a) => (
                    <label key={a.value} className={`answer ${a.cls}`}>
                      <input
                        type="radio"
                        name={`date-${o.id}`}
                        value={a.value}
                        checked={answers[o.id] === a.value}
                        onChange={() => {
                          setAnswers((s) => ({ ...s, [o.id]: a.value }));
                          setErrors((x) => ({ ...x, answers: undefined }));
                        }}
                      />
                      <span>
                        <span aria-hidden="true">{a.icon}</span> {a.label}
                      </span>
                    </label>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
        {errors.answers && (
          <p className="error-text mt-2" role="alert">
            {errors.answers}
          </p>
        )}
      </fieldset>

      <div className="max-w-xl">
        <label htmlFor="af-comment" className="mb-1 block font-bold">
          Opmerking <span className="font-normal text-muted">(optioneel)</span>
        </label>
        <input
          id="af-comment"
          className="field"
          value={comment}
          maxLength={QUICK_LIMITS.comment}
          placeholder="Bijvoorbeeld: ik kan pas vanaf 19:00"
          onChange={(e) => setComment(e.target.value)}
        />
      </div>

      <div>
        {failure && (
          <p className="error-text mb-3" role="alert">
            {failure}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <button className="btn btn-primary px-8" disabled={busy}>
            {busy ? 'Opslaan…' : mine ? 'Wijziging opslaan' : 'Opslaan'}
          </button>
          {mine && onRemove && (
            <button
              type="button"
              className="btn"
              disabled={busy}
              onClick={() => void run(onRemove)}
            >
              Mijn antwoord verwijderen
            </button>
          )}
        </div>
        <p className="mt-4 max-w-xl text-sm text-muted">
          Je naam en antwoorden zijn zichtbaar voor iedereen met de link. Aanpassen kan later op dit
          apparaat.
        </p>
      </div>
    </form>
  );
}
