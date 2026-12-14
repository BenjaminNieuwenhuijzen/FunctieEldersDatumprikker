-- Losse datumprikker ("prikker"), zonder inloggen.
--   * Iedereen kan een prikker aanmaken; wie de link heeft, ziet namen en antwoorden en kan
--     zelf een naam + beschikbaarheid invullen. De link (slug, 64 bits willekeurig) is het geheim.
--   * Geen accounts: de organisator krijgt een beheertoken, elke deelnemer een bewerktoken.
--     In de database staat alleen de SHA-256-hash; de tokens zelf bewaart de browser.
--   * Ruwe tabellen zijn dicht (RLS zonder policies, geen grants); alles loopt via de RPC's onderaan.
--   * Rem op misbruik: limiet per (gehasht) IP-adres per uur, globale daglimiet op aanmaken,
--     de bestaande noodstop (app_settings.submissions_enabled) en harde maxima per prikker.

create table public.quick_polls (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null check (char_length(title) between 1 and 80),
  description text check (char_length(description) <= 500),
  location text check (char_length(location) <= 120),
  admin_token_hash bytea not null,
  closed boolean not null default false,
  chosen_option_id uuid,
  created_at timestamptz not null default now()
);

create table public.quick_poll_options (
  id uuid primary key default gen_random_uuid(),
  poll_id uuid not null references public.quick_polls (id) on delete cascade,
  -- Lokale kalenderdatum + optionele starttijd, net als event_date_options (geen DST-fouten).
  local_date date not null,
  start_time time,
  unique nulls not distinct (poll_id, local_date, start_time)
);

alter table public.quick_polls
  add constraint quick_polls_chosen_option_fk
  foreign key (chosen_option_id) references public.quick_poll_options (id) on delete set null;

