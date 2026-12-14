import type { Answer, DateOption } from '../../lib/types';

/** Eén reactie op een prikker. Zichtbaar voor iedereen met de link. */
export interface QuickResponse {
  id: string;
  name: string;
  comment?: string;
  /** Per datumoptie; een ontbrekende sleutel betekent "niet ingevuld". */
  answers: Record<string, Answer>;
}

export interface QuickPoll {
  slug: string;
  title: string;
  description?: string;
  location?: string;
  closed: boolean;
  /** Door de organisator vastgelegde datum, of null. */
  chosenOptionId: string | null;
  /** True als het meegestuurde beheertoken klopt. */
  isOrganizer: boolean;
  options: DateOption[];
  responses: QuickResponse[];
}

export interface NewPollInput {
  title: string;
  description?: string;
  location?: string;
  options: { date: string; time?: string }[];
}

export const QUICK_LIMITS = {
  title: 80,
  description: 500,
  location: 120,
  name: 40,
  comment: 200,
  options: 40,
} as const;
