import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Sparkle } from '../../components/doodles';
import { EmptyState } from '../../components/ui';
import { describeDate } from '../../lib/format';
import { ErrorNote, Loading } from '../../lib/useAsync';
import { AnswerForm, type AnswerValues } from './AnswerForm';
import { Overview } from './Overview';
import { prikkerApi } from './prikkerApi';
import { CopyButton, prikkerUrl, ShareBox } from './ShareBox';
import { prikkerStore } from './storage';
import type { QuickPoll } from './types';

type State =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'missing' }
  | { status: 'ready'; poll: QuickPoll };

/** Hoe vaak de pagina op de achtergrond ververst terwijl hij in beeld is. */
const REFRESH_MS = 30_000;

export function PrikkerPage() {
  const { slug = '' } = useParams();
  // key: bij een andere prikker begint alle state opnieuw.
  return <PrikkerView key={slug} slug={slug} />;
}

function PrikkerView({ slug }: { slug: string }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const [state, setState] = useState<State>({ status: 'loading' });
  const [notice, setNotice] = useState('');
  const [actionError, setActionError] = useState('');
  const [busy, setBusy] = useState(false);
  const justCreated = (location.state as { justCreated?: boolean } | null)?.justCreated === true;

  /** Haalt de actuele stand op en houdt de browseropslag bij (titel, verdwenen prikkers). */
  const fetchState = useCallback(async (): Promise<State> => {
    try {
      const poll = await prikkerApi.get(slug, prikkerStore.get(slug)?.adminToken);
      if (!poll) {
        prikkerStore.remove(slug);
        return { status: 'missing' };
      }
      const known = prikkerStore.get(slug);
      if (known && known.title !== poll.title) prikkerStore.patch(slug, { title: poll.title });
      return { status: 'ready', poll };
    } catch (err) {
      return { status: 'error', message: err instanceof Error ? err.message : 'Laden is mislukt.' };
    }
  }, [slug]);

  /** `quiet`: achtergrondverversing; laat bij een haperende verbinding de huidige weergave staan. */
  const reload = useCallback(
    async (quiet = false) => {
      const next = await fetchState();
      if (!(quiet && next.status === 'error')) setState(next);
    },
    [fetchState],
  );

  useEffect(() => {
    // Beheerlink (#/p/<slug>?beheer=<token>): token onthouden en uit de adresbalk halen.
    const incoming = params.get('beheer');
    if (incoming) {
      prikkerStore.patch(slug, {
        title: prikkerStore.get(slug)?.title ?? '',
        adminToken: incoming,
      });
      setParams({}, { replace: true, state: location.state });
    }
    let alive = true;
    void fetchState().then((next) => alive && setState(next));
    const refresh = () => {
      if (document.visibilityState === 'visible') void reload(true);
    };
    const timer = window.setInterval(refresh, REFRESH_MS);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      alive = false;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
    // Alleen bij het openen van deze prikker; de zoekparameters wijzigen we hier zelf.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fetchState, reload]);

  if (state.status === 'loading') {
    return (
      <main id="main" className="mx-auto max-w-4xl px-5">
        <Loading label="Prikker laden…" />
      </main>
    );
  }
  if (state.status === 'error') {
    return (
      <main id="main" className="mx-auto max-w-4xl px-5 py-16">
        <ErrorNote message={state.message} />
        <button type="button" className="btn mt-6" onClick={() => void reload()}>
          Opnieuw proberen
        </button>
      </main>
    );
  }
  if (state.status === 'missing') {
    return (
      <main id="main" className="mx-auto max-w-4xl px-5 py-16">
        <EmptyState
          title="Deze prikker bestaat niet (meer)"
          action={
            <Link to="/prikker" className="btn btn-primary">
              Maak zelf een prikker
            </Link>
          }
        >
          Controleer of de link compleet is. Een prikker verdwijnt als de organisator hem
          verwijdert, of vanzelf drie maanden na de laatste datum.
        </EmptyState>
      </main>
    );
  }

  const { poll } = state;
  const stored = prikkerStore.get(slug);
  const adminToken = poll.isOrganizer ? stored?.adminToken : undefined;
  const mine = poll.responses.find((r) => r.id === stored?.responseId);
  const chosen = poll.options.find((o) => o.id === poll.chosenOptionId);

  /** Voert een actie uit, ververst daarna en toont de melding (of de fout). */
  async function act(action: () => Promise<void>, done: string) {
    setBusy(true);
    setActionError('');
    setNotice('');
    try {
      await action();
      await reload(true);
      setNotice(done);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Dat is niet gelukt.');
    } finally {
      setBusy(false);
    }
  }

  async function save(values: AnswerValues) {
    const result = await prikkerApi.respond(slug, {
      ...values,
      responseId: mine?.id,
      editToken: mine ? stored?.editToken : undefined,
    });
    prikkerStore.patch(slug, {
      title: poll.title,
      responseId: result.responseId,
      ...(result.editToken ? { editToken: result.editToken } : {}),
    });
    prikkerStore.setLastName(values.name);
    await reload(true);
    setActionError('');
    setNotice(mine ? 'Je wijziging is opgeslagen.' : 'Opgeslagen. Bedankt voor het invullen!');
  }

  async function removeMine() {
    if (!mine || !stored?.editToken) return;
    if (!window.confirm('Je antwoord verwijderen?')) return;
    await prikkerApi.removeResponse(slug, mine.id, stored.editToken);
    prikkerStore.clearResponse(slug);
    await reload(true);
    setNotice('Je antwoord is verwijderd.');
  }

  return (
    <main id="main" className="mx-auto max-w-4xl px-5">
      <section className="reveal relative pb-8 pt-10 sm:pt-16">
        <Sparkle className="pointer-events-none absolute right-2 top-10 hidden h-9 w-9 sm:block" />
        <Sparkle className="pointer-events-none absolute right-14 top-24 hidden h-5 w-5 sm:block" />
        <p className="eyebrow flex flex-wrap items-center gap-3">
          Datumprikker
          <span
            className={`chip normal-case tracking-normal ${poll.closed ? '' : 'border-yes text-yes-ink'}`}
          >
            {chosen ? 'Datum gekozen' : poll.closed ? 'Gesloten' : 'Open'}
          </span>
        </p>
        <h1 className="font-display mt-4 break-words text-4xl font-extrabold tracking-tight sm:text-6xl">
          {poll.title}
        </h1>
        {poll.location && (
          <p className="mt-4 text-lg">
            <span className="text-muted">Locatie:</span> {poll.location}
          </p>
        )}
        {poll.description && (
          <p className="mt-2 max-w-2xl whitespace-pre-line text-lg text-muted">
            {poll.description}
          </p>
        )}
      </section>

      <div className="grid gap-12">
        {adminToken && (
          <ShareBox
            slug={slug}
            title={poll.title}
            highlight={justCreated}
            heading={justCreated ? 'Je prikker staat klaar. Deel de link!' : 'Deel de link'}
          />
        )}

        {chosen && (
          <section
            aria-label="Gekozen datum"
            className="rounded-3xl border border-coral bg-card shadow-card p-6 sm:p-8"
          >
            <p className="eyebrow">De datum is geprikt</p>
            <p className="font-display mt-2 text-3xl font-extrabold sm:text-5xl">
              {describeDate(chosen)}
            </p>
            {poll.location && <p className="mt-2 text-muted">{poll.location}</p>}
          </section>
        )}

        <div aria-live="polite">
          {notice && (
            <p role="status" className="rounded-2xl border border-yes px-4 py-3 text-yes-ink">
              {notice}
            </p>
          )}
          {actionError && <ErrorNote message={actionError} />}
        </div>

        {!poll.closed && (
          <section aria-labelledby="answer-h">
            <h2 id="answer-h" className="h-section mb-6">
              {mine ? 'Jouw antwoord' : 'Vul in wanneer je kunt'}
            </h2>
            <AnswerForm
              // Na opslaan/verwijderen opnieuw vullen vanuit de opgeslagen stand.
              key={mine?.id ?? 'new'}
              poll={poll}
              mine={mine}
              defaultName={prikkerStore.lastName()}
              onSubmit={save}
              onRemove={mine && stored?.editToken ? removeMine : undefined}
            />
          </section>
        )}

        <section aria-labelledby="overview-h">
          <h2 id="overview-h" className="h-section">
            Wie kan wanneer?
          </h2>
          <p className="mb-6 mt-2 text-muted">
            {poll.responses.length === 0
              ? 'Nog niemand heeft gereageerd.'
              : `${poll.responses.length} ${poll.responses.length === 1 ? 'reactie' : 'reacties'} tot nu toe.`}
            {poll.closed && !chosen && ' Deze prikker is gesloten; invullen kan niet meer.'}
          </p>
          <Overview
            poll={poll}
            myResponseId={mine?.id}
            busy={busy}
            onChoose={
              adminToken
                ? (optionId) =>
                    void act(
                      () => prikkerApi.update(slug, adminToken, true, optionId),
                      'De datum is vastgelegd en de prikker is gesloten.',
                    )
                : undefined
            }
            onRemoveResponse={
              adminToken
                ? (responseId, name) => {
                    if (!window.confirm(`De reactie van ${name} verwijderen?`)) return;
                    void act(
                      () => prikkerApi.removeResponse(slug, responseId, adminToken),
                      `De reactie van ${name} is verwijderd.`,
                    );
                  }
                : undefined
            }
          />
        </section>

        {adminToken ? (
          <section aria-labelledby="manage-h" className="rounded-3xl border border-line p-5 sm:p-7">
            <h2 id="manage-h" className="text-2xl">
              Beheer
            </h2>
            <p className="mt-1 text-muted">
              Jij bent de organisator op dit apparaat. Kies hierboven een datum om hem vast te
              leggen, of sluit de prikker als niemand meer hoeft te reageren.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              {poll.closed ? (
                <button
                  type="button"
                  className="btn"
                  disabled={busy}
                  onClick={() =>
                    void act(
                      () => prikkerApi.update(slug, adminToken, false),
                      'De prikker is weer open.',
                    )
                  }
                >
                  Heropenen
                </button>
              ) : (
                <button
                  type="button"
                  className="btn"
                  disabled={busy}
                  onClick={() =>
                    void act(
                      () => prikkerApi.update(slug, adminToken, true),
                      'De prikker is gesloten.',
                    )
                  }
                >
                  Prikker sluiten
                </button>
              )}
              <CopyButton text={prikkerUrl(slug, adminToken)} label="Kopieer beheerlink" />
              <button
                type="button"
                className="btn hover:border-coral hover:text-coral-deep"
                disabled={busy}
                onClick={() => {
                  if (!window.confirm('Deze prikker en alle reacties definitief verwijderen?'))
                    return;
                  setBusy(true);
                  prikkerApi.remove(slug, adminToken).then(
                    () => {
                      prikkerStore.remove(slug);
                      void navigate('/prikker');
                    },
                    (err: unknown) => {
                      setActionError(
                        err instanceof Error ? err.message : 'Verwijderen is mislukt.',
                      );
                      setBusy(false);
                    },
                  );
                }}
              >
                Prikker verwijderen
              </button>
            </div>
            <p className="mt-3 text-sm text-muted">
              Met de beheerlink kun je ook op een ander apparaat beheren. Deel die link niet met de
              groep.
            </p>
          </section>
        ) : (
          <ShareBox slug={slug} title={poll.title} heading="Nog iemand uitnodigen?" />
        )}
      </div>
    </main>
  );
}
