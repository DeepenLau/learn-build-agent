import Link from 'next/link';
import { BookOpen } from 'lucide-react';
import { LessonWorkspace } from '@/components/course/lesson-workspace';
import { firstLesson } from '@/lib/course/first-lesson';
export default function LessonPage() {
  return <div className="course-app"><header className="course-header"><Link href="/" className="course-brand"><BookOpen size={20} /><strong>Agent Lab</strong><span>把每一步，写明白。</span></Link><span>TypeScript · 在线课程</span></header><main className="course-layout"><aside className="course-sidebar"><Link href="/">← 课程总览</Link><h2>基础篇</h2><p>第 0 章 · 开始之前</p><Link className="current-lesson" href="/lessons/0.3" aria-current="page">0.3 运行第一次网页练习并查看结果</Link></aside><LessonWorkspace lesson={firstLesson} /></main></div>;
}
