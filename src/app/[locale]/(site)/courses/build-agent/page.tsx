import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { hasLocale } from 'next-intl';
import { setRequestLocale } from 'next-intl/server';
import { JsonLd } from '@/components/seo/json-ld';
import { Arrow, SiteClosing, SiteNav } from '@/components/site/chrome';
import { StartLink } from '@/components/site/start-link';
import { CatalogWindow, ChapterRow, lessonCount } from '@/components/site/syllabus';
import { BundlePanel } from '@/components/site/visuals';
import { getMessages } from '@/i18n/dictionaries';
import { formatMessage } from '@/i18n/format';
import { getLessonOverlay, getLocalizedCourses } from '@/i18n/lessons';
import { localeAlternates, localizedPath, routing } from '@/i18n/routing';
import { courseStats } from '@/lib/courses';
import { lessonHref } from '@/lib/lessons/catalog';
import { lessons } from '@/lib/lessons/curriculum';
import { buildBreadcrumbJsonLd, buildCourseJsonLd } from '@/lib/seo/json-ld';
import { llmsDocPath } from '@/lib/seo/llms';
import { buildOpenGraph } from '@/lib/seo/metadata';
import { absoluteUrl } from '@/lib/site-url';

export async function generateMetadata({ params }: PageProps<'/[locale]/courses/build-agent'>): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const [messages, courses] = await Promise.all([getMessages(locale), getLocalizedCourses(locale)]);
  const course = courses.find((c) => c.id === 'build-agent')!;
  const { required, requiredCount, electiveCount } = courseStats(course);
  return {
    title: formatMessage(messages.meta.courseTitle, { title: course.title }),
    description: course.summary,
    alternates: {
      canonical: localizedPath(locale, '/courses/build-agent'),
      languages: localeAlternates('/courses/build-agent'),
      types: {
        'text/markdown': [
          { url: llmsDocPath(locale, 'build-agent'), title: `${course.title} (Markdown)` },
          { url: '/llms.txt', title: 'llms.txt' },
        ],
      },
    },
    openGraph: buildOpenGraph({
      locale,
      path: '/courses/build-agent',
      title: formatMessage(messages.meta.courseOgTitle, { title: course.title }),
      description: formatMessage(messages.meta.buildAgentOgDesc, { chapters: required.length, required: requiredCount, electives: electiveCount }),
    }),
  };
}

export default async function BuildAgentCourse({ params }: PageProps<'/[locale]/courses/build-agent'>) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const [messages, courses, overlay] = await Promise.all([
    getMessages(locale),
    getLocalizedCourses(locale),
    getLessonOverlay(locale),
  ]);
  const course = courses.find((c) => c.id === 'build-agent')!;
  const { required, electives, requiredCount, electiveCount } = courseStats(course);
  const cm = messages.site.courses;
  const bm = cm.build;
  const half = 4;

  return (
    <>
      <JsonLd
        data={[
          buildCourseJsonLd({
            locale,
            courseId: 'build-agent',
            name: course.title,
            description: course.summary,
            chapters: course.chapters,
          }),
          buildBreadcrumbJsonLd([
            { name: messages.common.brand, url: absoluteUrl(localizedPath(locale, '/')) },
            { name: course.title, url: absoluteUrl(localizedPath(locale, '/courses/build-agent')) },
          ]),
        ]}
      />
      <SiteNav locale={locale} messages={messages} courses={courses} />

      <main id="top">
        <section className="hero hero--split" data-enter aria-labelledby="hero-h">
          <div className="wrap">
            <div className="hero-text grid hero-split">
              <div className="hero-copy span-6">
                <h1 id="hero-h">{course.title}</h1>
                <p className="t-lead">{course.summary}</p>
                <div className="btn-row">
                  <StartLink locale={locale} className="btn btn--primary">{messages.common.startLearning}<Arrow /></StartLink>
                  <a className="btn btn--secondary" href={course.catalogHref}>{cm.openCatalog}</a>
                </div>
                <dl className="hero-facts">
                  <div><dt>{cm.requiredLabel}</dt><dd>{formatMessage(cm.chaptersAndLessons, { chapters: required.length, lessons: requiredCount })}</dd></div>
                  <div><dt>{cm.electivesLabel}</dt><dd>{formatMessage(cm.electivesIndependent, { count: electiveCount })}</dd></div>
                  <div><dt>{cm.perLessonLabel}</dt><dd>{cm.duration}</dd></div>
                </dl>
              </div>
              <div className="hero-visual frame frame--lit span-6 start-7" role="img" aria-label={bm.bundleAria}>
                <div className="stage">
                  <div className="at-center lab-bundle-at"><BundlePanel messages={messages} /></div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="section" id="chapters" aria-labelledby="chapters-h">
          <div className="wrap">
            <div className="section-head">
              <h2 id="chapters-h">{formatMessage(bm.ch1Heading, { chapters: required.length })}<span className="muted">{bm.ch1Sub}</span></h2>
            </div>
            <CatalogWindow title={cm.catalogRequiredTitle} meta={formatMessage(cm.chapterRangeMeta, { from: 0, to: half - 1, count: lessonCount(required.slice(0, half)) })}>
              <ol className="lab-chapters">
                {required.slice(0, half).map((c) => <ChapterRow key={c.n} locale={locale} course={course.id} chapter={c} electivesLabel={messages.common.electives} />)}
              </ol>
            </CatalogWindow>
          </div>
        </section>

        <section className="section" id="chapters-more" aria-labelledby="chapters-more-h">
          <div className="wrap">
            <div className="section-head">
              <h2 id="chapters-more-h">{bm.ch2Heading}<span className="muted">{bm.ch2Sub}</span></h2>
            </div>
            <CatalogWindow title={cm.catalogRequiredTitle} meta={formatMessage(cm.chapterRangeMeta, { from: half, to: required.length - 1, count: lessonCount(required.slice(half)) })}>
              <ol className="lab-chapters">
                {required.slice(half).map((c) => <ChapterRow key={c.n} locale={locale} course={course.id} chapter={c} electivesLabel={messages.common.electives} />)}
              </ol>
            </CatalogWindow>
          </div>
        </section>

        {electives && (
          <section className="section" id="electives" aria-labelledby="electives-h">
            <div className="wrap">
              <div className="grid grid--top">
                <div className="span-5 stack-4">
                  <h2 id="electives-h">{formatMessage(bm.electivesHeading, { count: electiveCount })}</h2>
                  <p className="t-lead muted">{bm.electivesLead}</p>
                </div>
                <div className="span-6 start-7">
                  <CatalogWindow title={cm.catalogElectivesTitle} meta={formatMessage(cm.lessonCountMeta, { count: electiveCount })} lit={false}>
                    <ul className="lab-electives">
                      {electives.lessons.map(([num, title, id]) => {
                        const goal = id ? (overlay?.lessons?.['build-agent']?.[id]?.goal ?? lessons[id]?.goal) : undefined;
                        return (
                          <li key={num}>
                            <span className="lab-chapter-row__num">{num}</span>
                            <div>
                              {id ? <a href={lessonHref(course.id, id, locale)}>{title}</a> : <span className="muted">{title}</span>}
                              {goal ? <p className="muted">{goal}</p> : null}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </CatalogWindow>
                </div>
              </div>
            </div>
          </section>
        )}
      </main>

      <SiteClosing locale={locale} messages={messages} courses={courses} title={messages.site.home.closingTitle} line={messages.site.home.closingLine} />
    </>
  );
}
