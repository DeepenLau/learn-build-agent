import { notFound } from 'next/navigation';
import { Clock3, BookOpen } from 'lucide-react';
import { CourseShell } from '@/components/course/course-shell';
import { LessonWorkspace } from '@/components/course/lesson-workspace';
import { LessonNavigation } from '@/components/course/lesson-navigation';
import { ChapterProgression } from '@/components/course/chapter-progression';
import { chapters, lessons, getLesson } from '@/lib/course/catalog';
import { getDemoSources } from '@/lib/agent-demo/sources';

export function generateStaticParams() { return lessons.map(lesson => ({ lessonId: lesson.id })); }
export async function generateMetadata({ params }: PageProps<'/lessons/[lessonId]'>) {
  const lesson = getLesson((await params).lessonId);
  return { title: lesson ? `${lesson.id} ${lesson.title} · Agent Lab` : '课时未找到 · Agent Lab' };
}
export default async function LessonPage({ params }: PageProps<'/lessons/[lessonId]'>) {
  const lesson = getLesson((await params).lessonId);
  if (!lesson) notFound();
  const chapter = chapters.find(chapter => chapter.id === lesson.chapterId)!;
  const demoSources = lesson.id === '0.1' ? await getDemoSources() : undefined;
  const footer = <LessonNavigation lessons={lessons} currentId={lesson.id} />;
  const chapterContext = lesson.id === '0.1' ? null : <details className="chapter-context" open={lesson.order === 1}><summary>第 {chapter.id} 章为业务助理增加什么</summary><ChapterProgression progression={chapter.progression} /></details>;
  return <CourseShell chapters={chapters} currentId={lesson.id} resizable={Boolean(lesson.exercise)}>{lesson.status === 'published' ? <LessonWorkspace key={lesson.id} lesson={lesson} demoSources={demoSources} chapterContext={chapterContext} footer={footer} /> : <article className="lesson-article coming-soon-lesson"><div className="eyebrow">第 {chapter.id} 章 · {chapter.title}</div><h1><span>{lesson.id}</span> {lesson.title}</h1><div className="lesson-meta"><span><Clock3 size={14} />约 {lesson.minutes} 分钟</span><span><BookOpen size={14} />待上线</span>{lessons.find(entry => entry.id === lesson.id)?.optional && <span>{lessons.find(entry => entry.id === lesson.id)?.optionalLabel}课时</span>}</div><div className="lesson-objective"><strong>本节目标</strong><p>{lesson.objective}</p></div><p className="prerequisite">前置知识：{lesson.prerequisites.join('、')}</p>{chapterContext}<section><h2>内容正在准备中</h2><p>这一课的正文、配套代码与练习尚未发布。你可以先了解学习目标，或从目录进入已上线课时。</p><p>上线后将提供必要原理、练习起点、示例结果和验收要求；预计用时会随实际试学调整。</p></section>{footer}</article>}</CourseShell>;
}
