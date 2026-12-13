<div align="center">

<img src="public/favicon.svg" alt="Agent Lab" width="52" height="52" />

# Agent Lab

**ブラウザ上で 1 行ずつ動く Agent を書き上げる — TypeScript 開発者のためのインタラクティブ Agent 実践講座**

<p>
  <img src="https://img.shields.io/badge/Next.js-16.5-111111?logo=nextdotjs&logoColor=white" alt="Next.js 16.5" />
  <img src="https://img.shields.io/badge/React-19-149eca?logo=react&logoColor=white" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-5-3178c6?logo=typescript&logoColor=white" alt="TypeScript 5" />
  <img src="https://img.shields.io/badge/Sandbox-QuickJS_WASM-1f7a4d" alt="QuickJS WASM" />
  <img src="https://img.shields.io/badge/Courses-3_%E3%82%B3%E3%83%BC%E3%82%B9_%2F_105_%E3%83%AC%E3%83%83%E3%82%B9%E3%83%B3-1a4be0" alt="3 コース / 105 レッスン" />
  <img src="https://img.shields.io/badge/i18n-6_Languages-5a4be0" alt="6 Languages" />
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-1f7a4d" alt="MIT License" /></a>
</p>

<p>
  <a href="README.md">简体中文</a> ·
  <a href="README.zh-TW.md">繁體中文</a> ·
  <a href="README.en.md">English</a> ·
  <strong>日本語</strong> ·
  <a href="README.ko.md">한국어</a> ·
  <a href="README.es.md">Español</a>
</p>

<p>
  <a href="#コース一覧">コース一覧</a> ·
  <a href="#画面プレビュー">画面プレビュー</a> ·
  <a href="#主な特徴">主な特徴</a> ·
  <a href="#多言語サポート">多言語サポート</a> ·
  <a href="#クイックスタート">クイックスタート</a> ·
  <a href="#よく使うコマンド">よく使うコマンド</a> ·
  <a href="#プロジェクト構成">プロジェクト構成</a> ·
  <a href="#ドキュメントと意思決定記録">ドキュメントと意思決定記録</a>
</p>

<br />

<img src="docs/images/ja/home.jpg" alt="Agent Lab トップページ：コース紹介と学習画面のプレビュー" width="840" />

</div>

---

## Agent Lab とは

**Agent Lab** は、ブラウザ上で完結するインタラクティブな Agent 開発講座です。各レッスンは 15〜40 行ほどの単一ファイル TypeScript 演習で構成され、具体的な 1 つの課題に対して次の 3 ステップで学びます：

1. **スターターコードを実行する**：まずは動くけれど結果が正しくないコードを実行し、問題点を自分の目で確認します。
2. **グレーのガイドに沿って手書きする**：書くべき行がグレーのプレースホルダーとして表示され、合っていれば色がつき、間違えると赤く示されます。`Tab` で 1 行補完できるほか、ガイドを隠して自力で書くこともできます。
3. **提出して振る舞いを検証し、トレースを確認する**：プラットフォームが複数の入力パターンでエクスポートした関数を呼び出し、実装の書き方ではなく振る舞いでアサーションします。毎回の実行で、モデルに送った完全な `input`、返ってきた `output`、ツール呼び出し、ファイル変更、セッション記録がターン単位で残ります。

> **モックモデルと実モデル呼び出しの境界について**  
> 本編レッスンでは標準で、OpenAI Responses API と同じリクエスト／レスポンス構造を持つ決定論的な**モックモデル**を使用します。API Key は不要で、同じ入力に対して毎回同じ応答が返るため、安定したチェックが可能です。モックモデルはコースのルールに沿って応答するだけであり、実際のモデルの能力を表すものではありません。学習画面の上部バーから「実モデル」をオンにして接続先 URL・モデル名・API Key を入力すると、各レッスンの「実行」でブラウザから OpenAI や DeepSeek など Responses API 互換サービスへ直接リクエストできます（「提出」時のチェックには常にモックモデルを使用します）。

---

