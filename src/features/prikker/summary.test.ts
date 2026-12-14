import { describe, expect, it } from 'vitest';
import { bestOptionIds, summarize } from './summary';
import type { QuickResponse } from './types';

const options = [
  { id: 'a', localDate: '2027-01-10' },
  { id: 'b', localDate: '2027-01-11' },
  { id: 'c', localDate: '2027-01-12' },
];
const r = (name: string, answers: QuickResponse['answers']): QuickResponse => ({
  id: name,
  name,
  answers,
});

describe('summarize', () => {
  it('groepeert namen per antwoord en houdt overgeslagen datums apart', () => {
    const [a, b] = summarize({
      options,
      responses: [r('Anna', { a: 'yes', b: 'maybe' }), r('Bram', { a: 'no' })],
    });
    expect(a).toMatchObject({ yes: ['Anna'], maybe: [], no: ['Bram'], unanswered: [] });
    expect(b).toMatchObject({ yes: [], maybe: ['Anna'], no: [], unanswered: ['Bram'] });
  });
});

describe('bestOptionIds', () => {
  it('kiest de datum met de meeste ja', () => {
    const s = summarize({
      options,
      responses: [r('A', { a: 'yes', b: 'yes' }), r('B', { a: 'no', b: 'yes' })],
    });
    expect([...bestOptionIds(s)]).toEqual(['b']);
  });

  it('gebruikt misschien als beslisser bij gelijke stand', () => {
    const s = summarize({
      options,
      responses: [r('A', { a: 'yes', b: 'yes' }), r('B', { a: 'no', b: 'maybe' })],
    });
    expect([...bestOptionIds(s)]).toEqual(['b']);
  });

  it('laat echte gelijke standen allemaal staan', () => {
    const s = summarize({ options, responses: [r('A', { a: 'yes', c: 'yes' })] });
    expect([...bestOptionIds(s)]).toEqual(['a', 'c']);
  });

  it('heeft geen beste optie zonder een enkele ja', () => {
    expect(bestOptionIds(summarize({ options, responses: [] })).size).toBe(0);
    expect(
      bestOptionIds(summarize({ options, responses: [r('A', { a: 'maybe', b: 'no' })] })).size,
    ).toBe(0);
  });
});
