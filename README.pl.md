<div align="center">

<img src="public/favicon.svg" alt="Agent Lab" width="52" height="52" />

# Agent Lab

**Napisz działającego agenta linijka po linijce w przeglądarce — interaktywny kurs praktyczny dla programistów TypeScript**

<p>
  <img src="https://img.shields.io/badge/Next.js-16.5-111111?logo=nextdotjs&logoColor=white" alt="Next.js 16.5" />
  <img src="https://img.shields.io/badge/React-19-149eca?logo=react&logoColor=white" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-5-3178c6?logo=typescript&logoColor=white" alt="TypeScript 5" />
  <img src="https://img.shields.io/badge/Sandbox-QuickJS_WASM-1f7a4d" alt="QuickJS WASM" />
  <img src="https://img.shields.io/badge/Courses-2_kursy_%2F_78_lekcji-1a4be0" alt="2 kursy / 78 lekcji" />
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
  <a href="README.nl.md">Nederlands</a> ·
  <strong>Polski</strong> ·
  <a href="README.tr.md">Türkçe</a> ·
  <a href="README.vi.md">Tiếng Việt</a> ·
  <a href="README.th.md">ไทย</a> ·
  <a href="README.id.md">Bahasa Indonesia</a> ·
  <a href="README.uk.md">Українська</a>
</p>

<p>
  <a href="#przegląd-kursów">Przegląd kursów</a> ·
  <a href="#podgląd-interfejsu">Podgląd interfejsu</a> ·
  <a href="#główne-funkcje">Główne funkcje</a> ·
  <a href="#obsługa-wielu-języków">Obsługa wielu języków</a> ·
  <a href="#szybki-start">Szybki start</a> ·
  <a href="#najczęstsze-polecenia">Najczęstsze polecenia</a> ·
  <a href="#struktura-projektu">Struktura projektu</a> ·
  <a href="#dokumentacja-i-rejestr-decyzji">Dokumentacja i rejestr decyzji</a>
</p>

<br />

<img src="docs/images/pl/home.jpg" alt="Strona główna Agent Lab: przegląd kursów i podgląd widoku lekcji" width="840" />

</div>

---

## Co to jest

**Agent Lab** to interaktywny kurs tworzenia agentów uruchamiany bezpośrednio w przeglądarce. Każda lekcja to jednoplikowe ćwiczenie w TypeScript (15–40 linijek) skupione na konkretnym problemie i oparte na stałym, trzyetapowym rytmie:

1. **Uruchom kod startowy**: najpierw uruchom kod, który działa, ale zwraca błędny wynik, żeby na własne oczy zobaczyć, na czym polega problem.
2. **Dopisuj kod według szarych podpowiedzi**: linijki do napisania wyświetlają się jako szary szablon — poprawne znaki odzyskują kolorowanie składni, a pomyłki podświetlają się na czerwono. Klawisz `Tab` uzupełnia całą linijkę, a jeśli wolisz, możesz ukryć szare podpowiedzi i pisać samodzielnie.
3. **Wyślij do sprawdzenia i przejrzyj ślad wykonania**: platforma wywołuje wyeksportowaną przez ciebie funkcję na różnych zestawach danych i sprawdza zachowanie krok po kroku (bez porównywania stylu zapisu). Każde uruchomienie rejestruje tura po turze pełny `input` wysłany do modelu, zwrócony `output`, wywołania narzędzi, zmiany w plikach oraz zapis sesji.

