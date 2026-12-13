<div align="center">

<img src="public/favicon.svg" alt="Agent Lab" width="52" height="52" />

# Agent Lab

**Tulis Agent yang berjalan baris demi baris di browser — Kursus praktik interaktif pengembangan Agent untuk developer TypeScript**

<p>
  <img src="https://img.shields.io/badge/Next.js-16.5-111111?logo=nextdotjs&logoColor=white" alt="Next.js 16.5" />
  <img src="https://img.shields.io/badge/React-19-149eca?logo=react&logoColor=white" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-5-3178c6?logo=typescript&logoColor=white" alt="TypeScript 5" />
  <img src="https://img.shields.io/badge/Sandbox-QuickJS_WASM-1f7a4d" alt="QuickJS WASM" />
  <img src="https://img.shields.io/badge/Courses-2_Kursus_%2F_78_Pelajaran-1a4be0" alt="2 Kursus / 78 Pelajaran" />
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
  <a href="README.vi.md">Tiếng Việt</a> ·
  <a href="README.th.md">ไทย</a> ·
  <strong>Bahasa Indonesia</strong> ·
  <a href="README.uk.md">Українська</a>
</p>

<p>
  <a href="#ringkasan-kursus">Ringkasan Kursus</a> ·
  <a href="#pratinjau-antarmuka">Pratinjau Antarmuka</a> ·
  <a href="#fitur-utama">Fitur Utama</a> ·
  <a href="#dukungan-multibahasa">Dukungan Multibahasa</a> ·
  <a href="#mulai-cepat">Mulai Cepat</a> ·
  <a href="#perintah-umum">Perintah Umum</a> ·
  <a href="#struktur-proyek">Struktur Proyek</a> ·
  <a href="#dokumentasi-dan-catatan-keputusan">Dokumentasi dan Catatan Keputusan</a>
</p>

<br />

<img src="docs/images/id/home.jpg" alt="Beranda Agent Lab: pengenalan kursus dan pratinjau ruang kerja pelajaran" width="840" />

</div>

---

## Apa Ini

**Agent Lab** adalah rangkaian kursus interaktif pengembangan Agent yang berjalan langsung di dalam browser. Setiap pelajaran berupa latihan TypeScript satu file sepanjang 15–40 baris yang berfokus pada satu masalah konkret, mengikuti alur tetap tiga langkah:

1. **Jalankan kode awal**: Eksekusi kode yang bisa berjalan tetapi menghasilkan jawaban yang salah, agar Anda melihat langsung letak masalahnya.
2. **Ketik di atas kode abu-abu**: Baris yang harus ditulis tampil sebagai petunjuk abu-abu—karakter yang benar menyala berwarna, salah ketik ditandai merah; tekan `Tab` untuk melengkapi satu baris, atau sembunyikan petunjuk abu-abu untuk menulis sendiri.
3. **Kirim untuk pemeriksaan dan lihat jejak eksekusi**: Platform memanggil fungsi yang Anda ekspor dengan berbagai input dan menguji perilaku secara terpisah (bukan mencocokkan gaya penulisan kode); setiap eksekusi mencatat per putaran seluruh `input` yang dikirim ke model, `output` yang dikembalikan, pemanggilan tool, perubahan file, serta log sesi.

> **Batas antara model simulasi dan panggilan model asli**  
> Pelajaran jalur utama secara default memakai **model simulasi** deterministik dengan struktur request/respons yang identik dengan OpenAI Responses API: tanpa API Key, input yang sama selalu memberi respons yang konsisten agar pemeriksaan stabil. Model simulasi hanya menjawab berdasarkan aturan pelajaran dan tidak mencerminkan kemampuan model asli. Setelah mengaktifkan "Model asli" di bilah atas ruang kerja serta mengisi alamat layanan, nama model, dan API Key, tombol "Jalankan" di setiap pelajaran mengirim permintaan langsung dari browser ke OpenAI, DeepSeek, atau layanan kompatibel Responses API lainnya; pemeriksaan saat "Kirim" selalu menggunakan model simulasi.

---

## Ringkasan Kursus

Situs ini saat ini menyediakan **2 kursus mandiri dengan total 78 pelajaran** (masing-masing 5–10 menit, berjalan langsung di sandbox QuickJS browser):

