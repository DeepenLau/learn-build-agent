import { notFound } from 'next/navigation';
import { CourseShell } from '@/components/course/course-shell';
import { LegacyLessonArchive } from '@/components/course/legacy-lesson-archive';
import { KnowledgeLocations } from '@/components/course/knowledge-locations';
import { LessonNavigation } from '@/components/course/lesson-navigation';
import { chapters, lessons, getLesson } from '@/lib/course/catalog';

export function generateStaticParams() { return lessons.map(lesson => ({ lessonId: lesson.id })); }
export async function generateMetadata({ params }: PageProps<'/lessons/[lessonId]'>) {
  const lesson = getLesson((await params).lessonId);
  return { title: lesson ? `${lesson.id} ${lesson.title} · 旧版归档 · Agent Lab` : '课时未找到 · Agent Lab' };
}
export default async function LessonPage({ params }: PageProps<'/lessons/[lessonId]'>) {
  const lesson = getLesson((await params).lessonId);
  if (!lesson) notFound();
  const demoSources = lesson.id === '0.1' ? await (await import('@/lib/agent-demo/sources')).getDemoSources() : undefined;
  return <CourseShell chapters={chapters} currentId={lesson.id} archive>
    <LegacyLessonArchive lesson={lesson} demoSources={demoSources} locations={<KnowledgeLocations id={lesson.id} />} footer={<LessonNavigation lessons={lessons} currentId={lesson.id} />} />
  </CourseShell>;
}
