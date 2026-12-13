import { translateCodeComments } from '@/i18n/code-comments';
import { translateCodeStrings, type CodeStringMaps } from '@/i18n/code-strings';
import type { Messages } from '@/i18n/dictionaries';
import { formatMessage } from '@/i18n/format';
import type { LessonNavItem, ProvidedOverlay } from '@/i18n/types';
import { courseData } from './catalog';
import { referenceOf } from './practice';
import { codingProvided } from './coding/provided';
import { harnessProvided } from './harness/provided';
import type { CourseId, Lesson } from './types';

export type ProvidedExtra = { option: string; from: string; desc: string; type?: string; patches: CodePatch[] };

/**
 * 一个已提供名字的来历。code：前面某一课写过，按课时顺序列出各版，from 是课时 id，
 * decl 是那一课参考实现里要截取的声明（不写就和已提供的名字相同；它用到的顶层常量一起列上）。sim：课程模拟的，学员不用写，desc 是课时没写说明时的默认说明。
 */
export type ProvidedSource =
  | {
      kind: 'code';
      versions: { from: string; decl?: string | string[] }[];
      note?: string;
      /**
       * 已提供的版本比学员写的多出来的可选参数，from 是第一次用到它的课时，到了那一课才在卡片里出现。
       * type 是加进 options 类型里的一行（不是 options 里的参数就不写），patches 是代码里要改的地方，按顺序改。
       */
      extras?: ProvidedExtra[];
      /** 已提供的版本比学员写的多出来的字段，from 是第一次用到它们的课时，到了那一课才在卡片里列出字段和取值。 */
      fields?: { from: string; desc: string; values: Record<string, string | string[]> };
    }
  /** code：课程模拟的东西也可以给一段简化版实现，卡片里照常显示，学员看得到它大概怎么做的。 */
  | { kind: 'sim'; desc: string; code?: string; extras?: ProvidedExtra[] };

/**
 * 卡片代码里的一处改动，按行匹配。before / after / replace：在匹配的行前面、后面插入 lines，或者用 lines 换掉它，
 * lines 不带缩进，沿用匹配那一行的缩进；comment 写在插入的几行上面，前面自动加 "某课 起："。
 * sub：把匹配行里的 from 换成 to。every：每个匹配的行都改，默认只改第一处。
 */
export type CodePatch =
  | { line: RegExp; put: 'before' | 'after' | 'replace'; lines: string[]; comment?: string; every?: boolean }
  | { line: RegExp; put: 'sub'; from: RegExp; to: string; every?: boolean };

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

/** 把多出来的字段写成对象字面量里缩进两格的几行，上面带一行注释；数组超过一项就一项一行。 */
function fieldLines(values: Record<string, string | string[]>, comment: string): string[] {
  const body = Object.entries(values).flatMap(([key, value]) => {
    if (!Array.isArray(value)) return [`${key}: ${JSON.stringify(value)},`];
    if (value.length <= 1) return [`${key}: [${value.map((v) => JSON.stringify(v)).join(', ')}],`];
    return [`${key}: [`, ...value.map((v) => `  ${JSON.stringify(v)},`), '],'];
  });
  return [`// ${comment}`, ...body].map((line) => '  ' + line);
}

/** 把字段插进工具对象：放在 parameters 前面，和运行时工具的字段顺序一致；找不到 parameters 就放在收尾的 }; 前面。 */
function insertFields(code: string, lines: string[]): string {
  const all = code.split('\n');
  let at = all.findIndex((line) => /^  parameters:/.test(line));
  if (at < 0) at = all.findIndex((line) => /^};?\s*$/.test(line));
  if (at < 0) return code;
  return [...all.slice(0, at), ...lines, ...all.slice(at)].join('\n');
}

/**
 * 把多出来的可选参数改进卡片代码：options 类型里的加在类型收尾的 }) { 前面，再按顺序做每一处改动。
 * 有一处找不到对应的行就返回 undefined，卡片退回只显示原来的代码。
 */
