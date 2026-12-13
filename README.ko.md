<div align="center">

<img src="public/favicon.svg" alt="Agent Lab" width="52" height="52" />

# Agent Lab

**브라우저에서 한 줄씩 직접 실행 가능한 Agent를 작성하는 — TypeScript 개발자를 위한 인터랙티브 Agent 실전 코스**

<p>
  <img src="https://img.shields.io/badge/Next.js-16.5-111111?logo=nextdotjs&logoColor=white" alt="Next.js 16.5" />
  <img src="https://img.shields.io/badge/React-19-149eca?logo=react&logoColor=white" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-5-3178c6?logo=typescript&logoColor=white" alt="TypeScript 5" />
  <img src="https://img.shields.io/badge/Sandbox-QuickJS_WASM-1f7a4d" alt="QuickJS WASM" />
  <img src="https://img.shields.io/badge/Courses-3%EA%B0%9C_%EC%BD%94%EC%8A%A4_%2F_105%EA%B0%9C_%EB%A0%88%EC%8A%A8-1a4be0" alt="3개 코스 / 105개 레슨" />
  <img src="https://img.shields.io/badge/i18n-6_Languages-5a4be0" alt="6 Languages" />
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-1f7a4d" alt="MIT License" /></a>
</p>

<p>
  <a href="README.md">简体中文</a> ·
  <a href="README.zh-TW.md">繁體中文</a> ·
  <a href="README.en.md">English</a> ·
  <a href="README.ja.md">日本語</a> ·
  <strong>한국어</strong> ·
  <a href="README.es.md">Español</a>
</p>

<p>
  <a href="#코스-개요">코스 개요</a> ·
  <a href="#화면-미리보기">화면 미리보기</a> ·
  <a href="#핵심-기능">핵심 기능</a> ·
  <a href="#다국어-지원">다국어 지원</a> ·
  <a href="#빠른-시작">빠른 시작</a> ·
  <a href="#자주-쓰는-명령어">자주 쓰는 명령어</a> ·
  <a href="#프로젝트-구조">프로젝트 구조</a> ·
  <a href="#문서-및-아키텍처-결정-기록">문서 및 아키텍처 결정 기록</a>
</p>

<br />

<img src="docs/images/ko/home.jpg" alt="Agent Lab 홈 화면: 코스 소개 및 레슨 화면 미리보기" width="840" />

</div>

---

## 소개

**Agent Lab**은 브라우저 안에서 바로 실행되는 인터랙티브 Agent 개발 코스입니다. 각 레슨은 하나의 구체적인 문제를 다루는 15~40줄짜리 단일 파일 TypeScript 실습으로 구성되며, 항상 같은 3단계 흐름을 따릅니다.

1. **시작 코드 실행**: 실행은 되지만 결과가 틀린 코드를 먼저 돌려 보며 어디가 문제인지 직접 확인합니다.
2. **회색 코드 따라 작성**: 작성해야 할 줄이 회색 플레이스홀더 코드로 표시되며, 맞게 치면 색이 돌아오고 틀리면 빨간색으로 표시됩니다. `Tab`으로 한 줄을 자동 완성하거나 회색 힌트를 숨기고 직접 작성할 수도 있습니다.
3. **제출 검사 및 실행 트레이스 확인**: 플랫폼이 다양한 입력으로 내보낸 함수를 호출해 코드 작성 방식이 아닌 실제 동작을 항목별로 검증합니다. 실행할 때마다 라운드별로 모델에 보낸 전체 `input`, 반환된 `output`, 도구 호출, 파일 변경 사항 및 세션 기록이 남습니다.

> **모의 모델과 실제 호출의 경계**  
> 기본 레슨은 OpenAI Responses API의 요청·응답 구조와 일치하는 결정론적 **모의 모델**을 사용합니다. API Key가 필요 없고 같은 입력에 항상 같은 응답을 돌려주므로 안정적으로 검사할 수 있습니다. 모의 모델은 코스 규칙에 따라 응답할 뿐 실제 모델의 성능을 대변하지 않습니다. 레슨 화면 상단 바에서 '실제 모델'을 켜고 서비스 주소, 모델 이름, API Key를 입력하면 각 레슨의 '실행' 시 브라우저에서 OpenAI, DeepSeek 또는 Responses API 호환 서비스로 직접 요청합니다. 단, '제출' 검사는 항상 모의 모델을 사용합니다.

---

