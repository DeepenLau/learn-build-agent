import {Suspense} from 'react';
import {CourseShell} from '@/components/course/course-shell';
import {KnowledgeMapContent} from '@/components/course/knowledge-map-content';
import {projectNavigation} from '@/lib/project-course/navigation-data';
export const metadata={title:'原知识点与新版位置 · Agent Lab'};
export default function KnowledgeMapPage({searchParams}:PageProps<'/knowledge-map'>){
 return <CourseShell navigation={projectNavigation}><Suspense fallback={<article className="lesson-article course-document"><h1>原知识点与新版位置</h1><p role="status">正在读取对应表…</p></article>}><KnowledgeMapContent searchParams={searchParams}/></Suspense></CourseShell>;
}
