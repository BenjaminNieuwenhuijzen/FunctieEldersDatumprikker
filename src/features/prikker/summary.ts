import type { DateOption } from '../../lib/types';
import type { QuickPoll } from './types';

export interface OptionSummary {
  option: DateOption;
  /** Namen per antwoord, in volgorde van reageren. */
  yes: string[];
  maybe: string[];
  no: string[];
  /** Wel gereageerd, maar deze datum overgeslagen. */
  unanswered: string[];
}

export function summarize(poll: Pick<QuickPoll, 'options' | 'responses'>): OptionSummary[] {
  return poll.options.map((option) => {
    const s: OptionSummary = { option, yes: [], maybe: [], no: [], unanswered: [] };
    for (const r of poll.responses) s[r.answers[option.id] ?? 'unanswered'].push(r.name);
    return s;
  });
}

/**
 * De beste optie(s): meeste "ja", bij gelijke stand meeste "misschien". Echte gelijke standen
 * blijven allemaal staan; zonder een enkele "ja" is er geen beste optie.
 */
export function bestOptionIds(summaries: OptionSummary[]): Set<string> {
  const top = summaries.reduce<OptionSummary | null>(
    (best, s) =>
      !best ||
      s.yes.length > best.yes.length ||
      (s.yes.length === best.yes.length && s.maybe.length > best.maybe.length)
        ? s
        : best,
    null,
  );
  if (!top || top.yes.length === 0) return new Set();
  return new Set(
    summaries
      .filter((s) => s.yes.length === top.yes.length && s.maybe.length === top.maybe.length)
      .map((s) => s.option.id),
  );
}
