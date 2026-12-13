<div align="center">

<img src="public/favicon.svg" alt="Agent Lab" width="52" height="52" />

# Agent Lab

**Tarayıcıda satır satır çalışan bir Agent yazın — TypeScript geliştiricileri için etkileşimli uygulamalı Agent geliştirme kursu**

<p>
  <img src="https://img.shields.io/badge/Next.js-16.5-111111?logo=nextdotjs&logoColor=white" alt="Next.js 16.5" />
  <img src="https://img.shields.io/badge/React-19-149eca?logo=react&logoColor=white" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-5-3178c6?logo=typescript&logoColor=white" alt="TypeScript 5" />
  <img src="https://img.shields.io/badge/Sandbox-QuickJS_WASM-1f7a4d" alt="QuickJS WASM" />
  <img src="https://img.shields.io/badge/Courses-2_kurs_%2F_78_ders-1a4be0" alt="2 kurs / 78 ders" />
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
  <strong>Türkçe</strong> ·
  <a href="README.vi.md">Tiếng Việt</a> ·
  <a href="README.th.md">ไทย</a> ·
  <a href="README.id.md">Bahasa Indonesia</a> ·
  <a href="README.uk.md">Українська</a>
</p>

<p>
  <a href="#kurslara-genel-bakış">Kurslara Genel Bakış</a> ·
  <a href="#arayüz-önizlemesi">Arayüz Önizlemesi</a> ·
  <a href="#temel-özellikler">Temel Özellikler</a> ·
  <a href="#çoklu-dil-desteği">Çoklu Dil Desteği</a> ·
  <a href="#hızlı-başlangıç">Hızlı Başlangıç</a> ·
  <a href="#sık-kullanılan-komutlar">Sık Kullanılan Komutlar</a> ·
  <a href="#proje-yapısı">Proje Yapısı</a> ·
  <a href="#belgeler-ve-karar-kayıtları">Belgeler ve Karar Kayıtları</a>
</p>

<br />

<img src="docs/images/tr/home.jpg" alt="Agent Lab ana sayfası: kurs tanıtımı ve ders çalışma alanı önizlemesi" width="840" />

</div>

---

## Nedir?

**Agent Lab**, doğrudan tarayıcıda çalışan etkileşimli bir Agent geliştirme kursudur. Her ders, tek bir somut sorun etrafında kurgulanmış 15–40 satırlık tek dosyalı bir TypeScript alıştırmasıdır ve sabit üç adımlı bir ritim izler:

1. **Başlangıç kodunu çalıştırın**: Önce çalışan ama yanlış sonuç üreten bir kodu çalıştırıp sorunun nerede olduğunu doğrudan görün.
2. **Silik yer tutucu kodun üzerine yazın**: Yazılacak satırlar gri yer tutucu olarak görünür; doğru yazdığınızda sözdizimi renklendirmesi geri gelir, hata yaptığınızda kırmızıyla işaretlenir. `Tab` ile bir satırı tamamlayabilir ya da gri ipuçlarını gizleyip tamamen kendiniz yazabilirsiniz.
3. **Kontrol için gönderin ve yürütme izini inceleyin**: Platform dışa aktardığınız fonksiyonu farklı girdilerle çağırır ve kod yazım tarzı yerine davranışı tek tek doğrular; her çalıştırmada modele gönderilen tam `input`, dönen `output`, tool çağrıları, dosya değişiklikleri ve oturum kayıtları tur tur kaydedilir.

> **Simüle edilmiş model ile gerçek model çağrıları arasındaki sınır**  
> Ana dersler varsayılan olarak OpenAI Responses API istek/yanıt yapısıyla uyumlu, deterministik bir **simüle edilmiş model** kullanır: API Key gerekmez ve aynı girdi her zaman aynı yanıtı verir, böylece kontroller tutarlı çalışır. Simüle edilmiş model yalnızca kurs kurallarına göre yanıt üretir ve gerçek bir modelin yeteneklerini temsil etmez. Ders sayfasının üst çubuğundan **Gerçek model** seçeneğini açıp servis adresini, model adını ve API anahtarını girdiğinizde her dersteki **Çalıştır** düğmesi tarayıcıdan doğrudan OpenAI, DeepSeek veya Responses API uyumlu başka bir servise istek gönderir; **Gönder** kontrolleri ise her zaman simüle edilmiş modeli kullanır.

