import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { hasLocale } from 'next-intl';
import { setRequestLocale } from 'next-intl/server';
import { JsonLd } from '@/components/seo/json-ld';
import { Arrow, SiteClosing, SiteNav } from '@/components/site/chrome';
import { StartLink } from '@/components/site/start-link';
import { CatalogWindow, ChapterRow, lessonCount } from '@/components/site/syllabus';
import { CodingSessionPanel } from '@/components/site/visuals';
import { getMessages } from '@/i18n/dictionaries';
import { formatMessage } from '@/i18n/format';
import { getLocalizedCourses } from '@/i18n/lessons';
import { localeAlternates, localizedPath, routing } from '@/i18n/routing';
import { courseStats } from '@/lib/courses';
import { buildBreadcrumbJsonLd, buildCourseJsonLd } from '@/lib/seo/json-ld';
import { llmsDocPath } from '@/lib/seo/llms';
import { buildOpenGraph } from '@/lib/seo/metadata';
import { absoluteUrl } from '@/lib/site-url';

const PROJECT_KEYS = ['src/', 'test/', 'AGENTS.md', 'logs/build.log', '.env'] as const;

export async function generateMetadata({ params }: PageProps<'/[locale]/courses/coding-agent'>): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const [messages, courses] = await Promise.all([getMessages(locale), getLocalizedCourses(locale)]);
  const course = courses.find((c) => c.id === 'coding-agent')!;
  const { required, requiredCount, electiveCount } = courseStats(course);
  return {
    title: formatMessage(messages.meta.courseTitle, { title: course.title }),
    description: course.summary,
    alternates: {
      canonical: localizedPath(locale, '/courses/coding-agent'),
      languages: localeAlternates('/courses/coding-agent'),
      types: {
        'text/markdown': [
          { url: llmsDocPath(locale, 'coding-agent'), title: `${course.title} (Markdown)` },
          { url: '/llms.txt', title: 'llms.txt' },
        ],
      },
    },
    openGraph: buildOpenGraph({
      locale,
      path: '/courses/coding-agent',
      title: formatMessage(messages.meta.courseOgTitle, { title: course.title }),
      description: formatMessage(messages.meta.codingAgentOgDesc, { chapters: required.length, required: requiredCount, electives: electiveCount }),
    }),
  };
}

export default async function CodingAgentCourse({ params }: PageProps<'/[locale]/courses/coding-agent'>) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const [messages, courses] = await Promise.all([
    getMessages(locale),
    getLocalizedCourses(locale),
  ]);
  const course = courses.find((c) => c.id === 'coding-agent')!;
  const { required, requiredCount, electives, electiveCount } = courseStats(course);
  const cm = messages.site.courses;
  const cd = cm.coding;
  const half = 4;

  return (
    <>
      <JsonLd
        data={[
          buildCourseJsonLd({
            locale,
            courseId: 'coding-agent',
            name: course.title,
            description: course.summary,
            chapters: course.chapters,
          }),
          buildBreadcrumbJsonLd([
            { name: messages.common.brand, url: absoluteUrl(localizedPath(locale, '/')) },
            { name: course.title, url: absoluteUrl(localizedPath(locale, '/courses/coding-agent')) },
          ]),
        ]}
      />
      <SiteNav locale={locale} messages={messages} courses={courses} course={course.id} />

      <main id="top">
        <section className="hero hero--split" data-enter aria-labelledby="hero-h">
          <div className="wrap">
            <div className="hero-text grid hero-split">
              <div className="hero-copy span-6">
                <h1 id="hero-h">{course.title}</h1>
                <p className="t-lead">{course.summary}</p>
                <div className="btn-row">
                  <StartLink locale={locale} course={course.id} className="btn btn--primary">{messages.common.startLearning}<Arrow /></StartLink>
                  <a className="btn btn--secondary" href={course.catalogHref}>{cm.openCatalog}</a>
                </div>
                <dl className="hero-facts">
                  <div><dt>{cm.requiredLabel}</dt><dd>{formatMessage(cm.chaptersAndLessons, { chapters: required.length, lessons: requiredCount })}</dd></div>
                  <div><dt>{cm.electivesLabel}</dt><dd>{formatMessage(cm.electivesUi, { count: electiveCount })}</dd></div>
                  <div><dt>{cm.referenceLabel}</dt><dd>{cm.openSourcePi}</dd></div>
                </dl>
              </div>
              <div className="hero-visual frame frame--lit span-6 start-7" role="img" aria-label={cd.heroVisualAria}>
                <div className="stage">
                  <div className="at-center lab-term-at"><CodingSessionPanel messages={messages} /></div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="section" id="chapters" aria-labelledby="chapters-h">
          <div className="wrap">
            <div className="section-head">
              <h2 id="chapters-h">{cd.ch1Heading}<span className="muted">{cd.ch1Sub}</span></h2>
            </div>
            <CatalogWindow title={cm.catalogTitle} meta={formatMessage(cm.chapterRangeMeta, { from: 0, to: half - 1, count: lessonCount(required.slice(0, half)) })}>
              <ol className="lab-chapters">
                {required.slice(0, half).map((c) => <ChapterRow key={c.n} locale={locale} course={course.id} chapter={c} electivesLabel={messages.common.electives} />)}
              </ol>
            </CatalogWindow>
          </div>
        </section>

        <section className="section" id="chapters-more" aria-labelledby="chapters-more-h">
          <div className="wrap">
            <div className="section-head">
              <h2 id="chapters-more-h">{cd.ch2Heading}<span className="muted">{cd.ch2Sub}</span></h2>
            </div>
            <CatalogWindow title={cm.catalogTitle} meta={formatMessage(cm.chapterRangeMeta, { from: half, to: required.length - 1, count: lessonCount(required.slice(half)) })}>
              <ol className="lab-chapters">
                {required.slice(half).map((c) => <ChapterRow key={c.n} locale={locale} course={course.id} chapter={c} electivesLabel={messages.common.electives} />)}
              </ol>
            </CatalogWindow>
          </div>
        </section>

        {electives && (
          <section className="section" id="electives" aria-labelledby="electives-h">
            <div className="wrap">
              <div className="section-head">
                <h2 id="electives-h">{formatMessage(cd.electivesHeading, { count: electiveCount })}<span className="muted">{cd.electivesSub}</span></h2>
              </div>
              <CatalogWindow title={cm.catalogElectivesTitle} meta={formatMessage(cm.lessonCountMeta, { count: electiveCount })} lit={false}>
                <ol className="lab-chapters">
                  <ChapterRow locale={locale} course={course.id} chapter={electives} electivesLabel={messages.common.electives} />
                </ol>
              </CatalogWindow>
            </div>
          </section>
        )}

        <section className="section" id="project" aria-labelledby="project-h">
          <div className="wrap">
            <div className="grid grid--top">
              <div className="span-5 stack-4">
                <h2 id="project-h">{cd.projectHeading}</h2>
                <p className="t-lead muted">{cd.projectLead}</p>
              </div>
              <div className="span-6 start-7">
                <CatalogWindow title="/workspace/shop" meta={cd.projectResetMeta} lit={false}>
                  <ul className="lab-electives">
                    {PROJECT_KEYS.map((name, i) => (
                      <li key={name}>
                        <div><code dir="ltr">{name}</code><p className="muted">{cd.projectFiles[i]}</p></div>
                      </li>
                    ))}
                  </ul>
                </CatalogWindow>
              </div>
            </div>
          </div>
        </section>
      </main>

      <SiteClosing locale={locale} messages={messages} courses={courses} course={course.id} title={cd.closingTitle} line={cd.closingLine} />
    </>
  );
}
