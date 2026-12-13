<div align="center">

<img src="public/favicon.svg" alt="Agent Lab" width="52" height="52" />

# Agent Lab

**Schreib Zeile für Zeile einen lauffähigen Agent im Browser — interaktiver Agent-Praxiskurs für TypeScript-Entwickler**

<p>
  <img src="https://img.shields.io/badge/Next.js-16.5-111111?logo=nextdotjs&logoColor=white" alt="Next.js 16.5" />
  <img src="https://img.shields.io/badge/React-19-149eca?logo=react&logoColor=white" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-5-3178c6?logo=typescript&logoColor=white" alt="TypeScript 5" />
  <img src="https://img.shields.io/badge/Sandbox-QuickJS_WASM-1f7a4d" alt="QuickJS WASM" />
  <img src="https://img.shields.io/badge/Courses-2_Kurse_%2F_78_Lektionen-1a4be0" alt="2 Kurse / 78 Lektionen" />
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
  <strong>Deutsch</strong> ·
  <a href="README.pt.md">Português</a> ·
  <a href="README.ru.md">Русский</a> ·
  <a href="README.ar.md">العربية</a> ·
  <a href="README.hi.md">हिन्दी</a> ·
  <a href="README.it.md">Italiano</a> ·
  <a href="README.nl.md">Nederlands</a> ·
  <a href="README.pl.md">Polski</a> ·
  <a href="README.tr.md">Türkçe</a> ·
  <a href="README.vi.md">Tiếng Việt</a> ·
  <a href="README.th.md">ไทย</a> ·
  <a href="README.id.md">Bahasa Indonesia</a> ·
  <a href="README.uk.md">Українська</a>
</p>

<p>
  <a href="#kursübersicht">Kursübersicht</a> ·
  <a href="#vorschau-der-oberfläche">Vorschau der Oberfläche</a> ·
  <a href="#kernfunktionen">Kernfunktionen</a> ·
  <a href="#mehrsprachigkeit">Mehrsprachigkeit</a> ·
  <a href="#schnellstart">Schnellstart</a> ·
  <a href="#häufige-befehle">Häufige Befehle</a> ·
  <a href="#projektstruktur">Projektstruktur</a> ·
  <a href="#dokumentation-und-architekturentscheidungen">Dokumentation und Architekturentscheidungen</a>
</p>

<br />

<img src="docs/images/de/home.jpg" alt="Startseite von Agent Lab: Kursvorstellung und Vorschau einer Lektion" width="840" />

</div>

---

## Was ist Agent Lab?

**Agent Lab** ist eine interaktive Plattform für Agent-Entwicklungskurse, die komplett im Browser läuft. Jede Lektion ist eine kompakte Ein-Datei-Übung in TypeScript (15–40 Zeilen) rund um ein konkretes Problem und folgt stets demselben Dreischritt:

1. **Startercode ausführen**: Zuerst führst du Code aus, der zwar läuft, aber das falsche Ergebnis liefert — so siehst du sofort, wo das Problem liegt.
2. **Grauen Platzhaltercode abtippen**: Die fehlenden Zeilen erscheinen als graue Vorlage. Korrekte Zeichen erhalten Syntax-Highlighting, Tippfehler werden rot markiert; mit `Tab` vervollständigst du eine ganze Zeile, oder du blendest die graue Vorlage aus und schreibst frei.
3. **Einreichen und Execution-Trace prüfen**: Die Plattform ruft deine exportierte Funktion mit verschiedenen Eingaben auf und prüft das Verhalten anhand einzelner Assertions (ohne auf eine bestimmte Schreibweise festzunageln). Jeder Lauf protokolliert Runde für Runde den vollständigen `input` ans Modell, den zurückgegebenen `output`, Tool-Aufrufe, Dateiänderungen und das Session-Protokoll.

