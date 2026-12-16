import { useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { capFirst, formatDateParts } from '../../lib/format';
import { addMonths, todayIso, type YearMonth } from './calendar';
import { CalendarSticker, Rays, Sparkle } from '../../components/doodles';
import { MonthCalendar } from './MonthCalendar';
import { prikkerApi } from './prikkerApi';
import { prikkerStore } from './storage';
import { QUICK_LIMITS } from './types';

export function NewPrikker() {
  const navigate = useNavigate();
  const today = useMemo(() => todayIso(), []);
  const [title, setTitle] = useState('');
  const [location, setLocation] = useState('');
  const [description, setDescription] = useState('');
  /** Gekozen datum → starttijd ('' = geen tijd). */
  const [times, setTimes] = useState<Record<string, string>>({});
  const [allTime, setAllTime] = useState('');
  const [ym, setYm] = useState<YearMonth>(() => ({
    year: Number(today.slice(0, 4)),
    month: Number(today.slice(5, 7)) - 1,
  }));
  const [errors, setErrors] = useState<{ title?: string; dates?: string }>({});
  const [failure, setFailure] = useState('');
  const [sending, setSending] = useState(false);
  const [mine] = useState(() => prikkerStore.list());

  const dates = useMemo(() => Object.keys(times).sort(), [times]);
  const selected = useMemo(() => new Set(dates), [dates]);
  const isFirstMonth =
    ym.year === Number(today.slice(0, 4)) && ym.month === Number(today.slice(5, 7)) - 1;

  function toggle(date: string) {
    setErrors((e) => ({ ...e, dates: undefined }));
    setTimes((t) => {
      const next = { ...t };
      if (date in next) delete next[date];
      else if (Object.keys(next).length < QUICK_LIMITS.options) next[date] = allTime;
      return next;
    });
  }

  function applyTimeToAll(time: string) {
    setAllTime(time);
    setTimes((t) => Object.fromEntries(Object.keys(t).map((d) => [d, time])));
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    const found = {
      title: title.trim() ? undefined : 'Geef je prikker een titel.',
      dates: dates.length ? undefined : 'Kies minstens één datum in de kalender.',
    };
    setErrors(found);
    setFailure('');
    if (found.title || found.dates) {
      document.getElementById(found.title ? 'np-title' : 'np-dates')?.focus();
      return;
    }
    setSending(true);
    try {
      const created = await prikkerApi.create({
        title: title.trim(),
        location: location.trim() || undefined,
        description: description.trim() || undefined,
        options: dates.map((date) => ({ date, time: times[date] || undefined })),
      });
      prikkerStore.patch(created.slug, { title: title.trim(), adminToken: created.adminToken });
      void navigate(`/p/${created.slug}`, { state: { justCreated: true } });
    } catch (err) {
      setFailure(err instanceof Error ? err.message : 'Aanmaken is mislukt.');
      setSending(false);
    }
  }

  return (
    <main id="main" className="mx-auto max-w-4xl px-5">
      <section className="reveal relative pb-10 pt-10 sm:pt-16">
        <div className="pointer-events-none absolute right-0 top-8 hidden select-none sm:block">
          <CalendarSticker className="wiggle h-32 w-32 lg:h-36 lg:w-36" />
          <Sparkle className="absolute -left-8 top-0 h-7 w-7" />
          <Sparkle className="absolute -bottom-4 right-2 h-5 w-5" />
        </div>
        <p className="eyebrow">Datumprikker · zonder inloggen</p>
        <h1 className="font-display mt-4 text-5xl font-extrabold tracking-tight sm:text-7xl">
          Prik een{' '}
          <span className="relative inline-block text-coral">
            datum.
            <Rays className="absolute -right-9 -top-3 h-9 w-9 sm:-right-14 sm:-top-5 sm:h-14 sm:w-14" />
          </span>
        </h1>
        <p className="mt-5 max-w-xl text-lg text-muted">
          Kies een paar datums, deel de link en zie in één oogopslag wie wanneer kan. Niemand hoeft
          een account te maken.
        </p>
      </section>

      <form onSubmit={submit} noValidate className="grid gap-12">
        <fieldset className="grid gap-5">
          <legend className="h-section mb-5">
            <span className="text-coral">1.</span> Waar gaat het om?
          </legend>
          <div>
            <label htmlFor="np-title" className="mb-1 block font-bold">
              Titel
            </label>
            <input
              id="np-title"
              className="field"
              value={title}
              maxLength={QUICK_LIMITS.title}
              placeholder="Bijvoorbeeld: Teamuitje voorjaar"
              aria-invalid={!!errors.title}
              aria-describedby={errors.title ? 'np-title-err' : undefined}
              onChange={(e) => {
                setTitle(e.target.value);
                setErrors((x) => ({ ...x, title: undefined }));
              }}
            />
            {errors.title && (
              <p id="np-title-err" className="error-text mt-1">
                {errors.title}
              </p>
            )}
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label htmlFor="np-location" className="mb-1 block font-bold">
                Locatie <span className="font-normal text-muted">(optioneel)</span>
              </label>
              <input
                id="np-location"
                className="field"
                value={location}
                maxLength={QUICK_LIMITS.location}
                placeholder="Waar spreken jullie af?"
                onChange={(e) => setLocation(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="np-description" className="mb-1 block font-bold">
                Toelichting <span className="font-normal text-muted">(optioneel)</span>
              </label>
              <input
                id="np-description"
                className="field"
                value={description}
                maxLength={QUICK_LIMITS.description}
                placeholder="Iets wat iedereen moet weten"
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
          </div>
        </fieldset>

        <fieldset>
          <legend className="h-section">
            <span className="text-coral">2.</span> Welke datums?
          </legend>
          <p className="mt-2 text-muted">
            Tik op alle dagen die zouden kunnen. Nog een keer tikken haalt een dag weg.
          </p>

          <div
            id="np-dates"
            tabIndex={-1}
            className="mt-6 rounded-3xl border border-line bg-card shadow-card p-4 sm:p-6"
            aria-describedby={errors.dates ? 'np-dates-err' : undefined}
          >
            <div className="mb-4 flex items-center justify-between gap-3">
              <button
                type="button"
                className="btn px-4"
                disabled={isFirstMonth}
                onClick={() => setYm((m) => addMonths(m, -1))}
              >
                <span aria-hidden="true">←</span>
                <span className="sr-only sm:not-sr-only">Vorige</span>
              </button>
              <p className="text-sm text-muted" role="status">
                {dates.length === 0
                  ? 'Nog geen datums gekozen'
                  : `${dates.length} ${dates.length === 1 ? 'datum' : 'datums'} gekozen`}
              </p>
              <button
                type="button"
                className="btn px-4"
                onClick={() => setYm((m) => addMonths(m, 1))}
              >
                <span className="sr-only sm:not-sr-only">Volgende</span>
                <span aria-hidden="true">→</span>
              </button>
            </div>
            <div className="grid gap-8 md:grid-cols-2">
              <MonthCalendar
                ym={ym}
                selected={selected}
                min={today}
                today={today}
                onToggle={toggle}
              />
              <MonthCalendar
                ym={addMonths(ym, 1)}
                selected={selected}
                min={today}
                today={today}
                onToggle={toggle}
                className="hidden md:block"
              />
            </div>
          </div>
          {errors.dates && (
            <p id="np-dates-err" className="error-text mt-2">
              {errors.dates}
            </p>
          )}

          {dates.length > 0 && (
            <div className="mt-6">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <h3 className="text-xl">Gekozen datums</h3>
                <label className="flex items-center gap-3 text-sm text-muted">
                  Zelfde starttijd voor alles
                  <input
                    type="time"
                    className="field w-36"
                    value={allTime}
                    onChange={(e) => applyTimeToAll(e.target.value)}
                  />
                </label>
              </div>
              <ul className="mt-3 grid gap-2">
                {dates.map((date) => {
                  const long = capFirst(formatDateParts(date).long);
                  return (
                    <li
                      key={date}
                      className="flex items-center gap-3 rounded-2xl border border-line bg-card shadow-card py-2 pl-4 pr-2"
                    >
                      <span className="flex-1">
                        <span className="sm:hidden">{capFirst(formatDateParts(date).short)}</span>
                        <span className="hidden sm:inline">{long}</span>
                      </span>
                      <input
                        type="time"
                        className="field w-36"
                        aria-label={`Starttijd ${long} (optioneel)`}
                        value={times[date]}
                        onChange={(e) => setTimes((t) => ({ ...t, [date]: e.target.value }))}
                      />
                      <button
                        type="button"
                        className="btn size-11 px-0"
                        aria-label={`${long} weghalen`}
                        onClick={() => toggle(date)}
                      >
                        <span aria-hidden="true">×</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
              <p className="mt-2 text-sm text-muted">
                Een starttijd is optioneel; laat hem leeg voor de hele dag.
              </p>
            </div>
          )}
        </fieldset>

        <div>
          {failure && (
            <p className="error-text mb-3" role="alert">
              {failure}
            </p>
          )}
          <button className="btn btn-primary px-8 text-lg" disabled={sending}>
            {sending ? 'Aanmaken…' : 'Maak prikker en krijg de link'}
          </button>
          <p className="mt-4 max-w-xl text-sm text-muted">
            Iedereen met de link ziet de namen en antwoorden. Deel hem dus alleen met de groep.
            Beheren (sluiten, datum kiezen, verwijderen) kan op dit apparaat.
          </p>
        </div>
      </form>

      {mine.length > 0 && (
        <section aria-labelledby="mine-h" className="mt-20">
          <p className="eyebrow">Op dit apparaat</p>
          <h2 id="mine-h" className="h-section mt-2">
            Mijn prikkers
          </h2>
          <ul className="mt-6 grid gap-2">
            {mine.map((p) => (
              <li key={p.slug}>
                <Link
                  to={`/p/${p.slug}`}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-card shadow-card px-5 py-4 hover:border-navy"
                >
                  <span className="font-semibold">{p.title || 'Prikker'}</span>
                  <span className="chip shrink-0">{p.adminToken ? 'Organisator' : 'Ingevuld'}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
