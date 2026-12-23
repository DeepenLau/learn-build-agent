import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { hasLocale } from 'next-intl';
import { setRequestLocale } from 'next-intl/server';
import { JsonLd } from '@/components/seo/json-ld';
import { Arrow, SiteClosing, SiteNav } from '@/components/site/chrome';
import { StartLink } from '@/components/site/start-link';
import { ChecksCard, LessonWindow, OutputCard, TraceCard, TypingCard } from '@/components/site/lesson-page';
import { ChecksTerminal, CodingSessionPanel, RealModelPanel } from '@/components/site/visuals';
import { isComplexScript } from '@/i18n/config';
import { getMessages } from '@/i18n/dictionaries';
import { formatMessage } from '@/i18n/format';
import { getLocalizedCourses, getLocalizedLesson } from '@/i18n/lessons';
import { localeAlternates, localizedPath, routing } from '@/i18n/routing';
import { courseStats } from '@/lib/courses';
import { buildFaqPageJsonLd, buildOrganizationJsonLd, buildWebSiteJsonLd } from '@/lib/seo/json-ld';
import { llmsDocPath } from '@/lib/seo/llms';
import { buildOpenGraph } from '@/lib/seo/metadata';

export async function generateMetadata({ params }: PageProps<'/[locale]'>): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const messages = await getMessages(locale);
  return {
    title: messages.meta.homeTitle,
    description: messages.meta.homeDescription,
    alternates: {
      canonical: localizedPath(locale, '/'),
      languages: localeAlternates('/'),
      types: {
        'text/markdown': [
          { url: llmsDocPath(locale, 'index'), title: `${messages.meta.homeTitle} (Markdown)` },
          { url: '/llms.txt', title: 'llms.txt' },
        ],
      },
    },
    openGraph: buildOpenGraph({
      locale,
      path: '/',
      title: messages.meta.homeTitle,
      description: messages.meta.homeOgDescription,
    }),
  };
}

