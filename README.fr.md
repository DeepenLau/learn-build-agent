<div align="center">

<img src="public/favicon.svg" alt="Agent Lab" width="52" height="52" />

# Agent Lab

**Écrivez ligne par ligne un Agent fonctionnel dans le navigateur — cours interactif de développement d'Agents pour développeurs TypeScript**

<p>
  <img src="https://img.shields.io/badge/Next.js-16.5-111111?logo=nextdotjs&logoColor=white" alt="Next.js 16.5" />
  <img src="https://img.shields.io/badge/React-19-149eca?logo=react&logoColor=white" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-5-3178c6?logo=typescript&logoColor=white" alt="TypeScript 5" />
  <img src="https://img.shields.io/badge/Sandbox-QuickJS_WASM-1f7a4d" alt="QuickJS WASM" />
  <img src="https://img.shields.io/badge/Courses-2_cours_%2F_78_le%C3%A7ons-1a4be0" alt="2 cours / 78 leçons" />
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
  <strong>Français</strong> ·
  <a href="README.de.md">Deutsch</a> ·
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
  <a href="#aperçu-des-cours">Aperçu des cours</a> ·
  <a href="#aperçu-de-linterface">Aperçu de l'interface</a> ·
  <a href="#fonctionnalités-clés">Fonctionnalités clés</a> ·
  <a href="#support-multilingue">Support multilingue</a> ·
  <a href="#démarrage-rapide">Démarrage rapide</a> ·
  <a href="#commandes-courantes">Commandes courantes</a> ·
  <a href="#structure-du-projet">Structure du projet</a> ·
  <a href="#documentation-et-adr">Documentation et ADR</a>
</p>

<br />

<img src="docs/images/fr/home.jpg" alt="Page d'accueil d'Agent Lab : présentation des cours et aperçu d'une leçon" width="840" />

</div>

---

## Présentation

**Agent Lab** est un ensemble de cours interactifs de développement d'Agents qui tournent entièrement dans le navigateur. Chaque leçon est un exercice TypeScript en un seul fichier de 15 à 40 lignes, centré sur un problème précis, selon un rythme fixe en trois étapes :

1. **Exécuter le code de départ** : lancez d'abord un script qui fonctionne mais produit un résultat incorrect, afin d'observer directement le problème.
2. **Taper d'après le code grisé** : les lignes à écrire apparaissent en gris comme code indicatif ; les caractères corrects retrouvent leur coloration syntaxique et les erreurs s'affichent en rouge. Vous pouvez appuyer sur `Tab` pour compléter une ligne, ou masquer les indices grisés pour coder de manière autonome.
3. **Valider et inspecter la trace d'exécution** : la plateforme appelle votre fonction exportée sur plusieurs entrées et vérifie le comportement attendu assertion par assertion (sans imposer une écriture unique). Chaque exécution enregistre tour par tour l'`input` complet envoyé au modèle, l'`output` renvoyé, les appels d'outils, les modifications de fichiers et l'historique de session.

> **Frontière entre modèle simulé et appels réels**  
> Les leçons principales utilisent par défaut un **modèle simulé** déterministe dont la structure de requête/réponse correspond à l'OpenAI Responses API : aucune API Key n'est nécessaire et une même entrée produit toujours la même réponse, ce qui rend les vérifications fiables. Ce modèle simulé suit uniquement les règles pédagogiques du cours et ne reflète pas les capacités d'un modèle réel. En activant « Vrai modèle » dans la barre supérieure d'une leçon et en renseignant l'URL du service, le nom du modèle et votre clé, le bouton « Exécuter » interroge directement depuis votre navigateur OpenAI, DeepSeek ou tout service compatible avec la Responses API ; les vérifications de « Valider » utilisent toujours le modèle simulé.

---

## Aperçu des cours

Le site propose actuellement **2 cours indépendants regroupant 78 leçons** (5 à 10 minutes chacune, exécutées directement dans le bac à sable QuickJS du navigateur) :

