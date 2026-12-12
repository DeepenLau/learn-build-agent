import type { ReactNode } from 'react';
import type { Locale } from '@/i18n/config';
import { lessonHref } from '@/lib/lessons/catalog';
import type { ChapterOutline, CourseId } from '@/lib/lessons/types';

// 课程介绍页共用的「课程目录」窗口和章节行。

/** 「课程目录」窗口：样子取自课程目录页，列出的课时都能点开。必修表放在沙色亮画框里，选修表放在普通画框里（同一种画框一页最多两节）。 */
export function CatalogWindow({ title, meta, lit = true, children }: { title: string; meta: string; lit?: boolean; children: ReactNode }) {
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

export const lessonCount = (chapters: ChapterOutline[]) => chapters.reduce((n, c) => n + c.lessons.length, 0);

export function ChapterRow({
  locale,
  course,
  chapter,
  electivesLabel,
}: {
  locale: Locale;
  course: CourseId;
  chapter: ChapterOutline;
  electivesLabel: string;
}) {
  const elective = chapter.n === 'E';
  return (
    <li className="lab-chapter-row">
      <span className="lab-chapter-row__n">{chapter.n}</span>
      <div className="lab-chapter-row__head">
        <h3>{elective ? electivesLabel : chapter.title}</h3>
        <p className="muted">{chapter.goal}</p>
      </div>
      <ul className="lab-chapter-row__lessons">
        {chapter.lessons.map(([num, title, id]) => (
          <li key={num}>
            <span className="lab-chapter-row__num">{num}</span>
            {id ? <a href={lessonHref(course, id, locale)}>{title}</a> : <span className="muted">{title}</span>}
          </li>
        ))}
      </ul>
    </li>
  );
}