export default async function Home({ params }: PageProps<'/[locale]'>) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const [messages, courses, toolResultLesson, graduationLesson] = await Promise.all([
    getMessages(locale),
    getLocalizedCourses(locale),
    getLocalizedLesson(locale, 'build-agent', 'tool-result'),
    getLocalizedLesson(locale, 'build-agent', 'graduation'),
  ]);

  const [course, coding, harness] = courses;
  const { required, requiredCount, electiveCount } = courseStats(course);
  const codingStats = courseStats(coding);
  const harnessStats = courseStats(harness);
  const h = messages.site.home;
  const HARNESS_EVENT_NAMES = ['transformContext', 'beforeToolCall', 'afterToolCall', 'onStop', 'spawn_agent'] as const;
  const lesson13Href = localizedPath(locale, '/learn/build-agent/tool-result');
  const graduationLabels = (graduationLesson?.checks ?? []).map((c) => c.label);

  return (
    <>
      <JsonLd
        data={[
          buildWebSiteJsonLd({ locale, description: messages.meta.homeDescription }),
          buildOrganizationJsonLd(),
          buildFaqPageJsonLd({ locale, items: h.faqItems }),
        ]}
      />
      <SiteNav locale={locale} messages={messages} courses={courses} isHome />

      <main id="top">
        <section className="hero hero--centred" data-enter aria-labelledby="hero-h">
          <div className="wrap"><div className="hero-text">
            <div className="hero__c">
              <a className="pill" href={harness.href}>
                <span>{formatMessage(h.newCoursePill, { title: harness.title })}</span>
                <span className="muted">{formatMessage(h.requiredCountShort, { count: harnessStats.requiredCount })}</span>
              </a>
              <h1 id="hero-h">{h.heroHeading}</h1>
              <p className="hero__lead">{formatMessage(h.heroLead, { count: requiredCount })}</p>
              <div className="btn-row">
                <StartLink locale={locale} className="btn btn--primary">{messages.common.startLearning}<Arrow /></StartLink>
                <a className="btn btn--secondary" href={course.href}>{h.viewOutline}</a>
              </div>
            </div>
            <div className="hero__window" role="img" aria-label={h.heroWindowAria}>
              {toolResultLesson && <LessonWindow lesson={toolResultLesson} messages={messages} state="typing" className="ly-piece" />}
            </div>
          </div></div>
        </section>

        <section className="section" id="workspace" aria-labelledby="workspace-h">
          <div className="wrap">
            <div className="grid grid--top">
              <h2 id="workspace-h" className="span-5">{h.workspaceHeading}</h2>
              <div className="span-6 start-7 stack-4">
                <p className="t-lead muted">{h.workspaceLead}</p>
                <a className="link" href={lesson13Href}>{h.openLesson13}</a>
              </div>
            </div>
            <div className="fill lab-workspace" data-visual="" role="img" aria-label={h.workspaceWindowAria}>
              {toolResultLesson && <LessonWindow lesson={toolResultLesson} messages={messages} state="passed" />}
            </div>
          </div>
        </section>

        <section className="section" id="how" aria-labelledby="how-h">
          <div className="wrap">
            <div className="section-head">
              <h2 id="how-h">{h.howHeading}<span className="muted">{h.howSub}</span></h2>
            </div>
            <div className="grid">
              <article className="card card--row card--open span-4 m-nolift">
                <span className="step-num">1</span>
                <h3>{h.step1Title}</h3>
                <p>{h.step1Desc}</p>
                <div className="panel"><div className="stage stage--fade-b"><div className="at-rise fit" style={{ ['--fit-max' as string]: '340px', ['--ay' as string]: '40px' }}>{toolResultLesson && <OutputCard lesson={toolResultLesson} messages={messages} />}</div></div></div>
              </article>
              <article className="card card--row card--open span-4 m-nolift">
                <span className="step-num">2</span>
                <h3>{h.step2Title}</h3>
                <p>{h.step2Desc}</p>
                <div className="panel"><div className="stage stage--fade-b"><div className="at-rise fit" style={{ ['--fit-max' as string]: '340px', ['--ay' as string]: '40px' }}>{toolResultLesson && <TypingCard lesson={toolResultLesson} />}</div></div></div>
              </article>
              <article className="card card--row card--open span-4 m-nolift">
                <span className="step-num">3</span>
                <h3>{h.step3Title}</h3>
                <p>{h.step3Desc}</p>
                <div className="panel"><div className="stage stage--fade-b"><div className="at-rise fit" style={{ ['--fit-max' as string]: '340px', ['--ay' as string]: '40px' }}>{toolResultLesson && <ChecksCard lesson={toolResultLesson} messages={messages} />}</div></div></div>
              </article>
            </div>
          </div>
        </section>

        <section className="section" id="statement" data-moment={isComplexScript(locale) ? undefined : 'letters-assemble'} aria-labelledby="statement-h">
          <div className="wrap">
            <h2 id="statement-h" className="mo-la__type">{h.statementHeading}</h2>
            <p className="mo-la__sub">{h.statementSub}</p>
          </div>
        </section>

        <section className="section ground-inverse" id="trace" aria-labelledby="trace-h">
          <div className="wrap">
            <div className="grid grid--top">
              <div className="span-5 stack-5">
                <h2 id="trace-h">{h.traceHeading}</h2>
                <p className="t-lead">{h.traceP1}</p>
                <p className="t-lead">{h.traceP2}</p>
                <a className="link" href={lesson13Href}>{h.openLesson13}</a>
              </div>
              <div className="frame frame--split frame--lit span-6 start-7" data-visual="">
                <div className="stage stage--fade-br">
                  <div className="at-corner to-edge" style={{ ['--ax' as string]: '56px', ['--ay' as string]: '56px', ['--w' as string]: '520px' }}>
                    {toolResultLesson && <TraceCard lesson={toolResultLesson} messages={messages} />}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="section" id="faq" aria-labelledby="faq-h">
          <div className="wrap">
            <div className="grid grid--top">
              <div className="span-5 stack-4">
                <h2 id="faq-h">{h.faqHeading}</h2>
                <p className="muted">{h.faqLead}</p>
                <div className="frame frame--lit lab-faq-visual" role="img" aria-label={h.faqVisualAria}>
                  <div className="stage">
                    <div className="at-center lab-dialog-at"><RealModelPanel messages={messages} /></div>
                  </div>
                </div>
              </div>
              <div className="faq span-6 start-7">
                {h.faqItems.map(({ q, a }) => (
                  <div key={q} className="faq__item">
                    <h3>{q}</h3>
                    <p>{a}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="section" id="courses" aria-labelledby="courses-h">
          <div className="wrap">
            <div className="grid grid--top">
              <h2 id="courses-h" className="span-5">{formatMessage(h.courseTitleFormat, { title: course.title })}</h2>
              <div className="span-6 start-7 stack-4">
                <p className="t-lead muted">{course.summary}</p>
                <a className="link" href={course.href}>{h.viewOutline}</a>
              </div>
            </div>
            <div className="frame frame--hero frame--lit lab-chapter fill">
              <div className="stage">
                <div className="at-rise fit" style={{ ['--fit-max' as string]: '560px', ['--ay' as string]: '40px' }}>
                  <ChecksTerminal messages={messages} labels={graduationLabels} />
                </div>
              </div>
            </div>
            <div className="grid lab-facts">
              <div className="span-3"><p className="lab-facts__v">{formatMessage(h.buildFact1Val, { chapters: required.length, required: requiredCount })}</p><p className="muted">{h.buildFact1Desc}</p></div>
              <div className="span-3"><p className="lab-facts__v">{formatMessage(h.buildFact2Val, { electives: electiveCount })}</p><p className="muted">{h.buildFact2Desc}</p></div>
              <div className="span-3"><p className="lab-facts__v">{h.buildFact3Val}</p><p className="muted">{h.buildFact3Desc}</p></div>
              <div className="span-3"><p className="lab-facts__v">{h.buildFact4Val}</p><p className="muted">{h.buildFact4Desc}</p></div>
            </div>
          </div>
        </section>

        <section className="section" id="coding-course" aria-labelledby="coding-course-h">
          <div className="wrap">
            <div className="grid grid--top">
              <div className="span-5 stack-5">
                <h2 id="coding-course-h">{formatMessage(h.courseTitleFormat, { title: coding.title })}</h2>
                <p className="t-lead muted">{coding.summary}</p>
                <dl className="lab-facts-list">
                  <div>
                    <dt>{formatMessage(h.codingFact1Val, { chapters: codingStats.required.length, required: codingStats.requiredCount })}</dt>
                    <dd>{formatMessage(h.codingFact1Desc, { electives: codingStats.electiveCount })}</dd>
                  </div>
                  <div><dt>{h.codingFact2Val}</dt><dd>{h.codingFact2Desc}</dd></div>
                  <div><dt>{h.codingFact3Val}</dt><dd>{h.codingFact3Desc}</dd></div>
                </dl>
                <a className="link" href={coding.href}>{h.viewOutline}</a>
              </div>
              <div className="frame frame--split frame--lit span-6 start-7" data-visual="">
                <div className="stage stage--fade-br">
                  <div className="at-corner to-edge" style={{ ['--ax' as string]: '56px', ['--ay' as string]: '56px', ['--w' as string]: '520px' }}>
                    <CodingSessionPanel messages={messages} />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="section" id="harness-course" aria-labelledby="harness-course-h">
          <div className="wrap">
            <div className="grid grid--top">
              <div className="span-5 stack-5">
                <h2 id="harness-course-h">{formatMessage(h.courseTitleFormat, { title: harness.title })}</h2>
                <p className="t-lead muted">{harness.summary}</p>
                <dl className="lab-facts-list">
                  <div>
                    <dt>{formatMessage(h.harnessFact1Val, { chapters: harnessStats.required.length, required: harnessStats.requiredCount })}</dt>
                    <dd>{formatMessage(h.harnessFact1Desc, { electives: harnessStats.electiveCount })}</dd>
                  </div>
                  <div><dt>{h.harnessFact2Val}</dt><dd>{h.harnessFact2Desc}</dd></div>
                  <div><dt>{h.harnessFact3Val}</dt><dd>{h.harnessFact3Desc}</dd></div>
                </dl>
                <a className="link" href={harness.href}>{h.viewOutline}</a>
              </div>
              <div className="frame frame--lit span-6 start-7">
                <div className="stage">
                  <div className="at-center lab-bundle-at">
                    <div className="ui ui-panel lab-bundle">
                      <div className="lab-out__head"><b>{h.harnessPanelTitle}</b><span>{h.harnessPanelMeta}</span></div>
                      <ul className="lab-bundle__files">
                        {HARNESS_EVENT_NAMES.map((name, i) => (
                          <li key={name}><code>{name}</code><span>{h.harnessEvents[i]}</span></li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <SiteClosing locale={locale} messages={messages} courses={courses} isHome title={h.closingTitle} line={h.closingLine} />
    </>
  );
}