| Cours | ID du cours | Obligatoire | Optionnel | Livrable principal et environnement de pratique |
| --- | --- | --- | --- | --- |
| **Écrire un Agent à partir de zéro** | `build-agent` | 9 chap. · 39 leçons | 8 leçons (E1–E8) | Du premier appel simple aux outils, à la boucle, au contexte, aux sorties structurées, aux retries, aux garde-fous et à l'évaluation ; après la leçon finale 8.1, téléchargez `my-mini-agent.zip` (~150 lignes) exécutable en local avec Bun / Node.js 24 |
| **Écrire un coding agent à partir de zéro** | `coding-agent` | 8 chap. · 28 leçons | 3 leçons (E1–E3) | Inspiré du projet open source `pi` (MIT) : dans le projet virtuel en mémoire `shop`, `npm test` s'exécute réellement pour implémenter `read`/`write`/`edit`/`bash`, le prompt système, `AGENTS.md`, la compaction, les hooks de sécurité et l'arbre de session JSONL, jusqu'à assembler `mini pi` |

<details>
<summary>Déplier le programme complet des deux cours</summary>

### 1. Écrire un Agent à partir de zéro (`build-agent`)

| Chap. | Thème | Objectif | Leçons |
| :-: | --- | --- | :-: |
| 0 | Un modèle est une fonction | Savoir appeler le modèle et comprendre ce qu'il peut voir | 4 |
| 1 | Laisser le modèle demander des outils | Le modèle demande un outil, le programme l'exécute et lui renvoie le résultat | 6 |
| 2 | La boucle d'agent | Mettre les allers-retours dans une boucle et garantir qu'elle soit bornée et observable | 6 |
| 3 | Le contexte | Estimer la longueur, tronquer par fenêtre glissante et compacter par résumé quand la conversation s'allonge | 5 |
| 4 | Sorties structurées | JSON Schema, validation Zod, réparation après échec et calculs côté programme | 4 |
| 5 | Erreurs et retries | Classification des erreurs, backoff exponentiel, idempotence et boucle résiliente | 4 |
| 6 | Garde-fous | Liste blanche d'outils, confirmation des actions sensibles, défense contre l'injection de prompt et moindre privilège | 5 |
| 7 | Évaluation | Cas d'évaluation comportementale, inspection de traces, LLM Judge et tests de non-régression de prompts | 4 |
| 8 | Projet final | Uniquement le cahier des charges et les vérifications : ajouter des outils personnalisés à l'Agent minimal et exporter le paquet local | 1 |
| E | Optionnel (E1–E8) | Streaming, client et serveur MCP, Plan-and-Execute, Sub-Agent, checkpoints, mémoire inter-sessions et comparaison avec LangGraph / Agents SDK | 8 |

### 2. Écrire un coding agent à partir de zéro (`coding-agent`)

| Chap. | Thème | Objectif | Leçons |
| :-: | --- | --- | :-: |
| 0 | Du chat au coding agent | Fournir des fichiers au modèle, lire les fichiers à la demande et boucler jusqu'à la réponse finale | 3 |
| 1 | Lire : explorer le projet | Implémenter les outils en lecture seule `ls`, `read` (lecture par tranches) et `grep` ainsi qu'un assistant lecture seule | 4 |
| 2 | Modifier : write et edit | Créer des fichiers, effectuer des remplacements exacts, vérifier l'unicité et appliquer des modifications multiples atomiques | 5 |
| 3 | Exécuter : bash et tests | Exécuter des commandes et renvoyer sortie/code de sortie, troncature par la fin, interruption sur timeout et réparation des tests | 4 |
| 4 | Prompt et contexte | Générer le prompt système depuis les définitions d'outils, rechercher `AGENTS.md` en remontant l'arborescence et compacter par résumé | 4 |
| 5 | Hooks et contrôle | Hooks d'interception avant outil, confirmation des commandes risquées, chemins protégés et intervention utilisateur en cours d'exécution | 4 |
| 6 | Sessions | Persistance des sessions en JSONL, reprise après coupure et changement de branche dans l'arbre de session | 3 |
| 7 | Projet final | Uniquement le cahier des charges et les vérifications : assembler `mini pi` pour réparer l'ensemble du projet `shop` | 1 |
| E | Optionnel (E1–E3) | Événements de progression de la boucle, diff réservé à l'affichage humain et stratégie de confirmation sans interface | 3 |