> **Granica między modelem symulowanym a prawdziwym wywołaniem**  
> Lekcje główne domyślnie korzystają z deterministycznego **modelu symulowanego** zgodnego ze strukturą żądań i odpowiedzi OpenAI Responses API: nie wymaga on klucza API, a dla tego samego wejścia zawsze zwraca tę samą odpowiedź, co gwarantuje powtarzalne testy. Model symulowany odpowiada wyłącznie według reguł kursu i nie oddaje możliwości prawdziwych modeli. Gdy na górnym pasku lekcji włączysz **Prawdziwy model** i podasz adres usługi, nazwę modelu oraz klucz API, przycisk **Uruchom** w każdej lekcji będzie wysyłał żądania bezpośrednio z przeglądarki do OpenAI, DeepSeek lub innego dostawcy zgodnego z Responses API; sprawdzenia po kliknięciu **Wyślij** zawsze korzystają z modelu symulowanego.

---

## Przegląd kursów

Serwis zawiera obecnie **2 niezależne kursy i łącznie 78 lekcji** (po 5–10 minut każda, uruchamianych bezpośrednio w przeglądarkowym sandboxie QuickJS):

| Kurs | ID kursu | Obowiązkowe | Dodatkowe | Główny efekt i środowisko ćwiczeń |
| --- | --- | --- | --- | --- |
| **Napisz agenta od podstaw** | `build-agent` | 9 rozdziałów · 39 lekcji | 8 lekcji (E1–E8) | Od pojedynczego wywołania po narzędzia, pętlę, kontekst, ustrukturyzowane wyjście, ponawianie prób, granice bezpieczeństwa i ewaluację; po zaliczeniu lekcji końcowej 8.1 pobierzesz `my-mini-agent.zip` (~150 linijek) i uruchomisz go lokalnie w Bun / Node.js 24 |
| **Napisz coding agenta od podstaw** | `coding-agent` | 8 rozdziałów · 28 lekcji | 3 lekcje (E1–E3) | Wzorowany na otwartoźródłowym `pi` (MIT); naprawdę wykonuje `npm test` w wirtualnym projekcie `shop` trzymanym w pamięci, buduje narzędzia `read`/`write`/`edit`/`bash`, prompt systemowy, `AGENTS.md`, kompresję, hooki bezpieczeństwa i drzewa sesji JSONL, aż do złożenia `mini pi` |

<details>
<summary>Rozwiń pełny spis rozdziałów obu kursów</summary>

### 1. Napisz agenta od podstaw (`build-agent`)

| Rozdz. | Temat | Cel | Liczba lekcji |
| :-: | --- | --- | :-: |
| 0 | Model to funkcja | Wywoływanie modelu i zrozumienie, co model faktycznie widzi | 4 |
| 1 | Model prosi o narzędzie | Model żąda użycia narzędzia, program je wykonuje i odsyła wynik | 6 |
| 2 | Pętla agenta | Zamknięcie wymiany z modelem w pętli z gwarancją zatrzymania i obserwowalnością | 6 |
| 3 | Kontekst | Szacowanie długości rozmowy, przycinanie oknem przesuwnym i kompresja przez podsumowanie | 5 |
| 4 | Ustrukturyzowane wyjście | JSON Schema, walidacja w Zod, naprawa błędnych odpowiedzi i obliczenia po stronie programu | 4 |
| 5 | Błędy i ponawianie | Klasyfikacja błędów, wykładniczy backoff, idempotentność i odporna pętla | 4 |
| 6 | Granice bezpieczeństwa | Biała lista narzędzi, potwierdzanie groźnych operacji, ochrona przed prompt injection i zasada najmniejszych uprawnień | 5 |
| 7 | Ewaluacja | Przypadki testowe zachowania, analiza śladu wykonania, LLM Judge i testy regresji promptów | 4 |
| 8 | Projekt końcowy | Tylko wymagania i testy: podłącz własne narzędzia do minimalnego agenta i wyeksportuj paczkę lokalną | 1 |
| E | Dodatki (E1–E8) | Strumieniowanie odpowiedzi, klient i serwer MCP, Plan-and-Execute, Sub-Agent, punkty kontrolne, pamięć między sesjami, porównanie z LangGraph / Agents SDK | 8 |

### 2. Napisz coding agenta od podstaw (`coding-agent`)

