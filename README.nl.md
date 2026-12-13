<div align="center">

<img src="public/favicon.svg" alt="Agent Lab" width="52" height="52" />

# Agent Lab

**Schrijf regel voor regel een werkende Agent in je browser — Interactieve praktijkcursus voor TypeScript-ontwikkelaars**

<p>
  <img src="https://img.shields.io/badge/Next.js-16.5-111111?logo=nextdotjs&logoColor=white" alt="Next.js 16.5" />
  <img src="https://img.shields.io/badge/React-19-149eca?logo=react&logoColor=white" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-5-3178c6?logo=typescript&logoColor=white" alt="TypeScript 5" />
  <img src="https://img.shields.io/badge/Sandbox-QuickJS_WASM-1f7a4d" alt="QuickJS WASM" />
  <img src="https://img.shields.io/badge/Courses-2_cursussen_%2F_78_lessen-1a4be0" alt="2 cursussen / 78 lessen" />
  <img src="https://img.shields.io/badge/i18n-20_Languages-5a4be0" alt="20 Languages" />
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-1f7a4d" alt="MIT License" /></a>
</p>

<p>
  <a href="README.md">简体中文</a> ·
  <a href="README.zh-TW.md">繁體中文</a> ·
  <a href="README.en.md">English</a> ·
  <a href="README.ja.md">日本語</a> ·
  <a href="README.ko.md">한국어</a> ·
  <a href="README.es.md">Español</a> ·
  <a href="README.fr.md">Français</a> ·
  <a href="README.de.md">Deutsch</a> ·
  <a href="README.pt.md">Português</a> ·
  <a href="README.ru.md">Русский</a> ·
  <a href="README.ar.md">العربية</a> ·
  <a href="README.hi.md">हिन्दी</a> ·
  <a href="README.it.md">Italiano</a> ·
  <strong>Nederlands</strong> ·
  <a href="README.pl.md">Polski</a> ·
  <a href="README.tr.md">Türkçe</a> ·
  <a href="README.vi.md">Tiếng Việt</a> ·
  <a href="README.th.md">ไทย</a> ·
  <a href="README.id.md">Bahasa Indonesia</a> ·
  <a href="README.uk.md">Українська</a>
</p>

<p>
  <a href="#cursusoverzicht">Cursusoverzicht</a> ·
  <a href="#interfacevoorbeeld">Interfacevoorbeeld</a> ·
  <a href="#belangrijkste-functies">Belangrijkste functies</a> ·
  <a href="#meertalige-ondersteuning">Meertalige ondersteuning</a> ·
  <a href="#snel-aan-de-slag">Snel aan de slag</a> ·
  <a href="#veelgebruikte-commandos">Veelgebruikte commando's</a> ·
  <a href="#projectstructuur">Projectstructuur</a> ·
  <a href="#documentatie-en-architectuurbeslissingen">Documentatie en architectuurbeslissingen</a>
</p>

<br />

<img src="docs/images/nl/home.jpg" alt="Startpagina van Agent Lab: cursusoverzicht en voorbeeld van de leswerkruimte" width="840" />

</div>

---

## Wat is dit

**Agent Lab** is een interactieve cursus voor het bouwen van Agents die volledig in de browser draait. Elke les is een TypeScript-oefening van 15–40 regels in één bestand rond één concreet probleem, volgens een vast ritme in drie stappen:

1. **Voer de startcode uit**: draai eerst een stukje code dat wel werkt maar een verkeerd resultaat geeft, zodat je direct ziet waar het probleem zit.
2. **Typ zelf mee op basis van de placeholder-code**: de regels die je moet schrijven staan in grijs klaar; typ je het goed dan kleurt de syntax mee, typ je iets fout dan wordt het rood. Met `Tab` vul je een hele regel aan, of je verbergt de grijze hints en schrijft alles zelf.
3. **Dien in voor controle en bekijk de trace**: het platform roept jouw geëxporteerde functie aan met meerdere invoerwaarden en controleert het gedrag stap voor stap (zonder je schrijfstijl te vergelijken). Elke uitvoering legt per beurt de volledige `input` naar het model, de teruggegeven `output`, tool-aanroepen, bestandswijzigingen en het sessielogboek vast.

