import type { Metadata } from 'next';
import { Arrow, MAIN_ACTION, SiteClosing, SiteNav } from '@/components/site/chrome';
import { StartLink } from '@/components/site/start-link';
import { CatalogWindow, ChapterRow, lessonCount } from '@/components/site/syllabus';
import { CodingSessionPanel } from '@/components/site/visuals';
import { courseStats, getCourse } from '@/lib/courses';

const course = getCourse('coding-agent');
const { required, requiredCount, electives, electiveCount } = courseStats(course);

export const metadata: Metadata = {
  title: `${course.title}：Agent Lab 的 TypeScript 课程`,
  description: course.summary,
  openGraph: { title: `${course.title} · Agent Lab`, description: `${required.length} 章 ${requiredCount} 节必修和 ${electiveCount} 节选修，照着开源的 pi 写一个能改代码、跑测试的 Agent，在浏览器里运行。` },
};

/** 练习用的小项目：Agent 读写的都是它。内容见 src/lib/lessons/coding/runtime.ts。 */
const PROJECT = [
  ['src/', 'price.js、cart.js、slug.js 三个文件，前两个各有 bug'],
  ['test/', '7 条测试，一开始有 4 条不过，npm test 会真的执行它们'],
  ['AGENTS.md', '两份项目说明：团队约定和 shop 自己的规矩'],
  ['logs/build.log', '一百多行的构建日志，报错在最后'],
  ['.env', '一把假的支付密钥，第 5 章不让 Agent 碰它'],
];

export default function CodingAgentCourse() {
  const half = 4;
  return (
    <>
      <SiteNav base="/" course={course.id} />

      <main id="top">
        <section className="hero hero--split" data-enter aria-labelledby="hero-h">
          <div className="wrap">
            <div className="hero-text grid hero-split">
              <div className="hero-copy span-6">
                <h1 id="hero-h">{course.title}</h1>
                <p className="t-lead">{course.summary}</p>
                <div className="btn-row">
                  <StartLink course={course.id} className="btn btn--primary">{MAIN_ACTION}<Arrow /></StartLink>
                  <a className="btn btn--secondary" href={course.catalogHref}>打开课程目录</a>
                </div>
                <dl className="hero-facts">
                  <div><dt>必修</dt><dd>{required.length} 章 {requiredCount} 节</dd></div>
                  <div><dt>选修</dt><dd>{electiveCount} 节，接上界面</dd></div>
                  <div><dt>参照</dt><dd>开源的 pi</dd></div>
                </dl>
              </div>
              <div className="hero-visual frame frame--lit span-6 start-7" role="img" aria-label="终端里运行 mini pi：先跑 npm test，读两个文件、各改一次，再跑一遍测试，全部通过">
                <div className="stage">
                  <div className="at-center fit" style={{ ['--fit-max' as string]: '440px' }}><CodingSessionPanel /></div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="section" id="chapters" aria-labelledby="chapters-h">
          <div className="wrap">
            <div className="section-head">
              <h2 id="chapters-h">读、改、跑。<span className="muted">第 0 到 3 章写出读文件、改文件和跑命令的工具，Agent 能自己修好测试。</span></h2>
            </div>
            <CatalogWindow title="课程目录" meta={`第 0–${half - 1} 章 · ${lessonCount(required.slice(0, half))} 节`}>
              <ol className="lab-chapters">
                {required.slice(0, half).map((c) => <ChapterRow key={c.n} course={course.id} chapter={c} />)}
              </ol>
            </CatalogWindow>
          </div>
        </section>

        <section className="section" id="chapters-more" aria-labelledby="chapters-more-h">
          <div className="wrap">
            <div className="section-head">
              <h2 id="chapters-more-h">第 4 到 7 章。<span className="muted">项目说明、上下文压缩、安全钩子和会话，最后组装成 mini pi。</span></h2>
            </div>
            <CatalogWindow title="课程目录" meta={`第 ${half}–${required.length - 1} 章 · ${lessonCount(required.slice(half))} 节`}>
              <ol className="lab-chapters">
                {required.slice(half).map((c) => <ChapterRow key={c.n} course={course.id} chapter={c} />)}
              </ol>
            </CatalogWindow>
          </div>
        </section>

        {electives && (
          <section className="section" id="electives" aria-labelledby="electives-h">
            <div className="wrap">
              <div className="section-head">
                <h2 id="electives-h">{electiveCount} 节选修。<span className="muted">学完必修再看，彼此不依赖：让循环报告进度、把 diff 只给人看、没有界面时怎么确认。</span></h2>
              </div>
              <CatalogWindow title="课程目录 · 选修" meta={`${electiveCount} 节`} lit={false}>
                <ol className="lab-chapters">
                  <ChapterRow course={course.id} chapter={electives} />
                </ol>
              </CatalogWindow>
            </div>
          </section>
        )}

        <section className="section" id="project" aria-labelledby="project-h">
          <div className="wrap">
            <div className="grid grid--top">
              <div className="span-5 stack-4">
                <h2 id="project-h">练习项目：小网店 shop</h2>
                <p className="t-lead muted">每节课用的都是同一个 shop 项目，放在浏览器内存里。Agent 读写的是它的文件，npm test 也真的会跑。每次运行前，项目都会恢复原样。</p>
              </div>
              <div className="span-6 start-7">
                <CatalogWindow title="/workspace/shop" meta="每次运行前复原" lit={false}>
                  <ul className="lab-electives">
                    {PROJECT.map(([name, desc]) => (
                      <li key={name}>
                        <div><code>{name}</code><p className="muted">{desc}</p></div>
                      </li>
                    ))}
                  </ul>
                </CatalogWindow>
              </div>
            </div>
          </div>
        </section>
      </main>

      <SiteClosing base="/" course={course.id} title="第一课把一个文件交给模型" line="0.1 课读出 README.md，让模型回答这个项目是做什么的。打开就能运行。" />
    </>
  );
}
