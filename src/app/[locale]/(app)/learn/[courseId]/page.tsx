import type { Metadata } from 'next';
import { Suspense } from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { hasLocale } from 'next-intl';
import { setRequestLocale } from 'next-intl/server';
import { BrandHome } from '@/components/brand-mark';
import { ContinueLink, LessonDone, PassedCount } from '@/components/lessons/catalog-status';
import { AppLanguageSwitcher } from '@/components/lessons/language-switcher';
import { JsonLd } from '@/components/seo/json-ld';
import type { Locale } from '@/i18n/config';
import { getMessages } from '@/i18n/dictionaries';
import { formatMessage } from '@/i18n/format';
import { getLocalizedCourse } from '@/i18n/lessons';
import { localeAlternates, localizedPath, routing } from '@/i18n/routing';
import { courses } from '@/lib/courses';
import { courseData, isCourseId, lessonHref } from '@/lib/lessons/catalog';
import type { CourseId } from '@/lib/lessons/types';
import { buildBreadcrumbJsonLd, buildItemListJsonLd, courseEntityId } from '@/lib/seo/json-ld';
import { llmsDocPath } from '@/lib/seo/llms';
import { buildOpenGraph, trimDescription } from '@/lib/seo/metadata';
import { absoluteUrl } from '@/lib/site-url';

export function generateStaticParams() {
  return courses.map((course) => ({ courseId: course.id }));
}

export async function generateMetadata({ params }: PageProps<'/[locale]/learn/[courseId]'>): Promise<Metadata> {
  const { locale, courseId } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const messages = await getMessages(locale);
  if (!isCourseId(courseId)) return { title: messages.meta.courseNotFoundTitle };
  const course = await getLocalizedCourse(locale, courseId);
  const title = formatMessage(messages.meta.catalogTitle, { title: course.title });
  const description = trimDescription(course.summary);
  const path = `/learn/${courseId}`;
  return {
    title,
    description,
    alternates: {
      canonical: localizedPath(locale, path),
      languages: localeAlternates(path),
      types: {
        'text/markdown': [
          { url: llmsDocPath(locale, courseId), title: `${course.title} (Markdown)` },
          { url: '/llms.txt', title: 'llms.txt' },
        ],
      },
    },
    openGraph: buildOpenGraph({ locale, path, title, description }),
  };
}

export default function CatalogPage({ params }: PageProps<'/[locale]/learn/[courseId]'>) {
  return (
    <Suspense fallback={<div className="min-h-dvh" />}>
      <Catalog params={params} />
    </Suspense>
  );
}

async function Catalog({ params }: Pick<PageProps<'/[locale]/learn/[courseId]'>, 'params'>) {
  const { locale, courseId } = await params;
  if (!hasLocale(routing.locales, locale) || !isCourseId(courseId)) notFound();
  setRequestLocale(locale);
  return <CourseCatalog locale={locale} courseId={courseId} />;
}

async function CourseCatalog({ locale, courseId }: { locale: Locale; courseId: CourseId }) {
  const [messages, course] = await Promise.all([
    getMessages(locale),
    getLocalizedCourse(locale, courseId),
  ]);
  const { lessons } = courseData[courseId];
  const lessonTitles: Record<string, string> = {};
  const listItems: { name: string; url: string }[] = [];
  for (const ch of course.chapters) {
    for (const [num, title, id] of ch.lessons) {
      if (id) {
        lessonTitles[id] = title;
        if (lessons[id]) {
          listItems.push({
            name: `${num} ${title}`,
            url: absoluteUrl(lessonHref(courseId, id, locale)),
          });
        }
      }
    }
  }
  const catalogUrl = absoluteUrl(localizedPath(locale, `/learn/${courseId}`));

  return (
    <div className="min-h-dvh text-sm">
      <JsonLd
        data={[
          buildItemListJsonLd({
            name: formatMessage(messages.meta.catalogTitle, { title: course.title }),
            description: trimDescription(course.summary),
            url: catalogUrl,
            about: {
              '@type': 'Course',
              '@id': courseEntityId(locale, courseId),
              name: course.title,
              url: absoluteUrl(localizedPath(locale, `/courses/${courseId}`)),
            },
            items: listItems,
          }),
          buildBreadcrumbJsonLd([
            { name: messages.common.brand, url: absoluteUrl(localizedPath(locale, '/')) },
            { name: course.title, url: absoluteUrl(localizedPath(locale, `/courses/${courseId}`)) },
            { name: messages.site.nav.catalog, url: catalogUrl },
          ]),
        ]}
      />
      <header className="border-b">
        <div className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <BrandHome locale={locale} />
          <div className="flex items-center gap-3">
            <a href={course.href} className="cursor-pointer text-muted-foreground transition-colors hover:text-foreground">{messages.site.nav.outline}</a>
            <a href={localizedPath(locale, '/glossary')} className="cursor-pointer text-muted-foreground transition-colors hover:text-foreground">{messages.site.nav.glossary}</a>
            <AppLanguageSwitcher />
          </div>
        </div>
      </header>
      <main className="mx-auto grid w-full max-w-6xl gap-10 px-4 pt-10 pb-24 sm:px-6 lg:grid-cols-[minmax(0,4fr)_minmax(0,7fr)] lg:gap-16 lg:pt-16">
        <div className="lg:sticky lg:top-16 lg:self-start">
          <h1 className="text-3xl leading-tight font-medium tracking-tight sm:text-4xl">{course.title}</h1>
          <p className="mt-4 max-w-md text-[15px] leading-relaxed text-muted-foreground">{course.catalogIntro}</p>
          <PassedCount course={courseId} className="mt-6" />
          <ContinueLink course={courseId} lessonTitles={lessonTitles} className="mt-5" />
        </div>
        <div>
          {course.chapters.map((chapter) => {
            const open = chapter.lessons.some(([, , id]) => id && lessons[id]);
            const elective = chapter.n === 'E';
            return (
              <section key={chapter.n} aria-labelledby={`ch-${chapter.n}`} className="grid grid-cols-[2.5rem_minmax(0,1fr)] gap-x-3 border-t py-7 first:border-t-0 first:pt-0">
                <span className="text-xl leading-7 font-medium text-primary tabular-nums">{chapter.n}</span>
                <div>
                  <h2 id={`ch-${chapter.n}`} className="text-base leading-7 font-medium">{elective ? messages.common.electives : chapter.title}</h2>
                  <p className="mt-0.5 text-[13px] text-muted-foreground">{chapter.goal}{!open && ` · ${messages.common.comingSoon}`}</p>
                  <ol className="mt-3">
                    {chapter.lessons.map(([num, title, id]) => {
                      const row = <><span className="w-9 flex-none font-mono text-xs text-muted-foreground">{num}</span><span className="min-w-0 flex-1 truncate">{title}</span></>;
                      return (
                        <li key={num}>
                          {id && lessons[id]
                            ? <Link href={lessonHref(courseId, id, locale)} className="-mx-2 flex items-center gap-3 rounded-sm px-2 py-2 transition-colors hover:bg-muted">{row}<LessonDone course={courseId} id={id} /></Link>
                            : <div className="flex items-center gap-3 py-2 text-muted-foreground">{row}</div>}
                        </li>
                      );
                    })}
                  </ol>
                </div>
              </section>
            );
          })}
        </div>
      </main>
    </div>
  );
}
