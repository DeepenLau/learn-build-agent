import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import { LessonWorkspace } from '@/components/lessons/lesson-workspace';
import { getLesson, lessonOrder } from '@/lib/lessons/curriculum';

export function generateStaticParams() {
  return lessonOrder.map((lessonId) => ({ lessonId }));
}

export async function generateMetadata({ params }: PageProps<'/learn/[lessonId]'>) {
  const lesson = getLesson((await params).lessonId);
  return { title: lesson ? `${lesson.num} ${lesson.title} · Agent Lab` : '课时未找到 · Agent Lab' };
}

// 读取 params 放在 Suspense 里，所有课时链接可以共用同一份预取的页面外壳
export default function LessonPage({ params }: PageProps<'/learn/[lessonId]'>) {
  return (
    <Suspense fallback={<div className="flex h-dvh items-center justify-center text-sm text-muted-foreground">正在打开课时…</div>}>
      <Lesson params={params} />
    </Suspense>
  );
}

async function Lesson({ params }: Pick<PageProps<'/learn/[lessonId]'>, 'params'>) {
  const { lessonId } = await params;
  if (!getLesson(lessonId)) notFound();
  // 换课时时重新挂载，各课的编辑状态互不影响
  return <LessonWorkspace key={lessonId} lessonId={lessonId} />;
}