> **Grens tussen gesimuleerd model en echte aanroepen**  
> De hoofdlessen gebruiken standaard een deterministisch **gesimuleerd model** met dezelfde verzoek- en antwoordstructuur als de OpenAI Responses API: je hebt geen API-key nodig en dezelfde invoer levert altijd hetzelfde antwoord op, wat stabiele controles mogelijk maakt. Het gesimuleerde model reageert alleen volgens de cursusregels en weerspiegelt niet de mogelijkheden van een echt model. Schakel in de bovenbalk van een les **Echt model** in en vul een endpoint-URL, modelnaam en key in; daarna stuurt **Uitvoeren** in elke les verzoeken rechtstreeks vanuit je browser naar OpenAI, DeepSeek of een andere dienst die compatibel is met de Responses API. De controles bij **Indienen** gebruiken altijd het gesimuleerde model.

---

## Cursusoverzicht

De site bevat momenteel **2 zelfstandige cursussen met in totaal 78 lessen** (5–10 minuten per les, direct uitgevoerd in de QuickJS-sandbox in je browser):

| Cursus | Cursus-ID | Verplicht | Keuzevakken | Belangrijkste resultaat & oefenomgeving |
| --- | --- | --- | --- | --- |
| **Een Agent vanaf nul bouwen** | `build-agent` | 9 hoofdstukken · 39 lessen | 8 lessen (E1–E8) | Van één modelaanroep tot tools, loops, context, gestructureerde output, retries, veiligheidsgrenzen en evaluatie; na eindopdracht 8.1 kun je `my-mini-agent.zip` (~150 regels) downloaden en lokaal draaien met Bun / Node.js 24 |
| **Een coding agent vanaf nul bouwen** | `coding-agent` | 8 hoofdstukken · 28 lessen | 3 lessen (E1–E3) | Naar voorbeeld van het open-source project `pi` (MIT), draait echt `npm test` op het in-memory virtuele project `shop`, bouwt `read`/`write`/`edit`/`bash`, systeemprompts, `AGENTS.md`, compressie, veiligheidshooks en JSONL-sessiebomen, en stelt tot slot `mini pi` samen |

<details>
<summary>Uitklappen om het volledige hoofdstukoverzicht van beide cursussen te bekijken</summary>

### 1. Een Agent vanaf nul bouwen (`build-agent`)

| Hfdst. | Onderwerp | Doel | Lessen |
| :-: | --- | --- | :-: |
| 0 | Een model is een functie | Het model aanroepen en begrijpen wat het model kan zien | 4 |
| 1 | Het model tools laten aanvragen | Het model vraagt om een tool, het programma voert die uit en geeft het resultaat terug | 6 |
| 2 | De agent-loop | Het heen-en-weer in een loop plaatsen en zorgen dat die stopbaar en observeerbaar is | 6 |
| 3 | Context | Als het gesprek langer wordt: lengte schatten, schuivend bijsnijden en comprimeren met samenvattingen | 5 |
| 4 | Gestructureerde output | JSON Schema, Zod-validatie, foutreparatie en rekenwerk door het programma laten doen | 4 |
| 5 | Fouten en retries | Foutclassificatie, exponentiële backoff, idempotent ontwerp en veerkrachtige loops | 4 |
| 6 | Veiligheidsgrenzen | Tool-allowlists, bevestiging bij gevaarlijke acties, bescherming tegen prompt injection en minimale rechten | 5 |
| 7 | Evaluatie | Gedragsevaluaties, trace-controles, LLM Judge en promptregressietests | 4 |
| 8 | Eindopdracht | Alleen eisen en controles: koppel eigen tools aan de minimale agent en exporteer het lokale pakket | 1 |
| E | Keuzelessen (E1–E8) | Streaming output, MCP-client en -server, Plan-and-Execute, Sub-Agent, checkpoints, geheugen over sessies heen, vergelijking met LangGraph / Agents SDK | 8 |

