import { notFound } from 'next/navigation';
import { CourseShell } from '@/components/course/course-shell';
import { ProjectWorkspace } from '@/components/course/project-workspace';
import { chapters } from '@/lib/course/catalog';
import { getModelSources } from '@/lib/models/sources';
import { projectLessons, getProjectLesson } from '@/lib/project-course/lessons';

export function generateStaticParams() { return projectLessons.map(lesson => ({ lessonId: lesson.id })); }
export async function generateMetadata({ params }: PageProps<'/project/[lessonId]'>) {
  const lesson = getProjectLesson((await params).lessonId);
  return { title: `${lesson?.title ?? '课时未找到'} · Agent Lab` };
}
export default async function ProjectLessonPage({ params }: PageProps<'/project/[lessonId]'>) {
  const lesson = getProjectLesson((await params).lessonId);
  if (!lesson) notFound();
  const modelSources = lesson.optional || lesson.modelErrors ? await getModelSources() : undefined;
  return <CourseShell chapters={chapters} currentId={`project-${lesson.id}`} resizable><ProjectWorkspace key={lesson.id} lesson={lesson} modelSources={modelSources} /></CourseShell>;
}