> **Grenze zwischen Mock-Modell und echten Modellaufrufen**  
> Die Pflichtlektionen verwenden standardmäßig ein deterministisches **Mock-Modell**, dessen Request-/Response-Struktur der OpenAI Responses API entspricht: Du brauchst keinen API Key, und dieselbe Eingabe liefert immer dieselbe Antwort für zuverlässige Checks. Das Mock-Modell antwortet ausschließlich nach den Kursregeln und spiegelt nicht die Fähigkeiten eines echten Modells wider. Wenn du in der Kopfleiste einer Lektion „Echtes Modell“ aktivierst und Basis-URL, Modellname sowie Key einträgst, sendet „Ausführen“ Requests direkt aus dem Browser an OpenAI, DeepSeek oder andere zur Responses API kompatible Dienste; „Einreichen“ prüft weiterhin gegen das Mock-Modell.

---

## Kursübersicht

Die Plattform umfasst derzeit **2 eigenständige Kurse mit insgesamt 78 Lektionen** (jeweils 5–10 Minuten, direkt ausführbar in der QuickJS-Sandbox im Browser):

| Kurs | Kurs-ID | Pflicht | Wahl | Ergebnis und Übungsumgebung |
| --- | --- | --- | --- | --- |
| **Einen Agent von Grund auf bauen** | `build-agent` | 9 Kap. · 39 Lekt. | 8 Lekt. (E1–E8) | Vom einzelnen Aufruf über Tools, Loop, Kontext, strukturierte Ausgaben, Retries, Sicherheitsgrenzen bis zur Evaluation; nach Abschluss von Lektion 8.1 lässt sich `my-mini-agent.zip` (ca. 150 Zeilen) herunterladen und lokal mit Bun / Node.js 24 ausführen |
| **Einen Coding Agent von Grund auf bauen** | `coding-agent` | 8 Kap. · 28 Lekt. | 3 Lekt. (E1–E3) | Angelehnt an das Open-Source-Projekt `pi` (MIT): Im In-Memory-Übungsprojekt `shop` läuft `npm test` wirklich; du implementierst `read`/`write`/`edit`/`bash`, System-Prompts, `AGENTS.md`, Komprimierung, Safety-Hooks sowie JSONL-Session-Bäume und setzt am Ende `mini pi` zusammen |

<details>
<summary>Vollständigen Kapitelplan beider Kurse aufklappen</summary>

### 1. Einen Agent von Grund auf bauen (`build-agent`)

| Kap. | Thema | Ziel | Lektionen |
| :-: | --- | --- | :-: |
| 0 | Ein Modell ist eine Funktion | Ein Modell aufrufen und verstehen, was es sehen kann | 4 |
| 1 | Das Modell Tools anfordern lassen | Das Modell fordert ein Tool an, das Programm führt es aus und liefert das Ergebnis zurück | 6 |
| 2 | Der Agent Loop | Das Hin und Her in eine Schleife packen und sicherstellen, dass sie terminiert und beobachtbar bleibt | 6 |
| 3 | Kontext | Bei wachsenden Gesprächen die Länge abschätzen, per Sliding Window kürzen und per Zusammenfassung komprimieren | 5 |
| 4 | Strukturierte Ausgaben | JSON Schema, Zod-Validierung, Fehlerreparatur und Arithmetik im Programmcode | 4 |
| 5 | Fehler und Retries | Fehlerklassifizierung, Exponential Backoff, Idempotenz und resiliente Schleifen | 4 |
| 6 | Sicherheitsgrenzen | Tool-Whitelist, Bestätigung riskanter Aktionen, Schutz vor Prompt Injection und Prinzip der minimalen Rechte | 5 |
| 7 | Evaluation | Verhaltensbasierte Eval-Fälle, Trace-Prüfungen, LLM Judge und Prompt-Regressionstests | 4 |
| 8 | Abschlussprojekt | Nur Anforderungen und Checks: eigene Tools an den Minimal-Agent anbinden und das lokale Paket exportieren | 1 |
| E | Wahlmodule (E1–E8) | Streaming, MCP-Client und -Server, Plan-and-Execute, Sub-Agent, Checkpoints, sitzungsübergreifendes Gedächtnis sowie Vergleich mit LangGraph / Agents SDK | 8 |

