import { courseData } from './catalog';
import { referenceOf } from './practice';
import { codingProvided } from './coding/provided';
import type { CourseId, Lesson } from './types';

/**
 * 一个已提供名字的来历。code：前面某一课写过，按课时顺序列出各版，from 是课时 id，
 * decl 是那一课参考实现里要截取的声明（不写就和已提供的名字相同；它用到的顶层常量一起列上）。sim：课程模拟的，学员不用写，desc 是课时没写说明时的默认说明。
 */
export type ProvidedSource =
  | {
      kind: 'code';
      versions: { from: string; decl?: string | string[] }[];
      note?: string;
      /** 已提供的版本比学员写的多出来的可选参数，from 是第一次用到它的课时，到了那一课才在卡片里提。 */
      extras?: { option: string; from: string; desc: string }[];
    }
  | { kind: 'sim'; desc: string };

/** 预览卡片要显示的内容。 */
export interface ProvidedPreview {
  name: string;
  /** 来源课时参考实现里的那一段代码；课程模拟的没有。 */
  code?: string;
  from?: { id: string; num: string; title: string };
  note?: string;
  /** 这一课「可以直接用的函数」里对它的说明。 */
  desc?: string;
}

const SOURCES: Partial<Record<CourseId, Record<string, ProvidedSource>>> = {
  'coding-agent': codingProvided,
};

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * 从参考实现里截出一个顶层声明：声明行连同紧挨在上面的注释，到第一个顶格的收尾括号为止。
 * 课时代码都经过 Prettier 格式化，顶层声明的结尾总是顶格的 } 或 };。
 */
export function extractDeclaration(source: string, name: string): string | undefined {
  const lines = source.split('\n');
  const head = new RegExp(`^(?:export\\s+)?(?:(?:async\\s+)?function\\s+|(?:const|let)\\s+)${escapeRe(name)}\\b`);
  const start = lines.findIndex((line) => head.test(line));
  if (start < 0) return undefined;
  let end = start;
  if (!/;\s*$/.test(lines[start])) {
    while (end < lines.length && !/^[}\]][)\];,]*\s*$/.test(lines[end])) end++;
    if (end >= lines.length) return undefined;
  }
  let first = start;
  while (first > 0 && /^\/\//.test(lines[first - 1]) && !/^\/\/ 已提供/.test(lines[first - 1])) first--;
  return lines.slice(first, end + 1).join('\n');
}

/** 这一课已提供的、能预览的名字，按 provides 的顺序。fs、path 这类 Node 模块不在表里，不显示。 */
export function providedPreviews(lesson: Lesson): ProvidedPreview[] {
  const sources = SOURCES[lesson.course];
  if (!sources) return [];
  const course = courseData[lesson.course];
  const at = course.order.indexOf(lesson.id);
  return lesson.provides.flatMap((name): ProvidedPreview[] => {
    const source = sources[name];
    if (!source) return [];
    const word = new RegExp(`(^|[^\\w$])${escapeRe(name)}(?![\\w$])`);
    const desc = lesson.api.find(([api]) => word.test(api))?.[1];
    if (source.kind === 'sim') return [{ name, desc: desc ?? source.desc }];
    // 取这一课之前最近的一版；万一来源课时排在后面，就用第一版
    const earlier = source.versions.filter((v) => course.order.indexOf(v.from) < at);
    const version = earlier[earlier.length - 1] ?? source.versions[0];
    const from = course.lessons[version.from];
    const decls = [version.decl ?? name].flat();
    const parts = from ? decls.map((decl) => extractDeclaration(referenceOf(from), decl)) : [];
    const code = parts.length && parts.every(Boolean) ? parts.join('\n\n') : undefined;
    const extras = (source.extras ?? []).filter((x) => course.order.indexOf(x.from) <= at);
    const extraNote = extras.length
      ? '已提供的版本还多几个可选参数，没传就跳过：' + extras.map((x) => `${x.option}（${course.lessons[x.from]?.num ?? ''}，${x.desc}）`).join('；') + '。'
      : undefined;
    const note = [source.note, extraNote].filter(Boolean).join(' ') || undefined;
    if (!from || !code) return [{ name, desc, note }];
    return [{ name, code, from: { id: from.id, num: from.num, title: from.title }, note, desc }];
  });
}
