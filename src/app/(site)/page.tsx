import type { Metadata } from 'next';
import { Arrow, MAIN_ACTION, SiteClosing, SiteNav } from '@/components/site/chrome';
import { StartLink } from '@/components/site/start-link';
import { ChecksPanel, ChecksTerminal, CodingSessionPanel, HeroArt, LessonFilePane, LessonListPane, RealModelPanel, StarterOutput, TracePanel, TypingPanel } from '@/components/site/visuals';
import { courses, courseStats } from '@/lib/courses';

const [course, coding] = courses;
const { required, requiredCount, electiveCount } = courseStats(course);
const codingStats = courseStats(coding);

export const metadata: Metadata = {
  title: 'Agent Lab：给 TypeScript 开发者的 Agent 开发课',
  description: '每节课是一段在浏览器里就能运行的 TypeScript 小代码。照着灰色占位代码敲几行，提交后看行为检查和执行轨迹，不需要 API Key。',
  openGraph: {
    title: 'Agent Lab：给 TypeScript 开发者的 Agent 开发课',
    description: '在浏览器里一行行写出能跑的 Agent，每次运行都能看到模型收到了什么。',
  },
};

const FAQ = [
  {
    q: '需要什么基础？',
    a: '会写 TypeScript 就够了：函数、对象、数组和 async/await。课程不讲语法，也不要求你用过任何大模型 API。',
  },
  {
    q: '为什么默认用模拟模型？',
    a: '同一个问题，模拟模型每次回答都一样，检查才稳定，你也不用先买 Key。它的请求和返回结构与 OpenAI Responses API 一致，但只按课程规则回答，不代表真实模型的能力。',
  },
  {
    q: '可以换成真实模型吗？',
    a: '可以。在课时页顶栏填好服务地址、模型名和 Key，「运行」就会请求 OpenAI 或 DeepSeek 等兼容服务；「提交」的检查仍然用模拟模型。',
  },
  {
    q: '学习进度存在哪里？',
    a: '进度、代码草稿和提示的展开状态都存在浏览器的 localStorage 里，不上传服务器。换浏览器或清除站点数据后会从头开始。',
  },
  {
    q: '学完能带走什么？',
    a: '通过结业课 8.1 后可以下载一个压缩包，里面有你写成的 mini-agent.ts 和一份行为检查，用 Bun 或 Node.js 24 在本地运行。',
  },
];