function insertExtras(
  code: string,
  extras: { option: string; type?: string; patches: CodePatch[]; num: string }[],
  unused: Set<string>,
  fmt?: { sinceFormat: string; unusedTag: string; comments?: Record<string, string> | null; strings?: CodeStringMaps | null },
): string | undefined {
  let lines = code.split('\n');
  const sinceText = (num: string) => (fmt ? formatMessage(fmt.sinceFormat, { num }) : `${num} 起`);
  const unusedLabel = fmt?.unusedTag ?? UNUSED;
  const types = extras.flatMap((x) => (x.type ? [`  ${x.type} // ${sinceText(x.num)}`] : []));
  if (types.length) {
    const typeEnd = lines.findIndex((line) => /^\}\) \{$/.test(line));
    if (typeEnd < 0) return undefined;
    lines = [...lines.slice(0, typeEnd), ...types, ...lines.slice(typeEnd)];
  }
  for (const extra of extras) {
    for (const patch of extra.patches) {
      let hit = false;
      lines = lines.flatMap((line) => {
        if ((hit && !patch.every) || !patch.line.test(line)) return [line];
        hit = true;
        if (patch.put === 'sub') return [line.replace(patch.from, patch.to)];
        const indent = line.match(/^\s*/)![0];
        const baseSince = sinceText(extra.num);
        const since = unused.has(extra.option) ? `${baseSince} (${unusedLabel})` : baseSince;
        const commentText = patch.comment ? (fmt?.comments?.[patch.comment] ?? patch.comment) : undefined;
        const sep = fmt ? ': ' : '：';
        const patchLines = fmt?.strings ? patch.lines.map((l) => translateCodeStrings(l, fmt.strings)) : patch.lines;
        const added = [...(commentText ? [`// ${fmt ? since : unused.has(extra.option) ? `${extra.num} 起（${UNUSED}）` : `${extra.num} 起`}${sep}${commentText}`] : []), ...patchLines].map((l) => indent + l);
        return patch.put === 'before' ? [...added, line] : patch.put === 'after' ? [line, ...added] : added;
      });
      if (!hit) return undefined;
    }
  }
  return lines.join('\n');
}

const UNUSED = '本课没用到';

/**
 * 卡片代码里 options 类型声明的可选参数（形如 `  name?: 类型;`），带默认值的（比如 maxSteps = 20）不算：
 * 那是循环自己的上限，每课都在起作用。没有 options 类型的函数返回空数组。
 */
export function optionalParams(code: string): string[] {
  const lines = code.split('\n');
  const start = lines.findIndex((line) => /\(options: \{$/.test(line));
  const end = lines.findIndex((line, i) => i > start && /^\}\) \{$/.test(line));
  if (start < 0 || end < 0) return [];
  const defaults = lines.find((line) => /\}\s*=\s*options;/.test(line)) ?? '';
  return lines.slice(start + 1, end)
    .map((line) => line.match(/^  (\w+)\?:/)?.[1])
    .filter((name): name is string => !!name && !new RegExp(`\\b${name}\\s*=`).test(defaults));
}

