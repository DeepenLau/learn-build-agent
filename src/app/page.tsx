import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRightIcon } from 'lucide-react';
import { EditorPreview } from '@/components/landing/editor-preview';
import { CheckList, StarterOutput, TracePreview, TypingLine } from '@/components/landing/lesson-previews';
import { inlineCode, SectionHead, SiteFooter, SiteHeader } from '@/components/landing/site-chrome';
import { ContinueLink } from '@/components/lessons/catalog-status';
import { Button } from '@/components/ui/button';
import { courses, courseStats, type Course } from '@/lib/courses';
import { cn } from '@/lib/utils';

export const metadata: Metadata = {
  title: 'Agent Lab · 在浏览器里动手学 Agent 开发',
};

const STEPS = [
  {
    title: '先运行起点代码',
    body: '起点代码能跑，但结果不对。1.3 课里，程序照模型的请求查到了天气，却没把结果交回模型，用户最后拿到的是一串 JSON。',
    visual: <StarterOutput />,
  },
  {
    title: '照着灰色代码敲',
    body: '要写的几行以灰色显示，敲对的字符恢复颜色，敲错的标红。每块占位上面有一行注释，写着这几行在做什么。想自己写，可以隐藏灰色提示。',
    visual: <TypingLine />,
  },
  {
    title: '提交，按行为检查',
    body: '平台换几种问法调用你的函数，逐条检查它做了什么。写法和参考实现不一样也能通过。没通过时只展开第一条，并写出实际拿到的值。',
    visual: <CheckList />,
  },
];

const FAQ = [
  {
    q: '需要什么基础？',
    a: '会写 TypeScript 就够了：函数、对象、数组和 async/await。课程不讲语法，也不要求你用过任何大模型 API。',
  },
  {
    q: '为什么默认用模拟模型？',
    a: '模拟模型对同一个问题每次回答都一样，平台才能写出稳定的检查，你也不用先去买 Key。它的请求和返回结构与 OpenAI Responses API 一致，但只按课程规则回答，不代表真实模型的能力。',
  },
  {
    q: '可以换成真实模型吗？',
    a: '可以。点课时页顶栏的「真实模型」，填好服务地址、模型名和 Key，之后每一课的「运行」都会请求真实模型；「提交」的检查仍然用模拟模型。Key 默认只保留在当前标签页，关掉就清除。',
  },
  {
    q: '学习进度存在哪里？',
    a: '学习进度、代码草稿和提示的展开状态都存在浏览器的 localStorage 里，不上传服务器。换一个浏览器或清除站点数据后，会从头开始。',
  },
];

