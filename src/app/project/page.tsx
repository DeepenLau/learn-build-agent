import { CourseShell } from '@/components/course/course-shell';
import { ProjectWorkspace } from '@/components/course/project-workspace';
import { projectNavigation } from '@/lib/project-course/navigation-data';

export default function ProjectPage() {
  return <CourseShell navigation={projectNavigation} currentId="project-minimal" resizable><ProjectWorkspace navigation={projectNavigation} /></CourseShell>;
}