## 코스 개요

현재 사이트에는 **3개의 독립 코스, 총 105개 레슨**이 수록되어 있습니다(레슨당 5~10분, 브라우저 내 QuickJS 샌드박스에서 바로 실행):

| 코스 | 코스 ID | 필수 | 선택 | 핵심 산출물 및 실습 환경 |
| --- | --- | --- | --- | --- |
| **처음부터 Agent 만들기** | `build-agent` | 9장 · 39강 | 8강 (E1–E8) | 단일 모델 호출부터 도구, 루프, 컨텍스트, 구조화된 출력, 재시도, 보안 경계, 평가까지 구현. 8.1 수료 과제를 통과하면 `my-mini-agent.zip`(약 150줄)을 내려받아 로컬에서 Bun / Node.js 24로 실행 가능 |
| **처음부터 coding agent 만들기** | `coding-agent` | 8장 · 28강 | 3강 (E1–E3) | 오픈소스 프로젝트 `pi`(MIT)를 참고해 메모리 위 가상 프로젝트 `shop`에서 실제로 `npm test`를 실행하며 `read`/`write`/`edit`/`bash`, 시스템 프롬프트, `AGENTS.md`, 압축, 안전 훅, JSONL 세션 트리를 구현해 최종적으로 `mini pi` 조립 |
| **처음부터 Agent Harness 만들기** | `agent-harness` | 8장 · 23강 | 4강 (E1–E4) | 기본 coding agent 바깥에 5개 이벤트 지점으로 제어 계층을 구축. 메모리 멀티 모듈 프로젝트 `billing`에서 확장 파이프라인, 종료 전 테스트 게이트, Plan Mode, Skills, 프리픽스 안정화, 병렬 서브 Agent, Overlay Worktree 3자 병합과 독립 리뷰를 구현해 최종적으로 `mini-harness` 조립 |

<details>
<summary>세 코스의 전체 챕터 커리큘럼 펼치기</summary>

### 1. 《처음부터 Agent 만들기》 (`build-agent`)

| 장 | 주제 | 목표 | 레슨 수 |
| :-: | --- | --- | :-: |
| 0 | 모델은 하나의 함수 | 모델을 호출하고 모델이 무엇을 볼 수 있는지 이해하기 | 4 |
| 1 | 모델이 도구를 요청하게 하기 | 모델이 도구를 요청하면 프로그램이 실행해 결과를 돌려주기 | 6 |
| 2 | Agent 루프 | 왕복 호출을 루프에 넣고 중단 가능하고 관측 가능하게 만들기 | 6 |
| 3 | 컨텍스트 | 대화가 길어졌을 때 길이 추정, 슬라이딩 윈도우 트리밍, 요약 압축 구현 | 5 |
| 4 | 구조화된 출력 | JSON Schema, Zod 검증, 실패 복구 및 프로그램 산술 처리 | 4 |
| 5 | 오류와 재시도 | 오류 분류, 지수 백오프, 멱등성 설계 및 복원력 있는 루프 | 4 |
| 6 | 보안 경계 | 도구 허용 목록, 위험 작업 확인, 프롬프트 인젝션 방어 및 최소 권한 | 5 |
| 7 | 평가 | 동작 평가 케이스, 트레이스 검사, LLM Judge 및 프롬프트 회귀 테스트 | 4 |
| 8 | 수료 과제 | 요구사항과 검사 조건만으로 최소 Agent에 사용자 정의 도구를 연결하고 로컬 패키지 내보내기 | 1 |
| E | 선택 과정 (E1–E8) | 스트리밍 출력, MCP 클라이언트 및 서버, Plan-and-Execute, Sub-Agent, 체크포인트, 크로스 세션 메모리, LangGraph / Agents SDK 비교 | 8 |

### 2. 《처음부터 coding agent 만들기》 (`coding-agent`)