export default function Home() {
  return (
    <>
      {/* type: software
          deal: hero collage, nav nav-centre, close close-type, footer footer-statement, rhythm dark-band, buttons arrow,
                mark arc, ground sand, palette white-link-blue, type figtree, radius sharp
          effect: gradient-mesh in the hero frame; moment: letters-assemble in #statement */}
      <SiteNav />

      <main id="top">
        <section className="hero hero--collage" data-enter aria-labelledby="hero-h">
          <div className="wrap">
            <div className="hero-text grid hero__grid">
              <div className="hero__text span-5">
                <h1 id="hero-h">给 TypeScript 开发者的 Agent 开发课</h1>
                <p className="hero__lead">每节课是一段在浏览器里就能运行的小代码。先运行看问题，再照着灰色占位代码敲几行，提交后看检查结果，也能展开模型收到的每一条 input。</p>
                <div className="btn-row">
                  <StartLink className="btn btn--primary">{MAIN_ACTION}<Arrow /></StartLink>
                  <a className="btn btn--secondary" href={course.href}>查看课程大纲</a>
                </div>
                <p className="hero__proof">{requiredCount} 节必修课，每节 5～10 分钟。不用注册，也不需要 API Key。</p>
              </div>
              <HeroArt />
            </div>
          </div>
        </section>

        <section className="section" id="workspace" aria-labelledby="workspace-h">
          <div className="wrap">
            <div className="grid grid--top">
              <h2 id="workspace-h" className="span-5">课文、编辑器和检查在同一页</h2>
              <div className="span-6 start-7 stack-4">
                <p className="t-lead muted">左边是课文和要做的事，右边是编辑器。这一课要写的几行以灰色显示，运行看输出，提交看检查。</p>
                <a className="link" href="/learn/build-agent/tool-result">打开 1.3 课</a>
              </div>
            </div>
            <div className="ui app fill" role="img" aria-label="课程目录的课时列表，旁边打开着 1.3 课的代码文件，这一课要写的三处依次高亮" data-ui-pause-host="">
              <div className="app__pane app__pane--list"><LessonListPane /></div>
              <div className="app__pane app__pane--open" data-ui-loop=""><LessonFilePane /></div>
            </div>
          </div>
        </section>

        <section className="section" id="how" aria-labelledby="how-h">
          <div className="wrap">
            <div className="section-head">
              <h2 id="how-h">每节课 3 步。<span className="muted">顺序固定：先看到问题，再动手，最后检查。</span></h2>
            </div>
            <div className="grid">
              <article className="card card--row card--open span-4 m-nolift">
                <span className="step-num">1</span>
                <h3>运行起点代码</h3>
                <p>起点代码能跑，结果不对。1.3 课里，用户最后拿到的是一串 JSON。</p>
                <div className="panel"><div className="stage stage--fade-b"><div className="at-rise fit" style={{ ['--fit-max' as string]: '340px', ['--ay' as string]: '40px' }}><StarterOutput /></div></div></div>
              </article>
              <article className="card card--row card--open span-4 m-nolift">
                <span className="step-num">2</span>
                <h3>照着灰色代码敲</h3>
                <p>敲对的字恢复颜色，敲错的标红。按 Tab 补全一行，也可以隐藏提示自己写。</p>
                <div className="panel"><div className="stage stage--fade-b"><div className="at-rise fit" style={{ ['--fit-max' as string]: '340px', ['--ay' as string]: '40px' }}><TypingPanel /></div></div></div>
              </article>
              <article className="card card--row card--open span-4 m-nolift">
                <span className="step-num">3</span>
                <h3>提交，按行为检查</h3>
                <p>平台换几种问法调用你的函数。写法和参考实现不同也能通过。</p>
                <div className="panel"><div className="stage stage--fade-b"><div className="at-rise fit" style={{ ['--fit-max' as string]: '340px', ['--ay' as string]: '40px' }}><ChecksPanel /></div></div></div>
              </article>
            </div>
          </div>
        </section>

        <section className="section" id="statement" data-moment="letters-assemble" aria-labelledby="statement-h">
          <div className="wrap">
            <h2 id="statement-h" className="mo-la__type">看见每一轮</h2>
            <p className="mo-la__sub">每次运行都留下执行轨迹：模型每一轮收到的 input、返回的 output、程序调用了哪个工具，都能点开看。</p>
          </div>
        </section>

        <section className="section ground-inverse" id="trace" aria-labelledby="trace-h">
          <div className="wrap">
            <div className="grid grid--top">
              <div className="span-5 stack-5">
                <h2 id="trace-h">执行轨迹按轮记录</h2>
                <p className="t-lead">模型和工具之间没有直接连接，是你的程序在中间传话。轨迹按顺序记下每次模型请求和工具调用。</p>
                <p className="t-lead">第 2 轮比第 1 轮多出两项，标着 +，就是你在 1.3 课亲手 push 进去的。</p>
                <a className="link" href="/learn/build-agent/tool-result">打开 1.3 课</a>
              </div>
              <div className="frame frame--split frame--lit span-6 start-7" data-visual="">
                <div className="stage stage--fade-br">
                  <div className="at-corner to-edge" style={{ ['--ax' as string]: '56px', ['--ay' as string]: '56px', ['--w' as string]: '520px' }}><TracePanel /></div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="section" id="faq" aria-labelledby="faq-h">
          <div className="wrap">
            <div className="grid grid--top">
              <div className="span-5 stack-4">
                <h2 id="faq-h">常见问题</h2>
                <p className="muted">开始之前，大家最常问这几件事。</p>
                <div className="frame frame--lit lab-faq-visual" role="img" aria-label="课时页里设置真实模型的对话框：服务地址、API Key 和模型名">
                  <div className="stage">
                    <div className="at-center lab-dialog-at"><RealModelPanel /></div>
                  </div>
                </div>
              </div>
              <div className="faq span-6 start-7">
                {FAQ.map(({ q, a }) => (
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
              <h2 id="courses-h" className="span-5">《{course.title}》</h2>
              <div className="span-6 start-7 stack-4">
                <p className="t-lead muted">{course.summary}</p>
                <a className="link" href={course.href}>查看课程大纲</a>
              </div>
            </div>
            <div className="frame frame--hero frame--lit lab-chapter fill">
              <div className="stage">
                <div className="at-rise fit" style={{ ['--fit-max' as string]: '560px', ['--ay' as string]: '40px' }}><ChecksTerminal /></div>
              </div>
            </div>
            <div className="grid lab-facts">
              <div className="span-3"><p className="lab-facts__v">{required.length} 章 {requiredCount} 节</p><p className="muted">必修，按顺序学</p></div>
              <div className="span-3"><p className="lab-facts__v">{electiveCount} 节选修</p><p className="muted">互不依赖，流式输出和 MCP 在这里</p></div>
              <div className="span-3"><p className="lab-facts__v">约 150 行</p><p className="muted">结业时你写成的最小 Agent，可以下载</p></div>
              <div className="span-3"><p className="lab-facts__v">5～10 分钟</p><p className="muted">每节课的长度，学到哪里都记着</p></div>
            </div>
          </div>
        </section>

        <section className="section" id="coding-course" aria-labelledby="coding-course-h">
          <div className="wrap">
            <div className="grid grid--top">
              <h2 id="coding-course-h" className="span-5">《{coding.title}》</h2>
              <div className="span-6 start-7 stack-4">
                <p className="t-lead muted">{coding.summary}</p>
                <a className="link" href={coding.href}>查看课程大纲</a>
              </div>
            </div>
            <div className="frame frame--hero lab-chapter fill">
              <div className="stage">
                <div className="at-rise fit" style={{ ['--fit-max' as string]: '440px', ['--ay' as string]: '40px' }}><CodingSessionPanel /></div>
              </div>
            </div>
            <div className="grid lab-facts">
              <div className="span-4"><p className="lab-facts__v">{codingStats.required.length} 章 {codingStats.requiredCount} 节</p><p className="muted">按顺序学，最后组装成 mini pi；另有 {codingStats.electiveCount} 节选修讲怎么接上界面</p></div>
              <div className="span-4"><p className="lab-facts__v">4 个工具</p><p className="muted">read、write、edit、bash，和 pi 默认给的一样</p></div>
              <div className="span-4"><p className="lab-facts__v">7 条测试</p><p className="muted">练习项目里的测试在浏览器里真的会跑</p></div>
            </div>
          </div>
        </section>

      </main>

      <SiteClosing title="第一课只有一行要写" line="0.1 课调用一次模型，读出回复文字。打开就能运行。" />
    </>
  );
}