create table public.quick_poll_responses (
  id uuid primary key default gen_random_uuid(),
  poll_id uuid not null references public.quick_polls (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 40),
  comment text check (char_length(comment) <= 200),
  edit_token_hash bytea not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.quick_poll_responses (poll_id, created_at);

create table public.quick_poll_answers (
  response_id uuid not null references public.quick_poll_responses (id) on delete cascade,
  option_id uuid not null references public.quick_poll_options (id) on delete cascade,
  answer text not null check (answer in ('yes', 'maybe', 'no')),
  primary key (response_id, option_id)
);
create index on public.quick_poll_answers (option_id);

do $$
declare t text;
begin
  foreach t in array array['quick_polls','quick_poll_options','quick_poll_responses','quick_poll_answers']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;

-- ─── Interne helpers (geen EXECUTE voor anon/authenticated) ────────────────

create function public._qp_hash(p_token text) returns bytea
language sql immutable set search_path = ''
as $$ select sha256(convert_to(coalesce(p_token, ''), 'UTF8')) $$;

-- 122 bits willekeur uit gen_random_uuid(); geen pgcrypto nodig.
create function public._qp_token() returns text
language sql volatile set search_path = ''
as $$ select replace(gen_random_uuid()::text, '-', '') $$;

-- Noodstop + rate limit per afzender. Het IP-adres wordt alleen gehasht als teller-sleutel
-- gebruikt (rate_limits ruimt zichzelf na 2 dagen op).
create function public._qp_guard(p_action text, p_limit integer) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_headers json := nullif(current_setting('request.headers', true), '')::json;
  v_ip text := coalesce(
    nullif(btrim(v_headers ->> 'cf-connecting-ip'), ''),
    nullif(btrim(split_part(v_headers ->> 'x-forwarded-for', ',', 1)), ''));
begin
  if coalesce((select value = 'false'::jsonb from public.app_settings where key = 'submissions_enabled'), false) then
    raise exception 'submissions_disabled';
  end if;
  -- Zonder herkenbaar adres delen alle afzenders één (ruimere) teller.
  if not public.hit_rate_limit(
    'qp_' || p_action || ':' || coalesce(md5(v_ip), 'unknown'),
    case when v_ip is null then p_limit * 20 else p_limit end, 3600) then
    raise exception 'rate_limited';
  end if;
  if p_action = 'create' and not public.hit_rate_limit('qp_create:all', 300, 86400) then
    raise exception 'rate_limited';
  end if;
end $$;

-- Zoekt de prikker en controleert het beheertoken; vergrendelt de rij.
create function public._qp_admin_poll(p_slug text, p_admin_token text) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare v_id uuid; v_hash bytea;
begin
  select id, admin_token_hash into v_id, v_hash from public.quick_polls where slug = p_slug for update;
  if v_id is null then raise exception 'not_found'; end if;
  if p_admin_token is null or v_hash <> public._qp_hash(p_admin_token) then raise exception 'forbidden'; end if;
  return v_id;
end $$;

-- ─── Publieke RPC's ────────────────────────────────────────────────────────

-- p_options: [{"date": "YYYY-MM-DD", "time": "HH:MM" | null}, ...]
create function public.quick_poll_create(
  p_title text, p_description text, p_location text, p_options jsonb
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_title text := btrim(coalesce(p_title, ''));
  v_desc text := nullif(btrim(coalesce(p_description, '')), '');
  v_loc text := nullif(btrim(coalesce(p_location, '')), '');
  v_token text := public._qp_token();
  v_slug text := substr(public._qp_token(), 1, 16);
  v_id uuid;
  o jsonb;
  v_date date;
  v_time time;
begin
  perform public._qp_guard('create', 10);
  if char_length(v_title) not between 1 and 80 or char_length(v_desc) > 500 or char_length(v_loc) > 120 then
    raise exception 'invalid_poll';
  end if;
  if p_options is null or jsonb_typeof(p_options) <> 'array'
     or jsonb_array_length(p_options) not between 1 and 40 then
    raise exception 'invalid_options';
  end if;

  -- Retentie: prikkers waarvan alle datums ruim voorbij zijn, verdwijnen vanzelf.
  delete from public.quick_polls p
  where not exists (select 1 from public.quick_poll_options x
                    where x.poll_id = p.id and x.local_date >= current_date - 90);

  insert into public.quick_polls (slug, title, description, location, admin_token_hash)
  values (v_slug, v_title, v_desc, v_loc, public._qp_hash(v_token))
  returning id into v_id;

  for o in select value from jsonb_array_elements(p_options) loop
    if jsonb_typeof(o) <> 'object'
       or coalesce(o ->> 'date', '') !~ '^\d{4}-\d{2}-\d{2}$'
       or coalesce(o ->> 'time', '') !~ '^(\d{2}:\d{2})?$' then
      raise exception 'invalid_options';
    end if;
    begin
      v_date := (o ->> 'date')::date;
      v_time := nullif(o ->> 'time', '')::time;
    exception when others then
      raise exception 'invalid_options';
    end;
    if v_date < current_date - 1 or v_date > current_date + 800 then
      raise exception 'invalid_options';
    end if;
    insert into public.quick_poll_options (poll_id, local_date, start_time)
    values (v_id, v_date, v_time)
    on conflict do nothing;
  end loop;

  return jsonb_build_object('slug', v_slug, 'adminToken', v_token);
end $$;

-- Alles wat iemand met de link mag zien. Null als de prikker niet bestaat.
create function public.quick_poll_get(p_slug text, p_admin_token text default null) returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'slug', p.slug, 'title', p.title, 'description', p.description, 'location', p.location,
    'closed', p.closed, 'chosenOptionId', p.chosen_option_id, 'createdAt', p.created_at,
    'isOrganizer', p_admin_token is not null and p.admin_token_hash = public._qp_hash(p_admin_token),
    'options', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', o.id, 'localDate', o.local_date, 'startTime', to_char(o.start_time, 'HH24:MI'))
        order by o.local_date, o.start_time nulls first)
      from public.quick_poll_options o where o.poll_id = p.id), '[]'::jsonb),
    'responses', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', r.id, 'name', r.display_name, 'comment', r.comment,
        'answers', coalesce((
          select jsonb_object_agg(a.option_id, a.answer)
          from public.quick_poll_answers a where a.response_id = r.id), '{}'::jsonb))
        order by r.created_at, r.id)
      from public.quick_poll_responses r where r.poll_id = p.id), '[]'::jsonb))
  from public.quick_polls p where p.slug = p_slug
$$;

