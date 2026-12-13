<div align="center">

<img src="public/favicon.svg" alt="Agent Lab" width="52" height="52" />

# Agent Lab

**Viết từng dòng một Agent chạy được ngay trên trình duyệt — Khóa học thực hành xây dựng Agent tương tác cho lập trình viên TypeScript**

<p>
  <img src="https://img.shields.io/badge/Next.js-16.5-111111?logo=nextdotjs&logoColor=white" alt="Next.js 16.5" />
  <img src="https://img.shields.io/badge/React-19-149eca?logo=react&logoColor=white" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-5-3178c6?logo=typescript&logoColor=white" alt="TypeScript 5" />
  <img src="https://img.shields.io/badge/Sandbox-QuickJS_WASM-1f7a4d" alt="QuickJS WASM" />
  <img src="https://img.shields.io/badge/Courses-2_kh%C3%B3a_h%E1%BB%8Dc_%2F_78_b%C3%A0i_h%E1%BB%8Dc-1a4be0" alt="2 khóa học / 78 bài học" />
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
  <a href="README.pl.md">Polski</a> ·
  <a href="README.tr.md">Türkçe</a> ·
  <strong>Tiếng Việt</strong> ·
  <a href="README.th.md">ไทย</a> ·
  <a href="README.id.md">Bahasa Indonesia</a> ·
  <a href="README.uk.md">Українська</a>
</p>

<p>
  <a href="#tổng-quan-khóa-học">Tổng quan khóa học</a> ·
  <a href="#xem-trước-giao-diện">Xem trước giao diện</a> ·
  <a href="#tính-năng-nổi-bật">Tính năng nổi bật</a> ·
  <a href="#hỗ-trợ-đa-ngôn-ngữ">Hỗ trợ đa ngôn ngữ</a> ·
  <a href="#bắt-đầu-nhanh">Bắt đầu nhanh</a> ·
  <a href="#các-lệnh-thường-dùng">Các lệnh thường dùng</a> ·
  <a href="#cấu-trúc-dự-án">Cấu trúc dự án</a> ·
  <a href="#tài-liệu-và-bản-ghi-quyết-định">Tài liệu và bản ghi quyết định</a>
</p>

<br />

<img src="docs/images/vi/home.jpg" alt="Trang chủ Agent Lab: giới thiệu khóa học và xem trước trang bài học" width="840" />

</div>

---

## Đây là gì

**Agent Lab** là bộ khóa học phát triển Agent tương tác chạy trực tiếp trên trình duyệt. Mỗi bài học là một bài tập TypeScript đơn tệp dài 15–40 dòng, tập trung vào một vấn đề cụ thể và tuân theo nhịp học cố định gồm 3 bước:

1. **Chạy code khởi điểm**: Chạy thử một đoạn code thực thi được nhưng cho kết quả sai, giúp bạn nhìn rõ vấn đề nằm ở đâu.
2. **Tự gõ theo code mờ**: Các dòng cần viết hiện dưới dạng gợi ý màu xám — gõ đúng sẽ hiện màu, gõ sai sẽ báo đỏ; hỗ trợ nhấn `Tab` để hoàn thành cả dòng, hoặc ẩn gợi ý màu xám để tự viết hoàn toàn.
3. **Nộp bài kiểm tra và xem trace thực thi**: Nền tảng gọi hàm bạn export với nhiều đầu vào khác nhau và kiểm tra từng khẳng định theo hành vi (không so khớp cách viết code); mỗi lần chạy đều ghi lại theo từng lượt toàn bộ `input` gửi cho model, `output` trả về, lượt gọi công cụ, thay đổi file và bản ghi phiên làm việc.

