import {CourseShell} from '@/components/course/course-shell';
import {CourseLink} from '@/components/course/course-link';
import {projectNavigation} from '@/lib/project-course/navigation-data';
import {projectStageTitle} from '@/lib/project-course/stages';
import {futureCourses} from '@/lib/project-course/future-courses';
export const metadata={title:'新版课程目录 · Agent Lab'};
export default function CurriculumPage(){
 const main=projectNavigation.filter(lesson=>!lesson.optional),optional=projectNavigation.filter(lesson=>lesson.optional),stages=[...new Set(main.map(lesson=>lesson.stage))];
 return <CourseShell navigation={projectNavigation}><article className="lesson-article course-document space-y-6">
  <h1>沿同一份工程学习</h1><p>已发布主线 {main.length} 课，分为 {stages.length} 个阶段；另有 {optional.length} 课可跳过的模型配置。可以自由跳课，回看时保留当前工程。阅读、使用参考与当前代码验收分别记录。</p>
  <p><CourseLink href="/experience">体验最终工程</CourseLink> · <CourseLink href="/project">查看多文件起点</CourseLink> · <CourseLink href="/knowledge-map">按原知识点查找</CourseLink></p>
  {stages.map(stage=><section key={stage} id={stage}><h2>{stage} · {projectStageTitle(stage)}</h2><ol className="space-y-2">{main.filter(lesson=>lesson.stage===stage).map(lesson=><li key={lesson.id}><CourseLink href={`/project/${lesson.id}`}>{lesson.title}</CourseLink></li>)}</ol></section>)}
  <section id="E0"><h2>E0 · 可跳过的真实模型配置</h2><p>已上线。练习连接固定供应商的模型接口；需要自己的可用账号与Key。主线行为检查始终使用模拟场景。</p><ul>{optional.map(lesson=><li key={lesson.id}><CourseLink href={`/project/${lesson.id}`}>{lesson.title}</CourseLink></li>)}</ul></section>
  <section id="electives" className="space-y-5"><h2>选修与后续课程</h2><p>以下内容尚未上线，只列目标与前置能力。它们不阻塞主线，也没有可运行的课程入口。独立Web与coding课程不替代原知识点的既定范围。</p>{futureCourses.map(course=><section id={course.id} key={course.id}><h3>{course.id.startsWith('E')?course.id+' · ':''}{course.title} · 待上线</h3><p>目标：{course.goal}</p><p>前置：{course.prerequisite}</p></section>)}</section>
 </article></CourseShell>;
}
