import Link from 'next/link';
import { ContinueLink, LessonDone } from '@/components/lessons/catalog-status';
import { curriculum, lessons } from '@/lib/lessons/curriculum';

export const metadata = { title: '课程目录 · Agent Lab' };

export default function CatalogPage() {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 pt-10 pb-20 text-sm sm:px-6">
      <header className="mb-8">
        <Link href="/" className="font-semibold tracking-tight">Agent Lab</Link>
        <h1 className="mt-3 text-2xl font-semibold tracking-tight">从零写一个 Agent</h1>
        <p className="mt-2 max-w-xl leading-relaxed text-muted-foreground">
          每课是一段能直接运行的小代码。先运行，看看它哪里不对；再照着灰色提示敲几行，提交后马上知道对不对。模型是课程提供的模拟模型，不需要 API Key。
        </p>
        <ContinueLink />
      </header>
      {curriculum.map((chapter) => {
        const open = chapter.lessons.some(([, , id]) => id && lessons[id]);
        return (
          <section key={chapter.n} className="mb-7">
            <h2 className="text-[15px] font-semibold">{chapter.n === 'E' ? '' : `第 ${chapter.n} 章 · `}{chapter.title}</h2>
            <p className="mb-2 text-[13px] text-muted-foreground">{chapter.goal}{!open && ' · 待上线'}</p>
            <ol className="divide-y rounded-lg border">
              {chapter.lessons.map(([num, title, id]) => {
                const row = <><span className="w-9 flex-none font-mono text-xs text-muted-foreground">{num}</span><span className="min-w-0 flex-1 truncate">{title}</span></>;
                return (
                  <li key={num}>
                    {id && lessons[id]
                      ? <Link href={`/learn/${id}`} className="flex items-center gap-3 px-3 py-2.5 hover:bg-muted">{row}<LessonDone id={id} /></Link>
                      : <div className="flex items-center gap-3 px-3 py-2.5 text-muted-foreground">{row}</div>}
                  </li>
                );
              })}
            </ol>
          </section>
        );
      })}
    </main>
  );
}
