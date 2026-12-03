import type { Metadata } from 'next';
import { ArchiveBridgeBanner } from '@/components/course/archive-bridge-banner';
import { CourseLink } from '@/components/course/course-link';
import { CourseShell } from '@/components/course/course-shell';
import { chapters } from '@/lib/course/catalog';
import { buildArchiveChaptersSummary } from '@/lib/project-course/site-data';

export const metadata: Metadata = {
  title: '旧版只读归档 · Agent Lab',
  description: '查阅早期 64 节单文件旧课原文与单课旧草稿导出，并定位对应的新版工程课时。',
};

export default function ArchivePage() {
  const chapterSummaries = buildArchiveChaptersSummary();
  const totalLessons = chapterSummaries.reduce((sum, ch) => sum + ch.totalCount, 0);
  const publishedTotal = chapterSummaries.reduce((sum, ch) => sum + ch.publishedCount, 0);

  return (
    <CourseShell chapters={chapters} archive>
      <article className="lesson-article course-document space-y-6">
        <ArchiveBridgeBanner />

        <header className="space-y-3">
          <h1>旧版课时与草稿归档</h1>
          <p className="text-sm leading-relaxed text-muted-foreground">
            保留原来的 {chapterSummaries.length} 章、{totalLessons} 个课号。第 0 至 4 章共 {publishedTotal} 课保留单文件原文与个人旧草稿导出；第 5 至 16 章为原大纲规划课号，正文已直接融入新版工程课程。
          </p>
          <p className="text-sm leading-relaxed text-muted-foreground">
            归档页只供查阅和导出，不运行旧练习，也不会把旧草稿或旧完成标记转成新版工程验收。
          </p>
        </header>

        <ol className="space-y-5">
          {chapterSummaries.map(chapter => {
            const hasPublished = chapter.publishedCount > 0;
            return (
              <li
                key={chapter.id}
                className="border-t border-border pt-4"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="m-0 text-base font-semibold text-foreground">
                    第 {chapter.id} 章 · {chapter.title}
                  </h2>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                    <span className="font-mono bp-tabular">
                      {hasPublished
                        ? `${chapter.publishedCount} / ${chapter.totalCount} 课含归档原文`
                        : `原规划 ${chapter.totalCount} 节（对应新版 ${chapter.mappedPositions.slice(0, 4).join('、')}）`}
                    </span>
                    <CourseLink
                      href={`/knowledge-map?ch=${chapter.id}`}
                      className="text-primary underline"
                    >
                      查看新版映射 →
                    </CourseLink>
                  </div>
                </div>

                {hasPublished ? (
                  <ul className="mt-2.5 grid gap-1.5 sm:grid-cols-2">
                    {chapter.lessons.map(lesson => (
                      <li key={lesson.id} className="text-sm">
                        <CourseLink
                          href={`/lessons/${lesson.id}`}
                          className="text-foreground underline-offset-4 hover:text-primary hover:underline"
                        >
                          <span className="font-mono text-xs text-muted-foreground mr-1.5">
                            {lesson.id}
                          </span>
                          {lesson.title}
                        </CourseLink>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <details className="mt-2">
                    <summary className="text-xs text-muted-foreground">
                      展开原规划课号（{chapter.firstLessonId} 至 {chapter.lastLessonId}，共 {chapter.totalCount} 节）
                    </summary>
                    <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">
                      {chapter.lessons.map(lesson => (
                        <li key={lesson.id} className="text-xs">
                          <CourseLink
                            href={`/lessons/${lesson.id}`}
                            className="text-muted-foreground hover:text-primary hover:underline"
                          >
                            <span className="font-mono mr-1.5">{lesson.id}</span>
                            {lesson.title}
                          </CourseLink>
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
              </li>
            );
          })}
        </ol>
      </article>
    </CourseShell>
  );
}