> **Ranh giới giữa model giả lập và gọi model thật**  
> Các bài học chính mặc định sử dụng **model giả lập** xác định (deterministic) có cấu trúc request/response giống hệt OpenAI Responses API: không cần API Key, cùng một đầu vào luôn trả về kết quả giống nhau giúp việc kiểm tra ổn định. Model giả lập chỉ phản hồi theo quy tắc bài học và không đại diện cho năng lực của model thật. Sau khi bật «Model thật» trên thanh đầu trang bài học và điền địa chỉ dịch vụ, tên model cùng API Key, nút «Chạy» ở mọi bài sẽ gửi yêu cầu trực tiếp từ trình duyệt tới OpenAI, DeepSeek hoặc dịch vụ tương thích Responses API khác; phần kiểm tra khi «Nộp bài» luôn dùng model giả lập.

---

## Tổng quan khóa học

Trang web hiện có **2 khóa học độc lập với tổng cộng 78 bài học** (mỗi bài 5–10 phút, chạy trực tiếp trong sandbox QuickJS trên trình duyệt):

| Khóa học | ID khóa học | Bắt buộc | Tự chọn | Sản phẩm cốt lõi và môi trường thực hành |
| --- | --- | --- | --- | --- |
| **Viết một Agent từ đầu** | `build-agent` | 9 chương · 39 bài | 8 bài (E1–E8) | Đi từ một lần gọi đơn lẻ tới tool, vòng lặp, ngữ cảnh, đầu ra có cấu trúc, thử lại, ranh giới an toàn và đánh giá; hoàn thành bài tổng kết 8.1 để tải về `my-mini-agent.zip` (~150 dòng) và chạy cục bộ bằng Bun / Node.js 24 |
| **Viết một coding agent từ đầu** | `coding-agent` | 8 chương · 28 bài | 3 bài (E1–E3) | Dựa theo dự án mã nguồn mở `pi` (MIT), chạy `npm test` thật trên dự án ảo `shop` trong bộ nhớ, cài đặt `read`/`write`/`edit`/`bash`, system prompt, `AGENTS.md`, nén ngữ cảnh, safety hook và cây phiên JSONL, cuối cùng lắp ráp thành `mini pi` |

<details>
<summary>Mở rộng để xem đề cương chương đầy đủ của cả hai khóa học</summary>

### 1. Viết một Agent từ đầu (`build-agent`)

| Chương | Chủ đề | Mục tiêu | Số bài |
| :-: | --- | --- | :-: |
| 0 | Model là một hàm | Biết cách gọi model và hiểu model nhìn thấy những gì | 4 |
| 1 | Để model yêu cầu tool | Model yêu cầu gọi tool, chương trình thực thi và gửi kết quả trả lại | 6 |
| 2 | Vòng lặp Agent | Đưa quá trình trao đổi qua lại vào vòng lặp và đảm bảo dừng được, quan sát được | 6 |
| 3 | Ngữ cảnh | Khi hội thoại dài ra, ước lượng độ dài, cắt theo cửa sổ trượt và tóm tắt nén | 5 |
| 4 | Đầu ra có cấu trúc | JSON Schema, kiểm định bằng Zod, tự sửa khi lỗi và tính toán bằng chương trình | 4 |
| 5 | Lỗi và thử lại | Phân loại lỗi, exponential backoff, thiết kế idempotent và vòng lặp bền bỉ | 4 |
| 6 | Ranh giới an toàn | Danh sách trắng công cụ, xác nhận thao tác nguy hiểm, chống prompt injection và quyền tối thiểu | 5 |
| 7 | Đánh giá | Bộ test hành vi, kiểm tra trace, LLM Judge và kiểm thử hồi quy prompt | 4 |
| 8 | Bài tổng kết | Chỉ có yêu cầu và bộ kiểm tra, gắn tool tùy chỉnh cho Agent tối giản và xuất gói chạy cục bộ | 1 |
| E | Tự chọn (E1–E8) | Streaming output, MCP client và server, Plan-and-Execute, Sub-Agent, checkpoint, bộ nhớ liên phiên, đối chiếu LangGraph / Agents SDK | 8 |

### 2. Viết một coding agent từ đầu (`coding-agent`)

