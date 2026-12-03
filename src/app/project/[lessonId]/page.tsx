import { notFound } from 'next/navigation';
import { ConversationalLessonWorkspace } from '@/components/course/conversational-workspace/conversational-lesson-workspace';
import { getMcpSources } from '@/lib/mcp/sources';
import { getModelSources } from '@/lib/models/sources';
import { getProjectLesson, projectLessons } from '@/lib/project-course/lessons';
import { projectNavigation } from '@/lib/project-course/navigation-data';

export function generateStaticParams() {
  return projectLessons.map(lesson => ({ lessonId: lesson.id }));
}

export async function generateMetadata({ params }: PageProps<'/project/[lessonId]'>) {
  const lesson = getProjectLesson((await params).lessonId);
  return { title: `${lesson?.title ?? '课时未找到'} · Agent Lab` };
}

export default async function ProjectLessonPage({ params }: PageProps<'/project/[lessonId]'>) {
  const lesson = getProjectLesson((await params).lessonId);
  if (!lesson) notFound();
  const modelSources = lesson.optional || lesson.modelErrors ? await getModelSources() : undefined;
  const mcpSources = lesson.mcp ? await getMcpSources(lesson.mcpHttp) : undefined;
  return (
    <ConversationalLessonWorkspace
      key={lesson.id}
      lesson={lesson}
      navigation={projectNavigation}
      modelSources={modelSources}
      mcpSources={mcpSources}
    />
  );
}