| Kursus | ID Kursus | Wajib | Pilihan | Hasil Utama & Lingkungan Latihan |
| --- | --- | --- | --- | --- |
| **Bangun Agent dari Nol** | `build-agent` | 9 bab · 39 pelajaran | 8 pelajaran (E1–E8) | Dari satu panggilan hingga tool, loop, konteks, output terstruktur, percobaan ulang, batas keamanan, dan evaluasi; setelah lulus proyek akhir 8.1, unduh `my-mini-agent.zip` (~150 baris) dan jalankan lokal dengan Bun / Node.js 24 |
| **Bangun Coding Agent dari Nol** | `coding-agent` | 8 bab · 28 pelajaran | 3 pelajaran (E1–E3) | Mengacu pada proyek open-source `pi` (MIT), menjalankan `npm test` sungguhan pada proyek virtual dalam memori `shop`, mengimplementasikan `read`/`write`/`edit`/`bash`, system prompt, `AGENTS.md`, pemadatan konteks, safety hook, dan pohon sesi JSONL hingga merakit `mini pi` |

<details>
<summary>Buka untuk melihat garis besar bab lengkap dari kedua kursus</summary>

### 1. Bangun Agent dari Nol (`build-agent`)

| Bab | Topik | Tujuan | Jumlah Pelajaran |
| :-: | --- | --- | :-: |
| 0 | Model Adalah Sebuah Fungsi | Memanggil model dan memahami apa saja yang dilihat model | 4 |
| 1 | Biarkan Model Meminta Tool | Model meminta tool, program menjalankannya lalu mengembalikan hasilnya | 6 |
| 2 | Agent Loop | Memasukkan interaksi bolak-balik ke dalam loop yang dapat dihentikan dan diamati | 6 |
| 3 | Konteks | Saat percakapan memanjang, memperkirakan panjang, memangkas dengan sliding window, dan memadatkan dengan ringkasan | 5 |
| 4 | Output Terstruktur | JSON Schema, validasi Zod, perbaikan saat gagal, dan aritmetika di sisi program | 4 |
| 5 | Error dan Percobaan Ulang | Klasifikasi error, exponential backoff, desain idempoten, dan loop yang tangguh | 4 |
| 6 | Batas Keamanan | Daftar putih tool, konfirmasi aksi berisiko, pertahanan prompt injection, dan hak akses minimal | 5 |
| 7 | Evaluasi | Kasus uji perilaku, pemeriksaan jejak, LLM Judge, dan uji regresi prompt | 4 |
| 8 | Proyek Akhir | Hanya diberi kebutuhan dan pemeriksaan: pasang tool kustom ke Agent minimal lalu ekspor paket lokal | 1 |
| E | Pilihan (E1–E8) | Output streaming, klien dan server MCP, Plan-and-Execute, Sub-Agent, checkpoint, memori lintas sesi, dan perbandingan dengan LangGraph / Agents SDK | 8 |

### 2. Bangun Coding Agent dari Nol (`coding-agent`)

| Bab | Topik | Tujuan | Jumlah Pelajaran |
| :-: | --- | --- | :-: |
| 0 | Dari Percakapan ke Coding Agent | Memberikan file ke model, membaca file sesuai kebutuhan, dan mengulang hingga selesai | 3 |
| 1 | Baca: Memahami Proyek | Membangun tool baca-saja `ls`, `read` (pembacaan bersegmen), `grep`, serta asisten baca-saja | 4 |
| 2 | Ubah: write dan edit | Membuat file baru, penggantian persis, validasi keunikan, dan beberapa suntingan atomik | 5 |
| 3 | Jalankan: bash dan Tes | Menjalankan perintah dan mengembalikan output/exit code, pemotongan bagian akhir, pembatalan timeout, dan memperbaiki tes hingga lulus | 4 |
| 4 | Prompt dan Konteks | Menghasilkan system prompt dari definisi tool, menelusuri `AGENTS.md` ke direktori induk, dan pemadatan ringkasan | 4 |
| 5 | Hook dan Kontrol | Hook pencegatan sebelum eksekusi tool, konfirmasi perintah berisiko, perlindungan path sensitif, dan interupsi pengguna saat berjalan | 4 |
| 6 | Sesi | Persistensi sesi JSONL, pemulihan setelah terputus, dan perpindahan cabang pada pohon sesi | 3 |
| 7 | Proyek Akhir | Hanya diberi kebutuhan dan pemeriksaan: rakit `mini pi` untuk memperbaiki seluruh proyek `shop` | 1 |
| E | Pilihan (E1–E3) | Event progres loop, diff khusus untuk manusia, dan strategi konfirmasi pada mode tanpa antarmuka | 3 |

</details>

