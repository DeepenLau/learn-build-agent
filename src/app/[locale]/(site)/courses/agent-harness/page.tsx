import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { hasLocale } from 'next-intl';
import { setRequestLocale } from 'next-intl/server';
import { JsonLd } from '@/components/seo/json-ld';
import { Arrow, SiteClosing, SiteNav } from '@/components/site/chrome';
import { StartLink } from '@/components/site/start-link';
import { CatalogWindow, ChapterRow, lessonCount } from '@/components/site/syllabus';
import { getMessages } from '@/i18n/dictionaries';
import { formatMessage } from '@/i18n/format';
import { getLocalizedCourses } from '@/i18n/lessons';
import { localeAlternates, localizedPath, routing } from '@/i18n/routing';
import { courseStats } from '@/lib/courses';
import { lessonHref } from '@/lib/lessons/catalog';
import { buildBreadcrumbJsonLd, buildCourseJsonLd } from '@/lib/seo/json-ld';
import { llmsDocPath } from '@/lib/seo/llms';
import { buildOpenGraph } from '@/lib/seo/metadata';
import { absoluteUrl } from '@/lib/site-url';

const EVENT_NAMES = ['transformContext', 'beforeToolCall', 'afterToolCall', 'onStop', 'spawn_agent'] as const;
const PROVIDED_REFS: readonly { code: string; lessonId: string; refNum: string }[] = [
  { code: 'agentLoop', lessonId: 'agent-loop', refNum: 'coding-agent 0.3' },
  { code: 'ls / read / grep / write / edit / bash', lessonId: 'ls-tool', refNum: 'coding-agent 1.1–3.3' },
  { code: 'transformContext', lessonId: 'compaction', refNum: 'coding-agent 4.3 / 4.4' },
  { code: 'beforeToolCall', lessonId: 'tool-hook', refNum: 'coding-agent 5.1 / 5.3' },
];
const PROJECT_KEYS = ['src/', 'test/', '.agents/skills/', 'logs/billing.log', 'AGENTS.md', '.env'] as const;

export async function generateMetadata({ params }: PageProps<'/[locale]/courses/agent-harness'>): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const [messages, courses] = await Promise.all([getMessages(locale), getLocalizedCourses(locale)]);
  const course = courses.find((c) => c.id === 'agent-harness')!;
  const { required, requiredCount, electiveCount } = courseStats(course);
  return {
    title: formatMessage(messages.meta.courseTitle, { title: course.title }),
    description: course.summary,
    alternates: {
      canonical: localizedPath(locale, '/courses/agent-harness'),
      languages: localeAlternates('/courses/agent-harness'),
      types: {
        'text/markdown': [
          { url: llmsDocPath(locale, 'agent-harness'), title: `${course.title} (Markdown)` },
          { url: '/llms.txt', title: 'llms.txt' },
        ],
      },
    },
    openGraph: buildOpenGraph({
      locale,
      path: '/courses/agent-harness',
      title: formatMessage(messages.meta.courseOgTitle, { title: course.title }),
      description: formatMessage(messages.meta.agentHarnessOgDesc, {
        chapters: required.length,
        required: requiredCount,
        electives: electiveCount,
      }),
    }),
  };
}

