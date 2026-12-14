-- Tests voor de losse datumprikker (quick_polls). Rolt alles terug.
-- Uitvoeren in de Supabase SQL editor; elke rij moet ok = true zijn.
begin;
create function pg_temp.t(name text, ok boolean) returns void language sql as $$
  select set_config('t.results', current_setting('t.results', true) || format('%s|%s;', name, coalesce(ok, false)), true) $$;
grant execute on function pg_temp.t(text, boolean) to public;
-- Reactie op naam (binnen één transactie is created_at gelijk, dus de volgorde ligt niet vast).
create function pg_temp.resp(p jsonb, n text) returns jsonb language sql as $$
  select e from jsonb_array_elements(p -> 'responses') e where e ->> 'name' = n $$;
grant execute on function pg_temp.resp(jsonb, text) to public;
select set_config('t.results', '', true);
-- Eigen afzender-adres, zodat de test geen tellers van echte bezoekers raakt.
select set_config('request.headers', '{"cf-connecting-ip":"192.0.2.10"}', true);

set local role anon;
do $$
declare
  c jsonb; p jsonb; r1 jsonb; r2 jsonb; slug text; adm text; o1 text; o2 text; i integer;
begin
  -- Ruwe tabellen zijn dicht.
  begin perform 1 from public.quick_polls; perform pg_temp.t('anon: quick_polls niet leesbaar', false);
  exception when insufficient_privilege then perform pg_temp.t('anon: quick_polls niet leesbaar', true); end;
  begin perform 1 from public.quick_poll_responses; perform pg_temp.t('anon: antwoorden niet direct leesbaar', false);
  exception when insufficient_privilege then perform pg_temp.t('anon: antwoorden niet direct leesbaar', true); end;
  begin perform public._qp_token(); perform pg_temp.t('anon: helpers niet uitvoerbaar', false);
  exception when insufficient_privilege then perform pg_temp.t('anon: helpers niet uitvoerbaar', true); end;

  -- Aanmaken.
  c := public.quick_poll_create('  Teamuitje  ', 'Borrel na afloop', 'Utrecht', jsonb_build_array(
    jsonb_build_object('date', to_char(current_date + 10, 'YYYY-MM-DD'), 'time', '18:30'),
    jsonb_build_object('date', to_char(current_date + 11, 'YYYY-MM-DD')),
    jsonb_build_object('date', to_char(current_date + 11, 'YYYY-MM-DD'), 'time', null)));
  slug := c ->> 'slug'; adm := c ->> 'adminToken';
  perform pg_temp.t('aanmaken: slug en beheertoken', char_length(slug) = 16 and char_length(adm) = 32);
  p := public.quick_poll_get(slug);
  perform pg_temp.t('aanmaken: titel getrimd', p ->> 'title' = 'Teamuitje');
  perform pg_temp.t('aanmaken: dubbele datum samengevoegd', jsonb_array_length(p -> 'options') = 2);
  perform pg_temp.t('aanmaken: tijd als HH:MM', p #>> '{options,0,startTime}' = '18:30' and p #> '{options,1,startTime}' = 'null'::jsonb);
  perform pg_temp.t('lezen: geen tokens of hashes in de uitvoer', p::text not like '%token%' and p::text not like '%hash%' and p::text not like '%' || adm || '%');
  perform pg_temp.t('lezen: zonder token geen organisator', (p ->> 'isOrganizer')::boolean = false);
  perform pg_temp.t('lezen: met beheertoken organisator', (public.quick_poll_get(slug, adm) ->> 'isOrganizer')::boolean);
  perform pg_temp.t('lezen: fout token geen organisator', not (public.quick_poll_get(slug, 'x') ->> 'isOrganizer')::boolean);
  perform pg_temp.t('lezen: onbekende link geeft null', public.quick_poll_get('bestaat-niet') is null);
  o1 := p #>> '{options,0,id}'; o2 := p #>> '{options,1,id}';

  begin perform public.quick_poll_create('', null, null, '[{"date":"2030-01-01"}]'); perform pg_temp.t('aanmaken: lege titel geweigerd', false);
  exception when raise_exception then perform pg_temp.t('aanmaken: lege titel geweigerd', sqlerrm = 'invalid_poll'); end;
  begin perform public.quick_poll_create('x', null, null, '[]'); perform pg_temp.t('aanmaken: zonder datums geweigerd', false);
  exception when raise_exception then perform pg_temp.t('aanmaken: zonder datums geweigerd', sqlerrm = 'invalid_options'); end;
  begin perform public.quick_poll_create('x', null, null, '[{"date":"2026-02-31"}]'); perform pg_temp.t('aanmaken: onbestaande datum geweigerd', false);
  exception when raise_exception then perform pg_temp.t('aanmaken: onbestaande datum geweigerd', sqlerrm = 'invalid_options'); end;
  begin perform public.quick_poll_create('x', null, null, '[{"date":"2001-01-01"}]'); perform pg_temp.t('aanmaken: datum in het verleden geweigerd', false);
  exception when raise_exception then perform pg_temp.t('aanmaken: datum in het verleden geweigerd', sqlerrm = 'invalid_options'); end;
  begin perform public.quick_poll_create('x', null, null, jsonb_build_array(jsonb_build_object('date', to_char(current_date + 5, 'YYYY-MM-DD'), 'time', '25:99'))); perform pg_temp.t('aanmaken: ongeldige tijd geweigerd', false);
  exception when raise_exception then perform pg_temp.t('aanmaken: ongeldige tijd geweigerd', sqlerrm = 'invalid_options'); end;

  -- Invullen.
  r1 := public.quick_poll_respond(slug, ' Anna ', jsonb_build_object(o1, 'yes', o2, 'maybe'), 'Liever vroeg');
  r2 := public.quick_poll_respond(slug, 'Bram', jsonb_build_object(o1, 'no'));
  p := public.quick_poll_get(slug);
  perform pg_temp.t('invullen: twee antwoorden met namen', jsonb_array_length(p -> 'responses') = 2
    and pg_temp.resp(p, 'Anna') ->> 'comment' = 'Liever vroeg' and pg_temp.resp(p, 'Bram') is not null);
  perform pg_temp.t('invullen: antwoorden per datum', pg_temp.resp(p, 'Anna') #>> array['answers',o2] = 'maybe'
    and pg_temp.resp(p, 'Bram') #>> array['answers',o1] = 'no' and (pg_temp.resp(p, 'Bram') -> 'answers') ? o2 = false);
  perform pg_temp.t('invullen: bewerktoken teruggegeven', char_length(r1 ->> 'editToken') = 32);

  begin perform public.quick_poll_respond(slug, '', jsonb_build_object(o1, 'yes')); perform pg_temp.t('invullen: lege naam geweigerd', false);
  exception when raise_exception then perform pg_temp.t('invullen: lege naam geweigerd', sqlerrm = 'invalid_name'); end;
  begin perform public.quick_poll_respond(slug, 'x', '{}'); perform pg_temp.t('invullen: zonder antwoorden geweigerd', false);
  exception when raise_exception then perform pg_temp.t('invullen: zonder antwoorden geweigerd', sqlerrm = 'invalid_availability'); end;
  begin perform public.quick_poll_respond(slug, 'x', jsonb_build_object(o1, 'altijd')); perform pg_temp.t('invullen: onbekend antwoord geweigerd', false);
  exception when raise_exception then perform pg_temp.t('invullen: onbekend antwoord geweigerd', sqlerrm = 'invalid_availability'); end;
  begin perform public.quick_poll_respond(slug, 'x', jsonb_build_object(gen_random_uuid()::text, 'yes')); perform pg_temp.t('invullen: datum van andere prikker geweigerd', false);
  exception when raise_exception then perform pg_temp.t('invullen: datum van andere prikker geweigerd', sqlerrm = 'invalid_option'); end;
  begin perform public.quick_poll_respond('bestaat-niet', 'x', jsonb_build_object(o1, 'yes')); perform pg_temp.t('invullen: onbekende prikker', false);
  exception when raise_exception then perform pg_temp.t('invullen: onbekende prikker', sqlerrm = 'not_found'); end;

  -- Wijzigen: alleen met het eigen bewerktoken.
  perform public.quick_poll_respond(slug, 'Anna B', jsonb_build_object(o1, 'no'), null, (r1 ->> 'responseId')::uuid, r1 ->> 'editToken');
  p := public.quick_poll_get(slug);
  perform pg_temp.t('wijzigen: vervangt, telt niet dubbel', jsonb_array_length(p -> 'responses') = 2
    and pg_temp.resp(p, 'Anna') is null and pg_temp.resp(p, 'Anna B') #>> array['answers',o1] = 'no'
    and (pg_temp.resp(p, 'Anna B') -> 'answers') ? o2 = false);
  begin perform public.quick_poll_respond(slug, 'Hacker', jsonb_build_object(o1, 'yes'), null, (r1 ->> 'responseId')::uuid, r2 ->> 'editToken'); perform pg_temp.t('wijzigen: token van een ander geweigerd', false);
  exception when raise_exception then perform pg_temp.t('wijzigen: token van een ander geweigerd', sqlerrm = 'forbidden'); end;
  begin perform public.quick_poll_respond(slug, 'Hacker', jsonb_build_object(o1, 'yes'), null, (r1 ->> 'responseId')::uuid, null); perform pg_temp.t('wijzigen: zonder token geweigerd', false);
  exception when raise_exception then perform pg_temp.t('wijzigen: zonder token geweigerd', sqlerrm = 'forbidden'); end;

  -- Verwijderen van antwoorden.
  begin perform public.quick_poll_remove_response(slug, (r1 ->> 'responseId')::uuid, r2 ->> 'editToken'); perform pg_temp.t('verwijderen: token van een ander geweigerd', false);
  exception when raise_exception then perform pg_temp.t('verwijderen: token van een ander geweigerd', sqlerrm = 'forbidden'); end;
  perform public.quick_poll_remove_response(slug, (r2 ->> 'responseId')::uuid, r2 ->> 'editToken');
  perform pg_temp.t('verwijderen: eigen antwoord', jsonb_array_length(public.quick_poll_get(slug) -> 'responses') = 1);
  perform public.quick_poll_remove_response(slug, (r1 ->> 'responseId')::uuid, adm);
  perform pg_temp.t('verwijderen: organisator mag elk antwoord weghalen', jsonb_array_length(public.quick_poll_get(slug) -> 'responses') = 0);
  perform public.quick_poll_remove_response(slug, (r1 ->> 'responseId')::uuid, adm);
  perform pg_temp.t('verwijderen: al verwijderd is geen fout', true);

  -- Beheer.
  begin perform public.quick_poll_update(slug, 'fout-token', true); perform pg_temp.t('beheer: fout token geweigerd', false);
  exception when raise_exception then perform pg_temp.t('beheer: fout token geweigerd', sqlerrm = 'forbidden'); end;
  begin perform public.quick_poll_update(slug, null, true); perform pg_temp.t('beheer: zonder token geweigerd', false);
  exception when raise_exception then perform pg_temp.t('beheer: zonder token geweigerd', sqlerrm = 'forbidden'); end;
  begin perform public.quick_poll_update(slug, adm, true, gen_random_uuid()); perform pg_temp.t('beheer: vreemde datum kiezen geweigerd', false);
  exception when raise_exception then perform pg_temp.t('beheer: vreemde datum kiezen geweigerd', sqlerrm = 'invalid_option'); end;
  r1 := public.quick_poll_respond(slug, 'Carla', jsonb_build_object(o1, 'yes'));
  perform public.quick_poll_update(slug, adm, true, o1::uuid);
  p := public.quick_poll_get(slug);
  perform pg_temp.t('beheer: datum gekozen en gesloten', (p ->> 'closed')::boolean and p ->> 'chosenOptionId' = o1);
  begin perform public.quick_poll_respond(slug, 'Laat', jsonb_build_object(o1, 'yes')); perform pg_temp.t('gesloten: invullen geweigerd', false);
  exception when raise_exception then perform pg_temp.t('gesloten: invullen geweigerd', sqlerrm = 'poll_closed'); end;
  begin perform public.quick_poll_respond(slug, 'Carla', jsonb_build_object(o1, 'no'), null, (r1 ->> 'responseId')::uuid, r1 ->> 'editToken'); perform pg_temp.t('gesloten: wijzigen geweigerd', false);
  exception when raise_exception then perform pg_temp.t('gesloten: wijzigen geweigerd', sqlerrm = 'poll_closed'); end;
  perform public.quick_poll_update(slug, adm, false);
  p := public.quick_poll_get(slug);
  perform pg_temp.t('beheer: heropenen wist de keuze', not (p ->> 'closed')::boolean and p -> 'chosenOptionId' = 'null'::jsonb);

  -- Maximum aantal deelnemers.
  perform public.quick_poll_remove_response(slug, (r1 ->> 'responseId')::uuid, adm);
  perform set_config('request.headers', '{}', true); -- ruimere gedeelde teller voor de lus
  for i in 1..100 loop perform public.quick_poll_respond(slug, 'Deelnemer ' || i, jsonb_build_object(o1, 'yes')); end loop;
  begin perform public.quick_poll_respond(slug, 'Nummer 101', jsonb_build_object(o1, 'yes')); perform pg_temp.t('maximum: 101e deelnemer geweigerd', false);
  exception when raise_exception then perform pg_temp.t('maximum: 101e deelnemer geweigerd', sqlerrm = 'poll_full'); end;
  perform set_config('request.headers', '{"cf-connecting-ip":"192.0.2.10"}', true);

  -- Verwijderen van de prikker.
  begin perform public.quick_poll_delete(slug, 'fout-token'); perform pg_temp.t('prikker verwijderen: fout token geweigerd', false);
  exception when raise_exception then perform pg_temp.t('prikker verwijderen: fout token geweigerd', sqlerrm = 'forbidden'); end;
  perform public.quick_poll_delete(slug, adm);
  perform pg_temp.t('prikker verwijderen: weg inclusief antwoorden', public.quick_poll_get(slug) is null);

  -- Rate limit per afzender: de 11e prikker binnen een uur wordt geweigerd.
  perform set_config('request.headers', '{"x-forwarded-for":"192.0.2.77, 10.0.0.1"}', true);
  for i in 1..10 loop
    perform public.quick_poll_create('Spam ' || i, null, null, jsonb_build_array(jsonb_build_object('date', to_char(current_date + 3, 'YYYY-MM-DD'))));
  end loop;
  begin perform public.quick_poll_create('Spam 11', null, null, jsonb_build_array(jsonb_build_object('date', to_char(current_date + 3, 'YYYY-MM-DD')))); perform pg_temp.t('rate limit: 11e prikker per uur geweigerd', false);
  exception when raise_exception then perform pg_temp.t('rate limit: 11e prikker per uur geweigerd', sqlerrm = 'rate_limited'); end;
  perform set_config('request.headers', '{"cf-connecting-ip":"192.0.2.10"}', true);
  c := public.quick_poll_create('Ander adres', null, null, jsonb_build_array(jsonb_build_object('date', to_char(current_date + 3, 'YYYY-MM-DD'))));
  perform pg_temp.t('rate limit: geldt per afzender', c ->> 'slug' is not null);
  perform set_config('t.slug', c ->> 'slug', true);
  perform set_config('t.adm', c ->> 'adminToken', true);
end $$;
reset role;

-- In de database staat alleen de hash van een token.
select pg_temp.t('opslag: alleen hash van het beheertoken', (
  select admin_token_hash = sha256(convert_to(current_setting('t.adm'), 'UTF8'))
  from public.quick_polls where slug = current_setting('t.slug')));

-- Noodstop.
update public.app_settings set value = 'false' where key = 'submissions_enabled';
set local role anon;
do $$ begin
  begin perform public.quick_poll_create('x', null, null, jsonb_build_array(jsonb_build_object('date', to_char(current_date + 3, 'YYYY-MM-DD')))); perform pg_temp.t('noodstop: aanmaken geweigerd', false);
  exception when raise_exception then perform pg_temp.t('noodstop: aanmaken geweigerd', sqlerrm = 'submissions_disabled'); end;
  perform pg_temp.t('noodstop: lezen blijft werken', public.quick_poll_get(current_setting('t.slug')) is not null);
end $$;
reset role;
update public.app_settings set value = 'true' where key = 'submissions_enabled';

-- Retentie: een prikker waarvan alle datums ruim voorbij zijn, verdwijnt bij de volgende aanmaak.
update public.quick_poll_options set local_date = current_date - 120
where poll_id = (select id from public.quick_polls where slug = current_setting('t.slug'));
select set_config('request.headers', '{"cf-connecting-ip":"192.0.2.11"}', true);
set local role anon;
do $$ begin
  perform public.quick_poll_create('Nieuw', null, null, jsonb_build_array(jsonb_build_object('date', to_char(current_date + 3, 'YYYY-MM-DD'))));
  perform pg_temp.t('retentie: verlopen prikker opgeruimd', public.quick_poll_get(current_setting('t.slug')) is null);
end $$;
reset role;

select split_part(r, '|', 1) as test, split_part(r, '|', 2)::boolean as ok
from unnest(string_to_array(trim(trailing ';' from current_setting('t.results')), ';')) as r;
rollback;