| 장 | 주제 | 목표 | 레슨 수 |
| :-: | --- | --- | :-: |
| 0 | 대화에서 coding agent로 | 모델에 파일을 건네고 필요에 따라 파일을 읽으며 끝날 때까지 루프 돌리기 | 3 |
| 1 | 읽기: 프로젝트 파악하기 | `ls`, `read`(분할 읽기), `grep` 읽기 전용 도구와 읽기 전용 어시스턴트 구현 | 4 |
| 2 | 수정: write와 edit | 새 파일 생성, 정확한 문자열 치환, 유일성 검증 및 원자적 다중 수정 | 5 |
| 3 | 실행: bash와 테스트 | 명령 실행 및 출력·종료 코드 반환, 끝부분 잘라내기, 시간 초과 중단, 실패 테스트 수정 | 4 |
| 4 | 프롬프트와 컨텍스트 | 도구 정의로부터 시스템 프롬프트 생성, 상위 경로 `AGENTS.md` 탐색 및 요약 압축 | 4 |
| 5 | 훅과 제어 | 도구 실행 전 가로채기 훅, 위험 명령 확인, 보호 경로 설정 및 실행 중 사용자 개입 | 4 |
| 6 | 세션 | JSONL 세션 영속화, 중단 후 복구 및 세션 트리 분기 전환 | 3 |
| 7 | 수료 과제 | 요구사항과 검사 조건만으로 `mini pi`를 조립해 전체 `shop` 프로젝트 수정 | 1 |
| E | 선택 과정 (E1–E3) | 루프 진행 이벤트, 사람에게만 보여 주는 diff, 헤드리스 모드 확인 정책 | 3 |

### 3. 《처음부터 Agent Harness 만들기》 (`agent-harness`)

| 장 | 주제 | 목표 | 레슨 수 |
| :-: | --- | --- | :-: |
| 0 | Harness 뼈대 | 여러 훅을 파이프라인으로 묶고 동적 상태를 매 요청 끝에 덧붙이기 | 2 |
| 1 | 피드백, 종료 게이트, 롤백 | 수정 후 모듈 테스트 자동 실행, 종료 전 전체 테스트 검증, 실패 시 스냅샷 복구 및 반복 호출 차단 | 4 |
| 2 | 모드와 작업 목록 | 도구 목록을 바꾸지 않고 읽기 전용 Plan Mode 구현, 승인 후 실행 전환, 작업 목록으로 다단계 추적 | 4 |
| 3 | Skills | 시스템 프롬프트에 스킬 인덱스만 넣고 필요할 때 본문과 참조 파일을 온디맨드 로드 | 2 |
| 4 | 컨텍스트 예산과 프리픽스 안정화 | 연속 요청의 공통 프리픽스 바이트 측정, 큰 출력 `/tmp` 저장, 오래된 결과 일괄 정리, 압축 후 상태 복원 | 4 |
| 5 | Sub-Agent | 독립된 컨텍스트로 탐색 위임, 역할별 도구·단계·중첩 깊이 제한, 취소 신호 전파 | 3 |
| 6 | 격리, 병합, 리뷰 | 병렬 서브 Agent에 격리 작업 공간 할당, 파일 단위 3자 병합 및 독립 리뷰 루프 추가 | 3 |
| 7 | 수료 과제 | 요구사항과 검사 조건만으로 `mini-harness`를 조립하고 나만의 정책 1개 추가 | 1 |
| E | 선택 과정 (E1–E4) | 권한 규칙표, Tool Search, 기본 루프와 Harness 비교 평가, 서브 Agent 통합 예산 | 4 |

</details>

---

## 화면 미리보기

| 제출 후 검사 결과 항목별 확인 | 실행할 때마다 트레이스 펼쳐 보기 |
| --- | --- |
| <img src="docs/images/ko/lesson-checks.jpg" alt="레슨 화면: 플레이스홀더 코드를 모두 작성하고 제출해 4개 검사 모두 통과" /> | <img src="docs/images/ko/lesson-trace.jpg" alt="레슨 화면 트레이스 패널: 모델 요청, get_weather 도구 호출 및 결과" /> |

<img src="docs/images/ko/coding-agent.jpg" alt="《처음부터 coding agent 만들기》 코스 페이지: shop 프로젝트의 실패한 테스트를 수정하는 mini pi" width="840" />

---

## 핵심 기능

