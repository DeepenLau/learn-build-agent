import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import { LessonWorkspace } from '@/components/lessons/lesson-workspace';
import { courseData, getLesson } from '@/lib/lessons/catalog';
import type { CourseId } from '@/lib/lessons/types';

export function generateStaticParams() {
  return Object.values(courseData).flatMap((course) => course.order.map((lessonId) => ({ courseId: course.id, lessonId })));
}

export async function generateMetadata({ params }: PageProps<'/learn/[courseId]/[lessonId]'>) {
  const { courseId, lessonId } = await params;
  const lesson = getLesson(courseId, lessonId);
  return { title: lesson ? `${lesson.num} ${lesson.title} · Agent Lab` : '课时未找到 · Agent Lab' };
}

// 读取 params 放在 Suspense 里，所有课时链接可以共用同一份预取的页面外壳
export default function LessonPage({ params }: PageProps<'/learn/[courseId]/[lessonId]'>) {
  return (
    <Suspense fallback={<div className="flex h-dvh items-center justify-center text-sm text-muted-foreground">正在打开课时…</div>}>
      <Lesson params={params} />
    </Suspense>
  );
}

async function Lesson({ params }: Pick<PageProps<'/learn/[courseId]/[lessonId]'>, 'params'>) {
  const { courseId, lessonId } = await params;
  if (!getLesson(courseId, lessonId)) notFound();
  // 换课时时重新挂载，各课的编辑状态互不影响
  return <LessonWorkspace key={`${courseId}/${lessonId}`} courseId={courseId as CourseId} lessonId={lessonId} />;
}