---

## Pratinjau Antarmuka

| Periksa hasil tiap pengujian setelah mengirim | Buka jejak eksekusi dari setiap percobaan |
| --- | --- |
| <img src="docs/images/id/lesson-checks.jpg" alt="Ruang kerja pelajaran: dikirim setelah menyelesaikan kode abu-abu, seluruh 4 pemeriksaan lulus" /> | <img src="docs/images/id/lesson-trace.jpg" alt="Panel Jejak ruang kerja: permintaan model, pemanggilan tool get_weather, dan hasilnya" /> |

<img src="docs/images/id/coding-agent.jpg" alt="Halaman kursus Bangun Coding Agent dari Nol: mini pi memperbaiki tes yang gagal di proyek shop" width="840" />

---

## Fitur Utama

- **Sandbox QuickJS WASM di dalam browser**: Menghapus anotasi tipe TypeScript dengan `ts-blank-space` di Web Worker dan menjalankannya dalam sandbox `quickjs-emscripten`, lengkap dengan penghentian loop tak berujung, perlindungan timeout, output streaming, jejak eksekusi real-time, serta dialog `confirm()` interaktif.
- **Panel observabilitas menyeluruh**: Ruang kerja pelajaran menyediakan enam panel bawaan—"Output", "Jejak", "Pemeriksaan", "File sesi (pohon JSONL)", "Proyek (pohon direktori dan Diff baris demi baris)", dan "Tersedia (kode sumber fungsi bawaan)".
- **Selaras dengan OpenAI Responses API**: Anda langsung menulis `client.responses.create(...)`, `input`, `function_call`, dan `function_call_output` sehingga kode siap dipakai ulang dengan SDK resmi; saat model asli dikonfigurasi, permintaan dikirim langsung dari browser ke layanan tujuan tanpa melewati server situs ini (lihat [ADR 0003](docs/adr/0003-transient-model-credentials.md)).
- **Paket ekspor kelulusan yang bisa dijalankan lokal**: Setelah menyelesaikan proyek akhir 8.1 di `build-agent`, unduh `my-mini-agent.zip` (berisi `mini-agent.ts`, `runtime.ts`, `checks.ts`, `README.md`) dengan satu klik dan jalankan secara lokal memakai `bun` atau `node` (Node.js 24+).
- **Tanpa pendaftaran, penyimpanan lokal sepenuhnya**: Progres belajar, draf kode, lebar panel, dan status petunjuk seluruhnya disimpan di `localStorage` browser tanpa diunggah ke server.
- **Dukungan multibahasa bawaan**: Dibangun dengan [`next-intl`](https://next-intl.dev) (MIT) dan `proxy.ts` Next.js 16, mencakup antarmuka situs dan seluruh 78 pelajaran dalam 20 bahasa utama dengan negosiasi bahasa otomatis, penyimpanan pilihan bahasa manual, metadata `hreflang`, serta tata letak RTL untuk bahasa Arab.

---

## Dukungan Multibahasa

Proyek ini mendukung **20 bahasa utama**, dengan bahasa default **otomatis mengikuti bahasa browser pengguna** (`src/proxy.ts` membaca `Accept-Language` untuk mengarahkan ke `/<locale>`, atau jatuh ke `en` sebagai bahasa cadangan bila bahasa browser tidak termasuk dalam daftar di bawah). Preferensi hanya ditulis ke cookie `agent-lab-locale` saat pengguna beralih bahasa secara manual lewat pemilih bahasa; membuka tautan bahasa tertentu yang dibagikan orang lain tidak menimpa bahasa default browser.

<details>
<summary>Lihat seluruh 20 bahasa yang didukung dan awalan rutenya</summary>

| Kode | Bahasa (nama asli) | Contoh Rute | Arah Teks |
| --- | --- | --- | :-: |
| `zh-CN` | 简体中文 | `/zh-CN` | LTR |
| `zh-TW` | 繁體中文 | `/zh-TW` | LTR |
| `en` | English (bahasa cadangan) | `/en` | LTR |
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

## Mulai Cepat

### Prasyarat Lingkungan

- **Node.js** `>= 22.13.0`
- **pnpm** `11.7.0` (lihat `packageManager` di [`package.json`](package.json))

### Instalasi dan Menjalankan

```sh
git clone https://github.com/DeepenLau/learn-build-agent.git
cd learn-build-agent
pnpm install --frozen-lockfile
pnpm dev
```

Setelah berjalan, buka [http://localhost:4000](http://localhost:4000) (otomatis diarahkan ke `/<locale>` sesuai bahasa browser).

> `pnpm dev` dan `pnpm build` secara otomatis menjalankan `pnpm prepare:runtime` terlebih dahulu untuk memaketkan Web Worker, QuickJS WASM, serta runtime Zod yang digunakan di dalam sandbox ke `public/runtime/` dan `src/lib/lessons/generated/`.

### Ringkasan Rute

| Rute | Keterangan |
| --- | --- |
| `/[locale]` | Beranda situs (metode belajar, pratinjau langsung, dan akses ke semua kursus) |
| `/[locale]/courses/[courseId]` | Halaman pengenalan kursus dan garis besar lengkap (`build-agent` / `coding-agent`) |
| `/[locale]/learn/[courseId]` | Halaman katalog kursus (daftar bab dan progres kelulusan lokal) |
| `/[locale]/learn/[courseId]/[lessonId]` | Ruang kerja pelajaran (materi, editor kode, Jalankan/Kirim, dan panel observabilitas) |

Rute lama (seperti `/learn/<lessonId>`, `/lessons`, `/curriculum`) tetap dipertahankan sebagai pengalihan otomatis ke alamat baru lengkap dengan awalan bahasanya.

---

## Perintah Umum

| Perintah | Kegunaan |
| --- | --- |
| `pnpm dev` | Menyiapkan runtime sandbox dan menjalankan server pengembangan di port `4000` |
| `pnpm build` | Menyiapkan runtime sandbox dan membangun bundle produksi (termasuk pra-render statis untuk 20 bahasa) |
| `pnpm start` | Menjalankan server produksi |
| `pnpm test` | Menjalankan seluruh rangkaian pengujian (verifikasi sandbox 78 pelajaran, shell simulasi, jejak, sesi, jembatan model asli, paket ekspor, dan validasi i18n 20 bahasa) |
| `pnpm lint` | Menjalankan pemeriksaan kode dengan ESLint |
| `pnpm typecheck` | Menghasilkan tipe rute Next.js dan menjalankan pemeriksaan tipe ketat TypeScript |
| `pnpm format:lessons` | Memformat kode awal dan solusi referensi seluruh pelajaran menggunakan Prettier |
| `pnpm prepare:runtime` | Memaketkan ulang QuickJS WASM dan runtime Worker secara terpisah |

Menjalankan pengujian tertentu sesuai kebutuhan:

```sh
# Hanya memverifikasi seluruh pelajaran pada kursus coding-agent
COURSE=coding-agent pnpm exec tsx --test tests/lessons.test.ts

# Hanya memverifikasi kamus 20 bahasa, struktur terjemahan pelajaran, dan negosiasi rute
pnpm exec tsx --test tests/i18n.test.ts
```

---

## Teknologi yang Digunakan

| Kategori | Pilihan |
| --- | --- |
| Framework & Routing | Next.js 16.5 (App Router, `cacheComponents`, `partialPrefetching`, `proxy.ts`), React 19 |
| Internasionalisasi | `next-intl` v4 (routing 20 bahasa, pemuatan kamus sesuai kebutuhan, dukungan RTL) |
| Styling & Komponen | Tailwind CSS v4 (`@tailwindcss/turbopack`), komponen Base UI + shadcn, ikon Lucide, `react-resizable-panels` |
| Sandbox & Eksekusi | `quickjs-emscripten` (Web Worker WASM), `ts-blank-space`, Zod v4, Prettier, `diff` |
| Pengujian & Build | Test runner bawaan Node.js (`tsx --test`), esbuild, TypeScript 5, ESLint 9 |

---

## Struktur Proyek

```text
.
├── src/
│   ├── proxy.ts                      # Next.js 16 Proxy (negosiasi bahasa next-intl & pengalihan rute lama)
│   ├── app/
│   │   ├── [locale]/
│   │   │   ├── (site)/               # Beranda & halaman pengenalan kursus (root layout tersendiri)
│   │   │   └── (app)/                # Katalog kursus & ruang kerja pelajaran (root layout Tailwind + shadcn)
│   │   ├── global-not-found.tsx      # Halaman 404 cadangan global
│   │   └── globals.css               # Variabel desain semantik dan tema terang/gelap
│   ├── components/
│   │   ├── ui/                       # Komponen dasar Base UI / shadcn
│   │   ├── site/                     # Navigasi situs, kartu pratinjau, dan pemilih bahasa
│   │   └── lessons/                  # Ruang kerja, editor, panel jejak/proyek/sesi, dan pengaturan model asli
│   ├── i18n/
│   │   ├── config.ts                 # Metadata 20 bahasa dan arah teks
│   │   ├── routing.ts                # Konfigurasi routing next-intl, negosiasi, dan pembuatan hreflang
│   │   ├── request.ts                # Konfigurasi request sisi server untuk next-intl
│   │   ├── messages/<locale>.json    # Kamus UI dan situs untuk 20 bahasa
│   │   └── lessons/<locale>.json     # Lapisan terjemahan kursus/bab/pelajaran untuk 19 bahasa target
│   └── lib/
│       ├── courses.ts                # Daftar kursus situs
│       └── lessons/
│           ├── catalog.ts            # Titik masuk utama data kursus
│           ├── chapters/             # Kursus "Bangun Agent dari Nol" Bab 0–8 dan Pilihan E1–E8
│           ├── coding/               # Seluruh bab dan runtime proyek virtual untuk "Bangun Coding Agent dari Nol"
│           ├── export/               # Pembuat arsip zip kelulusan (mini-agent.ts / runtime.ts / checks.ts)
│           ├── guest-runtime.ts      # Runtime sandbox umum dan model simulasi deterministik
│           ├── real-model.ts         # Jembatan panggilan model asli langsung dari browser dan parser SSE
│           └── runner.ts / worker.ts # Sandbox QuickJS WASM dan komunikasi Web Worker
├── scripts/
│   ├── prepare-runtime.mjs           # Memaketkan Worker, QuickJS WASM, dan Zod sandbox
│   └── format-lessons.mjs            # Memformat kode pelajaran secara massal
├── tests/                            # Tes pelajaran, sandbox, jejak, sesi, model asli, ekspor, dan i18n
└── docs/                             # Tangkapan layar, panduan alur kerja agent, dan catatan keputusan arsitektur (ADR)
```

---

## Berkontribusi dan Menambah Kursus

- **Mengubah atau menambah pelajaran**:
  1. Materi kursus berada di [`src/lib/lessons/chapters/`](src/lib/lessons/chapters) (`build-agent`) dan [`src/lib/lessons/coding/`](src/lib/lessons/coding) (`coding-agent`), serta didaftarkan pada [`src/lib/lessons/catalog.ts`](src/lib/lessons/catalog.ts) dan [`src/lib/courses.ts`](src/lib/courses.ts).
  2. Setelah mengubah kode awal atau kode latihan, jalankan `pnpm format:lessons` agar format kode tetap konsisten.
  3. Perbarui pula `src/i18n/lessons/<locale>.json` (atau `src/i18n/messages/<locale>.json` untuk teks UI).
- **Verifikasi sebelum mengirim perubahan**: Pastikan `pnpm test`, `pnpm lint`, `pnpm typecheck`, dan `pnpm build` semuanya lulus.
- **Konvensi penulisan**: Lihat panduan kontribusi di [`CONTRIBUTING.md`](CONTRIBUTING.md), catatan keamanan di [`SECURITY.md`](SECURITY.md), istilah resmi di [`GLOSSARY.md`](GLOSSARY.md), serta standar rekayasa dan konten di [`AGENTS.md`](AGENTS.md).

---

## Lisensi

Proyek ini dirilis sebagai perangkat lunak sumber terbuka di bawah [MIT License](LICENSE); atribusi hak cipta untuk komponen dan aset sumber terbuka pihak ketiga tercantum di [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

---

## Dokumentasi dan Catatan Keputusan

- **Produk & Desain**: [PRODUCT.md](PRODUCT.md) · [DESIGN.md](DESIGN.md) · [GLOSSARY.md](GLOSSARY.md)
- **Catatan Keputusan Arsitektur (ADR)**:
  - [ADR 0001: Latihan kursus lokal](docs/adr/0001-local-course-practice.md)
  - [ADR 0002: Latihan kursus di dalam browser](docs/adr/0002-browser-course-practice.md)
  - [ADR 0003: Kredensial model sementara dan koneksi langsung dari browser](docs/adr/0003-transient-model-credentials.md)
  - [ADR 0006: Keputusan model dan validasi program](docs/adr/0006-model-decisions-and-program-validation.md)
  - [ADR 0007: Checkpoint tugas yang persisten](docs/adr/0007-durable-task-checkpoints.md)
  - [ADR 0010: Pelajaran mengetik-ulang satu file](docs/adr/0010-single-file-type-along-lessons.md)
