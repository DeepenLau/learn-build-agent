'use client';

import { CourseLink as Link } from '@/components/course/course-link';
import { useState } from 'react';
import { ArrowRight, ChevronDown, Search, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { Chapter } from '@/lib/course/catalog';
import { LearningProgress, useLearningProgress } from './learning-progress';
import { searchChapters } from '@/lib/course/search';
import { ChapterProgression } from './chapter-progression';

export function CourseOverview({ chapters }: { chapters: Chapter[] }) {
  const { state: progress } = useLearningProgress();
  const [query, setQuery] = useState('');
  const all = chapters.flatMap(chapter => chapter.lessons);
  const published = all.filter(lesson => lesson.status === 'published');
  const previous = published.find(lesson => lesson.id === progress.lastLessonId);
  const start = previous ?? published[0];
  const needle = query.trim().toLocaleLowerCase();
  const filtered = searchChapters(chapters, query);
  return <section className="course-overview">
    <div className="overview-heading"><div><h1>一步一步，构建你的 Agent。</h1><p>从第一次模型调用，逐步做出能查询、分析并交付报告的业务助理。<br />已掌握 TypeScript，就从这里开始。每节约 10 分钟，边学边写，在网页里验证。</p></div><dl className="course-stats"><div><dt>17</dt><dd>个章节</dd></div><div><dt>208</dt><dd>个课时</dd></div><div><dt>{published.length}</dt><dd>节已上线</dd></div></dl></div>
    <p><Link href="/project" className="primary-link">体验多文件工程起点 <ArrowRight size={16} /></Link></p>
    <LearningProgress chapters={chapters} />
    {start && <div className="course-start"><div><p>从可独立开始的练习起点出发</p><strong>{start.id} {start.title}</strong></div><Link href={`/lessons/${start.id}`} className="primary-link">{previous ? '继续学习' : '开始学习'} <ArrowRight size={16} /></Link></div>}
    <div className="overview-section-heading"><h2>完整学习路径</h2><label className="catalog-search"><Search size={15} /><input aria-label="搜索完整课程" placeholder="查找章节、课时或课号" value={query} onChange={event => setQuery(event.target.value)} />{query && <Button variant="ghost" size="icon-sm" aria-label="清空课程搜索" onClick={() => setQuery('')}><X size={14} /></Button>}</label></div>
    <p className="catalog-explanation">基础篇计划 64 节，目前上线 {published.filter(lesson => Number(lesson.chapterId) <= 4).length} 节。第 5～16 章是后续规划，可预览章节能力与课时目标；发布状态与个人完成标记分别记录。约 10 分钟是待试学校准的学习目标。</p>
    {needle && <p role="status" className="search-count">找到 {filtered.reduce((sum, chapter) => sum + chapter.lessons.length, 0)} 个课时</p>}
    {!filtered.length && <div className="overview-empty" role="status"><Search size={24} /><h3>没有匹配的课时</h3><p>试试「工具」「上下文」或课号「1.7」。</p><Button variant="outline" onClick={() => setQuery('')}>清空搜索</Button></div>}
    {filtered.map(chapter => <details key={`${chapter.id}-${!!needle}`} open={!!needle || chapter.id === '0'} className="overview-chapter"><summary><span className="chapter-number">{chapter.id.padStart(2, '0')}</span><span className="chapter-title"><strong>{chapter.title}</strong><small>{Number(chapter.id) <= 4 ? '基础篇 · 网页内学习与实践' : '进阶篇 · 内容分批上线'}</small></span><span className="chapter-count">{chapter.lessons.length} 节课时</span><span className="chapter-publication">{chapter.lessons.some(lesson => lesson.status === 'published') ? `${chapter.lessons.filter(lesson => lesson.status === 'published').length} 节已上线` : '待上线'}</span><ChevronDown size={16} /></summary><ChapterProgression progression={chapter.progression} /><ul>{chapter.lessons.map(lesson => <li key={lesson.id}><Link href={`/lessons/${lesson.id}`}><span className="lesson-number">{lesson.id}</span><span>{lesson.title}{lesson.optional && <small className="optional-label">{lesson.optionalLabel}</small>}<small className={lesson.status === 'published' ? 'published-label' : ''}>{lesson.status === 'published' ? '已上线' : '待上线'}</small>{progress.completed.includes(lesson.id) && <small className="completed-label">已手动完成</small>}</span><ArrowRight size={14} /></Link></li>)}</ul></details>)}
  </section>;
}