### 2. Een coding agent vanaf nul bouwen (`coding-agent`)

| Hfdst. | Onderwerp | Doel | Lessen |
| :-: | --- | --- | :-: |
| 0 | Van chat naar coding agent | Bestanden aan het model geven, op aanvraag bestanden lezen en blijven loopen tot het klaar is | 3 |
| 1 | Lezen: het project in kaart brengen | De read-only tools `ls`, `read` (in delen lezen) en `grep` bouwen, plus een read-only assistent | 4 |
| 2 | Wijzigen: write en edit | Nieuwe bestanden aanmaken, exact vervangen, uniciteit controleren en atomische meervoudige bewerkingen | 5 |
| 3 | Uitvoeren: bash en tests | Commando's uitvoeren met output/exitcode, inkorten aan het einde, afbreken bij time-out en falende tests repareren | 4 |
| 4 | Prompts en context | Systeemprompt genereren uit tooldefinities, omhoog zoeken naar `AGENTS.md` en comprimeren met samenvattingen | 4 |
| 5 | Hooks en controle | Pre-tool onderscheppingshooks, bevestiging bij gevaarlijke commando's, beschermde paden en tussentijds bijsturen door de gebruiker | 4 |
| 6 | Sessies | Persistente JSONL-sessies, hervatten na onderbreking en schakelen tussen takken in de sessieboom | 3 |
| 7 | Eindopdracht | Alleen eisen en controles: stel `mini pi` samen om het hele `shop`-project te repareren | 1 |
| E | Keuzelessen (E1–E3) | Voortgangsevents van de loop, diffs alleen voor de gebruiker en bevestigingsstrategieën in headless-modus | 3 |

</details>

---

## Interfacevoorbeeld

| Controleer elke test na het indienen | Bekijk de volledige trace van elke uitvoering |
| --- | --- |
| <img src="docs/images/nl/lesson-checks.jpg" alt="Lespagina: na het invullen en indienen van de placeholder-code slagen alle 4 controles" /> | <img src="docs/images/nl/lesson-trace.jpg" alt="Trace-paneel van een les: modelaanroep, aanroep van tool get_weather en resultaat" /> |

<img src="docs/images/nl/coding-agent.jpg" alt="Cursuspagina Een coding agent vanaf nul bouwen: mini pi repareert falende tests in het project shop" width="840" />

---

## Belangrijkste functies

