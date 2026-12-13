<div align="center">

<img src="public/favicon.svg" alt="Agent Lab" width="52" height="52" />

# Agent Lab

**Scrivi un Agent funzionante riga per riga nel browser — Corso pratico interattivo per sviluppatori TypeScript**

<p>
  <img src="https://img.shields.io/badge/Next.js-16.5-111111?logo=nextdotjs&logoColor=white" alt="Next.js 16.5" />
  <img src="https://img.shields.io/badge/React-19-149eca?logo=react&logoColor=white" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-5-3178c6?logo=typescript&logoColor=white" alt="TypeScript 5" />
  <img src="https://img.shields.io/badge/Sandbox-QuickJS_WASM-1f7a4d" alt="QuickJS WASM" />
  <img src="https://img.shields.io/badge/Courses-2_corsi_%2F_78_lezioni-1a4be0" alt="2 corsi / 78 lezioni" />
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
  <strong>Italiano</strong> ·
  <a href="README.nl.md">Nederlands</a> ·
  <a href="README.pl.md">Polski</a> ·
  <a href="README.tr.md">Türkçe</a> ·
  <a href="README.vi.md">Tiếng Việt</a> ·
  <a href="README.th.md">ไทย</a> ·
  <a href="README.id.md">Bahasa Indonesia</a> ·
  <a href="README.uk.md">Українська</a>
</p>

<p>
  <a href="#panoramica-dei-corsi">Panoramica dei corsi</a> ·
  <a href="#anteprima-dellinterfaccia">Anteprima dell'interfaccia</a> ·
  <a href="#funzionalità-principali">Funzionalità principali</a> ·
  <a href="#supporto-multilingua">Supporto multilingua</a> ·
  <a href="#avvio-rapido">Avvio rapido</a> ·
  <a href="#comandi-principali">Comandi principali</a> ·
  <a href="#struttura-del-progetto">Struttura del progetto</a> ·
  <a href="#documentazione-e-registri-delle-decisioni">Documentazione e registri delle decisioni</a>
</p>

<br />

<img src="docs/images/it/home.jpg" alt="Homepage di Agent Lab: presentazione dei corsi e anteprima dell'area di lavoro delle lezioni" width="840" />

</div>

---

## Cos'è

**Agent Lab** è un corso interattivo di sviluppo di Agent che gira interamente nel browser. Ogni lezione è un esercizio TypeScript in un singolo file da 15–40 righe incentrato su un problema concreto, con un ritmo fisso in tre passaggi:

1. **Esegui il codice iniziale**: avvia prima un programma che si esegue ma produce il risultato sbagliato, così da vedere subito dov'è il problema.
2. **Scrivi guidato dal codice segnaposto**: le righe da scrivere compaiono come segnaposto in grigio; digitando correttamente torna la colorazione, mentre gli errori vengono evidenziati in rosso. Puoi completare una riga con `Tab` oppure nascondere i suggerimenti in grigio e scrivere da zero.
3. **Invia per la verifica e ispeziona la traccia**: la piattaforma invoca la funzione che hai esportato con diversi input e verifica ogni comportamento con asserzioni mirate (senza confrontare lo stile del codice). Ogni esecuzione registra turno per turno l'`input` completo inviato al modello, l'`output` restituito, le chiamate ai tool, le modifiche ai file e il log di sessione.

> **Confine tra modello simulato e chiamate reali**  
> Le lezioni principali usano per impostazione predefinita un **modello simulato** deterministico con la stessa struttura di richiesta/risposta della OpenAI Responses API: non serve alcuna API Key e lo stesso input produce sempre la stessa risposta, garantendo verifiche affidabili. Il modello simulato risponde solo secondo le regole del corso e non rappresenta le capacità di un modello reale. Attivando **Modello reale** nella barra superiore della lezione e inserendo URL del servizio, nome del modello e API Key, il pulsante **Esegui** di ogni lezione invierà richieste direttamente dal browser verso OpenAI, DeepSeek o altri provider compatibili con la Responses API; le verifiche di **Invia** usano sempre il modello simulato.

---

## Panoramica dei corsi

Il sito include attualmente **2 corsi indipendenti per un totale di 78 lezioni** (5–10 minuti ciascuna, eseguite direttamente nella sandbox QuickJS del browser):

