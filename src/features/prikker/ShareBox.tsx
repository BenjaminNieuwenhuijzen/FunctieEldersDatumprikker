import { useState } from 'react';

/** Kopieert tekst; valt terug op een tijdelijk tekstveld als de Clipboard API ontbreekt. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const el = document.createElement('textarea');
    el.value = text;
    el.setAttribute('readonly', '');
    el.style.position = 'fixed';
    el.style.opacity = '0';
    document.body.appendChild(el);
    el.select();
    let ok: boolean;
    try {
      ok = document.execCommand('copy');
    } catch {
      ok = false;
    }
    el.remove();
    return ok;
  }
}

/** Publieke link van een prikker (HashRouter: alles na # is de route). */
export function prikkerUrl(slug: string, adminToken?: string): string {
  const base = `${window.location.origin}${window.location.pathname}#/p/${slug}`;
  return adminToken ? `${base}?beheer=${adminToken}` : base;
}

export function CopyButton({
  text,
  label,
  className = 'btn',
}: {
  text: string;
  label: string;
  className?: string;
}) {
  const [state, setState] = useState<'idle' | 'done' | 'failed'>('idle');
  return (
    <button
      type="button"
      className={className}
      onClick={async () => {
        setState((await copyText(text)) ? 'done' : 'failed');
        window.setTimeout(() => setState('idle'), 2500);
      }}
    >
      <span aria-live="polite">
        {state === 'done' ? 'Gekopieerd ✓' : state === 'failed' ? 'Kopiëren lukte niet' : label}
      </span>
    </button>
  );
}

export function ShareBox({
  slug,
  title,
  heading,
  highlight = false,
}: {
  slug: string;
  title: string;
  heading: string;
  highlight?: boolean;
}) {
  const url = prikkerUrl(slug);
  const text = `${title}: wanneer kun jij? ${url}`;
  const canShare = typeof navigator.share === 'function';
  return (
    <section
      aria-label="Deel deze prikker"
      className={`rounded-3xl border bg-card shadow-card p-5 sm:p-7 ${highlight ? 'border-coral' : 'border-line'}`}
    >
      <h2 className="text-2xl">{heading}</h2>
      <p className="mt-1 text-muted">
        Iedereen met deze link kan invullen en ziet wie wanneer kan.
      </p>
      <input
        className="field mt-4 font-mono text-sm"
        readOnly
        value={url}
        aria-label="Link naar deze prikker"
        onFocus={(e) => e.target.select()}
      />
      <div className="mt-3 flex flex-wrap gap-2">
        <CopyButton text={url} label="Kopieer link" className="btn btn-primary" />
        {canShare && (
          <button
            type="button"
            className="btn"
            onClick={() => {
              navigator.share({ title, text: `${title}: wanneer kun jij?`, url }).catch(() => {
                // Delen geannuleerd: niets te doen.
              });
            }}
          >
            Delen…
          </button>
        )}
        <a
          className="btn"
          href={`https://wa.me/?text=${encodeURIComponent(text)}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          WhatsApp<span className="sr-only"> (opent in nieuw tabblad)</span>
        </a>
      </div>
    </section>
  );
}
