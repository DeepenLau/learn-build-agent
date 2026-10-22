import { CourseShell } from '@/components/course/course-shell';
import { ProjectWorkspace } from '@/components/course/project-workspace';
import { chapters } from '@/lib/course/catalog';

export default function ProjectPage() {
  return <CourseShell chapters={chapters} currentId="project-minimal" resizable><ProjectWorkspace /></CourseShell>;
}