- **QuickJS WASM-sandbox in de browser**: stript TypeScript-types met `ts-blank-space` in een Web Worker en draait de code in een `quickjs-emscripten`-sandbox, met onderbreking van oneindige loops, time-outbeveiliging, streaming output, realtime uitvoeringstraces en interactieve `confirm()`-dialogen.
- **Volledige observatiepanelen**: de leswerkruimte bevat zes ingebouwde panelen — **Uitvoer**, **Trace**, **Controles**, **Sessiebestand** (JSONL-boom), **Project** (mappenstructuur en regel-voor-regel diff) en **Meegeleverd** (broncode van meegeleverde functies).
- **Afgestemd op de OpenAI Responses API**: in de lessen schrijf je rechtstreeks `client.responses.create(...)`, `input`, `function_call` en `function_call_output`, zodat je code direct bruikbaar is met de officiële SDK; als je een echt model instelt, gaan verzoeken rechtstreeks vanuit de browser naar de gekozen dienst zonder via de server van deze site te lopen (zie [ADR 0003](docs/adr/0003-transient-model-credentials.md)).
- **Lokaal uitvoerbaar eindpakket**: na het halen van eindopdracht 8.1 in `build-agent` download je met één klik `my-mini-agent.zip` (met `mini-agent.ts`, `runtime.ts`, `checks.ts` en `README.md`) om direct lokaal te draaien met `bun` of `node` (Node.js 24+).
- **Geen account, volledig lokale opslag**: voortgang, codeconcepten, paneelbreedtes en geopende hints blijven in de `localStorage` van je browser en worden niet naar een server verstuurd.
- **Volledige meertalige ondersteuning**: gebouwd met [`next-intl`](https://next-intl.dev) (MIT) en Next.js 16 `proxy.ts`, met de volledige site-interface en alle 78 lessen in 20 talen, automatische taalonderhandeling, opslag van handmatige taalkeuze, `hreflang`-metadata en RTL-lay-out voor het Arabisch.

---

## Meertalige ondersteuning

Het project ondersteunt **20 gangbare talen**. De standaardtaal **volgt automatisch de browsertaal van de gebruiker** (`src/proxy.ts` leest `Accept-Language` en stuurt door naar `/<locale>`, met `en` als terugvaltaal als de browsertaal niet in de lijst staat). Pas wanneer een gebruiker handmatig via de taalschakelaar kiest, wordt die voorkeur opgeslagen in de cookie `agent-lab-locale`; een gedeelde link in een specifieke taal overschrijft de standaard browsertaal niet.

<details>
<summary>Bekijk alle 20 ondersteunde talen en routeprefixen</summary>

| Code | Taal (eigen naam) | Routevoorbeeld | Schrijfrichting |
| --- | --- | --- | :-: |
| `zh-CN` | 简体中文 | `/zh-CN` | LTR |
| `zh-TW` | 繁體中文 | `/zh-TW` | LTR |
| `en` | English (terugvaltaal) | `/en` | LTR |
| `ja` | 日本語 | `/ja` | LTR |
| `ko` | 한국어 | `/ko` | LTR |
| `es` | Español | `/es` | LTR |
| `fr` | Français | `/fr` | LTR |
| `de` | Deutsch | `/de` | LTR |
| `pt` | Português | `/pt` | LTR |
| `ru` | Русский | `/ru` | LTR |
| `ar` | العربية | `/ar` | **RTL** |
| `hi` | हिन्दी | `/hi` | LTR |
| `it` | Italiano | `/it` | LTR |
| `nl` | Nederlands | `/nl` | LTR |
| `pl` | Polski | `/pl` | LTR |
| `tr` | Türkçe | `/tr` | LTR |
| `vi` | Tiếng Việt | `/vi` | LTR |
| `th` | ไทย | `/th` | LTR |
| `id` | Bahasa Indonesia | `/id` | LTR |
| `uk` | Українська | `/uk` | LTR |

</details>

---

## Snel aan de slag

### Vereisten

- **Node.js** `>= 22.13.0`
- **pnpm** `11.7.0` (zie `packageManager` in [`package.json`](package.json))

### Installeren en starten

```sh
git clone https://github.com/DeepenLau/learn-build-agent.git
cd learn-build-agent
pnpm install --frozen-lockfile
pnpm dev
```

Open na het starten [http://localhost:4000](http://localhost:4000) (je wordt automatisch doorgestuurd naar `/<locale>` op basis van je browsertaal).

> `pnpm dev` en `pnpm build` voeren vooraf automatisch `pnpm prepare:runtime` uit, waarmee de Web Worker, QuickJS WASM en de Zod-runtime voor de sandbox worden gebundeld in `public/runtime/` en `src/lib/lessons/generated/`.

### Routeoverzicht

| Route | Beschrijving |
| --- | --- |
| `/[locale]` | Startpagina van de site (leermethode, live voorbeeld en toegang tot alle cursussen) |
| `/[locale]/courses/[courseId]` | Cursusintroductie en volledig overzicht (`build-agent` / `coding-agent`) |
| `/[locale]/learn/[courseId]` | Cursuscatalogus (hoofdstukkenlijst en lokale voortgang) |
| `/[locale]/learn/[courseId]/[lessonId]` | Leswerkruimte (lestekst, code-editor, Uitvoeren/Indienen en observatiepanelen) |

Oude routes (zoals `/learn/<lessonId>`, `/lessons`, `/curriculum`) blijven behouden via redirects die automatisch doorsturen naar het nieuwe adres met taalprefix.

---

## Veelgebruikte commando's

| Commando | Doel |
| --- | --- |
| `pnpm dev` | Bereidt de sandbox-runtime voor en start de ontwikkelserver op poort `4000` |
| `pnpm build` | Bereidt de sandbox-runtime voor en maakt de productiebuild (inclusief statische prerendering voor 20 talen) |
| `pnpm start` | Start de productieserver |
| `pnpm test` | Voert de volledige testsuite uit (sandbox-verificatie van alle 78 lessen, gesimuleerde shell, traces, sessies, bridge voor echte modellen, exportpakket en i18n-validatie voor 20 talen) |
| `pnpm lint` | Voert ESLint-codecontroles uit |
| `pnpm typecheck` | Genereert Next.js-routetypes en voert strikte TypeScript-typecontrole uit |
| `pnpm format:lessons` | Formatteert de startcode en voorbeeldoplossingen van alle lessen met Prettier |
| `pnpm prepare:runtime` | Bundelt de QuickJS WASM- en Worker-runtime afzonderlijk opnieuw |

Losse testsuites gericht uitvoeren:

```sh
# Controleer alleen alle lessen van de cursus coding-agent
COURSE=coding-agent pnpm exec tsx --test tests/lessons.test.ts

# Controleer alleen de woordenboeken, vertaalstructuur en routeonderhandeling van alle 20 talen
pnpm exec tsx --test tests/i18n.test.ts
```

---

## Techstack

| Categorie | Keuze |
| --- | --- |
| Framework & routing | Next.js 16.5 (App Router, `cacheComponents`, `partialPrefetching`, `proxy.ts`), React 19 |
| Internationalisatie | `next-intl` v4 (routing voor 20 talen, on-demand woordenboeken, RTL-ondersteuning) |
| Styling & componenten | Tailwind CSS v4 (`@tailwindcss/turbopack`), Base UI + shadcn-componenten, Lucide-iconen, `react-resizable-panels` |
| Sandbox & uitvoering | `quickjs-emscripten` (Web Worker WASM), `ts-blank-space`, Zod v4, Prettier, `diff` |
| Testen & build | Ingebouwde Node.js-testrunner (`tsx --test`), esbuild, TypeScript 5, ESLint 9 |

---

## Projectstructuur

```text
.
├── src/
│   ├── proxy.ts                      # Next.js 16 Proxy (next-intl taalonderhandeling en oude redirects)
│   ├── app/
│   │   ├── [locale]/
│   │   │   ├── (site)/               # Startpagina en cursusintroducties (eigen root-layout)
│   │   │   └── (app)/                # Cursuscatalogus en leswerkruimte (Tailwind + shadcn root-layout)
│   │   ├── global-not-found.tsx      # Globale 404-fallbackpagina
│   │   └── globals.css               # Semantische designvariabelen en licht/donker thema
│   ├── components/
│   │   ├── ui/                       # Base UI / shadcn basiscomponenten
│   │   ├── site/                     # Sitenavigatie, demokaarten en taalschakelaar
│   │   └── lessons/                  # Werkruimte, editor, trace-/project-/sessiepanelen, instellingen echt model
│   ├── i18n/
│   │   ├── config.ts                 # Metadata en schrijfrichting voor 20 talen
│   │   ├── routing.ts                # next-intl routeconfiguratie, onderhandeling en hreflang-generatie
│   │   ├── request.ts                # next-intl server-side requestconfiguratie
│   │   ├── messages/<locale>.json    # UI- en sitewoordenboeken voor 20 talen
│   │   └── lessons/<locale>.json     # Vertaallaag voor cursussen/hoofdstukken/lessen in 19 doeltalen
│   └── lib/
│       ├── courses.ts                # Cursusregister van de site
│       └── lessons/
│           ├── catalog.ts            # Centrale ingang voor cursusdata
│           ├── chapters/             # "Een Agent vanaf nul bouwen" hoofdstukken 0–8 en keuzelessen E1–E8
│           ├── coding/               # "Een coding agent vanaf nul bouwen" alle hoofdstukken en virtuele projectruntime
│           ├── export/               # Generator voor eindpakket-zip (mini-agent.ts / runtime.ts / checks.ts)
│           ├── guest-runtime.ts      # Gedeelde sandbox-runtime en deterministisch gesimuleerd model
│           ├── real-model.ts         # Directe browser-bridge naar echte modellen en SSE-parser
│           └── runner.ts / worker.ts # QuickJS WASM-sandbox en Web Worker-communicatie
├── scripts/
│   ├── prepare-runtime.mjs           # Bundelt Worker, QuickJS WASM en sandbox-Zod
│   └── format-lessons.mjs            # Formatteert lescode in batch
├── tests/                            # Tests voor lessen, sandbox, traces, sessies, echt model, export en i18n
└── docs/                             # Screenshots, agent-workflowdocumentatie en architectuurbeslissingen (ADR)
```

---

## Bijdragen en nieuwe cursussen toevoegen

- **Lessen aanpassen of toevoegen**:
  1. Cursusinhoud staat in [`src/lib/lessons/chapters/`](src/lib/lessons/chapters) (`build-agent`) en [`src/lib/lessons/coding/`](src/lib/lessons/coding) (`coding-agent`), en wordt geregistreerd in [`src/lib/lessons/catalog.ts`](src/lib/lessons/catalog.ts) en [`src/lib/courses.ts`](src/lib/courses.ts).
  2. Draai na wijzigingen aan start- of oefencode `pnpm format:lessons` zodat de opmaak consistent blijft.
  3. Werk gelijktijdig `src/i18n/lessons/<locale>.json` bij (of `src/i18n/messages/<locale>.json` voor UI-teksten).
- **Controle vóór het committen**: zorg dat `pnpm test`, `pnpm lint`, `pnpm typecheck` en `pnpm build` allemaal slagen.
- **Richtlijnen**: zie [`CONTRIBUTING.md`](CONTRIBUTING.md) voor bijdragen, [`SECURITY.md`](SECURITY.md) voor beveiliging, [`GLOSSARY.md`](GLOSSARY.md) voor terminologie en [`AGENTS.md`](AGENTS.md) voor technische en inhoudelijke richtlijnen.

---

## Licentie

Dit project is open-source onder de [MIT License](LICENSE); auteursrechtvermeldingen voor open-sourcecomponenten en materiaal van derden staan in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

---

## Documentatie en architectuurbeslissingen

- **Product en ontwerp**: [PRODUCT.md](PRODUCT.md) · [DESIGN.md](DESIGN.md) · [GLOSSARY.md](GLOSSARY.md)
- **Architectuurbeslissingen (ADR)**:
  - [ADR 0001: Lokale cursusoefeningen](docs/adr/0001-local-course-practice.md)
  - [ADR 0002: Cursusoefeningen in de browser](docs/adr/0002-browser-course-practice.md)
  - [ADR 0003: Tijdelijke modelcredentials en directe browserverbinding](docs/adr/0003-transient-model-credentials.md)
  - [ADR 0006: Modelbeslissingen en programmavalidatie](docs/adr/0006-model-decisions-and-program-validation.md)
  - [ADR 0007: Duurzame taakcheckpoints](docs/adr/0007-durable-task-checkpoints.md)
  - [ADR 0010: Meeschrijflessen in één bestand](docs/adr/0010-single-file-type-along-lessons.md)
