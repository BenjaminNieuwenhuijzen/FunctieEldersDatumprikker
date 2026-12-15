import { Link } from 'react-router-dom';
import { api } from '../../lib/supabaseApi';
import { describeDate } from '../../lib/format';
import { EmptyState, RouteLine, VenueCard } from '../../components/ui';
import { CalendarSticker, Rays, Sparkle, Squiggle } from '../../components/doodles';
import { ErrorNote, Loading, useAsync } from '../../lib/useAsync';
import { Timeline } from '../history/Timeline';

export function Home() {
  const state = useAsync(async () => {
    const [event, venues, visits] = await Promise.all([
      api.getActiveEvent(),
      api.listVenues(),
      api.listVisits(),
    ]);
    return { event, venues, visits };
  }, []);

  return (
    <main id="main" className="mx-auto max-w-6xl px-5">
      <section className="reveal relative pb-16 pt-10 sm:pt-20">
        <div className="pointer-events-none absolute right-2 top-10 hidden select-none md:block lg:right-10 lg:top-16">
          <Squiggle className="absolute -left-60 top-24 w-64" />
          <CalendarSticker className="wiggle relative h-44 w-44" />
          <Sparkle className="absolute -left-12 -top-2 h-9 w-9" />
          <Sparkle className="absolute -bottom-6 right-0 h-6 w-6" />
        </div>
        <p className="eyebrow">Collega's en oud-collega's · regio Utrecht</p>
        <h1 className="h-display mt-5">
          Functie
          <br />
          <span className="relative inline-block text-coral">
            Elders.
            <Rays className="absolute -right-11 top-0 h-10 w-10 sm:-right-24 sm:top-3 sm:h-20 sm:w-20" />
          </span>
        </h1>
        <p className="mt-6 max-w-xl text-xl text-muted">
          De beste plannen ontstaan buiten kantoor.
        </p>
        <RouteLine className="mt-10 w-full max-w-2xl" />
      </section>

      <section aria-labelledby="prikker-h" className="pb-20">
        <div className="flex flex-col gap-6 rounded-3xl border border-line bg-card shadow-card p-6 sm:flex-row sm:items-center sm:justify-between sm:p-10">
          <div>
            <p className="eyebrow">Zelf iets plannen</p>
            <h2 id="prikker-h" className="mt-2 text-3xl">
              Prik een datum met een groep
            </h2>
            <p className="mt-3 max-w-xl text-muted">
              Kies datums, deel de link en zie wie wanneer kan. Zonder inloggen.
            </p>
          </div>
          <Link to="/prikker" className="btn btn-primary shrink-0">
            Nieuwe prikker
          </Link>
        </div>
      </section>

      {state.status === 'loading' && <Loading />}
      {state.status === 'error' && <ErrorNote message={state.message} />}
      {state.status === 'ready' && (
        <>
          <section aria-labelledby="next-h" className="pb-20">
            <p className="eyebrow">Volgende bijeenkomst</p>
            <h2 id="next-h" className="h-section mt-2">
              Het volgende etentje
            </h2>
            <div className="mt-8">
              {state.data.event ? (
                <div className="rounded-3xl border border-line bg-card shadow-card p-6 sm:p-10">
                  <h3 className="text-3xl">{state.data.event.title}</h3>
                  {state.data.event.datesOpen ? (
                    <>
                      <p className="mt-3 text-muted">
                        Stap 2 van 2 · We gaan naar{' '}
                        <strong className="text-navy">
                          {state.data.event.decidedVenue?.name ?? 'het gekozen restaurant'}
                        </strong>
                        . Geef door wanneer je kunt.
                      </p>
                      <ul className="mt-4 flex flex-wrap gap-2">
                        {state.data.event.dateOptions.map((d) => (
                          <li key={d.id} className="chip">
                            {describeDate(d)}
                          </li>
                        ))}
                      </ul>
                    </>
                  ) : (
                    <p className="mt-3 text-muted">
                      Stap 1 van 2 · Eerst kiezen we samen het restaurant. Daarna gaat de
                      datumprikker open.
                    </p>
                  )}
                  <Link to={`/event/${state.data.event.slug}`} className="btn btn-primary mt-8">
                    {state.data.event.datesOpen ? 'Prik een datum' : 'Stem op een restaurant'}
                  </Link>
                </div>
              ) : (
                <EmptyState
                  title="Het volgende etentje wordt voorbereid"
                  action={
                    <Link to="/ontdek" className="btn">
                      Stel alvast een restaurant voor
                    </Link>
                  }
                >
                  Straks stem je hier eerst op het restaurant; daarna gaat de datumprikker open. Je
                  bevestigt alleen even je e-mailadres met een code; een wachtwoord of account is
                  niet nodig.
                </EmptyState>
              )}
            </div>
          </section>

          <section aria-labelledby="venues-h" className="pb-20">
            <p className="eyebrow">Kandidaten volgende etentje</p>
            <h2 id="venues-h" className="h-section mt-2">
              Waar gaan we eten?
            </h2>
            <div className="mt-8 grid gap-5 md:grid-cols-2">
              {state.data.venues.map((v, i) => (
                <VenueCard key={v.id} venue={v} index={i} />
              ))}
            </div>
          </section>

          <section aria-labelledby="hist-h" className="pb-8">
            <p className="eyebrow">Eerder</p>
            <h2 id="hist-h" className="h-section mt-2">
              De route tot nu toe
            </h2>
            <div className="mt-10">
              {state.data.visits.length === 0 ? (
                <EmptyState
                  title="Nog geen etentjes vastgelegd"
                  action={
                    <Link to="/geschiedenis" className="btn">
                      Naar de geschiedenis
                    </Link>
                  }
                >
                  Na elk etentje legt de beheerder datum en restaurant vast. Dan groeit hier de
                  route.
                </EmptyState>
              ) : (
                <Timeline
                  visits={state.data.visits}
                  nextLabel={state.data.event?.title ?? 'Nog te kiezen'}
                />
              )}
            </div>
          </section>
        </>
      )}
    </main>
  );
}
