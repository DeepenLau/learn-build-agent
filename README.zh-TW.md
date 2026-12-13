<div align="center">

<img src="public/favicon.svg" alt="Agent Lab" width="52" height="52" />

# Agent Lab

**在瀏覽器裡逐行寫出能執行的 Agent — 面向 TypeScript 開發者的互動式 Agent 實戰課程**

<p>
  <img src="https://img.shields.io/badge/Next.js-16.5-111111?logo=nextdotjs&logoColor=white" alt="Next.js 16.5" />
  <img src="https://img.shields.io/badge/React-19-149eca?logo=react&logoColor=white" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-5-3178c6?logo=typescript&logoColor=white" alt="TypeScript 5" />
  <img src="https://img.shields.io/badge/Sandbox-QuickJS_WASM-1f7a4d" alt="QuickJS WASM" />
  <img src="https://img.shields.io/badge/Courses-3_%E9%96%80_%2F_105_%E8%AA%B2-1a4be0" alt="3 門課程 / 105 節課" />
  <img src="https://img.shields.io/badge/i18n-6_Languages-5a4be0" alt="6 Languages" />
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-1f7a4d" alt="MIT License" /></a>
</p>

<p>
  <a href="README.md">简体中文</a> ·
  <strong>繁體中文</strong> ·
  <a href="README.en.md">English</a> ·
  <a href="README.ja.md">日本語</a> ·
  <a href="README.ko.md">한국어</a> ·
  <a href="README.es.md">Español</a>
</p>

<p>
  <a href="#課程總覽">課程總覽</a> ·
  <a href="#介面預覽">介面預覽</a> ·
  <a href="#核心特性">核心特性</a> ·
  <a href="#多語言支援">多語言支援</a> ·
  <a href="#快速開始">快速開始</a> ·
  <a href="#常用指令">常用指令</a> ·
  <a href="#專案結構">專案結構</a> ·
  <a href="#文件與架構決策記錄">文件與架構決策記錄</a>
</p>

<br />

<img src="docs/images/zh-TW/home.jpg" alt="Agent Lab 首頁：課程介紹與實作頁預覽" width="840" />

</div>

---

## 這是什麼

**Agent Lab** 是一套在瀏覽器內執行的互動式 Agent 開發課程。每節課是一個 15～40 行的單檔 TypeScript 練習，圍繞一個具體問題展開，遵循固定的三步節奏：

1. **執行起始程式碼**：先跑一段能執行但結果不對的程式碼，直覺看出問題出在哪裡。
2. **照著預留程式碼手寫**：待寫行以灰色預留程式碼顯示，打對恢復顏色、打錯標紅；支援 `Tab` 補全一行，也可以隱藏灰色提示自己寫。
3. **送出檢查並檢視執行軌跡**：平台會換多種輸入呼叫你匯出的函式，依行為逐條斷言（不比對程式碼寫法）；每次執行都會依輪次記錄送給模型的完整 `input`、回傳的 `output`、工具呼叫、檔案改動與工作階段記錄。

> **關於模擬模型與真實呼叫的邊界**  
> 主線課程預設使用與 OpenAI Responses API 請求/回應結構一致的確定性**模擬模型**：不需要 API Key，同一輸入的回應可重複，方便穩定檢查。模擬模型只依課程規則回應，不代表真實模型的能力。在實作頁頂部列打開「真實模型」並填入服務位址、模型名稱與 Key 後，每課的「執行」都會從瀏覽器直接請求 OpenAI、DeepSeek 或其他相容 Responses API 的服務；「送出」的檢查始終使用模擬模型。

---

## 課程總覽

網站目前包含 **3 門獨立課程、共 105 節課**（每節 5～10 分鐘，在瀏覽器 QuickJS 沙箱中直接執行）：

