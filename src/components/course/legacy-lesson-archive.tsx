import { ArchiveBridgeBanner } from './archive-bridge-banner';
import { CodeSnippet } from './code-snippet';
import type { ReactNode } from 'react';
import type { Lesson } from '@/lib/course/types';
import type { DemoSource } from '@/lib/agent-demo/sources';
import { CourseLink } from './course-link';
import { LegacyDraftArchive } from './legacy-draft-archive';

export function LegacyLessonArchive({ lesson, locations, demoSources, footer }: { lesson: Lesson; locations?: ReactNode; demoSources?: DemoSource[]; footer?: ReactNode }) {
  const exercise = lesson.exercise;
  return <article className="lesson-article course-document space-y-6" aria-label="旧版课时只读归档">
    <ArchiveBridgeBanner lessonId={lesson.id} />
    <header><p className="eyebrow">旧版只读归档 · {lesson.status === 'published' ? '原已发布课时' : '原规划课时，正文未发布'}</p><h1>{lesson.id} {lesson.title}</h1><p>这里保留旧版内容和个人草稿，不再运行或编辑旧练习。正文中的操作说明是历史记录。</p><CourseLink href="/curriculum">返回新版 108 课目录</CourseLink></header>
    {locations && <section aria-label="对应的新知识位置"><h2>对应的新知识位置</h2>{locations}</section>}
    <LegacyDraftArchive key={lesson.id} lesson={lesson} />
    <section><h2>原课时目标</h2><p>{lesson.objective}</p><p>原前置知识：{lesson.prerequisites.join('、') || '无'}</p></section>
    {lesson.sections.map(section => <section key={section.title}><h2>{section.title}</h2>{section.paragraphs.map((paragraph, index) => <p key={index}>{paragraph.split(/(\*\*[^*]+\*\*)/g).map((part, partIndex) => part.startsWith('**') && part.endsWith('**') ? <strong key={partIndex}>{part.slice(2, -2)}</strong> : part)}</p>)}{section.code && <pre tabIndex={0}><CodeSnippet code={section.code} /></pre>}</section>)}
    {!lesson.sections.length && <p>这课在旧版仅有规划，没有发布正文或可运行练习。</p>}
    {exercise && <section className="space-y-3" aria-label="旧版练习资料"><h2>旧版练习资料</h2>
      <details><summary>练习起点</summary><pre tabIndex={0}><CodeSnippet code={exercise.starter} /></pre></details>
      <details><summary>参考实现</summary><pre tabIndex={0}><CodeSnippet code={exercise.reference} /></pre></details>
      <details><summary>故障示例</summary><pre tabIndex={0}><CodeSnippet code={exercise.failureCode} /></pre></details>
      <details><summary>练习提示</summary><ol>{exercise.hints.map((hint, index) => <li key={index}>{hint}</li>)}</ol></details>
      {exercise.data !== undefined && <details><summary>{exercise.dataLabel ?? '原课时数据'}</summary><pre tabIndex={0}>{JSON.stringify(exercise.data, null, 2)}</pre></details>}
      <details><summary>原验收规则 v{exercise.checksVersion}</summary><pre tabIndex={0}>{JSON.stringify(exercise.checks, null, 2)}</pre></details>
      <details><summary>参考示例结果（未执行）</summary><pre tabIndex={0}>{exercise.sampleOutput}</pre></details>
    </section>}
    {demoSources && <section aria-label="旧版演示源码"><h2>旧版演示源码</h2><p>这套旧演示不再代表新版最终工程，保留源码供回看。</p>{demoSources.map(source => <details key={source.id}><summary>{source.title} · {source.path}</summary><pre tabIndex={0}><CodeSnippet code={source.code} /></pre></details>)}</section>}
    {footer}
  </article>;
}