- **브라우저 내 QuickJS WASM 샌드박스**: Web Worker 안에서 `ts-blank-space`로 TypeScript 타입을 제거한 뒤 `quickjs-emscripten` 샌드박스에서 실행합니다. 무한 루프 중단, 타임아웃 보호, 스트리밍 출력, 실시간 실행 트레이스, 인터랙티브 `confirm()` 확인 창을 지원합니다.
- **엔드투엔드 시각화 패널**: 레슨 워크스페이스에 '출력', '트레이스(서브 Agent 중첩 및 공통 프리픽스 바이트 지원)', '검사', 'Harness(레슨 조건별 `harness.state` 및 프리픽스 통계)', '세션 파일(JSONL 트리)', '프로젝트(디렉터리 트리 및 줄 단위 Diff)', '기본 제공(제공 함수 소스 코드)'의 7가지 관측 패널이 내장되어 있습니다.
- **OpenAI Responses API 호환**: 레슨 안에서 `client.responses.create(...)`, `input`, `function_call`, `function_call_output`을 직접 작성하므로 공식 SDK로 옮길 때도 코드를 그대로 재사용할 수 있습니다. 실제 모델을 설정하면 요청이 본 사이트 서버를 거치지 않고 브라우저에서 대상 서비스로 직접 전송됩니다([ADR 0003](docs/adr/0003-transient-model-credentials.md) 참고).
- **로컬 실행 가능한 수료 내보내기 패키지**: `build-agent` 8.1 수료 과제를 통과하면 `my-mini-agent.zip`(`mini-agent.ts`, `runtime.ts`, `checks.ts`, `README.md` 포함)을 한 번에 다운로드해 로컬의 `bun` 또는 `node`(Node.js 24+)로 바로 실행할 수 있습니다.
- **회원가입 없는 로컬 전용 저장**: 학습 진행률, 코드 초안, 분할 창 너비, 힌트 펼침 상태는 모두 브라우저 `localStorage`에 저장되며 서버로 전송되지 않습니다.
- **네이티브 다국어 지원**: [`next-intl`](https://next-intl.dev)(MIT)과 Next.js 16 `proxy.ts`를 기반으로 6개 언어의 사이트 UI, 전체 105개 레슨 콘텐츠 및 샌드박스 모의 런타임을 제공하며, 자동 언어 협상, 수동 전환 상태 유지, `hreflang` 메타데이터를 지원합니다.

---

## 다국어 지원

이 프로젝트는 **6개 언어**를 지원하며, 기본 언어는 **사용자의 브라우저 언어를 자동으로 따릅니다**(`src/proxy.ts`가 `Accept-Language` 헤더를 해석해 `/<locale>`로 리다이렉트하며, 아래 6개 언어에 포함되지 않으면 `en`으로 폴백합니다). 사용자가 언어 전환기에서 직접 언어를 바꾼 경우에만 `agent-lab-locale` 쿠키에 설정을 저장하므로, 다른 사람이 공유한 특정 언어 링크를 열어도 브라우저 기본 언어 설정이 덮어씌워지지 않습니다.

| 코드 | 언어(원어 표기) | 라우트 예시 |
| --- | --- | --- |
| `zh-CN` | 简体中文 | `/zh-CN` |
| `zh-TW` | 繁體中文 | `/zh-TW` |
| `en` | English (기본 폴백) | `/en` |
| `ja` | 日本語 | `/ja` |
| `ko` | 한국어 | `/ko` |
| `es` | Español | `/es` |

---

## 빠른 시작

### 요구 사항

- **Node.js** `>= 22.13.0`
- **pnpm** `11.7.0`([`package.json`](package.json)의 `packageManager` 참고)

### 설치 및 실행

```sh
git clone https://github.com/DeepenLau/learn-build-agent.git
cd learn-build-agent
pnpm install --frozen-lockfile
pnpm dev
```

서버가 시작되면 [http://localhost:4000](http://localhost:4000)으로 접속합니다(브라우저 언어에 따라 자동으로 `/<locale>`로 이동합니다).

> `pnpm dev`와 `pnpm build`는 먼저 `pnpm prepare:runtime`을 자동 실행해 Web Worker, QuickJS WASM, 샌드박스용 Zod 런타임을 `public/runtime/` 및 `src/lib/lessons/generated/`에 번들링합니다.

### 라우트 안내

| 라우트 | 설명 |
| --- | --- |
| `/[locale]` | 사이트 홈(학습 방식 소개, 인터랙티브 미리보기 및 전체 코스 진입점) |
| `/[locale]/courses/[courseId]` | 코스 소개 페이지 및 전체 커리큘럼(`build-agent` / `coding-agent` / `agent-harness`) |
| `/[locale]/learn/[courseId]` | 코스 목차 페이지(챕터 목록 및 로컬 통과 진행률 표시) |
| `/[locale]/learn/[courseId]/[lessonId]` | 레슨 워크스페이스(본문, 코드 에디터, 실행/제출 및 관측 패널) |

기존 라우트(`/learn/<lessonId>`, `/lessons`, `/curriculum` 등)는 리다이렉트로 유지되어 언어 접두사가 붙은 새 주소로 자동 연결됩니다.

---

## 자주 쓰는 명령어

| 명령어 | 용도 |
| --- | --- |
| `pnpm dev` | 샌드박스 런타임을 준비하고 `4000`번 포트에서 개발 서버 시작 |
| `pnpm build` | 샌드박스 런타임을 준비하고 프로덕션 번들 빌드(6개 언어 정적 프리렌더링 포함) |
| `pnpm start` | 프로덕션 서버 시작 |
| `pnpm test` | 전체 테스트 실행(105개 전체 레슨 샌드박스 검증, 모의 shell, 트레이스, 세션, 실제 모델 브리지, 내보내기 패키지 및 6개 언어 i18n 검증) |
| `pnpm lint` | ESLint 코드 검사 실행 |
| `pnpm typecheck` | Next.js 라우트 타입 생성 및 TypeScript 엄격 타입 검사 실행 |
| `pnpm format:lessons` | Prettier로 모든 레슨의 시작 코드와 참고 구현 포맷팅 |
| `pnpm prepare:runtime` | QuickJS WASM 및 Worker 런타임만 단독으로 다시 번들링 |

필요한 테스트만 선택 실행할 수 있습니다.

```sh
# coding-agent 또는 agent-harness 코스의 모든 레슨만 검증
COURSE=coding-agent pnpm exec tsx --test tests/lessons.test.ts
COURSE=agent-harness pnpm exec tsx --test tests/lessons.test.ts

# 6개 언어의 사전, 레슨 번역 구조 및 라우트 협상만 검증
pnpm exec tsx --test tests/i18n.test.ts
```

---

## 기술 스택

| 분류 | 선택 |
| --- | --- |
| 프레임워크 및 라우팅 | Next.js 16.5(App Router, `cacheComponents`, `partialPrefetching`, `proxy.ts`), React 19 |
| 국제화(i18n) | `next-intl` v4(6개 언어 라우팅, 사전 온디맨드 로딩) |
| 스타일 및 컴포넌트 | Tailwind CSS v4(`@tailwindcss/turbopack`), Base UI + shadcn 컴포넌트, Lucide 아이콘, `react-resizable-panels` |
| 샌드박스 및 실행 | `quickjs-emscripten`(Web Worker WASM), `ts-blank-space`, Zod v4, Prettier, `diff` |
| 테스트 및 빌드 | Node.js 네이티브 테스트 러너(`tsx --test`), esbuild, TypeScript 5, ESLint 9 |

---

## 프로젝트 구조

```text
.
├── src/
│   ├── proxy.ts                      # Next.js 16 Proxy (next-intl 언어 협상 및 구 라우트 리다이렉트)
│   ├── app/
│   │   ├── [locale]/
│   │   │   ├── (site)/               # 홈 및 코스 소개 페이지 (독립 루트 레이아웃)
│   │   │   └── (app)/                # 코스 목차 및 레슨 워크스페이스 (Tailwind + shadcn 루트 레이아웃)
│   │   ├── global-not-found.tsx      # 전역 404 폴백 페이지
│   │   └── globals.css               # 시맨틱 디자인 변수 및 다크/라이트 테마
│   ├── components/
│   │   ├── ui/                       # Base UI / shadcn 기본 컴포넌트
│   │   ├── site/                     # 소개 페이지 내비게이션, 미리보기 카드, 언어 전환기
│   │   └── lessons/                  # 워크스페이스, 에디터, 트레이스/Harness/프로젝트/세션 패널, 실제 모델 설정
│   ├── i18n/
│   │   ├── config.ts                 # 6개 언어 메타데이터
│   │   ├── routing.ts                # next-intl 라우팅 설정, 협상 및 hreflang 생성
│   │   ├── request.ts                # next-intl 서버 요청 설정
│   │   ├── messages/<locale>.json    # 6개 언어 UI 및 사이트 사전
│   │   ├── lessons/<locale>.json     # 5개 대상 언어의 코스/챕터/레슨 번역 오버레이
│   │   └── runtime/<locale>.json     # 5개 대상 언어의 샌드박스 모의 런타임 및 코드 리터럴 사전
│   └── lib/
│       ├── courses.ts                # 사이트 코스 레지스트리
│       └── lessons/
│           ├── catalog.ts            # 코스 데이터 통합 진입점
│           ├── chapters/             # 《처음부터 Agent 만들기》 0–8장 및 선택 E1–E8
│           ├── coding/               # 《처음부터 coding agent 만들기》 전체 챕터 및 shop 가상 프로젝트 런타임
│           ├── harness/              # 《처음부터 Agent Harness 만들기》 전체 챕터, billing 가상 프로젝트 및 Harness 런타임
│           ├── shared-coding-runtime.ts # coding-agent와 agent-harness가 공유하는 가상 FS, 모의 shell 및 테스트 러너
│           ├── export/               # 수료 ZIP 패키지 생성 (mini-agent.ts / runtime.ts / checks.ts)
│           ├── guest-runtime.ts      # 공통 샌드박스 런타임 및 결정론적 모의 모델
│           ├── real-model.ts         # 브라우저 직접 연결 실제 모델 브리지 및 SSE 파서
│           └── runner.ts / worker.ts # QuickJS WASM 샌드박스 및 Web Worker 통신
├── scripts/
│   ├── prepare-runtime.mjs           # Worker, QuickJS WASM, 샌드박스용 Zod 번들링
│   └── format-lessons.mjs            # 레슨 코드 일괄 포맷팅
├── tests/                            # 레슨, 샌드박스, 트레이스, 세션, 실제 모델, 내보내기 및 i18n 테스트
└── docs/                             # 스크린샷, 에이전트 워크플로 안내, 아키텍처 결정 기록(ADR)
```

---

## 기여 및 새 코스 추가

- **레슨 수정 또는 추가**:
  1. 코스 콘텐츠는 [`src/lib/lessons/chapters/`](src/lib/lessons/chapters)(`build-agent`), [`src/lib/lessons/coding/`](src/lib/lessons/coding)(`coding-agent`), [`src/lib/lessons/harness/`](src/lib/lessons/harness)(`agent-harness`)에 있으며, [`src/lib/lessons/catalog.ts`](src/lib/lessons/catalog.ts) 및 [`src/lib/courses.ts`](src/lib/courses.ts)에 등록합니다.
  2. 시작 코드나 실습 코드를 수정한 뒤에는 `pnpm format:lessons`를 실행해 코드 형식을 일관되게 유지하세요.
  3. `src/i18n/lessons/<locale>.json`(UI 문구의 경우 `src/i18n/messages/<locale>.json`)도 함께 업데이트합니다.
- **제출 전 검증**: `pnpm test`, `pnpm lint`, `pnpm typecheck`, `pnpm build`가 모두 통과하는지 확인하세요.
- **작성 규칙**: 기여 가이드는 [`CONTRIBUTING.md`](CONTRIBUTING.md), 보안 안내는 [`SECURITY.md`](SECURITY.md), 용어 기준은 [`GLOSSARY.md`](GLOSSARY.md), 엔지니어링 및 콘텐츠 규칙은 [`AGENTS.md`](AGENTS.md)를 참고하세요.

---

## 라이선스

이 프로젝트는 [MIT License](LICENSE)로 공개되어 있습니다. 서드파티 오픈소스 컴포넌트 및 에셋의 저작권 표시는 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)에서 확인할 수 있습니다.

---

## 문서 및 아키텍처 결정 기록

- **제품 및 디자인**: [PRODUCT.md](PRODUCT.md) · [DESIGN.md](DESIGN.md) · [GLOSSARY.md](GLOSSARY.md)
- **아키텍처 결정 기록(ADR)**:
  - [ADR 0001: 로컬 코스 실습](docs/adr/0001-local-course-practice.md)
  - [ADR 0002: 브라우저 내 코스 실습](docs/adr/0002-browser-course-practice.md)
  - [ADR 0003: 임시 모델 자격 증명 및 브라우저 직접 호출](docs/adr/0003-transient-model-credentials.md)
  - [ADR 0006: 모델 결정과 프로그램 검증](docs/adr/0006-model-decisions-and-program-validation.md)
  - [ADR 0007: 영속적 작업 체크포인트](docs/adr/0007-durable-task-checkpoints.md)
  - [ADR 0010: 단일 파일 따라 쓰기 레슨](docs/adr/0010-single-file-type-along-lessons.md)
  - [ADR 0011: Harness의 transformContext는 영구 input을 덮어쓰지 않음](docs/adr/0011-harness-transform-context-non-mutating.md)