| Chương | Chủ đề | Mục tiêu | Số bài |
| :-: | --- | --- | :-: |
| 0 | Từ chat đến coding agent | Đưa file cho model, đọc file theo nhu cầu và lặp cho tới khi hoàn tất | 3 |
| 1 | Đọc: nhìn rõ dự án | Cài đặt các tool chỉ đọc `ls`, `read` (đọc từng đoạn), `grep` và trợ lý chỉ đọc | 4 |
| 2 | Sửa: write và edit | Tạo file mới, thay thế chính xác, kiểm tra tính duy nhất và chỉnh sửa nhiều chỗ nguyên tử | 5 |
| 3 | Chạy: bash và test | Thực thi lệnh và trả lại output/mã thoát, cắt phần đuôi, ngắt quá thời gian và sửa xanh các bài test | 4 |
| 4 | Prompt và ngữ cảnh | Sinh system prompt từ định nghĩa tool, tìm ngược `AGENTS.md` lên thư mục cha và tóm tắt nén | 4 |
| 5 | Hook và kiểm soát | Hook chặn trước khi gọi tool, xác nhận lệnh nguy hiểm, bảo vệ đường dẫn nhạy cảm và cho người dùng chen ngang khi đang chạy | 4 |
| 6 | Session | Lưu phiên JSONL bền vững, khôi phục sau ngắt kết nối và chuyển nhánh cây phiên | 3 |
| 7 | Bài tổng kết | Chỉ có yêu cầu và bộ kiểm tra, lắp ráp `mini pi` để sửa toàn bộ dự án `shop` | 1 |
| E | Tự chọn (E1–E3) | Sự kiện tiến độ vòng lặp, diff chỉ dành cho người đọc, chiến lược xác nhận ở chế độ không giao diện | 3 |

</details>

---

## Xem trước giao diện

| Xem từng kết quả kiểm tra sau khi nộp bài | Mở rộng trace thực thi của từng lần chạy |
| --- | --- |
| <img src="docs/images/vi/lesson-checks.jpg" alt="Trang bài học: nộp bài sau khi hoàn thành code mờ, cả 4 mục kiểm tra đều đạt" /> | <img src="docs/images/vi/lesson-trace.jpg" alt="Bảng Trace trên trang bài học: yêu cầu tới model, lệnh gọi tool get_weather và kết quả" /> |

<img src="docs/images/vi/coding-agent.jpg" alt="Trang khóa học Viết một coding agent từ đầu: mini pi sửa các bài test lỗi trong dự án shop" width="840" />

---

## Tính năng nổi bật