| 課程 | 課程 ID | 必修 | 選修 | 核心產出與練習環境 |
| --- | --- | --- | --- | --- |
| **從零寫一個 Agent** | `build-agent` | 9 章 · 39 節 | 8 節（E1–E8） | 從單次呼叫到工具、迴圈、上下文、結構化輸出、重試、安全邊界與評測；通過 8.1 結業課可下載 `my-mini-agent.zip`（約 150 行），本機用 Bun / Node.js 24 執行 |
| **從零寫一個 coding agent** | `coding-agent` | 8 章 · 28 節 | 3 節（E1–E3） | 參照開源專案 `pi`（MIT），在記憶體虛擬專案 `shop` 中真實執行 `npm test`，實作 `read`/`write`/`edit`/`bash`、系統提示詞、`AGENTS.md`、壓縮、安全鉤子與 JSONL 工作階段樹，最終組裝 `mini pi` |
| **從零寫一個 Agent Harness** | `agent-harness` | 8 章 · 23 節 | 4 節（E1–E4） | 在基礎 coding agent 外層圍繞 5 個事件點搭建控制層，在記憶體多模組專案 `billing` 中實作擴充管線、停機測試門禁、Plan Mode、Skills、前綴穩定、並行子 Agent 與 Overlay Worktree 三方合併審查，最終組裝 `mini-harness` |

<details>
<summary>展開查看三門課程的完整章節大綱</summary>

### 1. 《從零寫一個 Agent》（`build-agent`）

| 章 | 主題 | 目標 | 節數 |
| :-: | --- | --- | :-: |
| 0 | 模型是一個函式 | 會呼叫模型，知道模型能看到什麼 | 4 |
| 1 | 讓模型請求工具 | 模型請求工具，程式執行並將結果交回 | 6 |
| 2 | Agent 迴圈 | 把一來一回放進迴圈，並確保可停止、可觀測 | 6 |
| 3 | 上下文 | 對話變長後，估算長度、滑動裁剪與摘要壓縮 | 5 |
| 4 | 結構化輸出 | JSON Schema、Zod 驗證、失敗修復與程式算術 | 4 |
| 5 | 出錯與重試 | 錯誤分類、指數退避、冪等設計與韌性迴圈 | 4 |
| 6 | 安全邊界 | 工具白名單、危險操作確認、防提示詞注入與最小權限 | 5 |
| 7 | 評測 | 行為評測用例、軌跡檢查、LLM Judge 與提示詞回歸 | 4 |
| 8 | 結業 | 只給需求和檢查，為最小 Agent 串接自訂工具並匯出本機包 | 1 |
| E | 選修（E1–E8） | 串流輸出、MCP 用戶端與伺服端、Plan-and-Execute、Sub-Agent、檢查點、跨工作階段記憶、對照 LangGraph / Agents SDK | 8 |

### 2. 《從零寫一個 coding agent》（`coding-agent`）

| 章 | 主題 | 目標 | 節數 |
| :-: | --- | --- | :-: |
| 0 | 從對話到 coding agent | 把檔案交給模型、按需讀檔案並迴圈到說完 | 3 |
| 1 | 讀：看清專案 | 實作 `ls`、`read`（分段讀）、`grep` 唯讀工具與唯讀助手 | 4 |
| 2 | 改：write 和 edit | 新建檔案、精確替換、唯一性檢查與原子多處修改 | 5 |
| 3 | 跑：bash 與測試 | 執行指令並交回輸出/結束代碼、尾部截斷、逾時中止與修綠測試 | 4 |
| 4 | 提示詞與上下文 | 從工具定義產生系統提示詞、向上查找 `AGENTS.md` 與摘要壓縮 | 4 |
| 5 | 鉤子與控制 | 工具前攔截鉤子、危險指令確認、受保護路徑與執行中使用者插話 | 4 |
| 6 | 工作階段 | 持久化 JSONL 工作階段、斷線恢復與工作階段樹分支切換 | 3 |
| 7 | 結業 | 只給需求和檢查，組裝 `mini pi` 修好整個 `shop` 專案 | 1 |
| E | 選修（E1–E3） | 迴圈進度事件、只給人看的 diff、無介面模式下的確認策略 | 3 |

### 3. 《從零寫一個 Agent Harness》（`agent-harness`）

| 章 | 主題 | 目標 | 節數 |
| :-: | --- | --- | :-: |
| 0 | Harness 骨架 | 把多條鉤子組合成管線，再把動態狀態拼在每次請求的末尾 | 2 |
| 1 | 回饋、停機與回退 | 改完自動跑模組測試、停機前跑全量測試、失敗時回退快照並攔住重複呼叫 | 4 |
| 2 | 模式與任務清單 | 不改工具列表實作唯讀規劃，批准後切回執行，並用清單盯住多步任務 | 4 |
| 3 | Skills | 系統提示詞裡只放技能索引，命中任務時再按需載入正文與參考檔案 | 2 |
| 4 | 上下文預算與前綴穩定 | 測量相鄰請求的相同前綴位元組數，大輸出落盤、批次裁剪舊結果、壓縮後恢復狀態 | 4 |
| 5 | Sub-Agent | 用獨立上下文派發探索任務，依角色限制權限與深度，並把取消訊號傳下去 | 3 |
| 6 | 隔離、合併與審查 | 給並行子 Agent 分配隔離工作區，做檔案級三方合併，再加一輪獨立審查 | 3 |
| 7 | 結業 | 只給需求和檢查，組裝 `mini-harness` 並補上一條你自己的策略 | 1 |
| E | 選修（E1–E4） | 權限規則表、Tool Search、裸迴圈與 Harness 對比評測、跨子 Agent 預算彙總 | 4 |