---

## Kurslara Genel Bakış

Sitede şu anda **2 bağımsız kurs ve toplam 78 ders** yer alıyor (her biri 5–10 dakika, doğrudan tarayıcıdaki QuickJS sandbox'ında çalışır):

| Kurs | Kurs Kimliği | Zorunlu | Seçmeli | Temel Çıktı ve Uygulama Ortamı |
| --- | --- | --- | --- | --- |
| **Sıfırdan Bir Agent Yaz** | `build-agent` | 9 bölüm · 39 ders | 8 ders (E1–E8) | Tek model çağrısından tool'lara, döngüye, bağlama, yapılandırılmış çıktıya, yeniden denemeye, güvenlik sınırlarına ve değerlendirmeye kadar; 8.1 bitirme projesini tamamladığınızda `my-mini-agent.zip` (~150 satır) paketini indirip yerel olarak Bun / Node.js 24 ile çalıştırabilirsiniz |
| **Sıfırdan Bir Coding Agent Yaz** | `coding-agent` | 8 bölüm · 28 ders | 3 ders (E1–E3) | Açık kaynaklı `pi` (MIT) projesini örnek alır; bellek içi sanal `shop` projesinde gerçekten `npm test` çalıştırır; `read`/`write`/`edit`/`bash`, sistem prompt'u, `AGENTS.md`, sıkıştırma, güvenlik hook'ları ve JSONL oturum ağaçları geliştirerek sonunda `mini pi` oluşturur |

<details>
<summary>İki kursun tam bölüm müfredatını görmek için genişletin</summary>

### 1. Sıfırdan Bir Agent Yaz (`build-agent`)

| Bölüm | Konu | Hedef | Ders Sayısı |
| :-: | --- | --- | :-: |
| 0 | Model Bir Fonksiyondur | Modeli çağırabilmek ve modelin neleri görebildiğini anlamak | 4 |
| 1 | Modelin Tool İstemesini Sağlama | Model tool talep eder, program çalıştırır ve sonucu geri verir | 6 |
| 2 | Agent Loop | Karşılıklı akışı bir döngüye almak, durabilir ve gözlemlenebilir olmasını sağlamak | 6 |
| 3 | Bağlam | Sohbet uzadığında uzunluk tahmini, kayan pencereyle kırpma ve özetleyerek sıkıştırma | 5 |
| 4 | Yapılandırılmış Çıktı | JSON Schema, Zod doğrulaması, hata onarımı ve aritmetiği programda yapma | 4 |
| 5 | Hatalar ve Yeniden Deneme | Hata sınıflandırma, üstel geri çekilme (exponential backoff), idempotent tasarım ve dayanıklı döngü | 4 |
| 6 | Güvenlik Sınırları | Tool izin listesi, tehlikeli işlemlerde onay, prompt injection koruması ve en az yetki ilkesi | 5 |
| 7 | Değerlendirme | Davranış değerlendirme senaryoları, iz kontrolü, LLM Judge ve prompt regresyonu | 4 |
| 8 | Bitirme Projesi | Yalnızca gereksinimler ve kontroller: minimal Agent'a özel tool bağla ve yerel paketi dışa aktar | 1 |
| E | Seçmeli (E1–E8) | Streaming çıktısı, MCP istemci ve sunucusu, Plan-and-Execute, Sub-Agent, kontrol noktaları, oturumlar arası bellek, LangGraph / Agents SDK karşılaştırması | 8 |

### 2. Sıfırdan Bir Coding Agent Yaz (`coding-agent`)

| Bölüm | Konu | Hedef | Ders Sayısı |
| :-: | --- | --- | :-: |
| 0 | Sohbetten Coding Agent'a | Dosyaları modele vermek, gerektiğinde dosya okutmak ve sözünü bitirene kadar döngüyü sürdürmek | 3 |
| 1 | Okuma: Projeyi Tanıma | Salt okunur `ls`, `read` (parçalı okuma), `grep` tool'ları ve salt okunur yardımcı yazmak | 4 |
| 2 | Düzenleme: write ve edit | Yeni dosya oluşturma, birebir değiştirme, benzersizlik kontrolü ve atomik çoklu düzenleme | 5 |
| 3 | Çalıştırma: bash ve Testler | Komut çalıştırıp çıktı/çıkış kodunu iletme, sondan kırpma, zaman aşımı iptali ve testleri düzeltme | 4 |
| 4 | Prompt ve Bağlam | Tool tanımlarından sistem prompt'u üretme, üst dizinlerde `AGENTS.md` arama ve özet sıkıştırma | 4 |
| 5 | Hook'lar ve Kontrol | Tool öncesi araya girme hook'ları, tehlikeli komut onayı, korumalı yollar ve çalışma sırasında kullanıcı müdahalesi | 4 |
| 6 | Oturumlar | Kalıcı JSONL oturumları, kesinti sonrası devam etme ve oturum ağacında dal değiştirme | 3 |
| 7 | Bitirme Projesi | Yalnızca gereksinimler ve kontroller: `mini pi` oluşturarak tüm `shop` projesini onarma | 1 |
| E | Seçmeli (E1–E3) | Döngü ilerleme olayları, yalnızca insan için diff, arayüzsüz modda onay stratejileri | 3 |

</details>

---

## Arayüz Önizlemesi

| Gönderim sonrası kontrol sonuçlarını tek tek inceleyin | Her çalıştırmanın yürütme izini açın |
| --- | --- |
| <img src="docs/images/tr/lesson-checks.jpg" alt="Ders sayfası: yer tutucu kod tamamlanıp gönderildikten sonra 4 kontrolün tamamı geçti" /> | <img src="docs/images/tr/lesson-trace.jpg" alt="Ders İz paneli: model isteği, get_weather tool çağrısı ve sonucu" /> |

<img src="docs/images/tr/coding-agent.jpg" alt="Sıfırdan Bir Coding Agent Yaz kurs sayfası: mini pi, shop projesindeki başarısız testleri düzeltiyor" width="840" />

---

## Temel Özellikler

- **Tarayıcı içi QuickJS WASM sandbox'ı**: Bir Web Worker içinde `ts-blank-space` ile TypeScript tiplerini temizler ve kodu `quickjs-emscripten` sandbox'ında çalıştırır; sonsuz döngü kesme, zaman aşımı koruması, streaming çıktısı, gerçek zamanlı yürütme izi ve etkileşimli `confirm()` pencerelerini destekler.
- **Uçtan uca gözlem panelleri**: Ders çalışma alanı altı yerleşik panel sunar — **Çıktı**, **İz**, **Kontroller**, **Oturum** (JSONL ağacı), **Proje** (dizin ağacı ve satır satır diff) ve **Hazır Kod** (sağlanan fonksiyonların kaynak kodu).
- **OpenAI Responses API ile tam uyum**: Derslerde doğrudan `client.responses.create(...)`, `input`, `function_call` ve `function_call_output` yazarsınız; bu kod resmi SDK'ya doğrudan taşınabilir. Gerçek model yapılandırıldığında istekler bu sitenin sunucusundan geçmeden tarayıcıdan doğrudan hedef servise gider (bkz. [ADR 0003](docs/adr/0003-transient-model-credentials.md)).
- **Yerelde çalışabilen bitirme paketi**: `build-agent` 8.1 bitirme projesini geçtikten sonra tek tıkla `my-mini-agent.zip` (`mini-agent.ts`, `runtime.ts`, `checks.ts` ve `README.md` içerir) paketini indirip yerel olarak doğrudan `bun` veya `node` (Node.js 24+) ile çalıştırabilirsiniz.
- **Kayıt gerektirmez, tamamen yerel depolama**: Öğrenme ilerlemesi, kod taslakları, panel genişlikleri ve ipucu durumları yalnızca tarayıcının `localStorage` alanında saklanır; hiçbir sunucuya yüklenmez.
- **Yerleşik çoklu dil desteği**: [`next-intl`](https://next-intl.dev) (MIT) ve Next.js 16 `proxy.ts` üzerine kuruludur; 20 yaygın dilde tüm site arayüzünü ve 78 dersin tamamını kapsar, otomatik dil müzakeresi, manuel seçimin kalıcı saklanması, `hreflang` meta verileri ve Arapça için RTL düzeni sunar.

---

## Çoklu Dil Desteği

Proje **20 yaygın dili** destekler. Varsayılan dil **kullanıcının tarayıcı dilini otomatik olarak izler** (`src/proxy.ts`, `Accept-Language` başlığını ayrıştırıp `/<locale>` adresine yönlendirir; tarayıcı dili aşağıdaki 20 dil arasında değilse `en` diline geri döner). Tercih yalnızca kullanıcı dil değiştiriciden manuel seçim yaptığında `agent-lab-locale` çerezine yazılır; başkasının paylaştığı belirli bir dile ait bağlantıyı açmak tarayıcının varsayılan dilini değiştirmez.

<details>
<summary>Desteklenen 20 dilin ve rota ön eklerinin tamamını görüntüleyin</summary>

| Kod | Dil (Yerel Adı) | Rota Örneği | Yazım Yönü |
| --- | --- | --- | :-: |
| `zh-CN` | 简体中文 | `/zh-CN` | LTR |
| `zh-TW` | 繁體中文 | `/zh-TW` | LTR |
| `en` | English (yedek dil) | `/en` | LTR |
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

## Hızlı Başlangıç

### Ortam Gereksinimleri

- **Node.js** `>= 22.13.0`
- **pnpm** `11.7.0` ([`package.json`](package.json) içindeki `packageManager` alanına bakın)

### Kurulum ve Başlatma

```sh
git clone https://github.com/DeepenLau/learn-build-agent.git
cd learn-build-agent
pnpm install --frozen-lockfile
pnpm dev
```

Başlattıktan sonra [http://localhost:4000](http://localhost:4000) adresini açın (tarayıcı dilinize göre otomatik olarak `/<locale>` yoluna yönlendirilirsiniz).

> `pnpm dev` ve `pnpm build` komutları önce otomatik olarak `pnpm prepare:runtime` komutunu çalıştırır; Web Worker, QuickJS WASM ve sandbox içinde kullanılan Zod çalışma zamanını `public/runtime/` ile `src/lib/lessons/generated/` dizinlerine paketler.

### Rota Açıklamaları

| Rota | Açıklama |
| --- | --- |
| `/[locale]` | Site ana sayfası (öğrenme yöntemi, canlı önizleme ve tüm kurslara giriş) |
| `/[locale]/courses/[courseId]` | Kurs tanıtım sayfası ve tam müfredat (`build-agent` / `coding-agent`) |
| `/[locale]/learn/[courseId]` | Kurs kataloğu (bölüm listesi ve yerel ilerleme durumu) |
| `/[locale]/learn/[courseId]/[lessonId]` | Ders çalışma alanı (ders metni, kod editörü, Çalıştır/Gönder ve gözlem panelleri) |

Eski rotalar (ör. `/learn/<lessonId>`, `/lessons`, `/curriculum`) yönlendirmelerle korunur ve dil ön ekini tamamlayarak otomatik olarak yeni adrese gider.

---

## Sık Kullanılan Komutlar

| Komut | Amaç |
| --- | --- |
| `pnpm dev` | Sandbox çalışma zamanını hazırlar ve `4000` portunda geliştirme sunucusunu başlatır |
| `pnpm build` | Sandbox çalışma zamanını hazırlar ve üretim derlemesini oluşturur (20 dil için statik ön oluşturma dahil) |
| `pnpm start` | Üretim sunucusunu başlatır |
| `pnpm test` | Tüm test paketini çalıştırır (78 dersin tamamında sandbox doğrulaması, sahte shell, izler, oturumlar, gerçek model köprüsü, dışa aktarma paketi ve 20 dil için i18n doğrulaması) |
| `pnpm lint` | ESLint kod denetimini çalıştırır |
| `pnpm typecheck` | Next.js rota tiplerini üretir ve katı TypeScript tip kontrolünü çalıştırır |
| `pnpm format:lessons` | Tüm derslerin başlangıç kodunu ve referans çözümlerini Prettier ile biçimlendirir |
| `pnpm prepare:runtime` | QuickJS WASM ve Worker çalışma zamanını tek başına yeniden paketler |

İhtiyaca göre tek bir test paketini çalıştırma:

```sh
# Yalnızca coding-agent kursunun tüm derslerini doğrula
COURSE=coding-agent pnpm exec tsx --test tests/lessons.test.ts

# Yalnızca 20 dilin sözlüklerini, ders çeviri yapısını ve rota müzakeresini doğrula
pnpm exec tsx --test tests/i18n.test.ts
```

---

## Teknoloji Yığını

| Kategori | Seçim |
| --- | --- |
| Çatı ve Yönlendirme | Next.js 16.5 (App Router, `cacheComponents`, `partialPrefetching`, `proxy.ts`), React 19 |
| Uluslararasılaştırma | `next-intl` v4 (20 dilde yönlendirme, isteğe bağlı sözlük yükleme, RTL desteği) |
| Stil ve Bileşenler | Tailwind CSS v4 (`@tailwindcss/turbopack`), Base UI + shadcn bileşenleri, Lucide ikonları, `react-resizable-panels` |
| Sandbox ve Yürütme | `quickjs-emscripten` (Web Worker WASM), `ts-blank-space`, Zod v4, Prettier, `diff` |
| Test ve Derleme | Yerleşik Node.js test çalıştırıcısı (`tsx --test`), esbuild, TypeScript 5, ESLint 9 |

---

## Proje Yapısı

```text
.
├── src/
│   ├── proxy.ts                      # Next.js 16 Proxy (next-intl dil müzakeresi ve eski rota yönlendirmeleri)
│   ├── app/
│   │   ├── [locale]/
│   │   │   ├── (site)/               # Ana sayfa ve kurs tanıtım sayfaları (bağımsız kök düzeni)
│   │   │   └── (app)/                # Kurs kataloğu ve ders çalışma alanı (Tailwind + shadcn kök düzeni)
│   │   ├── global-not-found.tsx      # Genel 404 yedek sayfası
│   │   └── globals.css               # Anlamsal tasarım değişkenleri ve açık/koyu tema
│   ├── components/
│   │   ├── ui/                       # Base UI / shadcn temel bileşenleri
│   │   ├── site/                     # Tanıtım sayfası gezinmesi, örnek kartlar ve dil değiştirici
│   │   └── lessons/                  # Çalışma alanı, editör, iz/proje/oturum panelleri, gerçek model ayarları
│   ├── i18n/
│   │   ├── config.ts                 # 20 dilin meta verileri ve yazım yönü
│   │   ├── routing.ts                # next-intl rota yapılandırması, müzakere ve hreflang üretimi
│   │   ├── request.ts                # next-intl sunucu tarafı istek yapılandırması
│   │   ├── messages/<locale>.json    # 20 dil için arayüz ve site sözlükleri
│   │   └── lessons/<locale>.json     # 19 hedef dil için kurs/bölüm/ders çeviri katmanı
│   └── lib/
│       ├── courses.ts                # Site kurs kayıt defteri
│       └── lessons/
│           ├── catalog.ts            # Kurs verilerinin ana giriş noktası
│           ├── chapters/             # "Sıfırdan Bir Agent Yaz" bölüm 0–8 ve seçmeli E1–E8
│           ├── coding/               # "Sıfırdan Bir Coding Agent Yaz" tüm bölümler ve sanal proje çalışma zamanı
│           ├── export/               # Bitirme arşivi üreticisi (mini-agent.ts / runtime.ts / checks.ts)
│           ├── guest-runtime.ts      # Ortak sandbox çalışma zamanı ve deterministik simüle edilmiş model
│           ├── real-model.ts         # Tarayıcıdan doğrudan gerçek model köprüsü ve SSE ayrıştırıcı
│           └── runner.ts / worker.ts # QuickJS WASM sandbox'ı ve Web Worker iletişimi
├── scripts/
│   ├── prepare-runtime.mjs           # Worker, QuickJS WASM ve sandbox Zod paketlemesi
│   └── format-lessons.mjs            # Ders kodlarının toplu biçimlendirilmesi
├── tests/                            # Ders, sandbox, iz, oturum, gerçek model, dışa aktarma ve i18n testleri
└── docs/                             # Ekran görüntüleri, agent iş akışı notları ve mimari karar kayıtları (ADR)
```

---

## Katkıda Bulunma ve Yeni Kurs Ekleme

- **Ders düzenleme veya yeni ders ekleme**:
  1. Kurs içerikleri [`src/lib/lessons/chapters/`](src/lib/lessons/chapters) (`build-agent`) ve [`src/lib/lessons/coding/`](src/lib/lessons/coding) (`coding-agent`) altında bulunur; [`src/lib/lessons/catalog.ts`](src/lib/lessons/catalog.ts) ve [`src/lib/courses.ts`](src/lib/courses.ts) dosyalarına kaydedilir.
  2. Başlangıç veya alıştırma kodunda değişiklik yaptıktan sonra kod biçimini tutarlı tutmak için `pnpm format:lessons` çalıştırın.
  3. Eş zamanlı olarak `src/i18n/lessons/<locale>.json` (veya arayüz metinleri için `src/i18n/messages/<locale>.json`) dosyalarını güncelleyin.
- **Commit öncesi doğrulama**: `pnpm test`, `pnpm lint`, `pnpm typecheck` ve `pnpm build` komutlarının tamamının geçtiğinden emin olun.
- **Yazım kuralları**: Katkı rehberi için [`CONTRIBUTING.md`](CONTRIBUTING.md), güvenlik bilgileri için [`SECURITY.md`](SECURITY.md), terminoloji için [`GLOSSARY.md`](GLOSSARY.md), mühendislik ve içerik standartları için [`AGENTS.md`](AGENTS.md) dosyalarına bakın.

---

## Lisans

Bu proje [MIT License](LICENSE) ile açık kaynak olarak sunulmaktadır; üçüncü taraf açık kaynak bileşenlerin ve materyallerin telif hakkı bildirimleri için [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) dosyasına bakın.

---

## Belgeler ve Karar Kayıtları

- **Ürün ve Tasarım**: [PRODUCT.md](PRODUCT.md) · [DESIGN.md](DESIGN.md) · [GLOSSARY.md](GLOSSARY.md)
- **Mimari Karar Kayıtları (ADR)**:
  - [ADR 0001: Yerel Kurs Alıştırmaları](docs/adr/0001-local-course-practice.md)
  - [ADR 0002: Tarayıcı İçi Kurs Alıştırmaları](docs/adr/0002-browser-course-practice.md)
  - [ADR 0003: Geçici Model Kimlik Bilgileri ve Doğrudan Tarayıcı Bağlantısı](docs/adr/0003-transient-model-credentials.md)
  - [ADR 0006: Model Kararları ve Program Doğrulaması](docs/adr/0006-model-decisions-and-program-validation.md)
  - [ADR 0007: Kalıcı Görev Kontrol Noktaları](docs/adr/0007-durable-task-checkpoints.md)
  - [ADR 0010: Tek Dosyalı Eşlikli Yazım Dersleri](docs/adr/0010-single-file-type-along-lessons.md)
