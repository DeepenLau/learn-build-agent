import { Suspense } from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { BrandHome } from '@/components/brand-mark';
import { ContinueLink, LessonDone, PassedCount } from '@/components/lessons/catalog-status';
import { courses, getCourse } from '@/lib/courses';
import { courseData, isCourseId, lessonHref } from '@/lib/lessons/catalog';
import type { CourseId } from '@/lib/lessons/types';

export function generateStaticParams() {
  return courses.map((course) => ({ courseId: course.id }));
}

export async function generateMetadata({ params }: PageProps<'/learn/[courseId]'>) {
  const { courseId } = await params;
  return { title: isCourseId(courseId) ? `${getCourse(courseId).title} · 课程目录 · Agent Lab` : '课程未找到 · Agent Lab' };
}

// 读取 params 放在 Suspense 里，和课时页一样
export default function CatalogPage({ params }: PageProps<'/learn/[courseId]'>) {
  return (
    <Suspense fallback={<div className="min-h-dvh" />}>
      <Catalog params={params} />
    </Suspense>
  );
}

async function Catalog({ params }: Pick<PageProps<'/learn/[courseId]'>, 'params'>) {
  const { courseId } = await params;
  if (!isCourseId(courseId)) notFound();
  return <CourseCatalog courseId={courseId} />;
}

function CourseCatalog({ courseId }: { courseId: CourseId }) {
  const course = getCourse(courseId);
  const { chapters, lessons } = courseData[courseId];
  return (
    <div className="min-h-dvh text-sm">
      <header className="border-b">
        <div className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <BrandHome />
          <a href={course.href} className="text-muted-foreground transition-colors hover:text-foreground">课程大纲</a>
        </div>
      </header>
      <main className="mx-auto grid w-full max-w-6xl gap-10 px-4 pt-10 pb-24 sm:px-6 lg:grid-cols-[minmax(0,4fr)_minmax(0,7fr)] lg:gap-16 lg:pt-16">
        <div className="lg:sticky lg:top-16 lg:self-start">
          <h1 className="text-3xl leading-tight font-medium tracking-tight sm:text-4xl">{course.title}</h1>
          <p className="mt-4 max-w-md text-[15px] leading-relaxed text-muted-foreground">{course.catalogIntro}</p>
          <PassedCount course={courseId} className="mt-6" />
          <ContinueLink course={courseId} className="mt-5" />
        </div>
        <div>
          {chapters.map((chapter) => {
            const open = chapter.lessons.some(([, , id]) => id && lessons[id]);
            const elective = chapter.n === 'E';
            return (
              <section key={chapter.n} aria-labelledby={`ch-${chapter.n}`} className="grid grid-cols-[2.5rem_minmax(0,1fr)] gap-x-3 border-t py-7 first:border-t-0 first:pt-0">
                <span className="text-xl leading-7 font-medium text-primary tabular-nums">{chapter.n}</span>
                <div>
                  <h2 id={`ch-${chapter.n}`} className="text-base leading-7 font-medium">{elective ? '选修' : chapter.title}</h2>
                  <p className="mt-0.5 text-[13px] text-muted-foreground">{chapter.goal}{!open && ' · 待上线'}</p>
                  <ol className="mt-3">
                    {chapter.lessons.map(([num, title, id]) => {
                      const row = <><span className="w-9 flex-none font-mono text-xs text-muted-foreground">{num}</span><span className="min-w-0 flex-1 truncate">{title}</span></>;
                      return (
                        <li key={num}>
                          {id && lessons[id]
                            ? <Link href={lessonHref(courseId, id)} className="-mx-2 flex items-center gap-3 rounded-sm px-2 py-2 transition-colors hover:bg-muted">{row}<LessonDone course={courseId} id={id} /></Link>
                            : <div className="flex items-center gap-3 py-2 text-muted-foreground">{row}</div>}
                        </li>
                      );
                    })}
                  </ol>
                </div>
              </section>
            );
          })}
        </div>
      </main>
    </div>
  );
}