| Corso | ID corso | Obbligatorie | Opzionali | Risultato principale e ambiente di pratica |
| --- | --- | --- | --- | --- |
| **Costruire un Agent da zero** | `build-agent` | 9 capitoli · 39 lezioni | 8 lezioni (E1–E8) | Dalla singola chiamata al modello fino a tool, loop, contesto, output strutturato, retry, limiti di sicurezza e valutazione; superando il progetto finale 8.1 puoi scaricare `my-mini-agent.zip` (~150 righe) ed eseguirlo in locale con Bun / Node.js 24 |
| **Costruire un coding agent da zero** | `coding-agent` | 8 capitoli · 28 lezioni | 3 lezioni (E1–E3) | Ispirato al progetto open-source `pi` (MIT), esegue davvero `npm test` nel progetto virtuale in memoria `shop`, implementa `read`/`write`/`edit`/`bash`, system prompt, `AGENTS.md`, compressione, hook di sicurezza e alberi di sessione JSONL fino ad assemblare `mini pi` |

<details>
<summary>Espandi per vedere il programma completo di entrambi i corsi</summary>

### 1. Costruire un Agent da zero (`build-agent`)

| Cap. | Argomento | Obiettivo | Lezioni |
| :-: | --- | --- | :-: |
| 0 | Un modello è una funzione | Imparare a chiamare il modello e capire cosa riesce a vedere | 4 |
| 1 | Far richiedere tool al modello | Il modello richiede un tool, il programma lo esegue e restituisce il risultato | 6 |
| 2 | L'Agent loop | Mettere lo scambio botta e risposta in un ciclo, garantendo terminazione e osservabilità | 6 |
| 3 | Contesto | Quando la conversazione si allunga, stimare la lunghezza, applicare taglio a finestra scorrevole e compressione tramite riepilogo | 5 |
| 4 | Output strutturato | JSON Schema, validazione con Zod, recupero dagli errori e aritmetica lato programma | 4 |
| 5 | Errori e retry | Classificazione degli errori, backoff esponenziale, idempotenza e cicli resilienti | 4 |
| 6 | Limiti di sicurezza | Whitelist dei tool, conferma per azioni rischiose, difesa da prompt injection e principio del privilegio minimo | 5 |
| 7 | Valutazione | Casi di valutazione comportamentale, ispezione della traccia, LLM Judge e regressioni dei prompt | 4 |
| 8 | Progetto finale | Solo requisiti e verifiche: collega tool personalizzati all'Agent minimale ed esporta il pacchetto locale | 1 |
| E | Approfondimenti (E1–E8) | Output in streaming, client e server MCP, Plan-and-Execute, Sub-Agent, checkpoint, memoria tra sessioni, confronto con LangGraph / Agents SDK | 8 |

### 2. Costruire un coding agent da zero (`coding-agent`)

| Cap. | Argomento | Obiettivo | Lezioni |
| :-: | --- | --- | :-: |
| 0 | Dalla chat al coding agent | Passare file al modello, fargli leggere file su richiesta e continuare il ciclo finché non ha finito | 3 |
| 1 | Lettura: esplorare il progetto | Implementare i tool di sola lettura `ls`, `read` (lettura a segmenti) e `grep` e un assistente di sola lettura | 4 |
| 2 | Modifica: write ed edit | Creare nuovi file, fare sostituzioni esatte, verificare l'unicità ed eseguire modifiche multiple atomiche | 5 |
| 3 | Esecuzione: bash e test | Eseguire comandi restituendo output/codice di uscita, troncamento della coda, interruzione per timeout e riparazione dei test | 4 |
| 4 | Prompt e contesto | Generare il system prompt dalle definizioni dei tool, risalire le directory per trovare `AGENTS.md` e comprimere tramite riepilogo | 4 |
| 5 | Hook e controllo | Hook di intercettazione pre-tool, conferma per comandi pericolosi, percorsi protetti e intervento dell'utente durante l'esecuzione | 4 |
| 6 | Sessioni | Sessioni JSONL persistenti, ripresa dopo interruzione e cambio ramo nell'albero di sessione | 3 |
| 7 | Progetto finale | Solo requisiti e verifiche: assembla `mini pi` per riparare l'intero progetto `shop` | 1 |
| E | Approfondimenti (E1–E3) | Eventi di avanzamento del ciclo, diff solo per l'utente e strategie di conferma in modalità headless | 3 |