- **Sandbox QuickJS WASM ngay trong trình duyệt**: Xóa kiểu TypeScript bằng `ts-blank-space` trong Web Worker và chạy trên sandbox `quickjs-emscripten`, hỗ trợ ngắt vòng lặp vô hạn, bảo vệ timeout, streaming output, trace thực thi thời gian thực và hộp thoại `confirm()` tương tác.
- **Bảng quan sát toàn diện**: Không gian bài học tích hợp sẵn 6 bảng quan sát gồm «Đầu ra», «Trace», «Kiểm tra», «File phiên (cây JSONL)», «Dự án (cây thư mục và Diff từng dòng)» và «Đã cung cấp (mã nguồn hàm dựng sẵn)».
- **Đồng bộ với OpenAI Responses API**: Viết trực tiếp `client.responses.create(...)`, `input`, `function_call`, `function_call_output` ngay trong bài học để tái sử dụng liền mạch với SDK chính thức; khi cấu hình model thật, yêu cầu đi thẳng từ trình duyệt tới dịch vụ đích mà không qua máy chủ của trang web (xem [ADR 0003](docs/adr/0003-transient-model-credentials.md)).
- **Gói xuất cuối khóa chạy được cục bộ**: Sau khi vượt qua bài tổng kết 8.1 của `build-agent`, bạn có thể tải ngay `my-mini-agent.zip` (gồm `mini-agent.ts`, `runtime.ts`, `checks.ts`, `README.md`) và chạy trực tiếp trên máy bằng `bun` hoặc `node` (Node.js 24+).
- **Không cần đăng ký, lưu trữ hoàn toàn cục bộ**: Tiến độ học, bản nháp code, độ rộng phân chia khung và trạng thái mở gợi ý đều lưu trong `localStorage` của trình duyệt, không tải lên máy chủ.
- **Hỗ trợ đa ngôn ngữ nguyên bản**: Xây dựng trên [`next-intl`](https://next-intl.dev) (MIT) và Next.js 16 `proxy.ts`, bao phủ giao diện trang web cùng toàn bộ 78 bài học bằng 20 ngôn ngữ phổ biến, hỗ trợ tự động thương lượng ngôn ngữ, lưu lựa chọn chuyển đổi thủ công, siêu dữ liệu `hreflang` và bố cục RTL cho tiếng Ả Rập.

---

## Hỗ trợ đa ngôn ngữ

Dự án hỗ trợ **20 ngôn ngữ phổ biến**, mặc định **tự động theo ngôn ngữ trình duyệt của người dùng** (`src/proxy.ts` phân tích `Accept-Language` để chuyển hướng tới `/<locale>`; nếu ngôn ngữ trình duyệt không thuộc 20 ngôn ngữ bên dưới sẽ dùng `en` làm mặc định dự phòng). Chỉ khi người dùng tự đổi ngôn ngữ bằng bộ chuyển ngôn ngữ thì tùy chọn mới được lưu vào cookie `agent-lab-locale`; mở trực tiếp liên kết ngôn ngữ cụ thể do người khác chia sẻ sẽ không ghi đè ngôn ngữ mặc định của trình duyệt.

<details>
<summary>Xem toàn bộ 20 ngôn ngữ được hỗ trợ và tiền tố định tuyến</summary>

| Mã | Ngôn ngữ (tên bản địa) | Ví dụ đường dẫn | Hướng chữ |
| --- | --- | --- | :-: |
| `zh-CN` | 简体中文 | `/zh-CN` | LTR |
| `zh-TW` | 繁體中文 | `/zh-TW` | LTR |
| `en` | English (mặc định dự phòng) | `/en` | LTR |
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

## Bắt đầu nhanh

### Yêu cầu môi trường

- **Node.js** `>= 22.13.0`
- **pnpm** `11.7.0` (xem mục `packageManager` trong [`package.json`](package.json))

### Cài đặt và khởi chạy

```sh
git clone https://github.com/DeepenLau/learn-build-agent.git
cd learn-build-agent
pnpm install --frozen-lockfile
pnpm dev
```

Sau khi khởi chạy, truy cập [http://localhost:4000](http://localhost:4000) (tự động chuyển hướng sang `/<locale>` theo ngôn ngữ trình duyệt).

> `pnpm dev` và `pnpm build` sẽ tự động chạy `pnpm prepare:runtime` trước để đóng gói Web Worker, QuickJS WASM và runtime Zod dùng trong sandbox vào `public/runtime/` và `src/lib/lessons/generated/`.

### Cấu trúc định tuyến

| Đường dẫn | Mô tả |
| --- | --- |
| `/[locale]` | Trang chủ (giới thiệu cách học, minh họa trực tiếp và lối vào tất cả khóa học) |
| `/[locale]/courses/[courseId]` | Trang giới thiệu khóa học và đề cương đầy đủ (`build-agent` / `coding-agent`) |
| `/[locale]/learn/[courseId]` | Trang danh mục khóa học (hiển thị danh sách chương và tiến độ đạt cục bộ) |
| `/[locale]/learn/[courseId]/[lessonId]` | Không gian bài học (nội dung bài, trình soạn thảo code, chạy/nộp bài và bảng quan sát) |

Các đường dẫn cũ (như `/learn/<lessonId>`, `/lessons`, `/curriculum`) vẫn được giữ chuyển hướng, tự động đưa sang địa chỉ mới và bổ sung tiền tố ngôn ngữ.

---

## Các lệnh thường dùng

| Lệnh | Công dụng |
| --- | --- |
| `pnpm dev` | Chuẩn bị sandbox runtime và khởi chạy máy chủ phát triển ở cổng `4000` |
| `pnpm build` | Chuẩn bị sandbox runtime và build bản production (gồm pre-render tĩnh cho 20 ngôn ngữ) |
| `pnpm start` | Khởi chạy máy chủ production |
| `pnpm test` | Chạy toàn bộ bộ test (xác minh sandbox cả 78 bài học, shell giả lập, trace, phiên làm việc, cầu nối model thật, gói xuất và kiểm tra i18n 20 ngôn ngữ) |
| `pnpm lint` | Chạy kiểm tra mã nguồn bằng ESLint |
| `pnpm typecheck` | Sinh kiểu tuyến đường Next.js và chạy kiểm tra kiểu nghiêm ngặt TypeScript |
| `pnpm format:lessons` | Định dạng code khởi điểm và lời giải tham khảo của toàn bộ bài học bằng Prettier |
| `pnpm prepare:runtime` | Đóng gói riêng QuickJS WASM và Worker runtime |

Chạy riêng từng nhóm test khi cần:

```sh
# Chỉ xác minh toàn bộ bài học của khóa coding-agent
COURSE=coding-agent pnpm exec tsx --test tests/lessons.test.ts

# Chỉ xác minh từ điển 20 ngôn ngữ, cấu trúc bản dịch bài học và thương lượng định tuyến
pnpm exec tsx --test tests/i18n.test.ts
```

---

## Công nghệ sử dụng

| Nhóm | Lựa chọn |
| --- | --- |
| Framework & định tuyến | Next.js 16.5 (App Router, `cacheComponents`, `partialPrefetching`, `proxy.ts`), React 19 |
| Đa ngôn ngữ | `next-intl` v4 (định tuyến 20 ngôn ngữ, nạp từ điển theo nhu cầu, hỗ trợ RTL) |
| Giao diện & thành phần | Tailwind CSS v4 (`@tailwindcss/turbopack`), thành phần Base UI + shadcn, biểu tượng Lucide, `react-resizable-panels` |
| Sandbox & thực thi | `quickjs-emscripten` (Web Worker WASM), `ts-blank-space`, Zod v4, Prettier, `diff` |
| Kiểm thử & đóng gói | Trình chạy test gốc của Node.js (`tsx --test`), esbuild, TypeScript 5, ESLint 9 |

---

## Cấu trúc dự án

```text
.
├── src/
│   ├── proxy.ts                      # Next.js 16 Proxy (thương lượng ngôn ngữ next-intl và chuyển hướng route cũ)
│   ├── app/
│   │   ├── [locale]/
│   │   │   ├── (site)/               # Trang chủ và trang giới thiệu khóa học (root layout độc lập)
│   │   │   └── (app)/                # Danh mục khóa học và không gian bài học (root layout Tailwind + shadcn)
│   │   ├── global-not-found.tsx      # Trang 404 dự phòng toàn cục
│   │   └── globals.css               # Biến thiết kế ngữ nghĩa và chủ đề sáng/tối
│   ├── components/
│   │   ├── ui/                       # Thành phần cơ sở Base UI / shadcn
│   │   ├── site/                     # Điều hướng trang giới thiệu, thẻ minh họa và bộ chuyển ngôn ngữ
│   │   └── lessons/                  # Không gian làm việc, trình soạn thảo, bảng trace/dự án/phiên, cài đặt model thật
│   ├── i18n/
│   │   ├── config.ts                 # Siêu dữ liệu 20 ngôn ngữ và hướng trình bày
│   │   ├── routing.ts                # Cấu hình định tuyến next-intl, thương lượng và sinh hreflang
│   │   ├── request.ts                # Cấu hình yêu cầu phía máy chủ cho next-intl
│   │   ├── messages/<locale>.json    # Từ điển UI và trang web cho 20 ngôn ngữ
│   │   └── lessons/<locale>.json     # Lớp phủ bản dịch khóa học/chương/bài học cho 19 ngôn ngữ đích
│   └── lib/
│       ├── courses.ts                # Sổ đăng ký khóa học của trang web
│       └── lessons/
│           ├── catalog.ts            # Điểm vào tổng hợp dữ liệu khóa học
│           ├── chapters/             # Khóa «Viết một Agent từ đầu» Chương 0–8 và Tự chọn E1–E8
│           ├── coding/               # Toàn bộ chương và runtime dự án ảo của khóa «Viết một coding agent từ đầu»
│           ├── export/               # Tạo gói zip cuối khóa (mini-agent.ts / runtime.ts / checks.ts)
│           ├── guest-runtime.ts      # Sandbox runtime dùng chung và model giả lập xác định
│           ├── real-model.ts         # Cầu nối gọi model thật trực tiếp từ trình duyệt và bộ phân tích SSE
│           └── runner.ts / worker.ts # Sandbox QuickJS WASM và giao tiếp Web Worker
├── scripts/
│   ├── prepare-runtime.mjs           # Đóng gói Worker, QuickJS WASM và Zod cho sandbox
│   └── format-lessons.mjs            # Định dạng hàng loạt mã bài học
├── tests/                            # Test bài học, sandbox, trace, phiên, model thật, gói xuất và i18n
└── docs/                             # Ảnh chụp màn hình, tài liệu luồng agent và bản ghi quyết định kiến trúc (ADR)
```

---

## Đóng góp và thêm khóa học

- **Chỉnh sửa hoặc thêm bài học**:
  1. Nội dung khóa học nằm tại [`src/lib/lessons/chapters/`](src/lib/lessons/chapters) (`build-agent`) và [`src/lib/lessons/coding/`](src/lib/lessons/coding) (`coding-agent`), được đăng ký trong [`src/lib/lessons/catalog.ts`](src/lib/lessons/catalog.ts) và [`src/lib/courses.ts`](src/lib/courses.ts).
  2. Sau khi sửa code khởi điểm hoặc code bài tập, chạy `pnpm format:lessons` để giữ định dạng nhất quán.
  3. Cập nhật đồng bộ `src/i18n/lessons/<locale>.json` (hoặc `src/i18n/messages/<locale>.json` cho chuỗi giao diện).
- **Xác minh trước khi gửi**: Đảm bảo `pnpm test`, `pnpm lint`, `pnpm typecheck` và `pnpm build` đều vượt qua.
- **Quy ước viết lách và kỹ thuật**: Xem hướng dẫn đóng góp tại [`CONTRIBUTING.md`](CONTRIBUTING.md), chính sách bảo mật tại [`SECURITY.md`](SECURITY.md), thuật ngữ chuẩn tại [`GLOSSARY.md`](GLOSSARY.md), cùng quy chuẩn kỹ thuật và nội dung tại [`AGENTS.md`](AGENTS.md).

---

## Giấy phép

Dự án được phát hành theo mã nguồn mở [MIT License](LICENSE); thông tin bản quyền của các thành phần và tài nguyên bên thứ ba xem tại [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

---

## Tài liệu và bản ghi quyết định

- **Sản phẩm & thiết kế**: [PRODUCT.md](PRODUCT.md) · [DESIGN.md](DESIGN.md) · [GLOSSARY.md](GLOSSARY.md)
- **Bản ghi quyết định kiến trúc (ADR)**:
  - [ADR 0001: Thực hành khóa học cục bộ](docs/adr/0001-local-course-practice.md)
  - [ADR 0002: Thực hành khóa học ngay trong trình duyệt](docs/adr/0002-browser-course-practice.md)
  - [ADR 0003: Thông tin xác thực model tạm thời và kết nối trực tiếp từ trình duyệt](docs/adr/0003-transient-model-credentials.md)
  - [ADR 0006: Quyết định của model và kiểm định bằng chương trình](docs/adr/0006-model-decisions-and-program-validation.md)
  - [ADR 0007: Điểm kiểm tra tác vụ bền vững](docs/adr/0007-durable-task-checkpoints.md)
  - [ADR 0010: Bài học gõ theo đơn tệp](docs/adr/0010-single-file-type-along-lessons.md)