</details>

---

## Aperçu de l'interface

| Vérifications détaillées après validation | Trace d'exécution dépliable pour chaque lancement |
| --- | --- |
| <img src="docs/images/fr/lesson-checks.jpg" alt="Page de leçon : code grisé complété et validé avec les 4 vérifications réussies" /> | <img src="docs/images/fr/lesson-trace.jpg" alt="Panneau Trace de la leçon : requête au modèle, appel de l'outil get_weather et résultat" /> |

<img src="docs/images/fr/coding-agent.jpg" alt="Page du cours « Écrire un coding agent à partir de zéro » : mini pi répare les tests en échec dans le projet shop" width="840" />

---

## Fonctionnalités clés

- **Bac à sable QuickJS WASM dans le navigateur** : supprime les types TypeScript dans un Web Worker avec `ts-blank-space` puis exécute le code dans `quickjs-emscripten`, avec interruption des boucles infinies, protection par timeout, sortie en streaming, trace en direct et boîte de dialogue interactive `confirm()`.
- **Panneaux d'observabilité de bout en bout** : l'espace de travail intègre six panneaux — « Sortie », « Trace », « Vérifications », « Session » (arbre JSONL), « Projet » (arborescence et diff ligne par ligne) et « Fourni » (code source des fonctions fournies).
- **Aligné sur l'OpenAI Responses API** : vous écrivez directement `client.responses.create(...)`, `input`, `function_call` et `function_call_output`, réutilisables tels quels avec le SDK officiel ; lorsqu'un vrai modèle est configuré, les requêtes partent directement du navigateur vers le fournisseur choisi sans passer par notre serveur (voir [ADR 0003](docs/adr/0003-transient-model-credentials.md)).
- **Export exécutable en local en fin de cours** : une fois la leçon finale 8.1 de `build-agent` validée, téléchargez en un clic `my-mini-agent.zip` (`mini-agent.ts`, `runtime.ts`, `checks.ts`, `README.md`) et exécutez-le localement avec `bun` ou `node` (Node.js 24+).
- **Stockage 100 % local sans inscription** : la progression, les brouillons de code, les largeurs de panneaux et l'état d'affichage des indices sont conservés uniquement dans le `localStorage` du navigateur, sans envoi vers un serveur.
- **Support multilingue natif** : basé sur [`next-intl`](https://next-intl.dev) (MIT) et le fichier `proxy.ts` de Next.js 16, il couvre l'interface et les 78 leçons dans 20 langues majeures, avec négociation automatique de langue, persistance du choix manuel, métadonnées `hreflang` et mise en page RTL pour l'arabe.

---

## Support multilingue

Le projet prend en charge **20 langues majeures** et suit **automatiquement la langue du navigateur** par défaut (`src/proxy.ts` analyse l'en-tête `Accept-Language` pour rediriger vers `/<locale>`, avec repli sur `en` si la langue ne fait pas partie des 20 prises en charge). La préférence n'est enregistrée dans le cookie `agent-lab-locale` que lors d'un changement manuel via le sélecteur de langue ; ouvrir directement un lien partagé dans une langue précise n'écrase pas la langue par défaut du navigateur.

<details>
<summary>Afficher les 20 langues prises en charge et leurs préfixes de route</summary>

| Code | Langue (nom natif) | Exemple de route | Direction |
| --- | --- | --- | :-: |
| `zh-CN` | 简体中文 | `/zh-CN` | LTR |
| `zh-TW` | 繁體中文 | `/zh-TW` | LTR |
| `en` | English (langue de repli) | `/en` | LTR |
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

## Démarrage rapide

### Prérequis

- **Node.js** `>= 22.13.0`
- **pnpm** `11.7.0` (voir `packageManager` dans [`package.json`](package.json))

### Installation et lancement

```sh
git clone https://github.com/DeepenLau/learn-build-agent.git
cd learn-build-agent
pnpm install --frozen-lockfile
pnpm dev
```

Ouvrez ensuite [http://localhost:4000](http://localhost:4000) (redirection automatique vers `/<locale>` selon la langue de votre navigateur).

> `pnpm dev` et `pnpm build` exécutent automatiquement `pnpm prepare:runtime` au préalable afin d'empaqueter le Web Worker, QuickJS WASM et le runtime Zod utilisé dans le bac à sable vers `public/runtime/` et `src/lib/lessons/generated/`.

### Routes principales

| Route | Description |
| --- | --- |
| `/[locale]` | Page d'accueil (méthode d'apprentissage, aperçu interactif et accès à tous les cours) |
| `/[locale]/courses/[courseId]` | Page de présentation d'un cours et programme complet (`build-agent` / `coding-agent`) |
| `/[locale]/learn/[courseId]` | Catalogue du cours (liste des chapitres et progression locale) |
| `/[locale]/learn/[courseId]/[lessonId]` | Espace de travail d'une leçon (énoncé, éditeur, Exécuter/Valider et panneaux d'observation) |

Les anciennes routes (comme `/learn/<lessonId>`, `/lessons`, `/curriculum`) conservent des redirections automatiques vers les nouvelles URL avec préfixe de langue.

---

## Commandes courantes

| Commande | Usage |
| --- | --- |
| `pnpm dev` | Prépare le runtime du bac à sable et lance le serveur de développement sur le port `4000` |
| `pnpm build` | Prépare le runtime du bac à sable et construit le bundle de production (avec pré-rendu statique des 20 langues) |
| `pnpm start` | Démarre le serveur de production |
| `pnpm test` | Lance la suite complète de tests (validation en bac à sable des 78 leçons, shell simulé, trace, sessions, passerelle vrai modèle, archive d'export et i18n sur 20 langues) |
| `pnpm lint` | Exécute l'analyse ESLint |
| `pnpm typecheck` | Génère les types de routes Next.js et exécute la vérification stricte TypeScript |
| `pnpm format:lessons` | Formate avec Prettier le code de départ et les solutions de référence de toutes les leçons |
| `pnpm prepare:runtime` | Reconstruit uniquement le bundle QuickJS WASM et le runtime Web Worker |

Exécuter des tests ciblés :

```sh
# Valider uniquement toutes les leçons du cours coding-agent
COURSE=coding-agent pnpm exec tsx --test tests/lessons.test.ts

# Valider uniquement les dictionnaires, la structure des traductions de leçons et la négociation de routes pour les 20 langues
pnpm exec tsx --test tests/i18n.test.ts
```

---

## Stack technique

| Catégorie | Technologies |
| --- | --- |
| Framework et routage | Next.js 16.5 (App Router, `cacheComponents`, `partialPrefetching`, `proxy.ts`), React 19 |
| Internationalisation | `next-intl` v4 (routage 20 langues, chargement à la demande des dictionnaires, support RTL) |
| Styles et composants | Tailwind CSS v4 (`@tailwindcss/turbopack`), composants Base UI + shadcn, icônes Lucide, `react-resizable-panels` |
| Bac à sable et exécution | `quickjs-emscripten` (Web Worker WASM), `ts-blank-space`, Zod v4, Prettier, `diff` |
| Tests et build | Exécuteur de tests natif Node.js (`tsx --test`), esbuild, TypeScript 5, ESLint 9 |

---

## Structure du projet

```text
.
├── src/
│   ├── proxy.ts                      # Proxy Next.js 16 (négociation de langue next-intl et redirections des anciennes routes)
│   ├── app/
│   │   ├── [locale]/
│   │   │   ├── (site)/               # Page d'accueil et pages de présentation des cours (layout racine dédié)
│   │   │   └── (app)/                # Catalogue de cours et espace de travail des leçons (layout Tailwind + shadcn)
│   │   ├── global-not-found.tsx      # Page 404 globale
│   │   └── globals.css               # Variables sémantiques de design et thèmes clair/sombre
│   ├── components/
│   │   ├── ui/                       # Composants de base Base UI / shadcn
│   │   ├── site/                     # Navigation du site, cartes de démonstration et sélecteur de langue
│   │   └── lessons/                  # Espace de travail, éditeur, panneaux Trace/Projet/Session, réglages du vrai modèle
│   ├── i18n/
│   │   ├── config.ts                 # Métadonnées des 20 langues et direction d'écriture
│   │   ├── routing.ts                # Configuration des routes next-intl, négociation et génération hreflang
│   │   ├── request.ts                # Configuration des requêtes serveur next-intl
│   │   ├── messages/<locale>.json    # Dictionnaires UI et site pour les 20 langues
│   │   └── lessons/<locale>.json     # Couches de traduction cours/chapitres/leçons pour les 19 langues cibles
│   └── lib/
│       ├── courses.ts                # Registre des cours du site
│       └── lessons/
│           ├── catalog.ts            # Point d'entrée central des données de cours
│           ├── chapters/             # « Écrire un Agent à partir de zéro » : chapitres 0–8 et optionnelles E1–E8
│           ├── coding/               # « Écrire un coding agent à partir de zéro » : tous les chapitres et runtime du projet virtuel
│           ├── export/               # Génération de l'archive finale (mini-agent.ts / runtime.ts / checks.ts)
│           ├── guest-runtime.ts      # Runtime commun du bac à sable et modèle simulé déterministe
│           ├── real-model.ts         # Passerelle directe navigateur vers vrai modèle et parseur SSE
│           └── runner.ts / worker.ts # Bac à sable QuickJS WASM et communication Web Worker
├── scripts/
│   ├── prepare-runtime.mjs           # Empaquetage du Worker, de QuickJS WASM et de Zod pour le bac à sable
│   └── format-lessons.mjs            # Formatage en lot du code des leçons
├── tests/                            # Tests des leçons, du bac à sable, de la trace, des sessions, du vrai modèle, de l'export et d'i18n
└── docs/                             # Captures d'écran, guides de workflow agent et décisions d'architecture (ADR)
```

---

## Contribuer et ajouter des cours

- **Modifier ou ajouter une leçon** :
  1. Le contenu des cours se trouve dans [`src/lib/lessons/chapters/`](src/lib/lessons/chapters) (`build-agent`) et [`src/lib/lessons/coding/`](src/lib/lessons/coding) (`coding-agent`), puis est enregistré dans [`src/lib/lessons/catalog.ts`](src/lib/lessons/catalog.ts) et [`src/lib/courses.ts`](src/lib/courses.ts).
  2. Après toute modification du code de départ ou d'un exercice, lancez `pnpm format:lessons` pour préserver un formatage homogène.
  3. Mettez à jour `src/i18n/lessons/<locale>.json` (ou `src/i18n/messages/<locale>.json` pour les libellés d'interface).
- **Vérifications avant soumission** : assurez-vous que `pnpm test`, `pnpm lint`, `pnpm typecheck` et `pnpm build` réussissent intégralement.
- **Conventions** : consultez [`CONTRIBUTING.md`](CONTRIBUTING.md) pour le guide de contribution, [`SECURITY.md`](SECURITY.md) pour la politique de sécurité, [`GLOSSARY.md`](GLOSSARY.md) pour la terminologie et [`AGENTS.md`](AGENTS.md) pour les règles d'ingénierie et de contenu.

---

## Licence

Ce projet est publié sous licence [MIT License](LICENSE). Les attributions et licences des composants et ressources tiers figurent dans [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

---

## Documentation et ADR

- **Produit et design** : [PRODUCT.md](PRODUCT.md) · [DESIGN.md](DESIGN.md) · [GLOSSARY.md](GLOSSARY.md)
- **Architecture Decision Records (ADR)** :
  - [ADR 0001 : Exercices de cours en local](docs/adr/0001-local-course-practice.md)
  - [ADR 0002 : Exercices de cours dans le navigateur](docs/adr/0002-browser-course-practice.md)
  - [ADR 0003 : Identifiants temporaires de modèle et requêtes directes depuis le navigateur](docs/adr/0003-transient-model-credentials.md)
  - [ADR 0006 : Décisions du modèle et validation par le programme](docs/adr/0006-model-decisions-and-program-validation.md)
  - [ADR 0007 : Checkpoints persistants de tâches](docs/adr/0007-durable-task-checkpoints.md)
  - [ADR 0010 : Leçons à taper dans un seul fichier](docs/adr/0010-single-file-type-along-lessons.md)