## コース一覧

現在 **3 つの独立したコース・全 105 レッスン**を収録しています（各回 5〜10 分、ブラウザ内の QuickJS サンドボックスでそのまま実行可能）：

| コース | コース ID | 必修 | 選択 | 主な成果物と演習環境 |
| --- | --- | --- | --- | --- |
| **ゼロから作る Agent** | `build-agent` | 9 章 · 39 本 | 8 本（E1–E8） | 単発呼び出しからツール、ループ、コンテキスト、構造化出力、リトライ、安全境界、評価までを実装。修了課題 8.1 に合格すると `my-mini-agent.zip`（約 150 行）をダウンロードし、ローカルの Bun / Node.js 24 で実行可能 |
| **ゼロから作る coding agent** | `coding-agent` | 8 章 · 28 本 | 3 本（E1–E3） | オープンソース `pi`（MIT）を参考に、メモリ上の仮想プロジェクト `shop` で実際に `npm test` を走らせながら `read`/`write`/`edit`/`bash`、システムプロンプト、`AGENTS.md`、圧縮、安全フック、JSONL セッションツリーを実装し、最終的に `mini pi` を組み上げる |
| **ゼロから作る Agent Harness** | `agent-harness` | 8 章 · 23 本 | 4 本（E1–E4） | 基礎的な coding agent の外側に 5 つのイベント点で制御層を構築。メモリ上の複数モジュールプロジェクト `billing` で拡張パイプライン、停止前テストゲート、Plan Mode、Skills、プレフィックス安定化、並列サブ Agent、Overlay Worktree による三方マージと独立レビューを実装し、最終的に `mini-harness` を組み上げる |

<details>
<summary>3 コースの全章カリキュラムを展開する</summary>

### 1. 『ゼロから作る Agent』（`build-agent`）

| 章 | テーマ | 目標 | レッスン数 |
| :-: | --- | --- | :-: |
| 0 | モデルは1つの関数 | モデルを呼び出せて、モデルに何が見えているかを理解する | 4 |
| 1 | モデルにツールをリクエストさせる | モデルがツールを要求し、プログラムが実行して結果を返す | 6 |
| 2 | Agent ループ | 往復をループに入れ、停止可能かつ観測可能にする | 6 |
| 3 | コンテキスト | 会話が長くなった際の長さ見積もり、スライディングウィンドウ削減、要約圧縮 | 5 |
| 4 | 構造化出力 | JSON Schema、Zod バリデーション、失敗時の修復、プログラム側での計算 | 4 |
| 5 | エラーとリトライ | エラー分類、指数バックオフ、冪等設計、レジリエントなループ | 4 |
| 6 | 安全境界 | ツール許可リスト、危険操作の確認、プロンプトインジェクション対策、最小権限 | 5 |
| 7 | 評価 | 振る舞い評価ケース、トレース検査、LLM Judge、プロンプト回帰テスト | 4 |
| 8 | 修了課題 | 要件とチェックのみを提示し、最小 Agent に独自ツールを組み込んでローカル用パッケージを書き出す | 1 |
| E | 選択（E1–E8） | ストリーミング出力、MCP クライアント／サーバー、Plan-and-Execute、Sub-Agent、チェックポイント、セッション跨ぎの記憶、LangGraph / Agents SDK との比較 | 8 |

### 2. 『ゼロから作る coding agent』（`coding-agent`）

