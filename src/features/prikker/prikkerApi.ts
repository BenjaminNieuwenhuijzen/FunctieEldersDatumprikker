import type { Answer } from '../../lib/types';
import { NotConfiguredError } from '../../lib/api';
import { supabase } from '../../lib/supabase';
import { ApiError, messageFor } from '../../lib/supabaseApi';
import type { NewPollInput, QuickPoll, QuickResponse } from './types';

/** Database-excepties van de quick_poll-RPC's → begrijpelijke tekst. */
const MESSAGES: Record<string, string> = {
  not_found: 'Deze prikker bestaat niet (meer).',
  poll_closed: 'Deze prikker is gesloten. Invullen of aanpassen kan niet meer.',
  poll_full: 'Deze prikker zit vol (maximaal 100 reacties).',
  invalid_poll: 'Controleer de titel, toelichting en locatie.',
  invalid_options: 'Kies 1 tot 40 datums, vanaf vandaag.',
  invalid_comment: 'Je opmerking is te lang (maximaal 200 tekens).',
  invalid_option: 'Een datum hoort niet (meer) bij deze prikker. Ververs de pagina.',
  forbidden: 'Dit kan alleen op het apparaat waarop het is aangemaakt of ingevuld.',
};

async function call<T>(fn: string, args: Record<string, unknown>, fallback: string): Promise<T> {
  if (!supabase) throw new NotConfiguredError();
  const { data, error } = await supabase.rpc(fn, args);
  if (error) {
    throw new ApiError((error.message && MESSAGES[error.message]) || messageFor(error, fallback));
  }
  return data as T;
}

/** Vorm zoals de RPC hem teruggeeft (null i.p.v. ontbrekende velden). */
interface RawPoll extends Omit<QuickPoll, 'description' | 'location' | 'options' | 'responses'> {
  description: string | null;
  location: string | null;
  options: { id: string; localDate: string; startTime: string | null }[];
  responses: {
    id: string;
    name: string;
    comment: string | null;
    answers: Record<string, Answer>;
  }[];
}

function normalize(raw: RawPoll): QuickPoll {
  return {
    ...raw,
    description: raw.description ?? undefined,
    location: raw.location ?? undefined,
    options: raw.options.map((o) => ({
      id: o.id,
      localDate: o.localDate,
      startTime: o.startTime ?? undefined,
    })),
    responses: raw.responses.map((r): QuickResponse => ({ ...r, comment: r.comment ?? undefined })),
  };
}

const SAVE_FAILED = 'Opslaan is mislukt. Probeer het opnieuw.';

export const prikkerApi = {
  create(input: NewPollInput) {
    return call<{ slug: string; adminToken: string }>(
      'quick_poll_create',
      {
        p_title: input.title,
        p_description: input.description ?? null,
        p_location: input.location ?? null,
        p_options: input.options.map((o) => ({ date: o.date, time: o.time || null })),
      },
      'Aanmaken is mislukt. Probeer het opnieuw.',
    );
  },

  async get(slug: string, adminToken?: string): Promise<QuickPoll | null> {
    const raw = await call<RawPoll | null>(
      'quick_poll_get',
      { p_slug: slug, p_admin_token: adminToken ?? null },
      'Laden is mislukt. Controleer je verbinding en probeer het opnieuw.',
    );
    return raw ? normalize(raw) : null;
  },

  /** `editToken` is alleen gevuld bij een nieuw antwoord. */
  respond(
    slug: string,
    input: {
      name: string;
      answers: Record<string, Answer>;
      comment?: string;
      responseId?: string;
      editToken?: string;
    },
  ) {
    return call<{ responseId: string; editToken: string | null }>(
      'quick_poll_respond',
      {
        p_slug: slug,
        p_name: input.name,
        p_answers: input.answers,
        p_comment: input.comment ?? null,
        p_response_id: input.responseId ?? null,
        p_edit_token: input.editToken ?? null,
      },
      SAVE_FAILED,
    );
  },

  /** `token`: het eigen bewerktoken, of het beheertoken van de organisator. */
  async removeResponse(slug: string, responseId: string, token: string) {
    await call(
      'quick_poll_remove_response',
      { p_slug: slug, p_response_id: responseId, p_token: token },
      'Verwijderen is mislukt. Probeer het opnieuw.',
    );
  },

  async update(slug: string, adminToken: string, closed: boolean, chosenOptionId?: string) {
    await call(
      'quick_poll_update',
      {
        p_slug: slug,
        p_admin_token: adminToken,
        p_closed: closed,
        p_chosen_option_id: chosenOptionId ?? null,
      },
      SAVE_FAILED,
    );
  },

  async remove(slug: string, adminToken: string) {
    await call(
      'quick_poll_delete',
      { p_slug: slug, p_admin_token: adminToken },
      'Verwijderen is mislukt. Probeer het opnieuw.',
    );
  },
};