### 2. Einen Coding Agent von Grund auf bauen (`coding-agent`)

| Kap. | Thema | Ziel | Lektionen |
| :-: | --- | --- | :-: |
| 0 | Vom Chat zum Coding Agent | Dem Modell Dateien geben, es bei Bedarf weitere lesen lassen und bis zur fertigen Antwort loopen | 3 |
| 1 | Lesen: Projekt erfassen | Die Read-only-Tools `ls`, `read` (abschnittsweises Lesen) und `grep` sowie einen Read-only-Assistenten bauen | 4 |
| 2 | Ändern: write und edit | Neue Dateien anlegen, exakte Ersetzungen durchführen, Eindeutigkeit prüfen und atomare Mehrfachänderungen umsetzen | 5 |
| 3 | Ausführen: bash und Tests | Befehle ausführen und Ausgabe/Exit-Code zurückgeben, Tail-Kürzung, Timeout-Abbruch und Tests reparieren | 4 |
| 4 | Prompts und Kontext | System-Prompt aus Tool-Definitionen erzeugen, `AGENTS.md` nach oben hin suchen und per Zusammenfassung komprimieren | 4 |
| 5 | Hooks und Steuerung | Pre-Tool-Hooks, Bestätigung riskanter Befehle, geschützte Pfade und Eingreifen des Nutzers während des Laufs | 4 |
| 6 | Sessions | Persistente JSONL-Sessions, Wiederaufnahme nach Unterbrechung und Verzweigen im Session-Baum | 3 |
| 7 | Abschlussprojekt | Nur Anforderungen und Checks: `mini pi` zusammensetzen und das gesamte Projekt `shop` reparieren | 1 |
| E | Wahlmodule (E1–E3) | Fortschritts-Events aus der Schleife, Diffs nur für Menschen und Bestätigungsstrategien im Headless-Modus | 3 |

</details>

---

## Vorschau der Oberfläche

| Einzelne Check-Ergebnisse nach dem Einreichen | Aufklappbarer Execution-Trace für jeden Lauf |
| --- | --- |
| <img src="docs/images/de/lesson-checks.jpg" alt="Lektionsseite: Platzhaltercode fertig ausgefüllt und eingereicht, alle 4 Checks bestanden" /> | <img src="docs/images/de/lesson-trace.jpg" alt="Trace-Panel der Lektion: Modell-Request, Aufruf von get_weather und Ergebnis" /> |

<img src="docs/images/de/coding-agent.jpg" alt="Kursseite „Einen Coding Agent von Grund auf bauen“: mini pi behebt fehlgeschlagene Tests im Projekt shop" width="840" />

---

## Kernfunktionen

