import type { Metadata } from 'next';
import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import { hasLocale } from 'next-intl';
import { setRequestLocale } from 'next-intl/server';
import { LessonWorkspace } from '@/components/lessons/lesson-workspace';
import { getMessages } from '@/i18n/dictionaries';
import { formatMessage } from '@/i18n/format';
import { getLocalizedLesson, getLocalizedLessonTranslation } from '@/i18n/lessons';
import { localeAlternates, localizedPath, routing } from '@/i18n/routing';
import { courseData, getLesson, isCourseId } from '@/lib/lessons/catalog';
import type { CourseId } from '@/lib/lessons/types';

export function generateStaticParams() {
  return Object.values(courseData).flatMap((course) => course.order.map((lessonId) => ({ courseId: course.id, lessonId })));
}

export async function generateMetadata({ params }: PageProps<'/[locale]/learn/[courseId]/[lessonId]'>): Promise<Metadata> {
  const { locale, courseId, lessonId } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const messages = await getMessages(locale);
  if (!isCourseId(courseId)) return { title: messages.meta.lessonNotFoundTitle };
  const lesson = await getLocalizedLesson(locale, courseId, lessonId);
  if (!lesson) return { title: messages.meta.lessonNotFoundTitle };
  return {
    title: formatMessage(messages.meta.lessonTitle, { num: lesson.num, title: lesson.title }),
    alternates: {
      canonical: localizedPath(locale, `/learn/${courseId}/${lessonId}`),
      languages: localeAlternates(`/learn/${courseId}/${lessonId}`),
    },
  };
}

// 读取 params 放在 Suspense 里，所有课时链接可以共用同一份预取的页面外壳
export default function LessonPage({ params }: PageProps<'/[locale]/learn/[courseId]/[lessonId]'>) {
  return (
    <Suspense fallback={<div className="flex h-dvh items-center justify-center text-sm text-muted-foreground">…</div>}>
      <Lesson params={params} />
    </Suspense>
  );
}

async function Lesson({ params }: Pick<PageProps<'/[locale]/learn/[courseId]/[lessonId]'>, 'params'>) {
  const { locale, courseId, lessonId } = await params;
  if (!hasLocale(routing.locales, locale) || !getLesson(courseId, lessonId)) notFound();
  setRequestLocale(locale);
  const { translation, navItems, providedOverlay, codeComments, codeStrings, runtime, chapterProblem } = await getLocalizedLessonTranslation(
    locale,
    courseId as CourseId,
    lessonId,
  );
  // 换课时时重新挂载，各课的编辑状态互不影响
  return (
    <LessonWorkspace
      key={`${locale}/${courseId}/${lessonId}`}
      courseId={courseId as CourseId}
      lessonId={lessonId}
      translation={translation}
      navItems={navItems}
      providedOverlay={providedOverlay}
      codeComments={codeComments}
      codeStrings={codeStrings}
      runtime={runtime}
      chapterProblem={chapterProblem}
    />
  );
}
