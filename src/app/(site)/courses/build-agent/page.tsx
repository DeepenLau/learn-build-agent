import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Arrow, MAIN_ACTION, SiteClosing, SiteNav } from '@/components/site/chrome';
import { StartLink } from '@/components/site/start-link';
import { BundlePanel } from '@/components/site/visuals';
import { courseStats, getCourse } from '@/lib/courses';
import { lessons } from '@/lib/lessons/curriculum';
import type { ChapterOutline } from '@/lib/lessons/types';

const course = getCourse('build-agent');
const { required, electives, requiredCount, electiveCount } = courseStats(course);

export const metadata: Metadata = {
  title: `${course.title}：Agent Lab 的 TypeScript 课程`,
  description: course.summary,
  openGraph: { title: `${course.title} · Agent Lab`, description: `${required.length} 章 ${requiredCount} 节必修课和 ${electiveCount} 节选修课，每节 5～10 分钟，在浏览器里运行。` },
};

/** 「课程目录」窗口：样子取自 /learn 页，列出的课时都能点开。必修表放在沙色亮画框里，选修表放在普通画框里（同一种画框一页最多两节）。 */
function CatalogWindow({ title, meta, lit = true, children }: { title: string; meta: string; lit?: boolean; children: ReactNode }) {
  return (
    <div className={`frame ${lit ? 'frame--lit ' : ''}lab-syllabus-frame`}>
      <div className="ui ui-panel lab-syllabus">
        <div className="lab-win__bar">
          <span className="ui-dots" aria-hidden="true"><i /><i /><i /></span>
          <span className="lab-win__file">{title}</span>
          <span className="ui-spacer" />
          <span className="lab-win__meta">{meta}</span>
        </div>
        {children}
      </div>
    </div>
  );
}

const lessonCount = (chapters: ChapterOutline[]) => chapters.reduce((n, c) => n + c.lessons.length, 0);

function Chapter({ chapter }: { chapter: ChapterOutline }) {
  const elective = chapter.n === 'E';
  return (
    <li className="lab-chapter-row">
      <span className="lab-chapter-row__n">{chapter.n}</span>
      <div className="lab-chapter-row__head">
        <h3>{elective ? '选修' : chapter.title}</h3>
        <p className="muted">{chapter.goal}</p>
      </div>
      <ul className="lab-chapter-row__lessons">
        {chapter.lessons.map(([num, title, id]) => (
          <li key={num}>
            <span className="lab-chapter-row__num">{num}</span>
            {id ? <a href={`/learn/${id}`}>{title}</a> : <span className="muted">{title}</span>}
          </li>
        ))}
      </ul>
    </li>
  );
}

export default function BuildAgentCourse() {
  const half = 4;
  return (
    <>
      <SiteNav base="/" />

      <main id="top">
        <section className="hero hero--split" data-enter aria-labelledby="hero-h">
          <div className="wrap">
            <div className="hero-text grid hero-split">
              <div className="hero-copy span-6">
                <h1 id="hero-h">{course.title}</h1>
                <p className="t-lead">{course.summary}</p>
                <div className="btn-row">
                  <StartLink className="btn btn--primary">{MAIN_ACTION}<Arrow /></StartLink>
                  <a className="btn btn--secondary" href={course.catalogHref}>打开课程目录</a>
                </div>
                <dl className="hero-facts">
                  <div><dt>必修</dt><dd>{required.length} 章 {requiredCount} 节</dd></div>
                  <div><dt>选修</dt><dd>{electiveCount} 节，互不依赖</dd></div>
                  <div><dt>每节</dt><dd>5～10 分钟</dd></div>
                </dl>
              </div>
              <div className="hero-visual frame frame--lit span-6 start-7" role="img" aria-label="结业后下载的压缩包：四个文件，和在本地运行它的两条命令">
                <div className="stage">
                  <div className="at-center lab-bundle-at"><BundlePanel /></div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="section" id="chapters" aria-labelledby="chapters-h">
          <div className="wrap">
            <div className="section-head">
              <h2 id="chapters-h">{required.length} 章必修课。<span className="muted">第 0 到 3 章拼出最小 Agent，再让它接得住追问。</span></h2>
            </div>
            <CatalogWindow title="课程目录 · 必修" meta={`第 0–${half - 1} 章 · ${lessonCount(required.slice(0, half))} 节`}>
              <ol className="lab-chapters">
                {required.slice(0, half).map((c) => <Chapter key={c.n} chapter={c} />)}
              </ol>
            </CatalogWindow>
          </div>
        </section>

        <section className="section" id="chapters-more" aria-labelledby="chapters-more-h">
          <div className="wrap">
            <div className="section-head">
              <h2 id="chapters-more-h">第 4 到 8 章。<span className="muted">每章最后一节是综合课；结业课只给需求和检查。</span></h2>
            </div>
            <CatalogWindow title="课程目录 · 必修" meta={`第 ${half}–${required.length - 1} 章 · ${lessonCount(required.slice(half))} 节`}>
              <ol className="lab-chapters">
                {required.slice(half).map((c) => <Chapter key={c.n} chapter={c} />)}
              </ol>
            </CatalogWindow>
          </div>
        </section>

        {electives && (
          <section className="section" id="electives" aria-labelledby="electives-h">
            <div className="wrap">
              <div className="grid grid--top">
                <div className="span-5 stack-4">
                  <h2 id="electives-h">{electiveCount} 节选修课</h2>
                  <p className="t-lead muted">彼此不依赖，挑感兴趣的学。从 E2 起「运行」默认流式输出；在课时页顶栏配好真实模型后，这几课可以请求 OpenAI 或 DeepSeek。</p>
                </div>
                <div className="span-6 start-7">
                  <CatalogWindow title="课程目录 · 选修" meta={`${electiveCount} 节`} lit={false}>
                    <ul className="lab-electives">
                      {electives.lessons.map(([num, title, id]) => (
                        <li key={num}>
                          <span className="lab-chapter-row__num">{num}</span>
                          <div>
                            {id ? <a href={`/learn/${id}`}>{title}</a> : <span className="muted">{title}</span>}
                            {id && lessons[id] ? <p className="muted">{lessons[id].goal}</p> : null}
                          </div>
                        </li>
                      ))}
                    </ul>
                  </CatalogWindow>
                </div>
              </div>
            </div>
          </section>
        )}
      </main>

      <SiteClosing base="/" title="第一课只有一行要写" line="0.1 课调用一次模型，读出回复文字。打开就能运行。" />
    </>
  );
}
