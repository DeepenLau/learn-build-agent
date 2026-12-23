import type { Metadata } from 'next';
import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import { hasLocale } from 'next-intl';
import { setRequestLocale } from 'next-intl/server';
import { LessonWorkspace } from '@/components/lessons/lesson-workspace';
import { JsonLd } from '@/components/seo/json-ld';
import { getMessages } from '@/i18n/dictionaries';
import { formatMessage } from '@/i18n/format';
import { getLocalizedCourse, getLocalizedLesson, getLocalizedLessonTranslation } from '@/i18n/lessons';
import { localeAlternates, localizedPath, routing } from '@/i18n/routing';
import { courseData, getLesson, isCourseId } from '@/lib/lessons/catalog';
import type { CourseId } from '@/lib/lessons/types';
import { buildBreadcrumbJsonLd, buildLearningResourceJsonLd } from '@/lib/seo/json-ld';
import { llmsDocPath } from '@/lib/seo/llms';
import { buildOpenGraph, trimDescription } from '@/lib/seo/metadata';
import { absoluteUrl } from '@/lib/site-url';

export function generateStaticParams() {
  return Object.values(courseData).flatMap((course) => course.order.map((lessonId) => ({ courseId: course.id, lessonId })));
}

export async function generateMetadata({ params }: PageProps<'/[locale]/learn/[courseId]/[lessonId]'>): Promise<Metadata> {
  const { locale, courseId, lessonId } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const messages = await getMessages(locale);
  if (!isCourseId(courseId)) return { title: messages.meta.lessonNotFoundTitle };
  const [course, lesson] = await Promise.all([
    getLocalizedCourse(locale, courseId),
    getLocalizedLesson(locale, courseId, lessonId),
  ]);
  if (!lesson) return { title: messages.meta.lessonNotFoundTitle };
  const title = formatMessage(messages.meta.lessonTitle, { num: lesson.num, title: lesson.title });
  const description = trimDescription(lesson.goal);
  const path = `/learn/${courseId}/${lessonId}`;
  return {
    title,
    description,
    alternates: {
      canonical: localizedPath(locale, path),
      languages: localeAlternates(path),
      types: {
        'text/markdown': [
          { url: llmsDocPath(locale, courseId), title: `${course.title} (Markdown)` },
        ],
      },
    },
    openGraph: buildOpenGraph({ locale, path, title, description }),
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
  const baseLesson = getLesson(courseId, lessonId);
  if (!hasLocale(routing.locales, locale) || !baseLesson) notFound();
  setRequestLocale(locale);
  const typedCourseId = courseId as CourseId;
  const [messages, course, localized] = await Promise.all([
    getMessages(locale),
    getLocalizedCourse(locale, typedCourseId),
    getLocalizedLessonTranslation(locale, typedCourseId, lessonId),
  ]);
  const { translation, navItems, providedOverlay, codeComments, codeStrings, runtime, chapterProblem } = localized;
  const lessonTitle = translation?.title ?? baseLesson.title;
  const lessonGoal = translation?.goal ?? baseLesson.goal;
  const lessonDisplayName = `${baseLesson.num} ${lessonTitle}`;
  const lessonPath = `/learn/${typedCourseId}/${lessonId}`;

  // 换课时时重新挂载，各课的编辑状态互不影响
  return (
    <>
      <JsonLd
        data={[
          buildLearningResourceJsonLd({
            locale,
            courseId: typedCourseId,
            courseName: course.title,
            lessonId,
            name: lessonDisplayName,
            description: trimDescription(lessonGoal),
            teaches: trimDescription(lessonGoal),
          }),
          buildBreadcrumbJsonLd([
            { name: messages.common.brand, url: absoluteUrl(localizedPath(locale, '/')) },
            { name: course.title, url: absoluteUrl(localizedPath(locale, `/courses/${typedCourseId}`)) },
            { name: lessonDisplayName, url: absoluteUrl(localizedPath(locale, lessonPath)) },
          ]),
        ]}
      />
      <LessonWorkspace
        key={`${locale}/${courseId}/${lessonId}`}
        courseId={typedCourseId}
        lessonId={lessonId}
        translation={translation}
        navItems={navItems}
        providedOverlay={providedOverlay}
        codeComments={codeComments}
        codeStrings={codeStrings}
        runtime={runtime}
        chapterProblem={chapterProblem}
      />
    </>
  );
}
