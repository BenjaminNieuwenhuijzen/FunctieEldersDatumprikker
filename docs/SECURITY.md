# Beveiliging en privacy

Publieke repo en publieke URL zijn prima. Open schrijfrechten en publieke persoonsdata niet.

## Model

- **Lezen (iedereen)**: uitsluitend 10 security-definer RPC's met niet-persoonlijke data:
  `get_active_event`, `get_public_event`, `get_upcoming_venues`, `get_public_tally` (aantallen),
  `get_public_visits`, `get_public_settings`, `get_discover_places`, `get_discover_meta`,
  `get_public_suggestions` (alleen goedgekeurd) en `get_vote_tallies` (aantallen).
  Concept-events zijn niet zichtbaar.
- **Stemmen op suggesties**: `vote_suggestion` met `auth.uid()`; de primaire sleutel
  (gebruiker, doel) garandeert één stem per persoon per plek.
- **Stemmen**: alleen met een Supabase-sessie van een **bevestigd e-mailadres** (eenmalige code
  per mail). RPC `cast_vote` gebruikt `auth.uid()`; één deelnemer per e-mailadres per event
  (unique constraint), wijzigen is een upsert en telt dus nooit dubbel.
- **Eigen stem lezen**: `get_my_vote` geeft alleen de stem van de ingelogde gebruiker zelf.
- **Beheer**: dezelfde e-maillogin; rechten uit tabel `admins`, afgedwongen met RLS-policies
  (`is_admin()`) en checks in `admin_list_participants` / `purge_vote_details`. De React-UI
  verbergt alleen knoppen; dat is geen beveiliging.
- **Losse prikker** (`quick_poll_*`, zonder login): zie de eigen paragraaf hieronder.
- **Ruwe tabellen**: RLS aan op alles; anon heeft er geen grants op; ingelogde niet-beheerders
  zien 0 rijen en kunnen niets wijzigen.
- **Functierechten**: nieuwe functies krijgen standaard geen EXECUTE (ook niet voor PUBLIC).

## Losse prikker (zonder login)

Ander model dan de etentjes, omdat er geen accounts zijn:

- **Lezen**: `quick_poll_get(slug)` geeft titel, datums, namen, opmerkingen en antwoorden aan
  iedereen die de slug kent. De slug is 16 hex-tekens (64 bits willekeurig) en dus niet te raden;
  er is geen lijst-RPC. **Namen zijn hier dus zichtbaar voor iedereen met de link** (dat staat bij
  het formulier).
- **Schrijven**: aanmaken en invullen kan iedereen met de link. Een bestaand antwoord wijzigen of
  verwijderen vereist het bewerktoken van dat antwoord; sluiten, datum kiezen, andermans reactie
  verwijderen en de prikker weggooien vereisen het beheertoken. Tokens zijn 122 bits willekeurig;
  de database bewaart alleen de SHA-256-hash en geeft tokens nooit terug bij het lezen.
- **Tokens in de browser**: `localStorage` (`fe.prikkers.v1`). De beheerlink
  (`#/p/<slug>?beheer=<token>`) zet het token op een ander apparaat; de app haalt het daarna direct
  uit de adresbalk. Het staat in het URL-fragment en gaat dus niet naar de server van GitHub Pages.
- **Misbruik**: per afzender (IP-adres, alleen als MD5-hash in `rate_limits`, 2 dagen bewaard)
  maximaal 10 nieuwe prikkers, 60 antwoorden en 120 beheeracties per uur; globaal maximaal 300
  nieuwe prikkers per dag; per prikker maximaal 40 datums en 100 reacties; lengtelimieten op alle
  tekstvelden. De noodstop (`submissions_enabled`) zet ook de prikker stil; lezen blijft werken.
- **Retentie**: een prikker verdwijnt vanzelf 90 dagen na zijn laatste datum (opruiming loopt mee
  bij het aanmaken van een nieuwe prikker), of direct als de organisator hem verwijdert.
- **Eerlijke beperking**: zonder login kan iemand een naam invullen die niet de zijne is, of twee
  keer reageren. De organisator kan reacties verwijderen. Wie zijn browsergegevens wist, kan zijn
  eigen antwoord niet meer aanpassen.

## Secrets

| Waarde                         | Waar                                   | Publiek?      |
| ------------------------------ | -------------------------------------- | ------------- |
| Supabase URL + publishable key | `.env.production` (in repo)            | ja, by design |
| Turnstile site key             | `.env.production`                      | ja            |
| Turnstile secret               | Supabase Auth → Attack Protection      | **nee**       |
| SMTP-wachtwoord (Gmail-app)    | Supabase Auth → SMTP Settings          | **nee**       |
| Service-role key               | alleen Edge Function-omgeving          | **nee**       |
| Database-wachtwoord            | Supabase-dashboard / wachtwoordmanager | **nee**       |

## Dreigingen en maatregelen

| Risico                          | Maatregel                                                                                       |
| ------------------------------- | ----------------------------------------------------------------------------------------------- |
| Spam / bots                     | E-mailverificatie, Auth-rate-limits, optioneel Turnstile, 30 stemacties/uur/gebruiker, noodstop |
| Individuele stemmen uitlezen    | Geen leesrechten op ruwe tabellen; publiek alleen aggregaten                                    |
| Stem van een ander wijzigen     | Upsert op `auth.uid()`; geen ID's of tokens in URL's                                            |
| Admin-misbruik                  | Rol in database; JWT verplicht; RLS op elke tabel                                               |
| Stemmen op gesloten poll        | Statuscheck met rij-lock in `cast_vote`                                                         |
| Kwaadaardige links in ideeën    | DB-constraint: alleen `http(s)://`; links met `rel="noopener noreferrer"`                       |
| CSV-formule-injectie bij export | Cellen die met `= + - @` beginnen worden ge-escaped                                             |
| Lekken via referrer             | `<meta name="referrer" content="no-referrer">`                                                  |

## Eerlijke beperking

Eén stem per **e-mailadres**, niet per persoon: iemand met twee adressen kan twee keer stemmen.
De beheerder ziet e-mailadressen in het aanwezigheidsoverzicht en kan duplicaten verwijderen.

## Privacy

- Verzameld: e-mailadres, schermnaam, beschikbaarheid, restaurantkeuze, optioneel een idee.
- Nooit publiek; alleen beheerders zien namen en e-mailadressen.
- Geen cookies voor tracking, geen analytics. De inlogsessie staat in `localStorage` van de site.
- Data staat bij Supabase in de EU (Frankfurt); mails gaan via de ingestelde SMTP-provider (Gmail).
- Retentie: opschonen 90 dagen na afronding (zie `OPERATIONS.md`).

## Tests

`supabase/tests/quick_polls.sql`: 48 controles voor de losse prikker (dichte tabellen, tokens,
gesloten prikker, maxima, rate limit, noodstop, retentie).

`supabase/tests/rls_negative.sql` (40) en `supabase/tests/votes.sql` (14) controles (anon, ingelogde gebruiker, onbevestigd adres,
beheerder, noodstop, gesloten poll, functierechten). Laatste run (14-12-2026, op het
Supabase-project): alle drie de bestanden volledig geslaagd.
