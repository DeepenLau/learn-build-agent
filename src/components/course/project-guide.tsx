'use client';

import { Button } from '@/components/ui/button';
import { CourseLink } from './course-link';
import { referenceCode, type ProjectLesson } from '@/lib/project-course/guide';
import type { GuideCheck } from '@/lib/project-course/guide-checks';

export function ProjectGuide({ lesson, onLocate, onCheck, onReference, checks, checking, disabled, stale }: { lesson: ProjectLesson; onLocate: (file: string, snippet: string) => void; onCheck: () => void; onReference: () => void; checks: GuideCheck[] | null; checking: boolean; disabled: boolean; stale: boolean }) {
  return <>
    <p className="eyebrow">{lesson.stage} · 跑通最小助理 · 约 10 分钟，待试学校准</p>
    <h1>{lesson.title}{lesson.optional && <span className="optional-label">选做</span>}</h1>
    {lesson.id === 'first-model-request' && <p><CourseLink href="/lessons/0.1">目标预览：旧版预置示例</CourseLink>。可先体验查询与报告；这个示例用于了解目标，不是当前工程的运行结果。</p>}
    <p className="prerequisite">前置：{lesson.prerequisites.join('；')}</p>
    {lesson.blocks.map((block, index) => {
      if (block.kind === 'code') {
        const snippet = referenceCode(lesson, block);
        return <section key={index} className="project-guide-code"><p className="text-sm text-muted-foreground">{block.version === 'starter' ? '起点' : '参考'} · {block.file}:{block.startLine}–{block.endLine}</p>
          <button type="button" className="block w-full rounded border bg-muted p-3 text-left text-sm focus-visible:outline-2 focus-visible:outline-ring" onClick={() => onLocate(block.file, snippet)} aria-label={`定位代码片段 ${block.file} 第 ${block.startLine} 行`}><code className="block overflow-auto whitespace-pre">{snippet}</code></button>
          <details><summary>完整文件：{block.file}</summary><pre>{lesson[block.version].files[block.file]}</pre></details>
        </section>;
      }
      if (block.kind === 'diff') return <details key={index}><summary>对照本课改动：{block.file}</summary><p>修改前 · {lesson.starter.version}</p><pre>{lesson.starter.files[block.file] ?? '此文件尚未提供'}</pre><p>修改后 · {lesson.reference.version}</p><pre>{lesson.reference.files[block.file] ?? '此版本已移除此文件'}</pre></details>;
      if (block.kind === 'details') return <details key={index}><summary>{block.title}</summary><p>{block.text}</p></details>;
      if (block.kind === 'check') return <section key={index}><h2>核对当前工程</h2><p>检查会替换输入并核对实际请求与响应；不会比较源码写法，也不会替你记录课程完成。</p><div className="flex flex-wrap gap-2"><Button disabled={disabled} onClick={onCheck}>{checking ? '检查中…' : '检查本课行为'}</Button><Button variant="outline" disabled={disabled} onClick={onReference}>运行参考版本</Button></div>{checks && <><p role="status">{stale ? '代码已修改，检查结果已过期。' : checks.every(row => row.passed) ? '本次模拟行为检查通过。' : '检查未通过，请根据证据修改后再试。'}</p><ul>{checks.map((row, i) => <li key={i}><strong>{row.passed ? '通过' : '未通过'}：{row.label}</strong><p>{row.evidence}</p></li>)}</ul></>}</section>;
      return <section key={index}>{block.kind === 'observe' && <strong>先运行并观察</strong>}{block.kind === 'task' && <strong>本次修改</strong>}<p>{block.text}</p></section>;
    })}
  </>;
}
