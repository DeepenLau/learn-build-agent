import type { Locale } from '@/i18n/config';
import type { Messages } from '@/i18n/dictionaries';
import { formatMessage } from '@/i18n/format';
import { localizedPath } from '@/i18n/routing';
import type { Course } from '@/lib/courses';
import { courseStats } from '@/lib/courses';
import type { CourseId } from '@/lib/lessons/types';
import { SiteLanguageSwitcher } from './language-switcher';
import { SiteScripts } from './site-scripts';
import { StartLink } from './start-link';

export function Arrow() {
  return (
    <svg className="m-arrow" viewBox="0 0 12 12" aria-hidden="true">
      <path className="m-arrow__stem" d="M1 6h8" />
      <path className="m-arrow__head" d="M4.5 2.5 8 6l-3.5 3.5" />
    </svg>
  );
}

function Logo({ locale, isHome }: { locale: Locale; isHome: boolean }) {
  return (
    <a className="nav__logo" href={isHome ? '#top' : `/${locale}`}>
      <span className="mark" data-mark="arc" aria-hidden="true" />Agent Lab
    </a>
  );
}

const Chevron = () => (
  <svg className="chev" viewBox="0 0 12 12" aria-hidden="true">
    <path d="M3 4.5l3 3 3-3" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export function SiteNav({
  locale,
  messages,
  courses,
  isHome = false,
  course = 'build-agent',
}: {
  locale: Locale;
  messages: Messages;
  courses: Course[];
  isHome?: boolean;
  course?: CourseId;
}) {
  const base = isHome ? '' : `/${locale}`;
  const nav = messages.site.nav;
  const [buildCourse, codingCourse, harnessCourse] = courses;
  const buildStats = courseStats(buildCourse);
  const codingStats = courseStats(codingCourse);
  const harnessStats = harnessCourse ? courseStats(harnessCourse) : null;

  return (
    <header className="nav nav--centre">
      <SiteScripts />
      <div className="wrap nav__bar">
        <a className="skip-link" href="#top">{nav.skipToContent}</a>
        <Logo locale={locale} isHome={isHome} />
        <nav className="nav__links" aria-label={nav.mainNavLabel}>
          <div className="nav__item">
            <a className="nav__link" href={`${base}#courses`}>{nav.courses} <Chevron /></a>
            <div className="nav__menu">
              <div className="wrap grid">
                <div className="menu-col span-4">
                  <p className="t-label">{buildCourse.title}</p>
                  <a href={buildCourse.href}>
                    {nav.outline}
                    <span>{formatMessage(nav.buildAgentOutlineDesc, { chapters: buildStats.required.length, electives: buildStats.electiveCount })}</span>
                  </a>
                  <a href={buildCourse.catalogHref}>
                    {nav.catalog}
                    <span>{nav.catalogMenuDesc}</span>
                  </a>
                </div>
                <div className="menu-col span-4">
                  <p className="t-label">{codingCourse.title}</p>
                  <a href={codingCourse.href}>
                    {nav.outline}
                    <span>{formatMessage(nav.codingAgentOutlineDesc, { chapters: codingStats.required.length, required: codingStats.requiredCount, electives: codingStats.electiveCount })}</span>
                  </a>
                  <a href={codingCourse.catalogHref}>
                    {nav.catalog}
                    <span>{nav.catalogMenuDesc}</span>
                  </a>
                </div>
                {harnessCourse && harnessStats && (
                  <div className="menu-col span-4">
                    <p className="t-label">{harnessCourse.title}</p>
                    <a href={harnessCourse.href}>
                      {nav.outline}
                      <span>{formatMessage(nav.harnessOutlineDesc, { chapters: harnessStats.required.length, required: harnessStats.requiredCount, electives: harnessStats.electiveCount })}</span>
                    </a>
                    <a href={harnessCourse.catalogHref}>
                      {nav.catalog}
                      <span>{nav.catalogMenuDesc}</span>
                    </a>
                  </div>
                )}
              </div>
            </div>
          </div>
          <div className="nav__item"><a className="nav__link" href={`${base}#workspace`}>{nav.workspace}</a></div>
          <div className="nav__item"><a className="nav__link" href={`${base}#how`}>{nav.how}</a></div>
          <div className="nav__item"><a className="nav__link" href={`${base}#trace`}>{nav.trace}</a></div>
          <div className="nav__item"><a className="nav__link" href={`${base}#faq`}>{nav.faq}</a></div>
        </nav>
        <div className="nav__actions">
          <SiteLanguageSwitcher locale={locale} label={messages.common.switchLanguage} />
          <StartLink locale={locale} course={course} className="btn btn--primary">{messages.common.startLearning}</StartLink>
        </div>
        <button className="nav__toggle" type="button" aria-expanded="false" aria-label={nav.openMenu}>
          <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M2 5h14M2 13h14" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
        </button>
      </div>
    </header>
  );
}

export function SiteClosing({
  locale,
  messages,
  courses,
  isHome = false,
  course = 'build-agent',
  title,
  line,
}: {
  locale: Locale;
  messages: Messages;
  courses: Course[];
  isHome?: boolean;
  course?: CourseId;
  title: string;
  line: string;
}) {
  const base = isHome ? '' : `/${locale}`;
  const footer = messages.site.footer;

  return (
    <footer className="footer closing footer--statement" id="contact" aria-labelledby="close-h">
      <div className="wrap">
        <div className="closing__cta close--type">
          <div className="section-head">
            <h2 id="close-h">{title}</h2>
            <p>{line}</p>
          </div>
          <StartLink locale={locale} course={course} className="btn btn--primary btn--xl btn--wide">
            {messages.common.startLearning}<Arrow />
          </StartLink>
        </div>
        <div className="closing__links">
          <div className="grid">
            <div className="span-6 stack-4">
              <Logo locale={locale} isHome={isHome} />
              <p className="footer__lede">{footer.lede}</p>
            </div>
            <div className="span-2 footer__col">
              <h3>{footer.courses}</h3>
              <ul>
                {courses.map((c) => (
                  <li key={c.id}><a href={c.href}>{c.title}</a></li>
                ))}
              </ul>
            </div>
            <div className="span-2 footer__col">
              <h3>{footer.how}</h3>
              <ul>
                <li><a href={`${base}#workspace`}>{messages.site.nav.workspace}</a></li>
                <li><a href={`${base}#how`}>{footer.threeSteps}</a></li>
                <li><a href={`${base}#trace`}>{footer.trace}</a></li>
              </ul>
            </div>
            <div className="span-2 footer__col">
              <h3>{footer.before}</h3>
              <ul>
                <li><a href={`${base}#faq`}>{footer.faq}</a></li>
                <li><a href={localizedPath(locale, '/learn/build-agent/first-call')}>{footer.firstLesson}</a></li>
              </ul>
            </div>
          </div>
          <div className="footer__legal">
            <span>{footer.copyright}</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
