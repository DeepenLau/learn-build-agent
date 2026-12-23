import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { hasLocale } from 'next-intl';
import { setRequestLocale } from 'next-intl/server';
import { JsonLd } from '@/components/seo/json-ld';
import { SiteClosing, SiteNav } from '@/components/site/chrome';
import { getMessages } from '@/i18n/dictionaries';
import { formatMessage } from '@/i18n/format';
import { getLocalizedGlossary } from '@/i18n/glossary';
import { getLocalizedCourses } from '@/i18n/lessons';
import { localeAlternates, localizedPath, routing } from '@/i18n/routing';
import { buildBreadcrumbJsonLd, buildDefinedTermSetJsonLd } from '@/lib/seo/json-ld';
import { llmsDocPath } from '@/lib/seo/llms';
import { buildOpenGraph, trimDescription } from '@/lib/seo/metadata';
import { absoluteUrl } from '@/lib/site-url';

export async function generateMetadata({ params }: PageProps<'/[locale]/glossary'>): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const messages = await getMessages(locale);
  const title = messages.meta.glossaryTitle;
  const description = trimDescription(messages.meta.glossaryDescription);
  const path = '/glossary';

  return {
    title,
    description,
    alternates: {
      canonical: localizedPath(locale, path),
      languages: localeAlternates(path),
      types: {
        'text/markdown': [
          { url: llmsDocPath(locale, 'glossary'), title: `${title} (Markdown)` },
          { url: '/llms.txt', title: 'llms.txt' },
        ],
      },
    },
    openGraph: buildOpenGraph({ locale, path, title, description }),
  };
}

export default async function GlossaryPage({ params }: PageProps<'/[locale]/glossary'>) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const [messages, courses, glossary] = await Promise.all([
    getMessages(locale),
    getLocalizedCourses(locale),
    getLocalizedGlossary(locale),
  ]);

  const pageUrl = absoluteUrl(localizedPath(locale, '/glossary'));

  return (
    <>
      <JsonLd
        data={[
          buildDefinedTermSetJsonLd({
            locale,
            name: glossary.title,
            description: glossary.lead,
            terms: glossary.entries,
          }),
          buildBreadcrumbJsonLd([
            { name: messages.common.brand, url: absoluteUrl(localizedPath(locale, '/')) },
            { name: glossary.title, url: pageUrl },
          ]),
        ]}
      />
      <SiteNav locale={locale} messages={messages} courses={courses} />

      <main id="top">
        <section className="section lab-glossary-hero" aria-labelledby="glossary-h">
          <div className="wrap">
            <div className="lab-glossary-hero__inner">
              <div className="lab-glossary-hero__meta">
                <span className="lab-glossary-hero__count">
                  {formatMessage(glossary.countLabel, { count: glossary.entries.length })}
                </span>
                <a className="lab-glossary-hero__md" href={llmsDocPath(locale, 'glossary')}>
                  {glossary.markdownLabel}
                </a>
              </div>
              <h1 id="glossary-h">{glossary.title}</h1>
              <p className="lab-glossary-hero__lead">{glossary.lead}</p>
              <nav className="lab-glossary-nav" aria-label={glossary.indexTitle}>
                {glossary.categories.map((cat) => (
                  <a key={cat.id} href={`#cat-${cat.id}`}>
                    <span>{cat.title}</span>
                    <span className="lab-glossary-nav__n">{cat.entries.length}</span>
                  </a>
                ))}
              </nav>
            </div>
          </div>
        </section>

        {glossary.categories.map((category) => (
          <section
            key={category.id}
            id={`cat-${category.id}`}
            className="section lab-glossary-cat"
            aria-labelledby={`cat-h-${category.id}`}
          >
            <div className="wrap">
              <div className="lab-glossary-cat__head">
                <h2 id={`cat-h-${category.id}`}>{category.title}</h2>
                <p>{category.summary}</p>
              </div>
              <div className="lab-glossary-grid">
                {category.entries.map((entry) => (
                  <article key={entry.id} id={entry.id} className="lab-glossary-card">
                    <header className="lab-glossary-card__head">
                      <h3>
                        <a className="lab-glossary-card__anchor" href={`#${entry.id}`}>
                          {entry.term}
                        </a>
                      </h3>
                      {entry.canonicalTerm !== entry.term && (
                        <span className="lab-glossary-card__canonical" dir="ltr">
                          {entry.canonicalTerm}
                        </span>
                      )}
                    </header>
                    <p className="lab-glossary-card__def">{entry.definition}</p>
                    <div className="lab-glossary-card__note">
                      <span className="lab-glossary-card__note-label">{glossary.whyLabel}</span>
                      {entry.engineeringNote}
                    </div>
                    <div className="lab-glossary-card__lessons">
                      <span className="lab-glossary-card__lessons-label">{glossary.lessonsLabel}</span>
                      <ul className="lab-glossary-card__links">
                        {entry.lessons.map((lesson) => (
                          <li key={`${lesson.courseId}/${lesson.lessonId}`}>
                            <a href={lesson.href}>
                              <span className="lab-glossary-card__num">{lesson.num}</span>
                              <span className="lab-glossary-card__ltitle">{lesson.title}</span>
                            </a>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </section>
        ))}
      </main>

      <SiteClosing
        locale={locale}
        messages={messages}
        courses={courses}
        title={glossary.closingTitle}
        line={glossary.closingLine}
      />
    </>
  );
}
