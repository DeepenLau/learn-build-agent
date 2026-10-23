import type {ProjectNavigationItem} from '@/lib/project-course/navigation';
import {CourseLink} from './course-link';
export function ProjectLessonNavigation({items,currentId}:{items:ProjectNavigationItem[];currentId?:string}){
 const current=items.find(item=>item.id===currentId),main=items.filter(item=>!item.optional),previous=current&&main.filter(item=>item.order<current.order).at(-1),next=current?main.find(item=>item.order>current.order):main[0];
 return <nav aria-label="工程课时导航" className="project-course-nav">
  <CourseLink href="/project">多文件起点</CourseLink><CourseLink href="/curriculum">全部阶段与课时</CourseLink>
  {previous&&<CourseLink href={`/project/${previous.id}`}>上一主线课：{previous.title}</CourseLink>}
  {next&&<CourseLink href={`/project/${next.id}`}>下一主线课：{next.title}</CourseLink>}
 </nav>;
}
