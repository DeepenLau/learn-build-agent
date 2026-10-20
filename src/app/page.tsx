import { CourseShell } from '@/components/course/course-shell';
import { CourseOverview } from '@/components/course/course-overview';
import { chapters } from '@/lib/course/catalog';

export default function Home() {
  return <CourseShell chapters={chapters}><CourseOverview chapters={chapters} /></CourseShell>;
}