</details>

---

## 介面預覽

| 送出後逐條查看檢查結果 | 展開每次執行的執行軌跡 |
| --- | --- |
| <img src="docs/images/zh-TW/lesson-checks.jpg" alt="實作頁：預留程式碼寫完後送出，4 項檢查全部通過" /> | <img src="docs/images/zh-TW/lesson-trace.jpg" alt="實作頁軌跡面板：模型請求、get_weather 工具呼叫與結果" /> |

<img src="docs/images/zh-TW/coding-agent.jpg" alt="《從零寫一個 coding agent》課程頁：mini pi 在 shop 專案中修復失敗的測試" width="840" />

---

## 核心特性

- **瀏覽器內 QuickJS WASM 沙箱**：在 Web Worker 中用 `ts-blank-space` 擦除 TypeScript 型別並執行於 `quickjs-emscripten` 沙箱，支援無窮迴圈中斷、逾時保護、串流輸出、即時執行軌跡以及互動式 `confirm()` 對話框。
- **全鏈路視覺化面板**：實作頁工作區內建「輸出」「軌跡（含子 Agent 巢狀與相同前綴位元組數）」「檢查」「Harness（依單元顯示 `harness.state` 與前綴位元組數）」「Session 檔案（JSONL 樹）」「專案（目錄樹與逐行 Diff）」「已提供函式原始碼」七個觀測面板。
- **與 OpenAI Responses API 對齊**：課內直接寫 `client.responses.create(...)`、`input`、`function_call`、`function_call_output`，程式碼遷移到官方 SDK 可直接沿用；設定真實模型時，請求從瀏覽器直發目標服務，不經過本站伺服器（見 [ADR 0003](docs/adr/0003-transient-model-credentials.md)）。
- **結業本機可執行匯出包**：通過 `build-agent` 8.1 結業課後，可一鍵下載 `my-mini-agent.zip`（含 `mini-agent.ts`、`runtime.ts`、`checks.ts`、`README.md`），本機用 `bun` 或 `node`（Node.js 24+）直接執行。
- **零註冊純本機儲存**：學習進度、程式碼草稿、分欄寬度與提示展開狀態都保存在瀏覽器 `localStorage` 中，不上傳伺服器。
- **原生多語言支援**：基於 [`next-intl`](https://next-intl.dev)（MIT）與 Next.js 16 `proxy.ts`，涵蓋 6 種語言的網站介面、全部 105 節課內容與沙箱模擬執行環境，支援語言自動協商、手動切換持久化與 `hreflang` 中繼資料。

---

## 多語言支援

專案支援 **6 種語言**，預設語言**自動跟隨使用者瀏覽器語言**（透過 `src/proxy.ts` 解析 `Accept-Language` 導向至 `/<locale>`；若瀏覽器語言不在以下 6 種之內則回退至 `en`）。僅當使用者透過語言切換器手動切換時，才會把偏好寫入 `agent-lab-locale` Cookie；直接開啟他人分享的特定語言連結不會覆蓋瀏覽器預設語言。

| 代碼 | 語言（原生名稱） | 路由範例 |
| --- | --- | --- |
| `zh-CN` | 简体中文 | `/zh-CN` |
| `zh-TW` | 繁體中文 | `/zh-TW` |
| `en` | English（預設回退） | `/en` |
| `ja` | 日本語 | `/ja` |
| `ko` | 한국어 | `/ko` |
| `es` | Español | `/es` |

---

## 快速開始

### 環境需求

- **Node.js** `>= 22.13.0`
- **pnpm** `11.7.0`（見 [`package.json`](package.json) 中的 `packageManager`）

### 安裝與啟動

```sh
git clone https://github.com/DeepenLau/learn-build-agent.git
cd learn-build-agent
pnpm install --frozen-lockfile
pnpm dev
```

啟動後開啟 [http://localhost:4000](http://localhost:4000)（會自動依瀏覽器語言導向至 `/<locale>`）。

> `pnpm dev` 和 `pnpm build` 會自動先執行 `pnpm prepare:runtime`，將 Web Worker、QuickJS WASM 以及沙箱內使用的 Zod 執行環境打包到 `public/runtime/` 與 `src/lib/lessons/generated/`。

### 路由說明

| 路由 | 說明 |
| --- | --- |
| `/[locale]` | 網站首頁（介紹學法、即時示意與全部課程入口） |
| `/[locale]/courses/[courseId]` | 課程介紹頁與完整大綱（`build-agent` / `coding-agent` / `agent-harness`） |
| `/[locale]/learn/[courseId]` | 課程目錄頁（顯示章節列表與本機通過進度） |
| `/[locale]/learn/[courseId]/[lessonId]` | 實作頁工作區（教材、程式碼編輯器、執行/送出與觀測面板） |

舊路由（如 `/learn/<lessonId>`、`/lessons`、`/curriculum`）保留重新導向，會自動跳轉至新網址並補全語言前綴。

---

## 常用指令

| 指令 | 用途 |
| --- | --- |
| `pnpm dev` | 準備沙箱執行環境並在 `4000` 埠啟動開發伺服器 |
| `pnpm build` | 準備沙箱執行環境並建置正式環境產物（含 6 種語言的靜態預渲染） |
| `pnpm start` | 啟動正式環境伺服器 |
| `pnpm test` | 執行全量測試（全部 105 節課沙箱驗證、模擬 shell、軌跡、工作階段、真實模型橋接、匯出包與 6 語言 i18n 檢查） |
| `pnpm lint` | 執行 ESLint 程式碼檢查 |
| `pnpm typecheck` | 產生 Next.js 路由型別並執行 TypeScript 嚴格型別檢查 |
| `pnpm format:lessons` | 用 Prettier 格式化所有單元的起始程式碼與參考實作 |
| `pnpm prepare:runtime` | 單獨重新打包 QuickJS WASM 與 Worker 執行環境 |

按需執行單項測試：

```sh
# 僅驗證 coding-agent 或 agent-harness 課程的全部單元
COURSE=coding-agent pnpm exec tsx --test tests/lessons.test.ts
COURSE=agent-harness pnpm exec tsx --test tests/lessons.test.ts

# 僅驗證 6 種語言的詞典、課程翻譯結構與路由協商
pnpm exec tsx --test tests/i18n.test.ts
```

---

## 技術架構

| 分類 | 選型 |
| --- | --- |
| 框架與路由 | Next.js 16.5（App Router、`cacheComponents`、`partialPrefetching`、`proxy.ts`）、React 19 |
| 國際化 | `next-intl` v4（6 語言路由、詞典按需載入） |
| 樣式與元件 | Tailwind CSS v4（`@tailwindcss/turbopack`）、Base UI + shadcn 元件、Lucide 圖示、`react-resizable-panels` |
| 沙箱與執行 | `quickjs-emscripten`（Web Worker WASM）、`ts-blank-space`、Zod v4、Prettier、`diff` |
| 測試與建置 | Node.js 原生測試執行器（`tsx --test`）、esbuild、TypeScript 5、ESLint 9 |

---

## 專案結構

```text
.
├── src/
│   ├── proxy.ts                      # Next.js 16 Proxy（next-intl 語言協商與舊路由導向）
│   ├── app/
│   │   ├── [locale]/
│   │   │   ├── (site)/               # 首頁與課程介紹頁（獨立根佈局）
│   │   │   └── (app)/                # 課程目錄與實作頁工作區（Tailwind + shadcn 根佈局）
│   │   ├── global-not-found.tsx      # 全域 404 備援頁
│   │   └── globals.css               # 語意設計變數與深淺色主題
│   ├── components/
│   │   ├── ui/                       # Base UI / shadcn 基礎元件
│   │   ├── site/                     # 展示頁導覽、示意卡片與語言切換器
│   │   └── lessons/                  # 工作區、編輯器、軌跡/Harness/專案/工作階段面板、真實模型設定
│   ├── i18n/
│   │   ├── config.ts                 # 6 種語言中繼資料
│   │   ├── routing.ts                # next-intl 路由設定、協商與 hreflang 產生
│   │   ├── request.ts                # next-intl 伺服端請求設定
│   │   ├── messages/<locale>.json    # 6 種語言的 UI 與網站詞典
│   │   ├── lessons/<locale>.json     # 5 種目標語言的課程/章節/單元翻譯疊加層
│   │   └── runtime/<locale>.json     # 5 種目標語言的沙箱模擬執行環境與程式碼字面量詞典
│   └── lib/
│       ├── courses.ts                # 網站課程登記表
│       └── lessons/
│           ├── catalog.ts            # 課程資料總入口
│           ├── chapters/             # 《從零寫一個 Agent》第 0–8 章與選修 E1–E8
│           ├── coding/               # 《從零寫一個 coding agent》全部章節與 shop 虛擬專案執行環境
│           ├── harness/              # 《從零寫一個 Agent Harness》全部章節、billing 虛擬專案與 Harness 執行環境
│           ├── shared-coding-runtime.ts # coding-agent 與 agent-harness 共用的虛擬檔案系統、模擬 shell 與測試執行器
│           ├── export/               # 結業壓縮檔產生（mini-agent.ts / runtime.ts / checks.ts）
│           ├── guest-runtime.ts      # 通用沙箱執行環境與確定性模擬模型
│           ├── real-model.ts         # 瀏覽器直連真實模型橋接與 SSE 解析
│           └── runner.ts / worker.ts # QuickJS WASM 沙箱與 Web Worker 通訊
├── scripts/
│   ├── prepare-runtime.mjs           # 打包 Worker、QuickJS WASM 與沙箱 Zod
│   └── format-lessons.mjs            # 批次格式化單元程式碼
├── tests/                            # 課程、沙箱、軌跡、工作階段、真實模型、匯出與 i18n 測試
└── docs/                             # 截圖、agent 工作流說明與架構決策記錄（ADR）
```

---

## 參與貢獻與新增課程

- **修改或新增單元**：
  1. 課程內容分別位於 [`src/lib/lessons/chapters/`](src/lib/lessons/chapters)（`build-agent`）、[`src/lib/lessons/coding/`](src/lib/lessons/coding)（`coding-agent`）與 [`src/lib/lessons/harness/`](src/lib/lessons/harness)（`agent-harness`），在 [`src/lib/lessons/catalog.ts`](src/lib/lessons/catalog.ts) 與 [`src/lib/courses.ts`](src/lib/courses.ts) 中登記。
  2. 修改起始程式碼或練習程式碼後，執行 `pnpm format:lessons` 確保程式碼格式一致。
  3. 同步更新 `src/i18n/lessons/<locale>.json`（或 UI 文案對應的 `src/i18n/messages/<locale>.json`）。
- **提交前驗證**：確保 `pnpm test`、`pnpm lint`、`pnpm typecheck` 與 `pnpm build` 全部通過。
- **撰寫約定**：貢獻指南見 [`CONTRIBUTING.md`](CONTRIBUTING.md)，安全說明見 [`SECURITY.md`](SECURITY.md)，術語以 [`GLOSSARY.md`](GLOSSARY.md) 為準，工程與內容規範見 [`AGENTS.md`](AGENTS.md)。

---

## 授權條款

本專案基於 [MIT License](LICENSE) 開源；第三方開源元件與素材的版權歸屬說明見 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。

---

## 文件與架構決策記錄

- **產品與設計**：[PRODUCT.md](PRODUCT.md) · [DESIGN.md](DESIGN.md) · [GLOSSARY.md](GLOSSARY.md)
- **架構決策記錄（ADR）**：
  - [ADR 0001：本機課程練習](docs/adr/0001-local-course-practice.md)
  - [ADR 0002：瀏覽器內課程練習](docs/adr/0002-browser-course-practice.md)
  - [ADR 0003：臨時模型憑證與瀏覽器直連](docs/adr/0003-transient-model-credentials.md)
  - [ADR 0006：模型決策與程式驗證](docs/adr/0006-model-decisions-and-program-validation.md)
  - [ADR 0007：持久化任務檢查點](docs/adr/0007-durable-task-checkpoints.md)
  - [ADR 0010：單檔跟寫課時](docs/adr/0010-single-file-type-along-lessons.md)
  - [ADR 0011：Harness 的 transformContext 不覆蓋持久 input](docs/adr/0011-harness-transform-context-non-mutating.md)