export default function Home() {
  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <SiteHeader />

      <main className="flex-1">
        <section className="mx-auto grid w-full max-w-6xl items-center gap-12 px-4 pt-14 pb-20 sm:px-6 lg:min-h-[min(760px,calc(100dvh-3.5rem))] lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-14 lg:pt-10">
          <div>
            <p className="font-mono text-xs text-muted-foreground">中文 · TypeScript · 不需要 API Key</p>
            <h1 className="mt-4 text-[32px] leading-[1.2] font-semibold tracking-tight sm:text-[44px]">
              在浏览器里，一行行写出能跑的 Agent
            </h1>
            <p className="mt-5 max-w-lg text-[15px] leading-relaxed text-muted-foreground">
              每节课是一段能直接运行的小代码。先运行，看它哪里不对；再照着灰色占位代码敲几行，提交后马上看到检查结果，还有模型收到的每一条 input。
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-2.5">
              <Button render={<a href="#courses" />} nativeButton={false}>选一门课</Button>
              <Button variant="ghost" render={<a href="#how" />} nativeButton={false}>先看看怎么学</Button>
            </div>
            <p className="mt-5 text-[13px] text-muted-foreground">不用注册。学习进度只存在你的浏览器里。</p>
          </div>
          <EditorPreview className="min-w-0" />
        </section>

        <section id="courses" className="scroll-mt-14 border-t bg-bg-canvas">
          <div className="mx-auto w-full max-w-6xl px-4 py-20 sm:px-6">
            <SectionHead kicker="课程" title="选一门课开始" body={`现在上线 ${courses.length} 门，新课程准备好后会排在这里。`} />
            <ul className="mt-12 grid gap-6 lg:grid-cols-3">
              {courses.map((course, i) => (
                <CourseCard key={course.id} course={course} wide={i === 0} />
              ))}
              <li className="flex min-h-32 flex-col justify-center rounded-xl border border-dashed lg:min-h-48 px-6 py-6 text-sm">
                <p className="font-medium text-muted-foreground">下一门课</p>
                <p className="mt-1.5 leading-relaxed text-muted-foreground">正在准备，上线后会出现在这里。</p>
              </li>
            </ul>
          </div>
        </section>

        <section id="how" className="scroll-mt-14 border-t">
          <div className="mx-auto w-full max-w-6xl px-4 py-20 sm:px-6">
            <SectionHead
              kicker="怎么学"
              title="一节课五到十分钟，只讲一件事"
              body={`每课的代码文件只有几十行，你要写的通常是 3～10 行。顺序固定：先看到问题，再动手，最后由平台检查。下面的例子来自《${courses[0].title}》的 1.3 课。`}
            />
            <ol className="mt-12 grid gap-10 md:grid-cols-3 md:gap-8">
              {STEPS.map((step, i) => (
                <li key={step.title} className="flex min-w-0 flex-col">
                  <div className="flex items-baseline gap-3">
                    <span className="font-mono text-sm text-primary">{i + 1}</span>
                    <h3 className="text-base font-semibold">{step.title}</h3>
                  </div>
                  <p className="mt-2 mb-5 text-sm leading-relaxed text-muted-foreground md:min-h-[4.5rem]">{step.body}</p>
                  {step.visual}
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="trace" className="scroll-mt-14 border-t bg-bg-canvas">
          <div className="mx-auto grid w-full max-w-6xl items-center gap-12 px-4 py-20 sm:px-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-14">
            <SectionHead
              kicker="执行轨迹"
              title="模型收到了什么，每次运行都看得到"
              body={
                <>
                  模型和工具之间没有直接连接，是你的程序在中间传话。轨迹按顺序记下每次模型请求和工具调用，点开就是发给模型的完整 <code className={inlineCode}>input</code>。
                  <br />
                  <br />
                  轨迹里第 2 轮比第 1 轮多出两项，标着 +，它们就是你在 1.3 课亲手 <code className={inlineCode}>push</code> 进去的。
                </>
              }
            />
            <TracePreview />
          </div>
        </section>

        <section id="faq" className="scroll-mt-14 border-t">
          <div className="mx-auto grid w-full max-w-6xl gap-12 px-4 py-20 sm:px-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:gap-14">
            <SectionHead kicker="常见问题" title="开始之前" />
            <dl className="divide-y rounded-xl border bg-background">
              {FAQ.map(({ q, a }) => (
                <div key={q} className="px-5 py-4">
                  <dt className="text-[15px] font-medium">{q}</dt>
                  <dd className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{a}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}

function CourseCard({ course, wide }: { course: Course; wide: boolean }) {
  const { required, requiredCount, electiveCount } = courseStats(course);
  return (
    <li className={cn('flex flex-col rounded-xl border bg-background px-6 py-6', wide && 'lg:col-span-2')}>
      <p className="font-mono text-xs text-muted-foreground">
        {required.length} 章 · {requiredCount} 节必修{electiveCount > 0 && ` + ${electiveCount} 节选修`}
      </p>
      <h3 className="mt-2 text-xl font-semibold tracking-tight">
        <Link href={course.href} className="transition-colors hover:text-primary">{course.title}</Link>
      </h3>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">{course.summary}</p>
      <ol className="mt-5 grid gap-x-6 gap-y-1.5 text-[13px] sm:grid-cols-2">
        {required.map((chapter) => (
          <li key={chapter.n} className="flex min-w-0 gap-2.5">
            <span className="w-4 flex-none font-mono text-xs leading-5 text-primary tabular-nums">{chapter.n}</span>
            <span className="min-w-0 truncate leading-5">{chapter.title}</span>
          </li>
        ))}
      </ol>
      <div className="mt-auto pt-6">
        {/* 学习进度目前只记录这门课的课时；新课程接入进度后再换成各自的"继续学习" */}
        {course.id === 'build-agent' ? (
          <ContinueLink className="">
            <CourseIntroLink href={course.href} />
          </ContinueLink>
        ) : (
          <div className="flex flex-wrap items-center gap-2.5">
            <Button render={<Link href={course.catalogHref} />} nativeButton={false}>开始学习</Button>
            <CourseIntroLink href={course.href} />
          </div>
        )}
      </div>
    </li>
  );
}

function CourseIntroLink({ href }: { href: string }) {
  return (
    <Button variant="ghost" render={<Link href={href} />} nativeButton={false}>
      课程介绍<ArrowRightIcon />
    </Button>
  );
}
