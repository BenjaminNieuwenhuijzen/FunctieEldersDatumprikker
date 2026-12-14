/**
 * Wat deze browser over prikkers onthoudt: het beheertoken van prikkers die hier zijn aangemaakt
 * en het bewerktoken van het eigen antwoord. Er is geen account; wie zijn browsergegevens wist,
 * kan zijn antwoord niet meer aanpassen (de organisator kan het dan verwijderen).
 */
export interface PrikkerEntry {
  title: string;
  adminToken?: string;
  responseId?: string;
  editToken?: string;
  savedAt: number;
}

const KEY = 'fe.prikkers.v1';
const NAME_KEY = 'fe.prikker.name';

function readAll(): Record<string, PrikkerEntry> {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, PrikkerEntry>) : {};
  } catch {
    return {};
  }
}

function writeAll(all: Record<string, PrikkerEntry>) {
  try {
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    // Privémodus of volle opslag: de prikker werkt, alleen aanpassen later niet.
  }
}

export const prikkerStore = {
  get(slug: string): PrikkerEntry | undefined {
    return readAll()[slug];
  },
  patch(slug: string, patch: Partial<PrikkerEntry> & { title: string }) {
    const all = readAll();
    all[slug] = { ...all[slug], ...patch, savedAt: Date.now() };
    writeAll(all);
  },
  /** Vergeet het eigen antwoord (na verwijderen), maar houd een eventueel beheertoken. */
  clearResponse(slug: string) {
    const all = readAll();
    const e = all[slug];
    if (!e) return;
    if (e.adminToken) all[slug] = { title: e.title, adminToken: e.adminToken, savedAt: e.savedAt };
    else delete all[slug];
    writeAll(all);
  },
  remove(slug: string) {
    const all = readAll();
    delete all[slug];
    writeAll(all);
  },
  /** Nieuwste eerst. */
  list(): ({ slug: string } & PrikkerEntry)[] {
    return Object.entries(readAll())
      .map(([slug, e]) => ({ slug, ...e }))
      .sort((a, b) => b.savedAt - a.savedAt);
  },
  lastName(): string {
    try {
      return localStorage.getItem(NAME_KEY) ?? '';
    } catch {
      return '';
    }
  },
  setLastName(name: string) {
    try {
      localStorage.setItem(NAME_KEY, name);
    } catch {
      // zie writeAll
    }
  },
};
