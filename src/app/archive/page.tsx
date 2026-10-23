import {CourseShell} from '@/components/course/course-shell';
import {CourseLink} from '@/components/course/course-link';
import {chapters,lessons} from '@/lib/course/catalog';
export const metadata={title:'旧版只读归档 · Agent Lab'};
export default function ArchivePage(){return <CourseShell chapters={chapters} archive><article className="lesson-article course-document space-y-5">
 <h1>旧版课时与草稿归档</h1><p>保留原来的 {chapters.length} 章、{lessons.length} 个课号。其中 {lessons.filter(lesson=>lesson.status==='published').length} 课曾发布正文，其余是原规划。旧链接仍可打开，个人当前稿、历史稿和完整原文可以查看、导出。</p>
 <p>归档页面不运行旧练习，不修改完成标记，也不把旧稿转成新版工程。旧版手动完成不计入新版验收。</p>
 <p><CourseLink href="/curriculum">进入新版课程目录</CourseLink> · <CourseLink href="/knowledge-map">查找原知识点的新位置</CourseLink></p>
 <ol className="space-y-3">{chapters.map(chapter=><li key={chapter.id}><h2>{chapter.id} · {chapter.title}</h2><ul>{chapter.lessons.map(lesson=><li key={lesson.id}><CourseLink href={`/lessons/${lesson.id}`}>{lesson.id} {lesson.title}</CourseLink> · {lesson.status==='published'?'原已发布':'原规划，正文未发布'}</li>)}</ul></li>)}</ol>
 </article></CourseShell>;}