/** 在 options 类型里给这一课没传的可选参数标上「本课没用到」，接在原来的注释后面。 */
function markUnused(code: string, unused: Set<string>, unusedTag = UNUSED, sep = '，'): string {
  if (!unused.size) return code;
  let inType = false;
  return code.split('\n').map((line) => {
    if (/\(options: \{$/.test(line)) { inType = true; return line; }
    if (/^\}\) \{$/.test(line)) { inType = false; return line; }
    const name = inType ? line.match(/^  (\w+)\?:/)?.[1] : undefined;
    if (!name || !unused.has(name)) return line;
    return / \/\/ /.test(line) ? `${line}${sep}${unusedTag}` : `${line} // ${unusedTag}`;
  }).join('\n');
}

const SOURCES: Partial<Record<CourseId, Record<string, ProvidedSource>>> = {
  'coding-agent': codingProvided,
  'agent-harness': harnessProvided,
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
export function providedPreviews(
  lesson: Lesson,
  opts?: {
    navItems?: Record<string, LessonNavItem>;
    overlay?: ProvidedOverlay | null;
    messages?: Messages['provided'];
    codeComments?: Record<string, string> | null;
    codeStrings?: CodeStringMaps | null;
  },
): ProvidedPreview[] {
  const sources = SOURCES[lesson.course];
  if (!sources) return [];
  const course = courseData[lesson.course];
  const at = course.order.indexOf(lesson.id);
  const msg = opts?.messages;
  const ov = opts?.overlay;
  const codeComments = opts?.codeComments;
  const codeStrings = opts?.codeStrings;
  const localizeCode = (src: string) => translateCodeStrings(translateCodeComments(src, codeComments), codeStrings);
  const unusedTag = msg?.unusedTag ?? UNUSED;
  const sinceFormat = ov?.sinceFormat ?? '{num} 起';
  const extrasFmt = ov || codeComments || codeStrings ? { sinceFormat, unusedTag, comments: codeComments, strings: codeStrings } : undefined;
  return lesson.provides.flatMap((name): ProvidedPreview[] => {
    const source = sources[name];
    if (!source) return [];
    const word = new RegExp(`(^|[^\\w$])${escapeRe(name)}(?![\\w$])`);
    const desc = lesson.api.find(([api]) => word.test(api))?.[1];
    if (source.kind === 'sim') {
      const simDesc = desc ?? ov?.sim?.[name] ?? source.desc;
      if (!source.code) return [{ name, desc: simDesc }];
      const code = localizeCode(source.code);
      const extras = (source.extras ?? []).filter((x) => course.order.indexOf(x.from) <= at);
      const reference = referenceOf(lesson);
      const params = [...new Set([...optionalParams(code), ...extras.map((x) => x.option)])];
      const used = params.filter((p) => new RegExp(`\\b${escapeRe(p)}\\b`).test(reference));
      const unused = new Set(params.filter((p) => !used.includes(p)));
      const inserted = extras.length
        ? insertExtras(code, extras.map((x) => ({ ...x, num: course.lessons[x.from]?.num ?? '' })), unused, extrasFmt)
        : code;
      const withExtras = inserted ? markUnused(inserted, unused, unusedTag, ov ? ', ' : '，') : inserted;
      const extraList = extras.map((x) => `${x.option} (${course.lessons[x.from]?.num ?? ''}: ${ov?.extras?.[`${name}.${x.option}`] ?? x.desc})`).join('; ');
      const extraNote = extras.length && !withExtras
        ? (msg
          ? formatMessage(msg.extraNoteFallback, { list: extraList })
          : `已提供的版本还多几个可选参数，没传就跳过：${extras.map((x) => `${x.option}（${course.lessons[x.from]?.num ?? ''}，${x.desc}）`).join('；')}。`)
        : undefined;
      const usageNote = withExtras && unused.size
        ? (msg
          ? (used.length
            ? formatMessage(msg.usageNoteWithUsed, { used: used.join(', '), unused: [...unused].join(', '), unusedTag })
            : formatMessage(msg.usageNoteOnlyUnused, { unused: [...unused].join(', '), unusedTag }))
          : `${used.length ? `这一课只传了 ${used.join('、')}；` : ''}${[...unused].join('、')} 没传，循环里对应的代码会跳过，注释里标了「${UNUSED}」。`)
        : undefined;
      const note = [extraNote, usageNote].filter(Boolean).join(' ') || undefined;
      return [{ name, desc: simDesc, note, code: withExtras ?? code }];
    }
    // 取这一课之前最近的一版；万一来源课时排在后面，就用第一版
    const earlier = source.versions.filter((v) => course.order.indexOf(v.from) < at);
    const version = earlier[earlier.length - 1] ?? source.versions[0];
    const from = course.lessons[version.from];
    const fromTitle = (from && opts?.navItems?.[from.id]?.title) ?? from?.title;
    const decls = [version.decl ?? name].flat();
    const parts = from ? decls.map((decl) => extractDeclaration(referenceOf(from), decl)) : [];
    const rawCode = parts.length && parts.every(Boolean) ? parts.join('\n\n') : undefined;
    const code = rawCode ? localizeCode(rawCode) : undefined;
    const extras = (source.extras ?? []).filter((x) => course.order.indexOf(x.from) <= at);
    // 这一课的参考实现里没出现的可选参数，卡片里标成「本课没用到」
    const reference = referenceOf(lesson);
    const params = [...new Set([...(code ? optionalParams(code) : []), ...extras.map((x) => x.option)])];
    const used = params.filter((p) => new RegExp(`\\b${escapeRe(p)}\\b`).test(reference));
    const unused = new Set(params.filter((p) => !used.includes(p)));
    const inserted = code && extras.length ? insertExtras(code, extras.map((x) => ({ ...x, num: course.lessons[x.from]?.num ?? '' })), unused, extrasFmt) : code;
    const withExtras = inserted ? markUnused(inserted, unused, unusedTag, ov ? ', ' : '，') : inserted;
    const extraList = extras.map((x) => `${x.option} (${course.lessons[x.from]?.num ?? ''}: ${ov?.extras?.[`${name}.${x.option}`] ?? x.desc})`).join('; ');
    const extraNote = !extras.length ? undefined
      : withExtras && from
        ? (msg
          ? formatMessage(extras.length === 1 ? msg.extraNoteOne : msg.extraNoteMany, { num: from.num, list: extraList })
          : `已提供的版本比 ${from.num} 写的多了${extras.length === 1 ? '一个' : '几个'}可选参数，代码里用注释标出来了，没传就跳过：${extras.map((x) => `${x.option}（${course.lessons[x.from]?.num ?? ''}，${x.desc}）`).join('；')}。`)
        : (msg
          ? formatMessage(msg.extraNoteFallback, { list: extraList })
          : `已提供的版本还多几个可选参数，没传就跳过：${extras.map((x) => `${x.option}（${course.lessons[x.from]?.num ?? ''}，${x.desc}）`).join('；')}。`);
    const fields = source.fields && course.order.indexOf(source.fields.from) <= at ? source.fields : undefined;
    const fieldsNote = fields && from && code
      ? (msg
        ? formatMessage(msg.fieldsNote, { num: from.num, fields: Object.keys(fields.values).join(', ') })
        : `已提供的版本比 ${from.num} 写的多了 ${Object.keys(fields.values).join(' 和 ')}，代码里用注释标出来了。`)
      : undefined;
    const usageNote = withExtras && unused.size
      ? (msg
        ? (used.length
          ? formatMessage(msg.usageNoteWithUsed, { used: used.join(', '), unused: [...unused].join(', '), unusedTag })
          : formatMessage(msg.usageNoteOnlyUnused, { unused: [...unused].join(', '), unusedTag }))
        : `${used.length ? `这一课只传了 ${used.join('、')}；` : ''}${[...unused].join('、')} 没传，循环里对应的代码会跳过，注释里标了「${UNUSED}」。`)
      : undefined;
    const note = [source.note, extraNote, fieldsNote, usageNote].filter(Boolean).join(' ') || undefined;
    if (!from || !code) return [{ name, desc, note }];
    const base = withExtras ?? code;
    const fieldsDesc = ov?.fieldsDesc ?? fields?.desc ?? '';
    const fieldsNum = fields ? course.lessons[fields.from]?.num ?? '' : '';
    const fieldsPrefix = ov ? `${formatMessage(sinceFormat, { num: fieldsNum })}: ` : `${fieldsNum} 起：`;
    const localizedFields = fields
      ? Object.fromEntries(
          Object.entries(fields.values).map(([k, v]) => [
            k,
            Array.isArray(v)
              ? v.map((item) => codeStrings?.strings?.[item] ?? item)
              : codeStrings?.strings?.[v] ?? v,
          ]),
        )
      : undefined;
    const shown = localizedFields ? insertFields(base, fieldLines(localizedFields, `${fieldsPrefix}${fieldsDesc}`)) : base;
    return [{ name, code: shown, from: { id: from.id, num: from.num, title: fromTitle ?? from.title }, note, desc }];
  });
}
