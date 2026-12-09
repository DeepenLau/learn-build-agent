import type { Metadata } from 'next';
import Link from 'next/link';
import { ChevronRightIcon } from 'lucide-react';
import { inlineCode, SectionHead, SiteFooter, SiteHeader } from '@/components/landing/site-chrome';
import { ContinueLink } from '@/components/lessons/catalog-status';
import { Button } from '@/components/ui/button';
import { courseStats, getCourse } from '@/lib/courses';
import { cn } from '@/lib/utils';

const course = getCourse('build-agent');
const { required, electives, requiredCount, electiveCount } = courseStats(course);

export const metadata: Metadata = {
  title: `${course.title} · Agent Lab`,
  description: course.summary,
};

const BUNDLE = [
  ['mini-agent.ts', '你的最小 Agent 主文件'],
  ['runtime.ts', '课程提供的模型客户端和天气、待办工具'],
  ['checks.ts', '和网页上 8.1 一致的行为检查'],
  ['README.md', '本地运行和切换真实模型的说明'],
];

export default function BuildAgentCourse() {
  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <SiteHeader action={<Button variant="outline" render={<Link href={course.catalogHref} />} nativeButton={false}>课程目录</Button>} />

      <main className="flex-1">
        <section className="mx-auto w-full max-w-6xl px-4 pt-12 pb-16 sm:px-6">
          <nav aria-label="位置" className="flex items-center gap-1 text-[13px] text-muted-foreground">
            <Link href="/#courses" className="transition-colors hover:text-foreground">课程</Link>
            <ChevronRightIcon className="size-3.5" />
            <span className="text-foreground">{course.title}</span>
          </nav>
          <h1 className="mt-4 text-[32px] leading-[1.2] font-semibold tracking-tight sm:text-[40px]">{course.title}</h1>
          <p className="mt-4 max-w-2xl text-[15px] leading-relaxed text-muted-foreground">{course.summary}</p>
          <dl className="mt-6 flex flex-wrap gap-x-8 gap-y-3 text-sm">
            <Stat label="必修" value={`${required.length} 章 ${requiredCount} 节`} />
            <Stat label="选修" value={`${electiveCount} 节，互不依赖`} />
            <Stat label="每节" value="5～10 分钟" />
            <Stat label="语言" value="TypeScript" />
          </dl>
          <ContinueLink className="mt-8">
            <Button variant="ghost" render={<Link href={course.catalogHref} />} nativeButton={false}>查看课程目录</Button>
          </ContinueLink>
        </section>

        <section id="chapters" className="scroll-mt-14 border-t bg-bg-canvas">
          <div className="mx-auto w-full max-w-6xl px-4 py-20 sm:px-6">
            <SectionHead
              kicker="大纲"
              title={`${required.length} 章必修共 ${requiredCount} 节，另有 ${electiveCount} 节选修`}
              body="从调用一次模型开始，到给循环装刹车、管理上下文、处理重试、守住安全边界，再到用评测判断 Agent 变好还是变坏。每章最后一节是综合课，把本章写过的几段拼起来。"
            />
            <ol className="mt-12 divide-y rounded-xl border bg-background">
              {required.map((chapter) => (
                <li key={chapter.n} className="grid gap-x-8 gap-y-3 px-5 py-5 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
                  <ChapterHead n={String(chapter.n)} title={chapter.title} goal={chapter.goal} />
                  <LessonList lessons={chapter.lessons} />
                </li>
              ))}
            </ol>
            {electives && (
              <div className="mt-6 grid gap-x-8 gap-y-3 rounded-xl border border-dashed px-5 py-5 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
                <ChapterHead n="E" title="选修" goal={`彼此不依赖，挑感兴趣的学：${electives.goal}。`} muted />
                <LessonList lessons={electives.lessons} />
              </div>
            )}
          </div>
        </section>

        <section className="border-t">
          <div className="mx-auto grid w-full max-w-6xl items-center gap-12 px-4 py-20 sm:px-6 lg:grid-cols-2 lg:gap-14">
            <SectionHead
              kicker="结业"
              title="把你写的 Agent 带回本地运行"
              body={
                <>
                  通过结业课 8.1 后，可以下载一个压缩包，里面的 <code className={inlineCode}>mini-agent.ts</code> 由你在各章综合课写的代码拼成。没设置密钥时它用模拟模型运行；设置 <code className={inlineCode}>OPENAI_API_KEY</code> 后，请求交给 OpenAI 的真实模型，再加上服务地址和模型名就能换成 DeepSeek。
                </>
              }
            />
            <div className="overflow-hidden rounded-xl border bg-background">
              <div className="border-b bg-bg-canvas px-4 py-2.5 font-mono text-xs text-muted-foreground">my-mini-agent.zip</div>
              <ul className="divide-y text-[13px]">
                {BUNDLE.map(([name, desc]) => (
                  <li key={name} className="flex gap-4 px-4 py-2.5">
                    <span className="w-28 flex-none font-mono">{name}</span>
                    <span className="min-w-0 text-muted-foreground">{desc}</span>
                  </li>
                ))}
              </ul>
              <pre className="overflow-x-auto border-t bg-code-surface/60 px-4 py-3.5 font-mono text-[12.5px] leading-6">
                <span className="text-muted-foreground"># 模拟模型，不需要密钥</span>{'\n'}
                bun mini-agent.ts{'\n\n'}
                <span className="text-muted-foreground"># 换成真实模型</span>{'\n'}
                OPENAI_API_KEY=<span className="text-role-agent">你的密钥</span> bun mini-agent.ts
              </pre>
            </div>
          </div>
        </section>

        <section className="border-t">
          <div className="mx-auto flex w-full max-w-6xl flex-col items-start gap-6 px-4 py-16 sm:px-6 md:flex-row md:items-center md:justify-between">
            <div>
              <h2 className="text-xl font-semibold tracking-tight">第一课只有一行要写</h2>
              <p className="mt-1.5 text-sm text-muted-foreground">0.1 调用一次模型，读出回复文字。打开就能运行。</p>
            </div>
            <ContinueLink className="" />
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline gap-2">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-medium">{value}</dd>
    </div>
  );
}

function ChapterHead({ n, title, goal, muted }: { n: string; title: string; goal: string; muted?: boolean }) {
  return (
    <div className="flex gap-4">
      <span className={cn('w-6 flex-none font-mono text-xl leading-7 tabular-nums', muted ? 'text-muted-foreground' : 'text-primary')}>{n}</span>
      <div className="min-w-0">
        <h3 className="text-[15px] leading-7 font-semibold">{title}</h3>
        <p className="mt-0.5 text-[13px] leading-relaxed text-muted-foreground">{goal}</p>
      </div>
    </div>
  );
}

function LessonList({ lessons }: { lessons: [string, string, string?][] }) {
  return (
    <ul className="grid gap-x-6 gap-y-1.5 text-[13px] sm:grid-cols-2">
      {lessons.map(([num, title, id]) => (
        <li key={num} className="flex min-w-0 gap-2.5">
          <span className="w-6 flex-none font-mono text-xs leading-5 text-muted-foreground">{num}</span>
          {id ? (
            <Link href={`/learn/${id}`} className="min-w-0 leading-5 transition-colors hover:text-primary">{title}</Link>
          ) : (
            <span className="min-w-0 leading-5 text-muted-foreground">{title}</span>
          )}
        </li>
      ))}
    </ul>
  );
}