| 章 | テーマ | 目標 | レッスン数 |
| :-: | --- | --- | :-: |
| 0 | 対話から coding agent へ | モデルにファイルを渡し、必要に応じてファイルを読ませながら完了までループする | 3 |
| 1 | 読む：プロジェクトを把握する | `ls`、`read`（分割読み取り）、`grep` の読み取り専用ツールと読み取り専用アシスタントを実装 | 4 |
| 2 | 書く：write と edit | ファイル新規作成、厳密置換、一意性チェック、複数箇所のアトミック更新 | 5 |
| 3 | 動かす：bash とテスト | コマンド実行と出力／終了コードの返却、末尾切り詰め、タイムアウト中断、テスト修復 | 4 |
| 4 | プロンプトとコンテキスト | ツール定義からのシステムプロンプト生成、上位ディレクトリの `AGENTS.md` 探索、要約圧縮 | 4 |
| 5 | フックと制御 | ツール実行前フック、危険コマンドの確認、保護パス、実行中のユーザー割り込み | 4 |
| 6 | セッション | JSONL セッションの永続化、中断からの再開、セッションツリーの分岐切り替え | 3 |
| 7 | 修了課題 | 要件とチェックのみをもとに `mini pi` を組み上げ、`shop` プロジェクト全体を修復する | 1 |
| E | 選択（E1–E3） | ループ進捗イベント、人間向けの diff 表示、ヘッドレス環境での確認ポリシー | 3 |

### 3. 『ゼロから作る Agent Harness』（`agent-harness`）

| 章 | テーマ | 目標 | レッスン数 |
| :-: | --- | --- | :-: |
| 0 | Harness の骨格 | 複数のフックをパイプラインに束ね、動的状態を毎回のリクエスト末尾に添える | 2 |
| 1 | フィードバック、停止ゲート、ロールバック | 編集後にモジュールテストを自動実行し、停止前に全テストを検証、失敗時はスナップショットへ戻して重複呼び出しを止める | 4 |
| 2 | モードとタスクリスト | ツール一覧を変えずに読み取り専用の Plan Mode を実現し、承認後に実行へ切り替え、リストで複数手順を追う | 4 |
| 3 | Skills | システムプロンプトにはスキル索引だけを置き、該当タスクで本文と参照ファイルをオンデマンド読込する | 2 |
| 4 | コンテキスト予算とプレフィックス安定化 | 連続リクエストの共通プレフィックスバイト数を計測し、巨大出力の `/tmp` 退避、古い結果のバッチ削減、圧縮後の状態復元を実装する | 4 |
| 5 | Sub-Agent | 独立したコンテキストで探索を委譲し、ロール別に権限とネスト深度を制限、キャンセル信号を伝播する | 3 |
| 6 | 隔離、マージ、レビュー | 並列サブ Agent に隔離ワークスペースを割り当て、ファイル単位の三方マージと独立レビューループを加える | 3 |
| 7 | 修了課題 | 要件とチェックのみをもとに `mini-harness` を組み上げ、独自のポリシーを 1 つ追加する | 1 |
| E | 選択（E1–E4） | 権限ルール表、Tool Search、素のループと Harness の比較評価、サブ Agent 横断の予算集計 | 4 |

</details>

---

## 画面プレビュー

| 提出後にチェック結果を 1 項目ずつ確認 | 毎回の実行トレースを展開して確認 |
| --- | --- |
| <img src="docs/images/ja/lesson-checks.jpg" alt="学習画面：プレースホルダーを書き終えて提出し、4 つのチェックにすべて合格" /> | <img src="docs/images/ja/lesson-trace.jpg" alt="学習画面のトレースパネル：モデルリクエスト、get_weather ツール呼び出しとその結果" /> |

<img src="docs/images/ja/coding-agent.jpg" alt="『ゼロから作る coding agent』コースページ：mini pi が shop プロジェクトの失敗したテストを修復する様子" width="840" />

---

## 主な特徴

