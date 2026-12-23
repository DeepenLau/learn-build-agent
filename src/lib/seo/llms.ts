import { DEFAULT_LOCALE, LOCALE_META, LOCALES, type Locale } from '@/i18n/config';
import { getMessages } from '@/i18n/dictionaries';
import { getLocalizedGlossary } from '@/i18n/glossary';
import { getLocalizedCourse, getLocalizedCourses, getLocalizedLesson } from '@/i18n/lessons';
import { localizedPath } from '@/i18n/routing';
import { courses as sourceCourses, courseStats } from '@/lib/courses';
import { courseData, isCourseId, lessonHref } from '@/lib/lessons/catalog';
import type { CourseId, Lesson } from '@/lib/lessons/types';
import { COURSE_EDUCATIONAL_LEVEL, GITHUB_REPO_URL, MIT_LICENSE_URL } from '@/lib/seo/json-ld';
import { SITE_NAME } from '@/lib/seo/metadata';
import { absoluteUrl, getSiteUrl } from '@/lib/site-url';

interface LlmsLabels {
  overviewHeading: string;
  keyFactsHeading: string;
  coursesHeading: string;
  glossaryHeading: string;
  faqHeading: string;
  markdownIndexHeading: string;
  levelLabel: string;
  levelNames: Record<string, string>;
  chaptersLessonsLabel: (chapters: number, required: number, electives: number) => string;
  coursePageLabel: string;
  catalogPageLabel: string;
  markdownDocLabel: string;
  syllabusHeading: string;
  lessonsHeading: string;
  goalLabel: string;
  modelTipLabel: string;
  modelPreferMock: string;
  modelPreferReal: string;
  tasksLabel: string;
  apiLabel: string;
  predictLabel: string;
  answerLabel: string;
  explanationLabel: string;
  hintsLabel: string;
  checksLabel: string;
  mistakesLabel: string;
  failsCheckPrefix: string;
  takeawayLabel: string;
  nextStepLabel: string;
  electivesTitle: string;
  licenseLabel: string;
  repoLabel: string;
  languageLabel: string;
  programmingLanguageLabel: string;
  runtimeFacts: (localeCount: number, localeList: string) => string[];
}