</details>

---

## Anteprima dell'interfaccia

| Verifica ogni controllo dopo l'invio | Esplora la traccia completa di ogni esecuzione |
| --- | --- |
| <img src="docs/images/it/lesson-checks.jpg" alt="Pagina della lezione: dopo aver completato il codice segnaposto e inviato, tutte e 4 le verifiche sono superate" /> | <img src="docs/images/it/lesson-trace.jpg" alt="Pannello Traccia della lezione: richiesta al modello, chiamata al tool get_weather e risultato" /> |

<img src="docs/images/it/coding-agent.jpg" alt="Pagina del corso Costruire un coding agent da zero: mini pi ripara i test falliti nel progetto shop" width="840" />

---

## Funzionalità principali

- **Sandbox QuickJS WASM nel browser**: rimuove i tipi TypeScript con `ts-blank-space` all'interno di un Web Worker ed esegue il codice nella sandbox `quickjs-emscripten`, con interruzione dei cicli infiniti, protezione timeout, output in streaming, traccia di esecuzione in tempo reale e finestre `confirm()` interattive.
- **Pannelli di osservabilità completi**: l'area di lavoro della lezione integra sei pannelli — **Output**, **Traccia**, **Verifiche**, **Sessione** (albero JSONL), **Progetto** (albero delle directory e diff riga per riga) e **Fornito** (codice sorgente delle funzioni fornite).
- **Allineato alla OpenAI Responses API**: nelle lezioni scrivi direttamente `client.responses.create(...)`, `input`, `function_call` e `function_call_output`, codice riutilizzabile direttamente con l'SDK ufficiale; quando configuri un modello reale, le richieste partono direttamente dal browser verso il provider scelto senza passare dal server di questo sito (vedi [ADR 0003](docs/adr/0003-transient-model-credentials.md)).
- **Pacchetto finale eseguibile in locale**: superata la lezione finale 8.1 di `build-agent`, puoi scaricare con un clic `my-mini-agent.zip` (contenente `mini-agent.ts`, `runtime.ts`, `checks.ts` e `README.md`) ed eseguirlo direttamente in locale con `bun` o `node` (Node.js 24+).
- **Nessuna registrazione, salvataggio 100% locale**: progressi, bozze di codice, larghezza dei pannelli e stato dei suggerimenti restano salvati nel `localStorage` del browser e non vengono mai inviati a un server.
- **Supporto multilingua nativo**: costruito su [`next-intl`](https://next-intl.dev) (MIT) e `proxy.ts` di Next.js 16, copre l'interfaccia del sito e tutte le 78 lezioni in 20 lingue principali, con negoziazione automatica della lingua, persistenza della scelta manuale, metadati `hreflang` e layout RTL per l'arabo.

---

## Supporto multilingua

Il progetto supporta **20 lingue principali**. La lingua predefinita **segue automaticamente la lingua del browser dell'utente** (`src/proxy.ts` legge `Accept-Language` e reindirizza a `/<locale>`, ricadendo su `en` se la lingua del browser non è tra le 20 supportate). La preferenza viene salvata nel cookie `agent-lab-locale` solo quando l'utente cambia lingua manualmente tramite il selettore; aprire un link condiviso in una lingua specifica non sovrascrive la lingua predefinita del browser.

<details>
<summary>Visualizza tutte le 20 lingue supportate e i relativi prefissi di route</summary>

| Codice | Lingua (nome nativo) | Esempio di route | Direzione testo |
| --- | --- | --- | :-: |
| `zh-CN` | 简体中文 | `/zh-CN` | LTR |
| `zh-TW` | 繁體中文 | `/zh-TW` | LTR |
| `en` | English (fallback) | `/en` | LTR |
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

## Avvio rapido

### Requisiti di ambiente

- **Node.js** `>= 22.13.0`
- **pnpm** `11.7.0` (vedi `packageManager` in [`package.json`](package.json))

### Installazione e avvio

```sh
git clone https://github.com/DeepenLau/learn-build-agent.git
cd learn-build-agent
pnpm install --frozen-lockfile
pnpm dev
```

Una volta avviato, apri [http://localhost:4000](http://localhost:4000) (verrai reindirizzato automaticamente a `/<locale>` in base alla lingua del browser).

> `pnpm dev` e `pnpm build` eseguono automaticamente prima `pnpm prepare:runtime`, che impacchetta il Web Worker, QuickJS WASM e il runtime Zod usato nella sandbox dentro `public/runtime/` e `src/lib/lessons/generated/`.

### Mappa delle route

| Route | Descrizione |
| --- | --- |
| `/[locale]` | Homepage del sito (metodo di studio, anteprima interattiva e accesso a tutti i corsi) |
| `/[locale]/courses/[courseId]` | Pagina di presentazione del corso e programma completo (`build-agent` / `coding-agent`) |
| `/[locale]/learn/[courseId]` | Catalogo del corso (elenco dei capitoli e progressi salvati in locale) |
| `/[locale]/learn/[courseId]/[lessonId]` | Area di lavoro della lezione (testo, editor di codice, Esegui/Invia e pannelli di osservazione) |

Le vecchie route (come `/learn/<lessonId>`, `/lessons`, `/curriculum`) mantengono un reindirizzamento automatico verso i nuovi percorsi completando il prefisso della lingua.

---

## Comandi principali

| Comando | Scopo |
| --- | --- |
| `pnpm dev` | Prepara il runtime della sandbox e avvia il server di sviluppo sulla porta `4000` |
| `pnpm build` | Prepara il runtime della sandbox e crea la build di produzione (incluso il prerendering statico per tutte le 20 lingue) |
| `pnpm start` | Avvia il server di produzione |
| `pnpm test` | Esegue l'intera suite di test (verifica sandbox di tutte le 78 lezioni, shell simulata, tracce, sessioni, bridge per modelli reali, pacchetto esportato e validazione i18n delle 20 lingue) |
| `pnpm lint` | Esegue il controllo del codice con ESLint |
| `pnpm typecheck` | Genera i tipi delle route Next.js ed esegue il controllo rigoroso dei tipi TypeScript |
| `pnpm format:lessons` | Formatta con Prettier il codice iniziale e le soluzioni di riferimento di tutte le lezioni |
| `pnpm prepare:runtime` | Ricompila separatamente il runtime QuickJS WASM e il Worker |

Per eseguire una singola suite di test su richiesta:

```sh
# Verifica solo tutte le lezioni del corso coding-agent
COURSE=coding-agent pnpm exec tsx --test tests/lessons.test.ts

# Verifica solo dizionari, struttura delle traduzioni e negoziazione delle route per le 20 lingue
pnpm exec tsx --test tests/i18n.test.ts
```

---

## Stack tecnologico

| Categoria | Scelte |
| --- | --- |
| Framework e routing | Next.js 16.5 (App Router, `cacheComponents`, `partialPrefetching`, `proxy.ts`), React 19 |
| Internazionalizzazione | `next-intl` v4 (routing in 20 lingue, caricamento on-demand dei dizionari, supporto RTL) |
| Stili e componenti | Tailwind CSS v4 (`@tailwindcss/turbopack`), componenti Base UI + shadcn, icone Lucide, `react-resizable-panels` |
| Sandbox ed esecuzione | `quickjs-emscripten` (Web Worker WASM), `ts-blank-space`, Zod v4, Prettier, `diff` |
| Test e build | Test runner nativo di Node.js (`tsx --test`), esbuild, TypeScript 5, ESLint 9 |

---

## Struttura del progetto

```text
.
├── src/
│   ├── proxy.ts                      # Next.js 16 Proxy (negoziazione lingua next-intl e redirect route legacy)
│   ├── app/
│   │   ├── [locale]/
│   │   │   ├── (site)/               # Homepage e pagine di presentazione dei corsi (layout radice separato)
│   │   │   └── (app)/                # Catalogo dei corsi e area di lavoro delle lezioni (layout Tailwind + shadcn)
│   │   ├── global-not-found.tsx      # Pagina 404 globale di fallback
│   │   └── globals.css               # Variabili semantiche di design e temi chiaro/scuro
│   ├── components/
│   │   ├── ui/                       # Componenti base Base UI / shadcn
│   │   ├── site/                     # Navigazione del sito, card dimostrative e selettore lingua
│   │   └── lessons/                  # Area di lavoro, editor, pannelli traccia/progetto/sessione, impostazioni modello reale
│   ├── i18n/
│   │   ├── config.ts                 # Metadati delle 20 lingue e direzione del testo
│   │   ├── routing.ts                # Configurazione routing next-intl, negoziazione e generazione hreflang
│   │   ├── request.ts                # Configurazione richieste lato server di next-intl
│   │   ├── messages/<locale>.json    # Dizionari UI e sito per le 20 lingue
│   │   └── lessons/<locale>.json     # Livello di traduzione corsi/capitoli/lezioni per 19 lingue target
│   └── lib/
│       ├── courses.ts                # Registro dei corsi del sito
│       └── lessons/
│           ├── catalog.ts            # Punto di ingresso principale dei dati dei corsi
│           ├── chapters/             # "Costruire un Agent da zero" capitoli 0–8 e approfondimenti E1–E8
│           ├── coding/               # "Costruire un coding agent da zero" tutti i capitoli e runtime progetto virtuale
│           ├── export/               # Generatore archivio finale (mini-agent.ts / runtime.ts / checks.ts)
│           ├── guest-runtime.ts      # Runtime sandbox condiviso e modello simulato deterministico
│           ├── real-model.ts         # Bridge diretto browser-modello reale e parser SSE
│           └── runner.ts / worker.ts # Sandbox QuickJS WASM e comunicazione Web Worker
├── scripts/
│   ├── prepare-runtime.mjs           # Impacchettamento Worker, QuickJS WASM e Zod per sandbox
│   └── format-lessons.mjs            # Formattazione in blocco del codice delle lezioni
├── tests/                            # Test per lezioni, sandbox, tracce, sessioni, modello reale, export e i18n
└── docs/                             # Screenshot, guide ai workflow agent e registri delle decisioni architetturali (ADR)
```

---

## Contribuire e aggiungere nuovi corsi

- **Modificare o aggiungere lezioni**:
  1. I contenuti dei corsi risiedono in [`src/lib/lessons/chapters/`](src/lib/lessons/chapters) (`build-agent`) e [`src/lib/lessons/coding/`](src/lib/lessons/coding) (`coding-agent`), e vengono registrati in [`src/lib/lessons/catalog.ts`](src/lib/lessons/catalog.ts) e [`src/lib/courses.ts`](src/lib/courses.ts).
  2. Dopo aver modificato il codice iniziale o gli esercizi, esegui `pnpm format:lessons` per mantenere la formattazione coerente.
  3. Aggiorna di conseguenza `src/i18n/lessons/<locale>.json` (o `src/i18n/messages/<locale>.json` per i testi dell'interfaccia).
- **Verifiche prima del commit**: assicurati che `pnpm test`, `pnpm lint`, `pnpm typecheck` e `pnpm build` passino tutti senza errori.
- **Linee guida**: consulta [`CONTRIBUTING.md`](CONTRIBUTING.md) per contribuire, [`SECURITY.md`](SECURITY.md) per la sicurezza, [`GLOSSARY.md`](GLOSSARY.md) per la terminologia e [`AGENTS.md`](AGENTS.md) per le convenzioni di ingegneria e contenuti.

---

## Licenza

Questo progetto è open-source con [MIT License](LICENSE); le attribuzioni di copyright dei componenti e delle risorse open-source di terze parti sono elencate in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

---

## Documentazione e registri delle decisioni

- **Prodotto e design**: [PRODUCT.md](PRODUCT.md) · [DESIGN.md](DESIGN.md) · [GLOSSARY.md](GLOSSARY.md)
- **Registri delle decisioni architetturali (ADR)**:
  - [ADR 0001: Pratica dei corsi in locale](docs/adr/0001-local-course-practice.md)
  - [ADR 0002: Pratica dei corsi nel browser](docs/adr/0002-browser-course-practice.md)
  - [ADR 0003: Credenziali temporanee del modello e connessione diretta dal browser](docs/adr/0003-transient-model-credentials.md)
  - [ADR 0006: Decisioni del modello e validazione lato programma](docs/adr/0006-model-decisions-and-program-validation.md)
  - [ADR 0007: Checkpoint persistenti dei task](docs/adr/0007-durable-task-checkpoints.md)
  - [ADR 0010: Lezioni guidate su singolo file](docs/adr/0010-single-file-type-along-lessons.md)
