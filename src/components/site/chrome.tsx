import type { CourseId } from '@/lib/lessons/types';
import { StartLink } from './start-link';

// 首页和课程介绍页共用的顶栏和收尾页脚，用套件的类名（public/assets/system.css）。
// base：首页上是 ''（锚点留在本页），其他页是 '/'（回到首页的对应分区）。
// course：「开始学习」链到哪门课，课程介绍页传自己的课程。

export const MAIN_ACTION = '开始学习';

export function Arrow() {
  return (
    <svg className="m-arrow" viewBox="0 0 12 12" aria-hidden="true">
      <path className="m-arrow__stem" d="M1 6h8" />
      <path className="m-arrow__head" d="M4.5 2.5 8 6l-3.5 3.5" />
    </svg>
  );
}

function Logo({ base }: { base: string }) {
  return (
    <a className="nav__logo" href={base ? '/' : '#top'}>
      <span className="mark" data-mark="arc" aria-hidden="true" />Agent Lab
    </a>
  );
}

const Chevron = () => (
  <svg className="chev" viewBox="0 0 12 12" aria-hidden="true">
    <path d="M3 4.5l3 3 3-3" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export function SiteNav({ base = '', course = 'build-agent' }: { base?: string; course?: CourseId }) {
  return (
    <header className="nav nav--centre">
      <div className="wrap nav__bar">
        <a className="skip-link" href="#top">跳到正文</a>
        <Logo base={base} />
        <nav className="nav__links" aria-label="主导航">
          <div className="nav__item">
            <a className="nav__link" href={`${base}#courses`}>课程 <Chevron /></a>
            <div className="nav__menu">
              <div className="wrap grid">
                <div className="menu-col span-4">
                  <p className="t-label">从零写一个 Agent</p>
                  <a href="/courses/build-agent">课程大纲<span>9 章必修和 8 节选修的全部课时</span></a>
                  <a href="/learn/build-agent">课程目录<span>按章节列出课时和你的通过记录</span></a>
                </div>
                <div className="menu-col span-4">
                  <p className="t-label">从 0 写一个 coding agent</p>
                  <a href="/courses/coding-agent">课程大纲<span>8 章 28 节必修和 3 节选修，照着 pi 写一个能改代码的 Agent</span></a>
                  <a href="/learn/coding-agent">课程目录<span>按章节列出课时和你的通过记录</span></a>
                </div>
                <div className="menu-col span-4">
                  <p className="t-label">先试一节</p>
                  <a href="/learn/build-agent/first-call">0.1 调用一次模型<span>只有一行要写，打开就能运行</span></a>
                  <a href="/learn/build-agent/tool-result">1.3 把工具结果交回模型<span>首页例子用的就是这一课</span></a>
                </div>
              </div>
            </div>
          </div>
          <div className="nav__item"><a className="nav__link" href={`${base}#workspace`}>课时页</a></div>
          <div className="nav__item"><a className="nav__link" href={`${base}#how`}>学法</a></div>
          <div className="nav__item"><a className="nav__link" href={`${base}#trace`}>轨迹</a></div>
          <div className="nav__item"><a className="nav__link" href={`${base}#faq`}>问题</a></div>
        </nav>
        <div className="nav__actions">
          <StartLink course={course} className="btn btn--primary">{MAIN_ACTION}</StartLink>
        </div>
        <button className="nav__toggle" type="button" aria-expanded="false" aria-label="打开菜单">
          <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M2 5h14M2 13h14" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
        </button>
      </div>
    </header>
  );
}

export function SiteClosing({ base = '', course = 'build-agent', title, line }: { base?: string; course?: CourseId; title: string; line: string }) {
  return (
    <footer className="footer closing footer--statement" id="contact" aria-labelledby="close-h">
      <div className="wrap">
        <div className="closing__cta close--type">
          <div className="section-head">
            <h2 id="close-h">{title}</h2>
            <p>{line}</p>
          </div>
          <StartLink course={course} className="btn btn--primary btn--xl btn--wide">{MAIN_ACTION}<Arrow /></StartLink>
        </div>
        <div className="closing__links">
          <div className="grid">
            <div className="span-6 stack-4">
              <Logo base={base} />
              <p className="footer__lede">中文 Agent 开发课程。每节课在浏览器里写完、运行、检查。</p>
            </div>
            <div className="span-2 footer__col">
              <h3>课程</h3>
              <ul>
                <li><a href="/courses/build-agent">从零写一个 Agent</a></li>
                <li><a href="/courses/coding-agent">从 0 写一个 coding agent</a></li>
              </ul>
            </div>
            <div className="span-2 footer__col">
              <h3>学法</h3>
              <ul>
                <li><a href={`${base}#workspace`}>课时页</a></li>
                <li><a href={`${base}#how`}>三个步骤</a></li>
                <li><a href={`${base}#trace`}>执行轨迹</a></li>
              </ul>
            </div>
            <div className="span-2 footer__col">
              <h3>开始之前</h3>
              <ul>
                <li><a href={`${base}#faq`}>常见问题</a></li>
                <li><a href="/learn/build-agent/first-call">第一课</a></li>
              </ul>
            </div>
          </div>
          <div className="footer__legal">
            <span>&copy; 2026 Agent Lab</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
