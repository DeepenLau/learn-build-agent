'use client';

import { CourseLink as Link } from '@/components/course/course-link';
import { useEffect, useRef, useState } from 'react';
import { Search, X, ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { Chapter } from '@/lib/course/catalog';
import { LearningProgress, useLearningProgress } from './learning-progress';
import { searchChapters } from '@/lib/course/search';

export function CourseDirectory({ chapters, currentId, onNavigate }: { chapters: Chapter[]; currentId?: string; onNavigate?: () => void }) {
  const { state: progress } = useLearningProgress();
  const [query, setQuery] = useState('');
  const root = useRef<HTMLElement>(null);
  useEffect(() => {
    root.current?.querySelector('[aria-current="page"]')?.scrollIntoView({ block: 'nearest' });
  }, [currentId]);
  const needle = query.trim().toLocaleLowerCase();
  const matches = searchChapters(chapters, query);
  return <nav ref={root} className="course-directory" aria-label="学习目录">
    <Link href="/archive" className="directory-overview" onClick={onNavigate}>旧版只读归档 <span>{chapters.length} 章</span></Link>
    <LearningProgress chapters={chapters} /><label className="catalog-search"><Search size={15} /><input aria-label="搜索学习目录" value={query} onChange={event => setQuery(event.target.value)} placeholder="章节、课时或课号" />{query && <Button variant="ghost" size="icon-sm" aria-label="清空目录搜索" onClick={() => setQuery('')}><X size={14} /></Button>}</label>
    {needle && <p role="status" className="search-count">{matches.reduce((sum, chapter) => sum + chapter.lessons.length, 0)} 个匹配课时</p>}
    {!matches.length && <p role="status" className="search-empty">没有匹配的课时。试试章节名或课号。</p>}
    {matches.map(chapter => <details key={`${chapter.id}-${currentId}-${!!needle}`} open={!!needle || chapter.id === (currentId?.split('.')[0] ?? '0')} className="directory-chapter">
      <summary><span className="chapter-number">{chapter.id.padStart(2, '0')}</span><span>{chapter.title}</span><ChevronDown size={13} /></summary>
      <ul>{chapter.lessons.map(lesson => <li key={lesson.id}><Link href={`/lessons/${lesson.id}`} aria-current={currentId === lesson.id ? 'page' : undefined} onClick={onNavigate}><span className="lesson-number">{lesson.id}</span><span>{lesson.title}<small>{lesson.optionalLabel && `${lesson.optionalLabel} · `}{lesson.status === 'published' ? '已上线' : '待上线'}{progress.completed.includes(lesson.id) && ' · 已手动完成'}</small></span></Link></li>)}</ul>
    </details>)}
    <p className="directory-note">这里保留旧版发布状态和原手动标记；归档页面不再修改标记。</p>
  </nav>;
}
