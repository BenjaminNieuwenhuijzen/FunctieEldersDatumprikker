import { describe, expect, it } from 'vitest';
import { addMonths, isoDate, monthGrid, monthLabel, todayIso } from './calendar';

describe('monthGrid', () => {
  it('begint de week op maandag', () => {
    // 1 december 2026 is een dinsdag.
    const weeks = monthGrid({ year: 2026, month: 11 });
    expect(weeks[0]).toEqual([
      null,
      '2026-12-01',
      '2026-12-02',
      '2026-12-03',
      '2026-12-04',
      '2026-12-05',
      '2026-12-06',
    ]);
    expect(weeks.at(-1)).toEqual([
      '2026-12-28',
      '2026-12-29',
      '2026-12-30',
      '2026-12-31',
      null,
      null,
      null,
    ]);
    expect(weeks.every((w) => w.length === 7)).toBe(true);
  });

  it('kent schrikkeljaren', () => {
    const days = (ym: { year: number; month: number }) => monthGrid(ym).flat().filter(Boolean);
    expect(days({ year: 2028, month: 1 })).toHaveLength(29);
    expect(days({ year: 2027, month: 1 })).toHaveLength(28);
  });

  it('heeft geen lege eerste week als de maand op maandag begint', () => {
    // 1 februari 2027 is een maandag.
    expect(monthGrid({ year: 2027, month: 1 })[0]![0]).toBe('2027-02-01');
  });
});

describe('addMonths', () => {
  it('rolt over de jaargrens, vooruit en terug', () => {
    expect(addMonths({ year: 2026, month: 11 }, 1)).toEqual({ year: 2027, month: 0 });
    expect(addMonths({ year: 2027, month: 0 }, -1)).toEqual({ year: 2026, month: 11 });
    expect(addMonths({ year: 2026, month: 5 }, 14)).toEqual({ year: 2027, month: 7 });
  });
});

describe('datums', () => {
  it('formatteert met voorloopnullen', () => {
    expect(isoDate(2027, 0, 5)).toBe('2027-01-05');
    expect(todayIso(new Date(2026, 11, 14, 23, 59))).toBe('2026-12-14');
  });

  it('benoemt de maand in het Nederlands', () => {
    expect(monthLabel({ year: 2026, month: 11 })).toBe('december 2026');
  });
});