| Rozdz. | Temat | Cel | Liczba lekcji |
| :-: | --- | --- | :-: |
| 0 | Od czatu do coding agenta | Przekazanie plików modelowi, czytanie plików na żądanie i zapętlanie do zakończenia zadania | 3 |
| 1 | Czytanie: poznaj projekt | Implementacja narzędzi tylko do odczytu `ls`, `read` (odczyt fragmentami), `grep` oraz asystenta tylko do odczytu | 4 |
| 2 | Edycja: write i edit | Tworzenie nowych plików, dokładna podmiana tekstu, sprawdzanie unikalności i atomowe edycje wielokrotne | 5 |
| 3 | Uruchamianie: bash i testy | Wykonywanie poleceń i zwracanie wyjścia/kodu wyjścia, przycinanie końca logu, przerywanie po timeoucie i naprawa testów | 4 |
| 4 | Prompty i kontekst | Generowanie promptu systemowego z definicji narzędzi, wyszukiwanie `AGENTS.md` w górę drzewa i kompresja podsumowaniem | 4 |
| 5 | Hooki i kontrola | Hooki przechwytujące przed narzędziem, potwierdzanie groźnych poleceń, ścieżki chronione i wtrącenie użytkownika w trakcie działania | 4 |
| 6 | Sesje | Trwałe sesje JSONL, wznawianie po przerwaniu i przełączanie gałęzi w drzewie sesji | 3 |
| 7 | Projekt końcowy | Tylko wymagania i testy: złóż `mini pi` i napraw cały projekt `shop` | 1 |
| E | Dodatki (E1–E3) | Zdarzenia postępu pętli, diff tylko dla człowieka i strategie potwierdzania w trybie bez interfejsu | 3 |

</details>

---

## Podgląd interfejsu

| Przeglądaj wyniki każdego sprawdzenia po wysłaniu | Rozwijaj pełny ślad każdego uruchomienia |
| --- | --- |
| <img src="docs/images/pl/lesson-checks.jpg" alt="Widok lekcji: po uzupełnieniu szarego kodu i wysłaniu wszystkie 4 sprawdzenia przechodzą" /> | <img src="docs/images/pl/lesson-trace.jpg" alt="Panel Ślad w lekcji: żądanie do modelu, wywołanie narzędzia get_weather i wynik" /> |

<img src="docs/images/pl/coding-agent.jpg" alt="Strona kursu Napisz coding agenta od podstaw: mini pi naprawia nieprzechodzące testy w projekcie shop" width="840" />

---

## Główne funkcje

