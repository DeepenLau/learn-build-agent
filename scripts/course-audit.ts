import type { Chapter } from '../src/lib/course/catalog';
import type { Lesson } from '../src/lib/course/types';

export function inspectCourse(chapters: Chapter[], published: Record<string, Lesson>, outline: string) {
  const issues: { id: string; message: string }[] = [];
  const report = (id: string, message: string) => issues.push({ id, message });
  const entries = chapters.flatMap(chapter => chapter.lessons);
  const ids = new Set(entries.map(entry => entry.id));
  const approved = [...outline.matchAll(/^- (\d+\.\d+) (.+)$/gm)].map(match => ({ id: match[1], title: match[2].replace(/（选做）|（选修）/g, '') }));
  if (chapters.length !== 17 || entries.length !== 208 || ids.size !== 208) report('catalog', '目录应为 17 章、208 个唯一课时');
  if (JSON.stringify(entries.map(({ id, title }) => ({ id, title }))) !== JSON.stringify(approved)) report('catalog', '目录标识、标题或顺序与已确认目录不同');
  if (Object.keys(published).length !== 64) report('catalog', '首版必须有 64 个完整课时');
  for (const [index, expected] of [13, 12, 13, 12, 14].entries()) {
    if (Object.values(published).filter(lesson => lesson.chapterId === String(index)).length !== expected) report(String(index), `本章应有 ${expected} 个完整课时`);
  }
  for (const entry of entries) {
    if (!entry.objective.trim()) report(entry.id, '缺少学习目标');
    if (entry.status !== (Number(entry.chapterId) < 5 ? 'published' : 'coming-soon')) report(entry.id, '发布状态不符合首版范围');
  }
  for (const [key, lesson] of Object.entries(published)) {
    const entry = entries.find(entry => entry.id === key);
    if (!entry || lesson.id !== key || lesson.chapterId !== entry.chapterId || lesson.order !== entry.order || lesson.title !== entry.title) report(key, '完整课时与目录引用不一致');
    if (!lesson.version.trim()) report(key, '缺少课时版本');
    if (!lesson.prerequisites.length || !Number.isFinite(lesson.minutes) || lesson.minutes <= 0 || !lesson.sections.length || lesson.sections.some(section => !section.title.trim() || !section.paragraphs.length || section.paragraphs.some(text => !text.trim()))) report(key, '课时正文、前置知识或预计用时不完整');
    const exercise = lesson.exercise;
    if (!exercise) { report(key, '缺少配套练习'); continue; }
    if (!exercise.version.trim() || !exercise.checksVersion.trim()) report(key, '缺少练习或规则版本');
    if (![exercise.starter, exercise.reference, exercise.failureCode, exercise.sampleOutput, exercise.declarations].every(text => text?.trim()) || !exercise.hints.length || !exercise.checks.length) report(key, '起点、参考、故障样例、类型、提示、输出或检查规则不完整');
    if (new Set(exercise.checks.map(check => check.id)).size !== exercise.checks.length || exercise.checks.some(check => !check.id.trim() || !check.label.trim())) report(key, '检查标识必须唯一且具名');
    if (Object.values(exercise.budget).some(value => !Number.isFinite(value) || value <= 0)) report(key, '预算必须为有限正数');
    const prose = [lesson.objective, ...lesson.prerequisites, ...lesson.sections.flatMap(section => section.paragraphs), ...exercise.hints].join('\n');
    for (const match of prose.matchAll(/\/lessons\/(\d+\.\d+)/g)) if (!ids.has(match[1])) report(key, `课时引用不存在：${match[1]}`);
    for (const match of prose.matchAll(/https?:\/\/[^\s，。；）]+/g)) {
      try { new URL(match[0]); } catch { report(key, `外部引用格式无效：${match[0]}`); }
    }
  }
  return issues;
}