- **ブラウザ内 QuickJS WASM サンドボックス**：Web Worker 内で `ts-blank-space` により TypeScript の型を除去し、`quickjs-emscripten` サンドボックス上で実行します。無限ループの中断、タイムアウト保護、ストリーミング出力、リアルタイム実行トレース、対話的な `confirm()` ダイアログに対応しています。
- **エンドツーエンドの観測パネル**：学習ワークスペースに「出力」「トレース（サブ Agent の入れ子表示と共通プレフィックスバイト数に対応）」「チェック」「Harness（レッスン条件付きで `harness.state` とプレフィックス統計を表示）」「セッションファイル（JSONL ツリー）」「プロジェクト（ディレクトリツリーと行単位 Diff）」「提供コード（提供関数のソース）」の 7 パネルを備えています。
- **OpenAI Responses API に準拠**：レッスン内で `client.responses.create(...)`、`input`、`function_call`、`function_call_output` をそのまま書くため、公式 SDK へ移行する際もコードをそのまま再利用できます。実モデル利用時はブラウザから対象エンドポイントへ直接通信し、本サイトのサーバーを経由しません（[ADR 0003](docs/adr/0003-transient-model-credentials.md) 参照）。
- **ローカルで動く修了エクスポートパッケージ**：`build-agent` の修了課題 8.1 に合格すると、`my-mini-agent.zip`（`mini-agent.ts`、`runtime.ts`、`checks.ts`、`README.md` を同梱）をワンクリックでダウンロードでき、ローカルの `bun` や `node`（Node.js 24+）でそのまま実行できます。
- **登録不要・完全ローカル保存**：学習進捗、コードの下書き、ペイン幅、ヒントの開閉状態はすべてブラウザの `localStorage` に保存され、サーバーには送信されません。
- **ネイティブ多言語対応**：[`next-intl`](https://next-intl.dev)（MIT）と Next.js 16 の `proxy.ts` を採用し、6 言語でサイト UI、全 105 レッスン、サンドボックスのモックランタイムを提供しています。言語の自動ネゴシエーション、手動切り替えの永続化、`hreflang` メタデータに対応しています。

---

## 多言語サポート

本プロジェクトは **6 言語**に対応しており、デフォルト言語は**ユーザーのブラウザ言語に自動追従**します（`src/proxy.ts` が `Accept-Language` を解析して `/<locale>` へリダイレクトし、対象外の場合は `en` にフォールバックします）。言語スイッチャーから手動で切り替えた場合のみ `agent-lab-locale` Cookie に設定が保存され、他人から共有された特定言語のリンクを開いただけではブラウザのデフォルト言語は上書きされません。

| コード | 言語（ネイティブ表記） | ルート例 |
| --- | --- | --- |
| `zh-CN` | 简体中文 | `/zh-CN` |
| `zh-TW` | 繁體中文 | `/zh-TW` |
| `en` | English（フォールバック） | `/en` |
| `ja` | 日本語 | `/ja` |
| `ko` | 한국어 | `/ko` |
| `es` | Español | `/es` |

---

## クイックスタート

### 動作環境

- **Node.js** `>= 22.13.0`
- **pnpm** `11.7.0`（[`package.json`](package.json) の `packageManager` を参照）

### インストールと起動

```sh
git clone https://github.com/DeepenLau/learn-build-agent.git
cd learn-build-agent
pnpm install --frozen-lockfile
pnpm dev
```

起動後、[http://localhost:4000](http://localhost:4000) にアクセスしてください（ブラウザの言語設定に応じて `/<locale>` へ自動リダイレクトされます）。

> `pnpm dev` と `pnpm build` は自動で先に `pnpm prepare:runtime` を実行し、Web Worker・QuickJS WASM・サンドボックス用 Zod ランタイムを `public/runtime/` と `src/lib/lessons/generated/` にバンドルします。

### ルート構成

| ルート | 説明 |
| --- | --- |
| `/[locale]` | トップページ（学習方法、動作プレビュー、全コースへの入口） |
| `/[locale]/courses/[courseId]` | コース紹介ページと全カリキュラム（`build-agent` / `coding-agent` / `agent-harness`） |
| `/[locale]/learn/[courseId]` | カリキュラム一覧（章ごとのレッスンとローカルの合格進捗） |
| `/[locale]/learn/[courseId]/[lessonId]` | 学習ワークスペース（本文、エディタ、実行／提出、観測パネル） |

旧ルート（`/learn/<lessonId>`、`/lessons`、`/curriculum` など）はリダイレクトとして維持されており、言語プレフィックス付きの新 URL へ自動転送されます。

---

## よく使うコマンド

| コマンド | 用途 |
| --- | --- |
| `pnpm dev` | サンドボックスランタイムを準備し、`4000` 番ポートで開発サーバーを起動 |
| `pnpm build` | サンドボックスランタイムを準備し、本番ビルドを実行（6 言語の静的プリレンダリングを含む） |
| `pnpm start` | 本番サーバーを起動 |
| `pnpm test` | 全テストを実行（全 105 レッスンのサンドボックス検証、モック shell、トレース、セッション、実モデル連携、エクスポートパッケージ、6 言語 i18n チェック） |
| `pnpm lint` | ESLint によるコードチェックを実行 |
| `pnpm typecheck` | Next.js のルート型を生成し、厳格な TypeScript 型チェックを実行 |
| `pnpm format:lessons` | 全レッスンのスターターコードと参考実装を Prettier で整形 |
| `pnpm prepare:runtime` | QuickJS WASM と Worker ランタイムのみを再バンドル |

必要に応じて個別テストを実行できます：

```sh
# coding-agent または agent-harness コースの全レッスンのみを検証
COURSE=coding-agent pnpm exec tsx --test tests/lessons.test.ts
COURSE=agent-harness pnpm exec tsx --test tests/lessons.test.ts

# 6 言語の辞書・レッスン翻訳構造・ルートネゴシエーションのみを検証
pnpm exec tsx --test tests/i18n.test.ts
```

---

## 技術スタック

| カテゴリ | 採用技術 |
| --- | --- |
| フレームワーク＆ルーティング | Next.js 16.5（App Router、`cacheComponents`、`partialPrefetching`、`proxy.ts`）、React 19 |
| 国際化（i18n） | `next-intl` v4（6 言語ルーティング、辞書のオンデマンド読み込み） |
| スタイル＆コンポーネント | Tailwind CSS v4（`@tailwindcss/turbopack`）、Base UI + shadcn コンポーネント、Lucide アイコン、`react-resizable-panels` |
| サンドボックス＆実行 | `quickjs-emscripten`（Web Worker WASM）、`ts-blank-space`、Zod v4、Prettier、`diff` |
| テスト＆ビルド | Node.js 標準テストランナー（`tsx --test`）、esbuild、TypeScript 5、ESLint 9 |

---

## プロジェクト構成

```text
.
├── src/
│   ├── proxy.ts                      # Next.js 16 Proxy（next-intl 言語ネゴシエーション＆旧ルート転送）
│   ├── app/
│   │   ├── [locale]/
│   │   │   ├── (site)/               # トップページ＆コース紹介ページ（独立ルートレイアウト）
│   │   │   └── (app)/                # カリキュラム＆学習ワークスペース（Tailwind + shadcn レイアウト）
│   │   ├── global-not-found.tsx      # グローバル 404 フォールバックページ
│   │   └── globals.css               # セマンティックデザイン変数＆ライト／ダークテーマ
│   ├── components/
│   │   ├── ui/                       # Base UI / shadcn 基本コンポーネント
│   │   ├── site/                     # サイトナビゲーション、プレビューカード、言語スイッチャー
│   │   └── lessons/                  # ワークスペース、エディタ、トレース／Harness／プロジェクト／セッションパネル、実モデル設定
│   ├── i18n/
│   │   ├── config.ts                 # 6 言語のメタデータ
│   │   ├── routing.ts                # next-intl ルーティング設定、ネゴシエーション、hreflang 生成
│   │   ├── request.ts                # next-intl サーバー側リクエスト設定
│   │   ├── messages/<locale>.json    # 6 言語の UI・サイト辞書
│   │   ├── lessons/<locale>.json     # 5 対象言語のコース／章／レッスン翻訳オーバーレイ
│   │   └── runtime/<locale>.json     # 5 対象言語のサンドボックスモックランタイム＆コードリテラル辞書
│   └── lib/
│       ├── courses.ts                # サイト内コース一覧レジストリ
│       └── lessons/
│           ├── catalog.ts            # レッスンデータの統合エントリーポイント
│           ├── chapters/             # 『ゼロから作る Agent』第 0–8 章＆選択 E1–E8
│           ├── coding/               # 『ゼロから作る coding agent』全章＆shop 仮想プロジェクトランタイム
│           ├── harness/              # 『ゼロから作る Agent Harness』全章、billing 仮想プロジェクト、Harness ランタイム
│           ├── shared-coding-runtime.ts # coding-agent と agent-harness で共有する仮想 FS・モック shell・テストランナー
│           ├── export/               # 修了 ZIP 生成（mini-agent.ts / runtime.ts / checks.ts）
│           ├── guest-runtime.ts      # 共通サンドボックスランタイム＆決定論的モックモデル
│           ├── real-model.ts         # ブラウザ直結の実モデルブリッジ＆SSE パーサー
│           └── runner.ts / worker.ts # QuickJS WASM サンドボックス＆Web Worker 通信
├── scripts/
│   ├── prepare-runtime.mjs           # Worker・QuickJS WASM・サンドボックス用 Zod のバンドル
│   └── format-lessons.mjs            # レッスンコードの一括フォーマット
├── tests/                            # レッスン・サンドボックス・トレース・セッション・実モデル・エクスポート・i18n テスト
└── docs/                             # スクリーンショット、エージェント向け運用ガイド、アーキテクチャ意思決定記録（ADR）
```

---

## コントリビュートとコース追加

- **レッスンの修正・追加**：
  1. レッスン本体は [`src/lib/lessons/chapters/`](src/lib/lessons/chapters)（`build-agent`）、[`src/lib/lessons/coding/`](src/lib/lessons/coding)（`coding-agent`）、[`src/lib/lessons/harness/`](src/lib/lessons/harness)（`agent-harness`）に配置し、[`src/lib/lessons/catalog.ts`](src/lib/lessons/catalog.ts) と [`src/lib/courses.ts`](src/lib/courses.ts) に登録します。
  2. スターターコードや演習コードを編集したら、`pnpm format:lessons` を実行して書式を揃えます。
  3. あわせて `src/i18n/lessons/<locale>.json`（UI 文言の場合は `src/i18n/messages/<locale>.json`）を更新します。
- **提出前の検証**：`pnpm test`、`pnpm lint`、`pnpm typecheck`、`pnpm build` がすべて通ることを確認してください。
- **各種ガイドライン**：コントリビュート手順は [`CONTRIBUTING.md`](CONTRIBUTING.md)、セキュリティ方針は [`SECURITY.md`](SECURITY.md)、用語基準は [`GLOSSARY.md`](GLOSSARY.md)、開発・コンテンツ規約は [`AGENTS.md`](AGENTS.md) を参照してください。

---

## ライセンス

本プロジェクトは [MIT License](LICENSE) のもとで公開されています。サードパーティ製オープンソースコンポーネントおよび素材の著作権表示は [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) に記載しています。

---

## ドキュメントと意思決定記録

- **プロダクト＆設計**：[PRODUCT.md](PRODUCT.md) · [DESIGN.md](DESIGN.md) · [GLOSSARY.md](GLOSSARY.md)
- **アーキテクチャ意思決定記録（ADR）**：
  - [ADR 0001：ローカル環境でのコース演習](docs/adr/0001-local-course-practice.md)
  - [ADR 0002：ブラウザ内でのコース演習](docs/adr/0002-browser-course-practice.md)
  - [ADR 0003：一時モデル認証情報とブラウザからの直接呼び出し](docs/adr/0003-transient-model-credentials.md)
  - [ADR 0006：モデル判断とプログラムによる検証](docs/adr/0006-model-decisions-and-program-validation.md)
  - [ADR 0007：永続化タスクチェックポイント](docs/adr/0007-durable-task-checkpoints.md)
  - [ADR 0010：単一ファイル写経型レッスン](docs/adr/0010-single-file-type-along-lessons.md)
  - [ADR 0011：Harness の transformContext は永続 input を上書きしない](docs/adr/0011-harness-transform-context-non-mutating.md)