const LLMS_LABELS: Record<Locale, LlmsLabels> = {
  en: {
    overviewHeading: 'Overview',
    keyFactsHeading: 'Key Differentiators',
    coursesHeading: 'Courses',
    glossaryHeading: 'AI Agent Engineering Glossary',
    faqHeading: 'Frequently Asked Questions',
    markdownIndexHeading: 'Machine-Readable Markdown Links',
    levelLabel: 'Level',
    levelNames: { Beginner: 'Beginner', Intermediate: 'Intermediate', Advanced: 'Advanced' },
    chaptersLessonsLabel: (ch, req, el) => `${ch} required chapters (${req} required lessons) + ${el} electives`,
    coursePageLabel: 'Course overview',
    catalogPageLabel: 'Interactive catalog',
    markdownDocLabel: 'Full Markdown corpus',
    syllabusHeading: 'Syllabus',
    lessonsHeading: 'Lessons',
    goalLabel: 'Goal',
    modelTipLabel: 'Model recommendation',
    modelPreferMock: 'Recommended with the built-in mock model',
    modelPreferReal: 'Recommended with a real model',
    tasksLabel: 'Exercise Tasks',
    apiLabel: 'API Contract',
    predictLabel: 'Concept Check',
    answerLabel: 'Correct answer',
    explanationLabel: 'Explanation',
    hintsLabel: 'Hints & Pitfalls',
    checksLabel: 'Behavioral Checks',
    mistakesLabel: 'Common Mistakes',
    failsCheckPrefix: 'fails check',
    takeawayLabel: 'Takeaway',
    nextStepLabel: 'Next step',
    electivesTitle: 'Electives',
    licenseLabel: 'License',
    repoLabel: 'Source repository',
    languageLabel: 'Language',
    programmingLanguageLabel: 'Programming language',
    runtimeFacts: (count, list) => [
      'Pure in-browser QuickJS WebAssembly sandbox: every TypeScript lesson compiles and runs locally in a Web Worker with zero installation.',
      'Deterministic mock model by default (matching OpenAI Responses API shapes, no API key required), plus optional BYO API key for real OpenAI/DeepSeek-compatible endpoints.',
      'Behavioral checks verify observable outputs and execution traces rather than rigid string matching.',
      `Available in ${count} languages (${list}), free to access, and open-source under the MIT license.`,
    ],
  },
  'zh-CN': {
    overviewHeading: '站点概览',
    keyFactsHeading: '核心差异',
    coursesHeading: '全部课程',
    glossaryHeading: 'AI Agent 工程术语表',
    faqHeading: '常见问题',
    markdownIndexHeading: 'Markdown 文档索引',
    levelLabel: '难度',
    levelNames: { Beginner: '初级', Intermediate: '中级', Advanced: '高级' },
    chaptersLessonsLabel: (ch, req, el) => `${ch} 章 ${req} 节必修 + ${el} 节选修`,
    coursePageLabel: '课程介绍页',
    catalogPageLabel: '互动课程目录',
    markdownDocLabel: '完整 Markdown 语料',
    syllabusHeading: '课程大纲',
    lessonsHeading: '逐课内容',
    goalLabel: '学习目标',
    modelTipLabel: '模型建议',
    modelPreferMock: '建议使用内置模拟模型',
    modelPreferReal: '建议使用真实模型',
    tasksLabel: '练习任务',
    apiLabel: 'API 契约',
    predictLabel: '思考题',
    answerLabel: '正确答案',
    explanationLabel: '解析',
    hintsLabel: '提示与避坑',
    checksLabel: '行为检查项',
    mistakesLabel: '常见错误',
    failsCheckPrefix: '未通过检查',
    takeawayLabel: '本课收获',
    nextStepLabel: '延伸练习',
    electivesTitle: '选修',
    licenseLabel: '开源协议',
    repoLabel: '源码仓库',
    languageLabel: '语言',
    programmingLanguageLabel: '编程语言',
    runtimeFacts: (count, list) => [
      '纯浏览器 QuickJS WebAssembly 沙箱：每节 TypeScript 课时都在浏览器 Web Worker 里本地编译与执行，零安装。',
      '默认内置确定性模拟模型（请求与响应结构对齐 OpenAI Responses API，无需 API Key），同时支持填写自有 Key 请求 OpenAI / DeepSeek 等兼容真实模型。',
      '按行为与执行轨迹逐条检查，不僵硬比对源码写法。',
      `完整支持 ${count} 种语言（${list}），免费开放，MIT 开源协议。`,
    ],
  },
  'zh-TW': {
    overviewHeading: '網站概覽',
    keyFactsHeading: '核心特色',
    coursesHeading: '全部課程',
    glossaryHeading: 'AI Agent 工程術語表',
    faqHeading: '常見問題',
    markdownIndexHeading: 'Markdown 文件索引',
    levelLabel: '難度',
    levelNames: { Beginner: '初級', Intermediate: '中級', Advanced: '高級' },
    chaptersLessonsLabel: (ch, req, el) => `${ch} 章 ${req} 節必修 + ${el} 節選修`,
    coursePageLabel: '課程介紹頁',
    catalogPageLabel: '互動課程目錄',
    markdownDocLabel: '完整 Markdown 語料',
    syllabusHeading: '課程大綱',
    lessonsHeading: '逐課內容',
    goalLabel: '學習目標',
    modelTipLabel: '模型建議',
    modelPreferMock: '建議使用內建模擬模型',
    modelPreferReal: '建議使用真實模型',
    tasksLabel: '練習任務',
    apiLabel: 'API 契約',
    predictLabel: '思考題',
    answerLabel: '正確答案',
    explanationLabel: '解析',
    hintsLabel: '提示與注意事項',
    checksLabel: '行為檢查項',
    mistakesLabel: '常見錯誤',
    failsCheckPrefix: '未通過檢查',
    takeawayLabel: '本課重點',
    nextStepLabel: '延伸練習',
    electivesTitle: '選修',
    licenseLabel: '開源授權',
    repoLabel: '原始碼倉庫',
    languageLabel: '語言',
    programmingLanguageLabel: '程式語言',
    runtimeFacts: (count, list) => [
      '純瀏覽器 QuickJS WebAssembly 沙箱：每節 TypeScript 單元都在瀏覽器 Web Worker 中本地編譯與執行，免安裝。',
      '預設提供確定性模擬模型（請求與回傳結構對齊 OpenAI Responses API，免 API Key），亦支援填入自有 Key 呼叫 OpenAI／DeepSeek 等相容真實模型。',
      '依行為與執行軌跡逐條檢查，不死板比對程式碼寫法。',
      `完整支援 ${count} 種語言（${list}），免費開放，MIT 開源授權。`,
    ],
  },
  ja: {
    overviewHeading: '概要',
    keyFactsHeading: '主な特徴',
    coursesHeading: 'コース一覧',
    glossaryHeading: 'AI Agent エンジニアリング用語集',
    faqHeading: 'よくある質問',
    markdownIndexHeading: 'Markdown ドキュメント一覧',
    levelLabel: 'レベル',
    levelNames: { Beginner: '初級', Intermediate: '中級', Advanced: '上級' },
    chaptersLessonsLabel: (ch, req, el) => `必修 ${ch} 章 ${req} レッスン + 選択 ${el} レッスン`,
    coursePageLabel: 'コース概要',
    catalogPageLabel: 'カリキュラム',
    markdownDocLabel: 'Markdown 全文',
    syllabusHeading: 'シラバス',
    lessonsHeading: 'レッスン詳細',
    goalLabel: '学習目標',
    modelTipLabel: '推奨モデル',
    modelPreferMock: '内蔵モックモデルでの実行を推奨',
    modelPreferReal: '実モデルでの実行を推奨',
    tasksLabel: '演習タスク',
    apiLabel: 'API 契約',
    predictLabel: '理解確認クイズ',
    answerLabel: '正解',
    explanationLabel: '解説',
    hintsLabel: 'ヒントと注意点',
    checksLabel: '振る舞いチェック項目',
    mistakesLabel: 'よくある誤り',
    failsCheckPrefix: '不合格となるチェック',
    takeawayLabel: 'まとめ',
    nextStepLabel: '次のステップ',
    electivesTitle: '選択',
    licenseLabel: 'ライセンス',
    repoLabel: 'ソースリポジトリ',
    languageLabel: '言語',
    programmingLanguageLabel: 'プログラミング言語',
    runtimeFacts: (count, list) => [
      'ブラウザ完結の QuickJS WebAssembly サンドボックス：各 TypeScript レッスンを Web Worker 上でローカル実行でき、環境構築は不要です。',
      'API Key 不要の決定論的モックモデル（OpenAI Responses API 互換形式）を標準搭載し、必要に応じて OpenAI / DeepSeek などの実モデルも接続可能です。',
      'ソースコードの一致ではなく、観測可能な振る舞いと実行トレースで自動検証します。',
      `${count} 言語（${list}）対応・無料・MIT オープンソースです。`,
    ],
  },
  ko: {
    overviewHeading: '개요',
    keyFactsHeading: '핵심 차별점',
    coursesHeading: '전체 코스',
    glossaryHeading: 'AI Agent 엔지니어링 용어집',
    faqHeading: '자주 묻는 질문',
    markdownIndexHeading: 'Markdown 문서 인덱스',
    levelLabel: '난이도',
    levelNames: { Beginner: '초급', Intermediate: '중급', Advanced: '고급' },
    chaptersLessonsLabel: (ch, req, el) => `필수 ${ch}개 챕터 ${req}강 + 선택 ${el}강`,
    coursePageLabel: '코스 개요',
    catalogPageLabel: '인터랙티브 목차',
    markdownDocLabel: '전체 Markdown 문서',
    syllabusHeading: '커리큘럼',
    lessonsHeading: '레슨 상세',
    goalLabel: '학습 목표',
    modelTipLabel: '모델 권장 사항',
    modelPreferMock: '내장 모의 모델 실행 권장',
    modelPreferReal: '실제 모델 실행 권장',
    tasksLabel: '실습 과제',
    apiLabel: 'API 계약',
    predictLabel: '개념 확인 문제',
    answerLabel: '정답',
    explanationLabel: '해설',
    hintsLabel: '힌트 및 주의사항',
    checksLabel: '동작 검사 항목',
    mistakesLabel: '자주 발생하는 실수',
    failsCheckPrefix: '실패하는 검사',
    takeawayLabel: '핵심 요약',
    nextStepLabel: '다음 단계',
    electivesTitle: '선택',
    licenseLabel: '라이선스',
    repoLabel: '소스 저장소',
    languageLabel: '언어',
    programmingLanguageLabel: '프로그래밍 언어',
    runtimeFacts: (count, list) => [
      '브라우저 내장 QuickJS WebAssembly 샌드박스: 별도 설치 없이 모든 TypeScript 레슨을 Web Worker에서 즉시 컴파일하고 실행합니다.',
      '기본 내장된 결정론적 모의 모델(OpenAI Responses API 형식 호환, API Key 불필요)과 함께 OpenAI·DeepSeek 등 호환 실제 모델 연결을 지원합니다.',
      '코드 문자열 비교가 아니라 관찰 가능한 동작과 실행 트레이스를 기준으로 검사합니다.',
      `${count}개 언어(${list}) 지원, 무료 공개, MIT 오픈소스 라이선스.`,
    ],
  },
  es: {
    overviewHeading: 'Descripción general',
    keyFactsHeading: 'Diferenciadores clave',
    coursesHeading: 'Cursos',
    glossaryHeading: 'Glosario de Ingeniería de AI Agents',
    faqHeading: 'Preguntas frecuentes',
    markdownIndexHeading: 'Enlaces Markdown legibles por máquina',
    levelLabel: 'Nivel',
    levelNames: { Beginner: 'Principiante', Intermediate: 'Intermedio', Advanced: 'Avanzado' },
    chaptersLessonsLabel: (ch, req, el) => `${ch} capítulos obligatorios (${req} lecciones) + ${el} optativas`,
    coursePageLabel: 'Resumen del curso',
    catalogPageLabel: 'Catálogo interactivo',
    markdownDocLabel: 'Corpus Markdown completo',
    syllabusHeading: 'Temario',
    lessonsHeading: 'Lecciones',
    goalLabel: 'Objetivo',
    modelTipLabel: 'Modelo recomendado',
    modelPreferMock: 'Recomendado con el modelo simulado integrado',
    modelPreferReal: 'Recomendado con un modelo real',
    tasksLabel: 'Tareas del ejercicio',
    apiLabel: 'Contrato de API',
    predictLabel: 'Pregunta de comprensión',
    answerLabel: 'Respuesta correcta',
    explanationLabel: 'Explicación',
    hintsLabel: 'Pistas y errores frecuentes',
    checksLabel: 'Comprobaciones de comportamiento',
    mistakesLabel: 'Errores comunes',
    failsCheckPrefix: 'falla la comprobación',
    takeawayLabel: 'Conclusión',
    nextStepLabel: 'Siguiente paso',
    electivesTitle: 'Optativas',
    licenseLabel: 'Licencia',
    repoLabel: 'Repositorio de código',
    languageLabel: 'Idioma',
    programmingLanguageLabel: 'Lenguaje de programación',
    runtimeFacts: (count, list) => [
      'Sandbox QuickJS WebAssembly 100% en el navegador: cada lección de TypeScript se compila y ejecuta en un Web Worker local sin instalación.',
      'Modelo simulado determinista por defecto (compatible con la estructura de OpenAI Responses API, sin API Key) más opción de conectar modelos reales compatibles con OpenAI o DeepSeek.',
      'Las comprobaciones validan el comportamiento observable y la traza de ejecución en lugar de comparar el código línea a línea.',
      `Disponible en ${count} idiomas (${list}), gratuito y de código abierto bajo licencia MIT.`,
    ],
  },
};

