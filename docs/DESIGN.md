# Design

**Richting**: "Zonnig papier". Licht, warm en speels: crème achtergrond, witte kaarten met ronde
hoeken, koraal als hoofdkleur, geel en mint als bijkleuren, en een paar handgetekende krabbels.
Het moet aanvoelen als een vrolijke uitnodiging, niet als een dashboard. Geen gradients, geen
glaseffecten, geen donkere vlakken.

## Tokens

Staan in `src/styles/index.css` (`@theme`). Tekstkleuren zijn gecontroleerd op WCAG-AA-contrast.

| Token                                | Waarde                            | Gebruik                                           |
| ------------------------------------ | --------------------------------- | ------------------------------------------------- |
| `cream`                              | `#fff9ec`                         | achtergrond                                       |
| `card`                               | `#ffffff`                         | kaarten en invoervelden                           |
| `wash`                               | `#f6eedb`                         | zachte vlakken (chips, tabelkoppen, lege balk)    |
| `line`                               | `#eadfc7`                         | dunne randen van kaarten                          |
| `edge`                               | `#8f8570`                         | randen van invoervelden (minimaal 3:1)            |
| `navy`                               | `#14254a`                         | tekst                                             |
| `muted`                              | `#56617e`                         | secundaire tekst                                  |
| `coral`                              | `#d93a1e`                         | hoofdkleur: knoppen (witte tekst) en grote koppen |
| `coral-deep`                         | `#b93018`                         | kleine koraalkleurige tekst, schaduwrand van knop |
| `coral-soft`                         | `#ffe3d8`                         | zacht koraal vlak                                 |
| `sun` / `sun-soft`                   | `#ffcf3f` / `#fff1bf`             | krabbels, actieve navigatie, focusgloed           |
| `yes` / `yes-ink` / `yes-soft`       | `#2fa862` / `#177a43` / `#cdefd6` | ja: balk / tekst / vlak                           |
| `maybe` / `maybe-ink` / `maybe-soft` | `#e9b21c` / `#7a5600` / `#fce8a2` | misschien                                         |
| `no` / `no-ink` / `no-soft`          | `#e86c8e` / `#b4315a` / `#fbd3dc` | nee                                               |
| `error`                              | `#b3261e`                         | foutmeldingen                                     |

Ja/misschien/nee altijd met icoon én label, nooit met kleur alleen. Gebruik voor tekst de
`*-ink`-variant; de gewone variant is voor balken en vlakken.

## Typografie

- Koppen: **Fredoka** (variabel), rond en stevig. Klassen `.h-display` en `.h-section`.
- Tekst: **Nunito** (variabel).
- Schaal: hero `clamp(3rem, 11vw, 8rem)`, h2 `clamp(1.75rem, 4vw, 2.75rem)`, body 1rem/1.6.

## Vormen

- Kaarten: wit, grote ronde hoeken, dunne `line`-rand en zachte schaduw (`shadow-card`).
- Knoppen: pilvormig met een "indrukbare" onderrand; primair is koraal met witte tekst.
- Antwoorden (ja/misschien/nee): pastelkleurige pillen; gekozen = vollere kleur met donkere rand.
- Kalenderdagen: rond; gekozen dagen koraal met wit cijfer.

## Krabbels

`src/components/doodles.tsx`: `Sparkle`, `Rays`, `Squiggle` en `CalendarSticker`. Puur decoratie
(`aria-hidden`), spaarzaam gebruiken: bij de hero van een pagina, niet in formulieren.

## Motief: de route

Een gestippelde lijn loopt langs eerdere etentjes (gele stippen) naar het volgende restaurant
(koraal stip met puls). Component `RouteLine`. Statisch bij `prefers-reduced-motion`.

## Motion

Alleen betekenisvol: selectie van antwoord, stem bevestigd, balk-groei in resultaten, reveal bij
scroll, en één zacht wiebelende sticker in de hero. `prefers-reduced-motion: reduce` zet alles
uit. Geen confetti.

## Componenten

Button, Chip, VenueCard, AvailabilityMatrix (vanaf md) / DateCards (mobiel), ResultBar,
RouteLine, EmptyState, Field, MonthCalendar, doodles. Zie `#/design` in de app.

## Toegankelijkheid (WCAG 2.2 AA)

Zichtbare focusring (2,5px navy + offset), doellocaties minimaal 44px, antwoorden als
`radiogroup`, live-regio voor bevestiging, `lang="nl"`, skip-link, tekstcontrast minimaal 4.5:1
en randen van invoervelden minimaal 3:1.

## Afbeeldingen

Alleen eigen uploads of rechtenvrij. Tot die tijd: typografische placeholders per restaurant.