- **Sandbox QuickJS WASM w przeglądarce**: usuwa typy TypeScript przy pomocy `ts-blank-space` wewnątrz Web Workera i uruchamia kod w sandboxie `quickjs-emscripten`, zapewniając przerywanie nieskończonych pętli, ochronę przed timeoutem, strumieniowanie wyjścia, podgląd śladu w czasie rzeczywistym i interaktywne okna `confirm()`.
- **Kompletne panele obserwowalności**: obszar roboczy lekcji ma sześć wbudowanych paneli — **Wyjście**, **Ślad**, **Sprawdzenia**, **Plik sesji** (drzewo JSONL), **Projekt** (drzewo katalogów i diff linia po linii) oraz **Dostarczone** (kod źródłowy dostarczonych funkcji).
- **Zgodność z OpenAI Responses API**: w lekcjach piszesz bezpośrednio `client.responses.create(...)`, `input`, `function_call` i `function_call_output`, dzięki czemu kod można od razu przenieść do oficjalnego SDK; po skonfigurowaniu prawdziwego modelu żądania lecą prosto z przeglądarki do wybranej usługi z pominięciem serwera tego serwisu (zob. [ADR 0003](docs/adr/0003-transient-model-credentials.md)).
- **Lokalnie uruchamiana paczka końcowa**: po zaliczeniu lekcji końcowej 8.1 w kursie `build-agent` jednym kliknięciem pobierzesz `my-mini-agent.zip` (z plikami `mini-agent.ts`, `runtime.ts`, `checks.ts` i `README.md`) i uruchomisz go lokalnie w `bun` lub `node` (Node.js 24+).
- **Bez rejestracji, pełny zapis lokalny**: postępy w nauce, szkice kodu, szerokości paneli i stan rozwinięcia podpowiedzi zapisują się wyłącznie w `localStorage` przeglądarki i nie są wysyłane na serwer.
- **Natywna obsługa wielu języków**: oparta na [`next-intl`](https://next-intl.dev) (MIT) i `proxy.ts` z Next.js 16; obejmuje interfejs serwisu oraz wszystkie 78 lekcji w 20 głównych językach, z automatyczną negocjacją języka, zapamiętywaniem ręcznego wyboru, metadanymi `hreflang` i układem RTL dla języka arabskiego.

---

## Obsługa wielu języków

Projekt obsługuje **20 głównych języków**. Domyślny język **automatycznie dopasowuje się do języka przeglądarki użytkownika** (`src/proxy.ts` odczytuje nagłówek `Accept-Language` i przekierowuje na `/<locale>`, a jeśli język przeglądarki nie znajduje się na poniższej liście, używa `en` jako języka zapasowego). Preferencja trafia do ciasteczka `agent-lab-locale` dopiero wtedy, gdy użytkownik ręcznie przełączy język; otwarcie linku w konkretnym języku udostępnionego przez inną osobę nie nadpisuje domyślnego języka przeglądarki.

<details>
<summary>Pokaż wszystkie 20 obsługiwanych języków i prefiksy tras</summary>

| Kod | Język (nazwa własna) | Przykład trasy | Kierunek pisma |
| --- | --- | --- | :-: |
| `zh-CN` | 简体中文 | `/zh-CN` | LTR |
| `zh-TW` | 繁體中文 | `/zh-TW` | LTR |
| `en` | English (domyślny zapasowy) | `/en` | LTR |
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

## Szybki start

### Wymagania środowiskowe

- **Node.js** `>= 22.13.0`
- **pnpm** `11.7.0` (zob. pole `packageManager` w [`package.json`](package.json))

### Instalacja i uruchomienie

```sh
git clone https://github.com/DeepenLau/learn-build-agent.git
cd learn-build-agent
pnpm install --frozen-lockfile
pnpm dev
```

Po uruchomieniu otwórz [http://localhost:4000](http://localhost:4000) (automatyczne przekierowanie na `/<locale>` na podstawie języka przeglądarki).

> Polecenia `pnpm dev` i `pnpm build` automatycznie uruchamiają najpierw `pnpm prepare:runtime`, które buduje Web Workera, QuickJS WASM oraz środowisko Zod dla sandboxa w `public/runtime/` i `src/lib/lessons/generated/`.

### Opis tras

| Trasa | Opis |
| --- | --- |
| `/[locale]` | Strona główna (metoda nauki, interaktywny podgląd i wejście do wszystkich kursów) |
| `/[locale]/courses/[courseId]` | Strona opisowa kursu i pełny program (`build-agent` / `coding-agent`) |
| `/[locale]/learn/[courseId]` | Katalog kursu (lista rozdziałów i lokalny postęp zaliczeń) |
| `/[locale]/learn/[courseId]/[lessonId]` | Obszar roboczy lekcji (treść, edytor kodu, Uruchom/Wyślij i panele obserwacji) |

Starsze trasy (np. `/learn/<lessonId>`, `/lessons`, `/curriculum`) zachowują przekierowania i automatycznie kierują pod nowy adres z prefiksem języka.

---

## Najczęstsze polecenia

| Polecenie | Zastosowanie |
| --- | --- |
| `pnpm dev` | Przygotowuje środowisko sandboxa i uruchamia serwer deweloperski na porcie `4000` |
| `pnpm build` | Przygotowuje środowisko sandboxa i buduje paczkę produkcyjną (wraz ze statycznym prerenderowaniem 20 języków) |
| `pnpm start` | Uruchamia serwer produkcyjny |
| `pnpm test` | Uruchamia pełny zestaw testów (weryfikacja sandboxa wszystkich 78 lekcji, symulowana powłoka, ślady, sesje, mostek prawdziwego modelu, eksport paczki i walidacja i18n dla 20 języków) |
| `pnpm lint` | Uruchamia sprawdzanie kodu narzędziem ESLint |
| `pnpm typecheck` | Generuje typy tras Next.js i uruchamia ścisłą kontrolę typów TypeScript |
| `pnpm format:lessons` | Formatuje kod startowy i rozwiązania wzorcowe wszystkich lekcji za pomocą Prettier |
| `pnpm prepare:runtime` | Osobno przebudowuje paczki QuickJS WASM i Workera |

Uruchamianie wybranych zestawów testów:

```sh
# Weryfikacja wyłącznie wszystkich lekcji kursu coding-agent
COURSE=coding-agent pnpm exec tsx --test tests/lessons.test.ts

# Weryfikacja wyłącznie słowników, struktury tłumaczeń i negocjacji tras dla 20 języków
pnpm exec tsx --test tests/i18n.test.ts
```

---

## Stos technologiczny

| Kategoria | Technologie |
| --- | --- |
| Framework i routing | Next.js 16.5 (App Router, `cacheComponents`, `partialPrefetching`, `proxy.ts`), React 19 |
| Internacjonalizacja | `next-intl` v4 (routing dla 20 języków, ładowanie słowników na żądanie, obsługa RTL) |
| Style i komponenty | Tailwind CSS v4 (`@tailwindcss/turbopack`), komponenty Base UI + shadcn, ikony Lucide, `react-resizable-panels` |
| Sandbox i wykonywanie | `quickjs-emscripten` (Web Worker WASM), `ts-blank-space`, Zod v4, Prettier, `diff` |
| Testy i budowanie | Natywny test runner Node.js (`tsx --test`), esbuild, TypeScript 5, ESLint 9 |

---

## Struktura projektu

```text
.
├── src/
│   ├── proxy.ts                      # Next.js 16 Proxy (negocjacja języka next-intl i przekierowania starych tras)
│   ├── app/
│   │   ├── [locale]/
│   │   │   ├── (site)/               # Strona główna i strony opisowe kursów (osobny układ główny)
│   │   │   └── (app)/                # Katalog kursów i obszar roboczy lekcji (układ główny Tailwind + shadcn)
│   │   ├── global-not-found.tsx      # Globalna strona zapasowa 404
│   │   └── globals.css               # Semantyczne zmienne projektowe oraz motyw jasny i ciemny
│   ├── components/
│   │   ├── ui/                       # Podstawowe komponenty Base UI / shadcn
│   │   ├── site/                     # Nawigacja strony, karty demonstracyjne i przełącznik języka
│   │   └── lessons/                  # Obszar roboczy, edytor, panele śladu/projektu/sesji, ustawienia prawdziwego modelu
│   ├── i18n/
│   │   ├── config.ts                 # Metadane 20 języków i kierunek pisma
│   │   ├── routing.ts                # Konfiguracja tras next-intl, negocjacja i generowanie hreflang
│   │   ├── request.ts                # Konfiguracja żądań po stronie serwera next-intl
│   │   ├── messages/<locale>.json    # Słowniki UI i strony dla 20 języków
│   │   └── lessons/<locale>.json     # Nakładki tłumaczeń kursów/rozdziałów/lekcji dla 19 języków docelowych
│   └── lib/
│       ├── courses.ts                # Rejestr kursów serwisu
│       └── lessons/
│           ├── catalog.ts            # Główny punkt wejścia danych kursów
│           ├── chapters/             # „Napisz agenta od podstaw” rozdziały 0–8 i dodatki E1–E8
│           ├── coding/               # „Napisz coding agenta od podstaw” wszystkie rozdziały i runtime wirtualnego projektu
│           ├── export/               # Generator archiwum końcowego (mini-agent.ts / runtime.ts / checks.ts)
│           ├── guest-runtime.ts      # Wspólny runtime sandboxa i deterministyczny model symulowany
│           ├── real-model.ts         # Bezpośredni mostek przeglądarkowy do prawdziwych modeli i parser SSE
│           └── runner.ts / worker.ts # Sandbox QuickJS WASM i komunikacja z Web Workerem
├── scripts/
│   ├── prepare-runtime.mjs           # Budowanie paczek Workera, QuickJS WASM i Zod dla sandboxa
│   └── format-lessons.mjs            # Zbiorcze formatowanie kodu lekcji
├── tests/                            # Testy lekcji, sandboxa, śladów, sesji, prawdziwego modelu, eksportu i i18n
└── docs/                             # Zrzuty ekranu, instrukcje workflow agentów i rejestr decyzji architektonicznych (ADR)
```

---

## Współpraca i dodawanie kursów

- **Modyfikowanie lub dodawanie lekcji**:
  1. Treści kursów znajdują się w [`src/lib/lessons/chapters/`](src/lib/lessons/chapters) (`build-agent`) oraz [`src/lib/lessons/coding/`](src/lib/lessons/coding) (`coding-agent`), a rejestrowane są w [`src/lib/lessons/catalog.ts`](src/lib/lessons/catalog.ts) i [`src/lib/courses.ts`](src/lib/courses.ts).
  2. Po zmianie kodu startowego lub kodu ćwiczeń uruchom `pnpm format:lessons`, aby zachować spójne formatowanie.
  3. Równolegle zaktualizuj `src/i18n/lessons/<locale>.json` (lub `src/i18n/messages/<locale>.json` w przypadku tekstów interfejsu).
- **Weryfikacja przed commitem**: upewnij się, że wszystkie polecenia `pnpm test`, `pnpm lint`, `pnpm typecheck` i `pnpm build` kończą się powodzeniem.
- **Zasady i standardy**: wytyczne dla współtwórców znajdziesz w [`CONTRIBUTING.md`](CONTRIBUTING.md), informacje o bezpieczeństwie w [`SECURITY.md`](SECURITY.md), słownik pojęć w [`GLOSSARY.md`](GLOSSARY.md), a standardy inżynierskie i redakcyjne w [`AGENTS.md`](AGENTS.md).

---

## Licencja

Projekt jest udostępniany jako open-source na licencji [MIT License](LICENSE); informacje o prawach autorskich komponentów i zasobów open-source podmiotów trzecich znajdują się w [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

---

## Dokumentacja i rejestr decyzji

- **Produkt i projekt**: [PRODUCT.md](PRODUCT.md) · [DESIGN.md](DESIGN.md) · [GLOSSARY.md](GLOSSARY.md)
- **Rejestr decyzji architektonicznych (ADR)**:
  - [ADR 0001: Lokalne ćwiczenia kursowe](docs/adr/0001-local-course-practice.md)
  - [ADR 0002: Ćwiczenia kursowe w przeglądarce](docs/adr/0002-browser-course-practice.md)
  - [ADR 0003: Tymczasowe dane dostępowe modelu i bezpośrednie połączenie z przeglądarki](docs/adr/0003-transient-model-credentials.md)
  - [ADR 0006: Decyzje modelu i walidacja po stronie programu](docs/adr/0006-model-decisions-and-program-validation.md)
  - [ADR 0007: Trwałe punkty kontrolne zadań](docs/adr/0007-durable-task-checkpoints.md)
  - [ADR 0010: Jednoplikowe lekcje z przepisywaniem kodu](docs/adr/0010-single-file-type-along-lessons.md)
