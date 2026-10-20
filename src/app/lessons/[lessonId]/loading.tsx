import { CourseShell } from '@/components/course/course-shell';
import { chapters } from '@/lib/course/catalog';

export default function LoadingLesson() { return <CourseShell chapters={chapters}><p className="lesson-article" role="status">正在打开课时…</p></CourseShell>; }