- **QuickJS-WASM-Sandbox im Browser**: Entfernt TypeScript-Typen in einem Web Worker mit `ts-blank-space` und führt den Code isoliert in `quickjs-emscripten` aus — inklusive Abbruch von Endlosschleifen, Timeout-Schutz, Streaming-Ausgabe, Live-Trace und interaktivem `confirm()`-Dialog.
- **Durchgängige Beobachtungs-Panels**: Der Workspace bietet sechs integrierte Panels — „Ausgabe“, „Trace“, „Checks“, „Session-Datei“ (JSONL-Baum), „Projekt“ (Verzeichnisbaum und zeilenweiser Diff) sowie „Bereitgestellt“ (Quellcode bereitgestellter Hilfsfunktionen).
- **Kompatibel zur OpenAI Responses API**: Du schreibst direkt `client.responses.create(...)`, `input`, `function_call` und `function_call_output`, sodass dein Code ohne Umbau mit dem offiziellen SDK läuft. Bei konfiguriertem echtem Modell gehen Requests direkt vom Browser an den Ziel-Endpunkt, ohne unseren Server zu durchlaufen (siehe [ADR 0003](docs/adr/0003-transient-model-credentials.md)).
- **Lokal ausführbares Exportpaket zum Abschluss**: Nach Bestehen der Abschlusslektion 8.1 von `build-agent` kannst du `my-mini-agent.zip` (mit `mini-agent.ts`, `runtime.ts`, `checks.ts`, `README.md`) mit einem Klick herunterladen und lokal über `bun` oder `node` (Node.js 24+) starten.
- **Keine Registrierung, rein lokale Speicherung**: Lernfortschritt, Code-Entwürfe, Panel-Breiten und geöffnete Hinweise bleiben ausschließlich im `localStorage` deines Browsers und werden nicht auf einen Server hochgeladen.
- **Native Mehrsprachigkeit**: Auf Basis von [`next-intl`](https://next-intl.dev) (MIT) und `proxy.ts` in Next.js 16 stehen die gesamte Oberfläche und alle 78 Lektionen in 20 wichtigen Sprachen bereit — inklusive automatischer Sprachverhandlung, dauerhaftem manuellem Wechsel, `hreflang`-Metadaten und RTL-Layout für Arabisch.

---

## Mehrsprachigkeit

Das Projekt unterstützt **20 weit verbreitete Sprachen** und folgt standardmäßig **automatisch der Browsersprache** (`src/proxy.ts` wertet `Accept-Language` aus und leitet auf `/<locale>` weiter; Sprachen außerhalb dieser 20 fallen auf `en` zurück). Erst wenn du die Sprache manuell im Sprachumschalter wechselst, wird deine Auswahl im Cookie `agent-lab-locale` gespeichert; das direkte Öffnen eines geteilten Sprachlinks überschreibt deine Standard-Browsersprache nicht.

<details>
<summary>Alle 20 unterstützten Sprachen und Routenpräfixe anzeigen</summary>

| Code | Sprache (Eigenname) | Routenbeispiel | Schreibrichtung |
| --- | --- | --- | :-: |
| `zh-CN` | 简体中文 | `/zh-CN` | LTR |
| `zh-TW` | 繁體中文 | `/zh-TW` | LTR |
| `en` | English (Fallback) | `/en` | LTR |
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

## Schnellstart

### Voraussetzungen

- **Node.js** `>= 22.13.0`
- **pnpm** `11.7.0` (siehe `packageManager` in [`package.json`](package.json))

### Installation und Start

```sh
git clone https://github.com/DeepenLau/learn-build-agent.git
cd learn-build-agent
pnpm install --frozen-lockfile
pnpm dev
```

Öffne danach [http://localhost:4000](http://localhost:4000) (automatische Weiterleitung auf `/<locale>` anhand deiner Browsersprache).

> `pnpm dev` und `pnpm build` führen automatisch vorab `pnpm prepare:runtime` aus, um den Web Worker, QuickJS WASM und die in der Sandbox genutzte Zod-Runtime nach `public/runtime/` und `src/lib/lessons/generated/` zu bündeln.

### Routenübersicht

| Route | Beschreibung |
| --- | --- |
| `/[locale]` | Startseite (Lernmethode, Live-Vorschau und Einstieg zu allen Kursen) |
| `/[locale]/courses/[courseId]` | Kursseite mit vollständigem Kursplan (`build-agent` / `coding-agent`) |
| `/[locale]/learn/[courseId]` | Kursübersicht (Kapitelliste und lokal gespeicherter Fortschritt) |
| `/[locale]/learn/[courseId]/[lessonId]` | Lektions-Workspace (Lektionstext, Code-Editor, Ausführen/Einreichen und Beobachtungs-Panels) |

Ältere Routen (z. B. `/learn/<lessonId>`, `/lessons`, `/curriculum`) bleiben als Weiterleitungen erhalten und ergänzen automatisch das passende Sprachpräfix.

---

## Häufige Befehle

| Befehl | Zweck |
| --- | --- |
| `pnpm dev` | Bereitet die Sandbox-Runtime vor und startet den Entwicklungsserver auf Port `4000` |
| `pnpm build` | Bereitet die Sandbox-Runtime vor und erstellt das Produktions-Bundle (inkl. statischem Pre-Rendering für alle 20 Sprachen) |
| `pnpm start` | Startet den Produktionsserver |
| `pnpm test` | Führt die komplette Testsuite aus (Sandbox-Prüfung aller 78 Lektionen, simulierte Shell, Trace, Sessions, Real-Model-Bridge, Exportpaket und i18n-Checks für 20 Sprachen) |
| `pnpm lint` | Führt ESLint aus |
| `pnpm typecheck` | Erzeugt Next.js-Routentypen und führt den strikten TypeScript-Check aus |
| `pnpm format:lessons` | Formatiert Startercode und Referenzlösungen aller Lektionen mit Prettier |
| `pnpm prepare:runtime` | Bündelt QuickJS WASM und die Web-Worker-Runtime separat neu |

Einzelne Testsuites gezielt ausführen:

```sh
# Nur alle Lektionen des Kurses coding-agent prüfen
COURSE=coding-agent pnpm exec tsx --test tests/lessons.test.ts

# Nur Wörterbücher, Lektionsübersetzungen und Routenverhandlung für alle 20 Sprachen prüfen
pnpm exec tsx --test tests/i18n.test.ts
```

---

## Technologie-Stack

| Bereich | Auswahl |
| --- | --- |
| Framework & Routing | Next.js 16.5 (App Router, `cacheComponents`, `partialPrefetching`, `proxy.ts`), React 19 |
| Internationalisierung | `next-intl` v4 (Routing für 20 Sprachen, bedarfsgerechtes Laden der Wörterbücher, RTL-Unterstützung) |
| Styling & Komponenten | Tailwind CSS v4 (`@tailwindcss/turbopack`), Base UI + shadcn-Komponenten, Lucide-Icons, `react-resizable-panels` |
| Sandbox & Ausführung | `quickjs-emscripten` (Web Worker WASM), `ts-blank-space`, Zod v4, Prettier, `diff` |
| Tests & Build | Nativer Node.js-Test-Runner (`tsx --test`), esbuild, TypeScript 5, ESLint 9 |

---

## Projektstruktur

```text
.
├── src/
│   ├── proxy.ts                      # Next.js 16 Proxy (next-intl-Sprachverhandlung und Weiterleitungen alter Routen)
│   ├── app/
│   │   ├── [locale]/
│   │   │   ├── (site)/               # Startseite und Kursseiten (eigenes Root-Layout)
│   │   │   └── (app)/                # Kursübersicht und Lektions-Workspace (Tailwind + shadcn Root-Layout)
│   │   ├── global-not-found.tsx      # Globale 404-Fallback-Seite
│   │   └── globals.css               # Semantische Design-Variablen sowie Hell-/Dunkel-Theme
│   ├── components/
│   │   ├── ui/                       # Base UI / shadcn Basiskomponenten
│   │   ├── site/                     # Navigation, Demo-Karten und Sprachumschalter der Marketing-Seiten
│   │   └── lessons/                  # Workspace, Editor, Trace-/Projekt-/Session-Panels, Einstellungen für echte Modelle
│   ├── i18n/
│   │   ├── config.ts                 # Metadaten der 20 Sprachen und Schreibrichtungen
│   │   ├── routing.ts                # next-intl-Routing-Konfiguration, Sprachverhandlung und hreflang-Erzeugung
│   │   ├── request.ts                # next-intl-Server-Request-Konfiguration
│   │   ├── messages/<locale>.json    # UI- und Website-Wörterbücher für alle 20 Sprachen
│   │   └── lessons/<locale>.json     # Übersetzungs-Overlays für Kurse/Kapitel/Lektionen in den 19 Zielsprachen
│   └── lib/
│       ├── courses.ts                # Kursregister der Plattform
│       └── lessons/
│           ├── catalog.ts            # Zentraler Einstiegspunkt für alle Kursdaten
│           ├── chapters/             # „Einen Agent von Grund auf bauen“: Kapitel 0–8 und Wahlmodule E1–E8
│           ├── coding/               # „Einen Coding Agent von Grund auf bauen“: alle Kapitel und virtuelle Projekt-Runtime
│           ├── export/               # Erzeugung des Abschluss-Archivs (mini-agent.ts / runtime.ts / checks.ts)
│           ├── guest-runtime.ts      # Allgemeine Sandbox-Runtime und deterministisches Mock-Modell
│           ├── real-model.ts         # Direkte Browser-Bridge zu echten Modellen und SSE-Parser
│           └── runner.ts / worker.ts # QuickJS-WASM-Sandbox und Web-Worker-Kommunikation
├── scripts/
│   ├── prepare-runtime.mjs           # Bündelt Worker, QuickJS WASM und Sandbox-Zod
│   └── format-lessons.mjs            # Formatiert den Code aller Lektionen im Batch
├── tests/                            # Tests für Lektionen, Sandbox, Trace, Sessions, echte Modelle, Export und i18n
└── docs/                             # Screenshots, Agent-Workflow-Hinweise und Architekturentscheidungen (ADR)
```

---

## Mitwirken und neue Kurse hinzufügen

- **Lektionen ändern oder ergänzen**:
  1. Die Kursinhalte liegen in [`src/lib/lessons/chapters/`](src/lib/lessons/chapters) (`build-agent`) und [`src/lib/lessons/coding/`](src/lib/lessons/coding) (`coding-agent`) und werden in [`src/lib/lessons/catalog.ts`](src/lib/lessons/catalog.ts) sowie [`src/lib/courses.ts`](src/lib/courses.ts) registriert.
  2. Führe nach Änderungen am Starter- oder Übungscode `pnpm format:lessons` aus, damit die Formatierung einheitlich bleibt.
  3. Aktualisiere entsprechend `src/i18n/lessons/<locale>.json` (bzw. `src/i18n/messages/<locale>.json` für UI-Texte).
- **Prüfung vor dem Einreichen**: Stelle sicher, dass `pnpm test`, `pnpm lint`, `pnpm typecheck` und `pnpm build` fehlerfrei durchlaufen.
- **Richtlinien**: Hinweise zum Mitwirken findest du in [`CONTRIBUTING.md`](CONTRIBUTING.md), Sicherheitsinformationen in [`SECURITY.md`](SECURITY.md), verbindliche Fachbegriffe in [`GLOSSARY.md`](GLOSSARY.md) sowie Entwicklungs- und Inhaltsstandards in [`AGENTS.md`](AGENTS.md).

---

## Lizenz

Dieses Projekt steht unter der [MIT License](LICENSE). Urheberrechts- und Lizenzhinweise zu verwendeten Open-Source-Komponenten und Assets von Drittanbietern findest du in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

---

## Dokumentation und Architekturentscheidungen

- **Produkt & Design**: [PRODUCT.md](PRODUCT.md) · [DESIGN.md](DESIGN.md) · [GLOSSARY.md](GLOSSARY.md)
- **Architekturentscheidungen (ADR)**:
  - [ADR 0001: Lokale Kursübungen](docs/adr/0001-local-course-practice.md)
  - [ADR 0002: Kursübungen im Browser](docs/adr/0002-browser-course-practice.md)
  - [ADR 0003: Temporäre Modell-Zugangsdaten und direkte Browser-Requests](docs/adr/0003-transient-model-credentials.md)
  - [ADR 0006: Modellentscheidungen und programmatische Validierung](docs/adr/0006-model-decisions-and-program-validation.md)
  - [ADR 0007: Persistente Aufgaben-Checkpoints](docs/adr/0007-durable-task-checkpoints.md)
  - [ADR 0010: Ein-Datei-Mitmachlektionen](docs/adr/0010-single-file-type-along-lessons.md)
