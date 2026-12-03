'use client';

import { Button } from '@/components/ui/button';
import { CourseLink } from './course-link';
import {
  collectLessonCodeAnchors,
  getSnapshotProject,
  isConversationalLesson,
  referenceCode,
  resolveCodeAnchor,
  type ProjectLesson,
  type SnapshotTarget,
} from '@/lib/project-course/guide';
import type { CheckReport, CheckRow } from '@/lib/execution/check';
import { projectStageTitle } from '@/lib/project-course/stages';
import { ProjectCheckResults } from './project-check-results';
import { CodeSnippet } from './code-snippet';

const snapshotLabel: Record<SnapshotTarget, string> = {
  starter: '起点',
  intermediate: '初版',
  reference: '参考',
};

export function ProjectGuide({ lesson, onLocate, onCheck, onReference, checks, checking, disabled, stale, onCheckLocate }: { lesson: ProjectLesson; onLocate: (file: string, snippet: string) => void; onCheck: () => void; onReference: () => void; checks: CheckReport | null; checking: boolean; disabled: boolean; stale: boolean; onCheckLocate: (row: CheckRow) => void }) {
  if (isConversationalLesson(lesson)) {
    const { conversation } = lesson;
    const seen = new Set<string>();
    const anchors = collectLessonCodeAnchors(conversation).flatMap(raw => {
      const resolved = resolveCodeAnchor(lesson, raw);
      if (!resolved.ok) return [];
      const key = `${resolved.target}:${resolved.file}:${resolved.startLine}:${resolved.endLine}`;
      if (seen.has(key)) return [];
      seen.add(key);
      return [resolved];
    });
    const prompts = conversation.mode === 'single-round'
      ? [{ label: '参考开发提示词', text: conversation.referencePrompt, turn: conversation.assistant }]
      : conversation.mode === 'two-round'
        ? [
            { label: '第一轮基础提示词', text: conversation.round1.partialPrompt, turn: conversation.round1.intermediateAssistant },
            { label: '第二轮加固提示词', text: conversation.round2.referencePrompt, turn: conversation.round2.finalAssistant },
          ]
        : conversation.rounds.map((round, index) => ({ label: `诊断第 ${index + 1} 轮`, text: round.referencePrompt, turn: round.assistant }));

    return <>
      <p className="eyebrow">{lesson.stage} · {projectStageTitle(lesson.stage)}</p>
      <h1>{lesson.title}{lesson.optional && <span className="optional-label">选做</span>}</h1>
      {lesson.id === 'first-model-request' && <p><CourseLink href="/experience">目标预览：最终业务助理</CourseLink>。</p>}
      <p className="prerequisite">前置：{lesson.prerequisites.join('；')}</p>
      <section><p>{conversation.intro.summary}</p></section>
      <section><strong>脚手架与改动范围</strong><p>{conversation.intro.scaffoldNotice.text}</p></section>
      <section><strong>先运行并观察</strong><p>{conversation.intro.observe.prompt}</p><p className="text-sm text-muted-foreground">预期现象：{conversation.intro.observe.expectedPhenomenon}</p></section>
      {conversation.intro.notes?.map((note, index) => (
        <details key={index}><summary>{note.title}</summary><p>{note.body}</p></details>
      ))}
      {prompts.map((item, index) => (
        <section key={index}>
          <strong>{item.label}</strong>
          <p>{item.text}</p>
          <p className="text-sm text-muted-foreground">{item.turn.intentSummary}</p>
          <ul className="list-disc pl-5 text-sm">
            {item.turn.callouts.map((callout, cIndex) => (
              <li key={cIndex}>{callout.text}{callout.simulationNote ? `（${callout.simulationNote}）` : ''}</li>
            ))}
          </ul>
        </section>
      ))}
      {anchors.map((resolved, index) => {
        const lines = resolved.endLine - resolved.startLine + 1;
        const fullSource = getSnapshotProject(lesson, resolved.target)?.files[resolved.file] ?? '';
        const control = (
          <button
            type="button"
            className="block w-full rounded border bg-muted p-3 text-left text-sm focus-visible:outline-2 focus-visible:outline-ring"
            onClick={() => onLocate(resolved.file, resolved.code)}
            aria-label={`定位代码片段 ${resolved.file} 第 ${resolved.startLine} 行`}
          >
            <CodeSnippet code={resolved.code} />
          </button>
        );
        return (
          <section key={index} id={`project-block-${index}`} className="project-guide-code">
            <p className="text-sm text-muted-foreground">{snapshotLabel[resolved.target]} · {resolved.file}:{resolved.startLine}–{resolved.endLine}</p>
            {lines > 24 ? <details><summary>展开本课片段 · {lines} 行</summary>{control}</details> : control}
            <details><summary>完整文件：{resolved.file}</summary><pre><CodeSnippet code={fullSource} /></pre></details>
          </section>
        );
      })}
      <section id="project-checks">
        <h2>核对当前工程</h2>
        <p>验收套件固定使用确定性模拟场景，不消耗真实模型额度。</p>
        <div className="flex flex-wrap gap-2">
          <Button disabled={disabled} onClick={onCheck}>{checking ? '检查中…' : '检查本课行为'}</Button>
          <Button variant="outline" disabled={disabled} onClick={onReference}>运行参考版本</Button>
        </div>
        {checks && <ProjectCheckResults report={checks} stale={stale} onLocate={onCheckLocate} />}
      </section>
    </>;
  }

  return <>
    <p className="eyebrow">{lesson.stage} · {projectStageTitle(lesson.stage)} · 约 10 分钟，待试学校准</p>
    <h1>{lesson.title}{lesson.optional && <span className="optional-label">选做</span>}</h1>
    {lesson.id === 'first-model-request' && <p><CourseLink href="/experience">目标预览：最终业务助理</CourseLink>。先用最终参考工程查询并生成报告，再回到本课编写最小请求。体验区单独保存记录，不会替换你的个人源码。</p>}
    <p className="prerequisite">前置：{lesson.prerequisites.join('；')}</p>
    {lesson.blocks.map((block, index) => {
      if (block.kind === 'code') {
        const snippet = referenceCode(lesson, block);
        const control=<button type="button" className="block w-full rounded border bg-muted p-3 text-left text-sm focus-visible:outline-2 focus-visible:outline-ring" onClick={() => onLocate(block.file, snippet)} aria-label={`定位代码片段 ${block.file} 第 ${block.startLine} 行`}><CodeSnippet code={snippet} /></button>;
        const lines=block.endLine-block.startLine+1;
        return <section key={index} id={`project-block-${index}`} className="project-guide-code"><p className="text-sm text-muted-foreground">{block.version === 'starter' ? '起点' : '参考'} · {block.file}:{block.startLine}–{block.endLine}</p>
          {lines>24?<details><summary>展开本课片段 · {lines} 行</summary>{control}</details>:control}
          <details><summary>完整文件：{block.file}</summary><pre><CodeSnippet code={lesson[block.version].files[block.file]} /></pre></details>
        </section>;
      }
      if (block.kind === 'diff') return <details key={index}><summary>对照本课改动：{block.file}</summary><p>修改前 · {lesson.starter.version}</p><pre>{lesson.starter.files[block.file] === undefined ? '此文件尚未提供' : <CodeSnippet code={lesson.starter.files[block.file]} />}</pre><p>修改后 · {lesson.reference.version}</p><pre>{lesson.reference.files[block.file] === undefined ? '此版本已移除此文件' : <CodeSnippet code={lesson.reference.files[block.file]} />}</pre></details>;
      if (block.kind === 'details') return <details key={index}><summary>{block.title}</summary><p>{block.text}</p></details>;
      if (block.kind === 'check') return <section key={index} id="project-checks"><h2>核对当前工程</h2><p>检查始终使用模拟场景，不使用真实模型配置。每项核对当前工程的实际运行；全部通过且代码未变时保存工程检查点，阅读标记仍由你自己决定。</p><div className="flex flex-wrap gap-2"><Button disabled={disabled} onClick={onCheck}>{checking ? '检查中…' : '检查本课行为'}</Button><Button variant="outline" disabled={disabled} onClick={onReference}>运行参考版本</Button></div>{checks && <ProjectCheckResults report={checks} stale={stale} onLocate={onCheckLocate} />}</section>;
      return <section key={index}>{block.kind === 'observe' && <strong>先运行并观察</strong>}{block.kind === 'task' && <strong>本次修改</strong>}<p>{block.text}</p></section>;
    })}
  </>;
}