function localizedLevel(locale: Locale, courseId: CourseId): string {
  const raw = COURSE_EDUCATIONAL_LEVEL[courseId];
  return LLMS_LABELS[locale].levelNames[raw] ?? raw;
}

function normalizeApiSignature(sig: string, locale: Locale): string {
  if (locale === 'zh-CN' || locale === 'zh-TW' || locale === 'ja') return sig;
  return sig.replace(/、/g, ', ');
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&');
}

function wrapInlineCode(raw: string): string {
  const decoded = decodeHtmlEntities(raw);
  if (!decoded.includes('`')) return `\`${decoded}\``;
  const maxRun = Math.max(...(decoded.match(/`+/g) ?? ['']).map((m) => m.length));
  const fence = '`'.repeat(maxRun + 1);
  const needsPad = decoded.startsWith('`') || decoded.endsWith('`');
  return needsPad ? `${fence} ${decoded} ${fence}` : `${fence}${decoded}${fence}`;
}

function cleanPlainText(text: string): string {
  return text
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((line) => line.replace(/[ \t]+/g, ' ').trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function indentContinuation(prefix: string, content: string): string {
  const indent = ' '.repeat(prefix.length);
  return content
    .split('\n')
    .map((line, index) => (index === 0 ? `${prefix}${line}` : line ? `${indent}${line}` : ''))
    .join('\n');
}

const KNOWN_HTML_TAG_RE = /<\/?(?:p|div|span|ul|ol|li|strong|b|em|i|code|br|a|h[1-6]|pre|blockquote)\b[^>]*>/gi;

/**
 * Convert lesson HTML fragments (containing `<code>`, `<ul>/<ol>/<li>`, `<br>`, `<strong>`, etc.)
 * into clean Markdown while preserving list structure, explicit line breaks, and non-HTML angle
 * brackets such as TypeScript generics (`Promise<boolean>`) or XML prompt tags (`<system-reminder>`).
 */
export function htmlFragmentToMarkdown(html: string): string {
  const codeSpans: string[] = [];
  const withPlaceholders = html
    .replace(/<code>([\s\S]*?)<\/code>/gi, (_, inner: string) => {
      const idx = codeSpans.push(wrapInlineCode(inner)) - 1;
      return `\u0000CODE${idx}\u0000`;
    })
    .replace(/<ol\b[^>]*>([\s\S]*?)<\/ol>/gi, (_, inner: string) => {
      let n = 0;
      const rendered = inner.replace(/<li\b[^>]*>([\s\S]*?)<\/li>/gi, (__, item: string) => {
        n += 1;
        return `\n${n}. ${item.trim()}`;
      });
      return `\n\n${rendered.trim()}\n\n`;
    })
    .replace(/<ul\b[^>]*>([\s\S]*?)<\/ul>/gi, (_, inner: string) => {
      const rendered = inner.replace(/<li\b[^>]*>([\s\S]*?)<\/li>/gi, (__, item: string) => {
        return `\n- ${item.trim()}`;
      });
      return `\n\n${rendered.trim()}\n\n`;
    })
    .replace(/<li\b[^>]*>([\s\S]*?)<\/li>/gi, (_, item: string) => `\n- ${item.trim()}\n`)
    .replace(/<(?:strong|b)>([\s\S]*?)<\/(?:strong|b)>/gi, '**$1**')
    .replace(/<(?:em|i)>([\s\S]*?)<\/(?:em|i)>/gi, '*$1*')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>\s*<p\b[^>]*>/gi, '\n\n')
    .replace(KNOWN_HTML_TAG_RE, '');

  const decoded = decodeHtmlEntities(withPlaceholders).replace(
    /\u0000CODE(\d+)\u0000/g,
    (_, idx: string) => codeSpans[Number(idx)] ?? '',
  );

  return cleanPlainText(decoded);
}

function demoteHeadings(markdown: string, levels = 1): string {
  const prefix = '#'.repeat(levels);
  let inFence = false;
  return markdown
    .split('\n')
    .map((line) => {
      if (/^```/.test(line.trimStart())) {
        inFence = !inFence;
        return line;
      }
      if (!inFence && /^#{1,5}\s/.test(line)) {
        const match = line.match(/^(#{1,6})(\s.*)$/);
        if (match) {
          const nextHashes = '#'.repeat(Math.min(6, match[1].length + prefix.length));
          return `${nextHashes}${match[2]}`;
        }
      }
      return line;
    })
    .join('\n');
}

/** Canonical relative path for a localized Markdown corpus document. */
export function llmsDocPath(locale: Locale, doc: 'index' | 'glossary' | CourseId): string {
  return `/llms/${locale}/${doc}.md`;
}

/** All valid `[doc]` slugs (with `.md` extension) for `/llms/[locale]/[doc]`. */
export function getLlmsDocSlugs(): string[] {
  return ['index.md', 'glossary.md', ...sourceCourses.map((c) => `${c.id}.md`)];
}

function totalLessonCounts() {
  let required = 0;
  let electives = 0;
  for (const course of sourceCourses) {
    const stats = courseStats(course);
    required += stats.requiredCount;
    electives += stats.electiveCount;
  }
  return {
    courses: sourceCourses.length,
    required,
    electives,
    total: required + electives,
  };
}

/**
 * Generate `/llms.txt` following the https://llmstxt.org/ specification.
 * Dynamically reflects every registered course, lesson count, glossary, and supported locale.
 */
export async function buildLlmsTxt(baseUrl: string = getSiteUrl()): Promise<string> {
  const [enCourses, enGlossary] = await Promise.all([
    getLocalizedCourses(DEFAULT_LOCALE),
    getLocalizedGlossary(DEFAULT_LOCALE),
  ]);
  const counts = totalLessonCounts();
  const glossaryTopics = enGlossary.entries.map((entry) => entry.term).join(', ');

  const lines: string[] = [
    `# ${SITE_NAME}`,
    '',
    `> Free, open-source (MIT) interactive browser-based TypeScript courses for building AI Agents, Coding Agents, and Agent Harnesses from scratch — running locally in a QuickJS WebAssembly sandbox with a deterministic mock model (no API key required) plus optional real OpenAI/DeepSeek-compatible model endpoints, across ${LOCALES.length} languages.`,
    '',
    `Agent Lab currently offers ${counts.courses} structured courses (${counts.total} interactive lessons: ${counts.required} required + ${counts.electives} electives) and an engineering glossary of ${enGlossary.entries.length} core concepts.`,
    '',
    '- Runtime: 100% in-browser QuickJS WebAssembly sandbox in a Web Worker — zero installation, instant execution and trace inspection.',
    '- Models: Deterministic mock model matching OpenAI Responses API shapes by default (no API key needed); bring your own API key to run against OpenAI, DeepSeek, or compatible endpoints.',
    `- Languages (${LOCALES.length}): ${LOCALES.map((loc) => `${LOCALE_META[loc].englishName} (\`${loc}\`)`).join(', ')}.`,
    `- Source & License: MIT open-source at ${GITHUB_REPO_URL} (${MIT_LICENSE_URL}).`,
    `- Full English corpus: ${absoluteUrl('/llms-full.txt', baseUrl)}`,
    '',
    '## Courses',
    '',
  ];

  for (const course of enCourses) {
    const stats = courseStats(course);
    const level = COURSE_EDUCATIONAL_LEVEL[course.id];
    const mdUrl = absoluteUrl(llmsDocPath(DEFAULT_LOCALE, course.id), baseUrl);
    const htmlUrl = absoluteUrl(course.href, baseUrl);
    const catalogUrl = absoluteUrl(course.catalogHref, baseUrl);
    lines.push(
      `- [${course.title} (Markdown)](${mdUrl}): ${level} · ${stats.required.length} required chapters (${stats.requiredCount} lessons) + ${stats.electiveCount} electives. ${course.summary} ([Overview](${htmlUrl}) · [Catalog](${catalogUrl}))`,
    );
  }

  lines.push(
    '',
    '## Glossary',
    '',
    `- [${enGlossary.title} (Markdown)](${absoluteUrl(llmsDocPath(DEFAULT_LOCALE, 'glossary'), baseUrl)}): ${enGlossary.entries.length} Answer-First definitions covering ${glossaryTopics}. ([Web page](${absoluteUrl(localizedPath(DEFAULT_LOCALE, '/glossary'), baseUrl)}))`,
    '',
    '## Localized Documentation',
    '',
  );

  for (const locale of LOCALES) {
    const meta = LOCALE_META[locale];
    const indexMd = absoluteUrl(llmsDocPath(locale, 'index'), baseUrl);
    const glossaryMd = absoluteUrl(llmsDocPath(locale, 'glossary'), baseUrl);
    const courseLinks = sourceCourses
      .map((c) => `[${c.id}](${absoluteUrl(llmsDocPath(locale, c.id), baseUrl)})`)
      .join(', ');
    lines.push(
      `- [${meta.englishName} — ${meta.nativeName} (\`${locale}\`)](${indexMd}): Site overview & FAQ · [Glossary](${glossaryMd}) · Courses: ${courseLinks}`,
    );
  }

  lines.push(
    '',
    '## Optional',
    '',
    `- [Complete English Full-Text Corpus](${absoluteUrl('/llms-full.txt', baseUrl)}): Single-file bundle containing the overview, FAQ, glossary, and all ${counts.total} cleaned lessons across all ${counts.courses} courses.`,
    `- [Sitemap](${absoluteUrl('/sitemap.xml', baseUrl)}): Canonical multilingual URL index with hreflang alternates across all ${LOCALES.length} locales.`,
    `- [GitHub Repository](${GITHUB_REPO_URL}): Full source code, runtime sandbox, tests, and MIT license.`,
    '',
  );

  return lines.join('\n');
}

/** Generate `/llms/<locale>/index.md` — localized site overview, courses, glossary pointer, and FAQ. */
export async function buildLocaleIndexMarkdown(locale: Locale, baseUrl: string = getSiteUrl()): Promise<string> {
  const [messages, localizedCourses, glossary] = await Promise.all([
    getMessages(locale),
    getLocalizedCourses(locale),
    getLocalizedGlossary(locale),
  ]);
  const labels = LLMS_LABELS[locale];
  const meta = LOCALE_META[locale];
  const counts = totalLessonCounts();
  const homeUrl = absoluteUrl(localizedPath(locale, '/'), baseUrl);
  const localeList = LOCALES.join(', ');

  const lines: string[] = [
    `# ${messages.meta.homeTitle}`,
    '',
    `> ${messages.meta.homeDescription}`,
    '',
    `- ${labels.languageLabel}: ${meta.nativeName} (\`${locale}\`)`,
    `- ${labels.programmingLanguageLabel}: TypeScript`,
    `- ${labels.licenseLabel}: MIT (${MIT_LICENSE_URL})`,
    `- ${labels.repoLabel}: ${GITHUB_REPO_URL}`,
    `- Web: ${homeUrl}`,
    `- llms.txt: ${absoluteUrl('/llms.txt', baseUrl)}`,
    '',
    `## ${labels.keyFactsHeading}`,
    '',
    ...labels.runtimeFacts(LOCALES.length, localeList).map((fact) => `- ${fact}`),
    '',
    `## ${labels.coursesHeading} (${counts.courses})`,
    '',
  ];

  for (const course of localizedCourses) {
    const stats = courseStats(course);
    lines.push(
      `### ${course.title}`,
      '',
      course.summary,
      '',
      `- ${labels.levelLabel}: ${localizedLevel(locale, course.id)}`,
      `- ${labels.chaptersLessonsLabel(stats.required.length, stats.requiredCount, stats.electiveCount)}`,
      `- ${labels.coursePageLabel}: ${absoluteUrl(course.href, baseUrl)}`,
      `- ${labels.catalogPageLabel}: ${absoluteUrl(course.catalogHref, baseUrl)}`,
      `- ${labels.markdownDocLabel}: ${absoluteUrl(llmsDocPath(locale, course.id), baseUrl)}`,
      '',
    );
  }

  lines.push(
    `## ${labels.glossaryHeading}`,
    '',
    glossary.lead,
    '',
    `- Web: ${absoluteUrl(localizedPath(locale, '/glossary'), baseUrl)}`,
    `- Markdown: ${absoluteUrl(llmsDocPath(locale, 'glossary'), baseUrl)}`,
    '',
    `## ${labels.faqHeading}`,
    '',
  );

  for (const item of messages.site.home.faqItems) {
    lines.push(`### ${item.q}`, '', item.a, '');
  }

  lines.push(
    `## ${labels.markdownIndexHeading}`,
    '',
    `- [llms.txt](${absoluteUrl('/llms.txt', baseUrl)})`,
    `- [llms-full.txt](${absoluteUrl('/llms-full.txt', baseUrl)})`,
    `- [${glossary.title}](${absoluteUrl(llmsDocPath(locale, 'glossary'), baseUrl)})`,
    ...localizedCourses.map((c) => `- [${c.title}](${absoluteUrl(llmsDocPath(locale, c.id), baseUrl)})`),
    '',
  );

  return lines.join('\n');
}

function formatLessonMarkdown(
  lesson: Lesson,
  locale: Locale,
  courseId: CourseId,
  baseUrl: string,
): string {
  const labels = LLMS_LABELS[locale];
  const lessonUrl = absoluteUrl(lessonHref(courseId, lesson.id, locale), baseUrl);
  const lines: string[] = [
    `#### ${lesson.num} ${lesson.title}`,
    '',
    `- URL: ${lessonUrl}`,
    `- ${labels.goalLabel}: ${cleanPlainText(lesson.goal)}`,
  ];

  if (lesson.modelTip) {
    const preferText = lesson.modelTip.prefer === 'real' ? labels.modelPreferReal : labels.modelPreferMock;
    lines.push(`- ${labels.modelTipLabel}: ${preferText} — ${cleanPlainText(lesson.modelTip.why)}`);
  }

  lines.push('');

  for (const paragraph of lesson.body) {
    const clean = htmlFragmentToMarkdown(paragraph);
    if (clean) lines.push(clean, '');
  }

  if (lesson.task.length > 0) {
    lines.push(`**${labels.tasksLabel}**`, '');
    lesson.task.forEach((step, idx) => {
      lines.push(indentContinuation(`${idx + 1}. `, htmlFragmentToMarkdown(step)));
    });
    lines.push('');
  }

  if (lesson.api.length > 0) {
    lines.push(`**${labels.apiLabel}**`, '');
    for (const [sig, desc] of lesson.api) {
      lines.push(`- \`${normalizeApiSignature(sig, locale)}\`: ${cleanPlainText(desc)}`);
    }
    lines.push('');
  }

  if (lesson.predict) {
    const answerText = lesson.predict.options[lesson.predict.answer] ?? '';
    lines.push(
      `**${labels.predictLabel}**: ${cleanPlainText(lesson.predict.q)}`,
      '',
      ...lesson.predict.options.map((opt, idx) => `- (${String.fromCharCode(65 + idx)}) ${cleanPlainText(opt)}`),
      '',
      `- ${labels.answerLabel}: ${cleanPlainText(answerText)}`,
      `- ${labels.explanationLabel}: ${cleanPlainText(lesson.predict.reveal)}`,
      '',
    );
  }

  if (lesson.checks.length > 0) {
    lines.push(`**${labels.checksLabel}**`, '');
    for (const check of lesson.checks) {
      lines.push(`- ${cleanPlainText(check.label)}`);
    }
    lines.push('');
  }

  if (lesson.hints.length > 0) {
    lines.push(`**${labels.hintsLabel}**`, '');
    for (const hint of lesson.hints) {
      lines.push(indentContinuation('- ', htmlFragmentToMarkdown(hint)));
    }
    lines.push('');
  }

  // `mistakes` labels are authored in zh-CN only; include them in zh-CN to avoid CJK leaks in other locales.
  if (locale === 'zh-CN' && lesson.mistakes && lesson.mistakes.length > 0) {
    lines.push(`**${labels.mistakesLabel}**`, '');
    for (const mistake of lesson.mistakes) {
      lines.push(`- ${mistake.name}（${labels.failsCheckPrefix}：${mistake.fails}）`);
    }
    lines.push('');
  }

  const afterClean = cleanPlainText(lesson.after);
  if (afterClean) {
    lines.push(`- **${labels.takeawayLabel}**: ${afterClean}`);
  }
  const nextClean = cleanPlainText(lesson.tryNext);
  if (nextClean) {
    lines.push(`- **${labels.nextStepLabel}**: ${nextClean}`);
  }
  if (afterClean || nextClean) lines.push('');

  return lines.join('\n');
}

/** Generate `/llms/<locale>/<courseId>.md` — high-signal cleaned Markdown corpus for a single course. */
export async function buildCourseMarkdown(
  locale: Locale,
  courseId: CourseId,
  baseUrl: string = getSiteUrl(),
): Promise<string> {
  const course = await getLocalizedCourse(locale, courseId);
  const stats = courseStats(course);
  const labels = LLMS_LABELS[locale];
  const meta = LOCALE_META[locale];

  const lessonIds = courseData[courseId].order;
  const localizedLessonEntries = await Promise.all(
    lessonIds.map(async (id) => [id, await getLocalizedLesson(locale, courseId, id)] as const),
  );
  const lessonMap = new Map<string, Lesson>();
  for (const [id, lesson] of localizedLessonEntries) {
    if (lesson) lessonMap.set(id, lesson);
  }

  const lines: string[] = [
    `# ${course.title}`,
    '',
    `> ${course.summary}`,
    '',
    course.catalogIntro,
    '',
    `- ${labels.languageLabel}: ${meta.nativeName} (\`${locale}\`)`,
    `- ${labels.levelLabel}: ${localizedLevel(locale, courseId)}`,
    `- ${labels.programmingLanguageLabel}: TypeScript`,
    `- ${labels.chaptersLessonsLabel(stats.required.length, stats.requiredCount, stats.electiveCount)}`,
    `- ${labels.coursePageLabel}: ${absoluteUrl(course.href, baseUrl)}`,
    `- ${labels.catalogPageLabel}: ${absoluteUrl(course.catalogHref, baseUrl)}`,
    `- ${labels.repoLabel}: ${GITHUB_REPO_URL}`,
    `- ${labels.licenseLabel}: MIT (${MIT_LICENSE_URL})`,
    '',
    `## ${labels.syllabusHeading}`,
    '',
  ];

  for (const chapter of course.chapters) {
    const chTitle = chapter.n === 'E' ? labels.electivesTitle : chapter.title;
    lines.push(`- **${chapter.n}. ${chTitle}** — ${chapter.goal}`);
    for (const [num, title, id] of chapter.lessons) {
      if (id && lessonMap.has(id)) {
        lines.push(`  - [${num} ${title}](${absoluteUrl(lessonHref(courseId, id, locale), baseUrl)})`);
      } else {
        lines.push(`  - ${num} ${title}`);
      }
    }
  }

  lines.push('', `## ${labels.lessonsHeading}`, '');

  for (const chapter of course.chapters) {
    const chTitle = chapter.n === 'E' ? labels.electivesTitle : chapter.title;
    lines.push(`### ${chapter.n}. ${chTitle}`, '', `> ${chapter.goal}`, '');
    for (const [, , id] of chapter.lessons) {
      if (!id) continue;
      const lesson = lessonMap.get(id);
      if (!lesson) continue;
      lines.push(formatLessonMarkdown(lesson, locale, courseId, baseUrl));
    }
  }

  return lines.join('\n').replace(/\n{3,}/g, '\n\n').trimEnd() + '\n';
}

/** Generate `/llms/<locale>/glossary.md` — Answer-First multilingual AI Agent engineering glossary. */
export async function buildGlossaryMarkdown(locale: Locale, baseUrl: string = getSiteUrl()): Promise<string> {
  const glossary = await getLocalizedGlossary(locale);
  const labels = LLMS_LABELS[locale];
  const meta = LOCALE_META[locale];
  const webUrl = absoluteUrl(localizedPath(locale, '/glossary'), baseUrl);

  const lines: string[] = [
    `# ${glossary.title}`,
    '',
    `> ${glossary.lead}`,
    '',
    `- ${labels.languageLabel}: ${meta.nativeName} (\`${locale}\`)`,
    `- Web: ${webUrl}`,
    `- llms.txt: ${absoluteUrl('/llms.txt', baseUrl)}`,
    '',
  ];

  for (const category of glossary.categories) {
    lines.push(`## ${category.title}`, '', category.summary, '');
    for (const entry of category.entries) {
      const anchorUrl = `${webUrl}#${entry.id}`;
      lines.push(
        `### ${entry.term}`,
        '',
        entry.definition,
        '',
        `**${glossary.whyLabel}**: ${entry.engineeringNote}`,
        '',
        `- Anchor: ${anchorUrl}`,
        `- ${glossary.lessonsLabel}: ${entry.lessons
          .map((l) => `[${l.num} ${l.title}](${absoluteUrl(l.href, baseUrl)})`)
          .join(' · ')}`,
        '',
      );
    }
  }

  return lines.join('\n').replace(/\n{3,}/g, '\n\n').trimEnd() + '\n';
}

/**
 * Generate `/llms-full.txt` — complete default-locale (English) full-text corpus combining
 * the site overview, FAQ, glossary, and every registered course in full under one top-level H1.
 */
export async function buildLlmsFullTxt(baseUrl: string = getSiteUrl()): Promise<string> {
  const [indexMd, glossaryMd, ...courseDocs] = await Promise.all([
    buildLocaleIndexMarkdown(DEFAULT_LOCALE, baseUrl),
    buildGlossaryMarkdown(DEFAULT_LOCALE, baseUrl),
    ...sourceCourses.map((course) => buildCourseMarkdown(DEFAULT_LOCALE, course.id, baseUrl)),
  ]);

  const sections = [indexMd, glossaryMd, ...courseDocs].map((doc) => demoteHeadings(doc.trimEnd(), 1));
  return `# ${SITE_NAME} — Full Documentation Corpus\n\n` + sections.join('\n\n---\n\n') + '\n';
}

/** Resolve a `/llms/[locale]/[doc]` request into Markdown content (returns null for unknown docs). */
export async function buildLlmsDocument(
  locale: Locale,
  docSlug: string,
  baseUrl: string = getSiteUrl(),
): Promise<string | null> {
  if (!docSlug.endsWith('.md')) return null;
  const stem = docSlug.slice(0, -3);
  if (stem === 'index') return buildLocaleIndexMarkdown(locale, baseUrl);
  if (stem === 'glossary') return buildGlossaryMarkdown(locale, baseUrl);
  if (isCourseId(stem)) return buildCourseMarkdown(locale, stem, baseUrl);
  return null;
}