-- Nieuw antwoord (zonder p_response_id) of eigen antwoord wijzigen (met id + bewerktoken).
-- p_answers: {"<option_id>": "yes" | "maybe" | "no", ...}
create function public.quick_poll_respond(
  p_slug text, p_name text, p_answers jsonb, p_comment text default null,
  p_response_id uuid default null, p_edit_token text default null
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_poll public.quick_polls;
  v_name text := btrim(coalesce(p_name, ''));
  v_comment text := nullif(btrim(coalesce(p_comment, '')), '');
  v_rid uuid;
  v_token text;
begin
  perform public._qp_guard('respond', 60);
  select * into v_poll from public.quick_polls where slug = p_slug for update;
  if not found then raise exception 'not_found'; end if;
  if v_poll.closed then raise exception 'poll_closed'; end if;
  if char_length(v_name) not between 1 and 40 then raise exception 'invalid_name'; end if;
  if char_length(v_comment) > 200 then raise exception 'invalid_comment'; end if;
  if p_answers is null or jsonb_typeof(p_answers) <> 'object' or p_answers = '{}'::jsonb
     or exists (select 1 from jsonb_each(p_answers) e
                where jsonb_typeof(e.value) <> 'string'
                   or e.value #>> '{}' not in ('yes', 'maybe', 'no')) then
    raise exception 'invalid_availability';
  end if;
  if exists (select 1 from jsonb_object_keys(p_answers) k
             where not exists (select 1 from public.quick_poll_options o
                               where o.poll_id = v_poll.id and o.id::text = k)) then
    raise exception 'invalid_option';
  end if;

  if p_response_id is not null then
    update public.quick_poll_responses
    set display_name = v_name, comment = v_comment, updated_at = now()
    where id = p_response_id and poll_id = v_poll.id
      and edit_token_hash = public._qp_hash(p_edit_token)
    returning id into v_rid;
    if v_rid is null then raise exception 'forbidden'; end if;
    delete from public.quick_poll_answers where response_id = v_rid;
  else
    if (select count(*) from public.quick_poll_responses where poll_id = v_poll.id) >= 100 then
      raise exception 'poll_full';
    end if;
    v_token := public._qp_token();
    insert into public.quick_poll_responses (poll_id, display_name, comment, edit_token_hash)
    values (v_poll.id, v_name, v_comment, public._qp_hash(v_token))
    returning id into v_rid;
  end if;

  insert into public.quick_poll_answers (response_id, option_id, answer)
  select v_rid, e.key::uuid, e.value from jsonb_each_text(p_answers) e;

  -- editToken is null bij een wijziging: het bestaande token blijft geldig.
  return jsonb_build_object('responseId', v_rid, 'editToken', v_token);
end $$;

-- Antwoord verwijderen: met het eigen bewerktoken, of door de organisator met het beheertoken.
create function public.quick_poll_remove_response(p_slug text, p_response_id uuid, p_token text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare v_id uuid; v_admin bytea; v_hash bytea := public._qp_hash(p_token);
begin
  perform public._qp_guard('manage', 120);
  select id, admin_token_hash into v_id, v_admin from public.quick_polls where slug = p_slug for update;
  if v_id is null then raise exception 'not_found'; end if;
  if p_token is null then raise exception 'forbidden'; end if;
  delete from public.quick_poll_responses r
  where r.id = p_response_id and r.poll_id = v_id
    and (v_admin = v_hash or r.edit_token_hash = v_hash);
  if not found then
    -- Bestaat het antwoord wel, dan klopte het token niet.
    if exists (select 1 from public.quick_poll_responses where id = p_response_id and poll_id = v_id) then
      raise exception 'forbidden';
    end if;
  end if;
end $$;

-- Organisator: sluiten/heropenen en (optioneel) de definitieve datum vastleggen.
create function public.quick_poll_update(
  p_slug text, p_admin_token text, p_closed boolean, p_chosen_option_id uuid default null
) returns void
language plpgsql security definer set search_path = ''
as $$
declare v_id uuid;
begin
  perform public._qp_guard('manage', 120);
  v_id := public._qp_admin_poll(p_slug, p_admin_token);
  if p_chosen_option_id is not null and not exists (
    select 1 from public.quick_poll_options where id = p_chosen_option_id and poll_id = v_id) then
    raise exception 'invalid_option';
  end if;
  update public.quick_polls
  set closed = coalesce(p_closed, false), chosen_option_id = p_chosen_option_id
  where id = v_id;
end $$;

create function public.quick_poll_delete(p_slug text, p_admin_token text) returns void
language plpgsql security definer set search_path = ''
as $$
declare v_id uuid;
begin
  perform public._qp_guard('manage', 120);
  v_id := public._qp_admin_poll(p_slug, p_admin_token);
  delete from public.quick_polls where id = v_id;
end $$;

-- ─── Execute-rechten ───────────────────────────────────────────────────────

revoke execute on function
  public._qp_hash(text), public._qp_token(), public._qp_guard(text, integer),
  public._qp_admin_poll(text, text),
  public.quick_poll_create(text, text, text, jsonb), public.quick_poll_get(text, text),
  public.quick_poll_respond(text, text, jsonb, text, uuid, text),
  public.quick_poll_remove_response(text, uuid, text),
  public.quick_poll_update(text, text, boolean, uuid), public.quick_poll_delete(text, text)
  from public, anon, authenticated;

grant execute on function
  public.quick_poll_create(text, text, text, jsonb), public.quick_poll_get(text, text),
  public.quick_poll_respond(text, text, jsonb, text, uuid, text),
  public.quick_poll_remove_response(text, uuid, text),
  public.quick_poll_update(text, text, boolean, uuid), public.quick_poll_delete(text, text)
  to anon, authenticated;