export default async function AgentHarnessCourse({ params }: PageProps<'/[locale]/courses/agent-harness'>) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const [messages, courses] = await Promise.all([
    getMessages(locale),
    getLocalizedCourses(locale),
  ]);
  const course = courses.find((c) => c.id === 'agent-harness')!;
  const { required, requiredCount, electives, electiveCount } = courseStats(course);
  const cm = messages.site.courses;
  const hd = cm.harness;
  const hm = messages.site.home;
  const half = 4;

  return (
    <>
      <JsonLd
        data={[
          buildCourseJsonLd({
            locale,
            courseId: 'agent-harness',
            name: course.title,
            description: course.summary,
            chapters: course.chapters,
          }),
          buildBreadcrumbJsonLd([
            { name: messages.common.brand, url: absoluteUrl(localizedPath(locale, '/')) },
            { name: course.title, url: absoluteUrl(localizedPath(locale, '/courses/agent-harness')) },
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
                <p className="t-lead">{hd.definition}</p>
                <p className="muted">{course.summary}</p>
                <div className="btn-row">
                  <StartLink locale={locale} course={course.id} className="btn btn--primary">{messages.common.startLearning}<Arrow /></StartLink>
                  <a className="btn btn--secondary" href={course.catalogHref}>{cm.openCatalog}</a>
                </div>
                <dl className="hero-facts">
                  <div><dt>{cm.requiredLabel}</dt><dd>{formatMessage(cm.chaptersAndLessons, { chapters: required.length, lessons: requiredCount })}</dd></div>
                  <div><dt>{cm.electivesLabel}</dt><dd>{formatMessage(cm.electivesIndependent, { count: electiveCount })}</dd></div>
                  <div><dt>{cm.eventPointsLabel}</dt><dd>{cm.eventPointsValue}</dd></div>
                </dl>
              </div>
              <div className="hero-visual frame frame--lit span-6 start-7" role="img" aria-label={hd.heroVisualAria}>
                <div className="stage">
                  <div className="at-center lab-bundle-at">
                    <div className="ui ui-panel lab-bundle">
                      <div className="lab-out__head"><b>{hm.harnessPanelTitle}</b><span>{hm.harnessPanelMeta}</span></div>
                      <ul className="lab-bundle__files">
                        {EVENT_NAMES.map((name, i) => (
                          <li key={name}><code>{name}</code><span>{hm.harnessEvents[i]}</span></li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="section" id="provided" aria-labelledby="provided-h">
          <div className="wrap">
            <div className="grid grid--top">
              <div className="span-5 stack-4">
                <h2 id="provided-h">{hd.providedHeading}</h2>
                <p className="t-lead muted">{hd.providedLead}</p>
              </div>
              <div className="span-6 start-7">
                <CatalogWindow title={hd.providedListTitle} meta={hd.providedListMeta} lit={false}>
                  <ul className="lab-electives">
                    {PROVIDED_REFS.map((item, i) => (
                      <li key={item.code}>
                        <div>
                          <code dir="ltr">{item.code}</code>{' '}
                          <a href={lessonHref('coding-agent', item.lessonId, locale)}>{item.refNum}</a>
                          <p className="muted">{hd.providedLinks[i]}</p>
                        </div>
                      </li>
                    ))}
                  </ul>
                </CatalogWindow>
              </div>
            </div>
          </div>
        </section>

        <section className="section" id="chapters" aria-labelledby="chapters-h">
          <div className="wrap">
            <div className="section-head">
              <h2 id="chapters-h">{hd.ch1Heading}<span className="muted">{hd.ch1Sub}</span></h2>
            </div>
            <CatalogWindow title={cm.catalogTitle} meta={formatMessage(cm.chapterRangeMeta, { from: 0, to: half - 1, count: lessonCount(required.slice(0, half)) })}>
              <ol className="lab-chapters">
                {required.slice(0, half).map((c) => (
                  <ChapterRow key={c.n} locale={locale} course={course.id} chapter={c} electivesLabel={messages.common.electives} />
                ))}
              </ol>
            </CatalogWindow>
          </div>
        </section>

        <section className="section" id="chapters-more" aria-labelledby="chapters-more-h">
          <div className="wrap">
            <div className="section-head">
              <h2 id="chapters-more-h">{hd.ch2Heading}<span className="muted">{hd.ch2Sub}</span></h2>
            </div>
            <CatalogWindow title={cm.catalogTitle} meta={formatMessage(cm.chapterRangeMeta, { from: half, to: required.length - 1, count: lessonCount(required.slice(half)) })}>
              <ol className="lab-chapters">
                {required.slice(half).map((c) => (
                  <ChapterRow key={c.n} locale={locale} course={course.id} chapter={c} electivesLabel={messages.common.electives} />
                ))}
              </ol>
            </CatalogWindow>
          </div>
        </section>

        {electives && (
          <section className="section" id="electives" aria-labelledby="electives-h">
            <div className="wrap">
              <div className="section-head">
                <h2 id="electives-h">{formatMessage(hd.electivesHeading, { count: electiveCount })}<span className="muted">{hd.electivesSub}</span></h2>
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
                <h2 id="project-h">{hd.projectHeading}</h2>
                <p className="t-lead muted">{hd.projectLead}</p>
              </div>
              <div className="span-6 start-7">
                <CatalogWindow title="/workspace/billing" meta={hd.projectResetMeta} lit={false}>
                  <ul className="lab-electives">
                    {PROJECT_KEYS.map((name, i) => (
                      <li key={name}>
                        <div><code dir="ltr">{name}</code><p className="muted">{hd.projectFiles[i]}</p></div>
                      </li>
                    ))}
                  </ul>
                </CatalogWindow>
              </div>
            </div>
          </div>
        </section>
      </main>

      <SiteClosing locale={locale} messages={messages} courses={courses} course={course.id} title={hd.closingTitle} line={hd.closingLine} />
    </>
  );
}
