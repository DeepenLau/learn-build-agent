import { CourseShell } from '@/components/course/course-shell';
import { ProjectExperience } from '@/components/course/project-experience';
import { projectNavigation } from '@/lib/project-course/navigation-data';
import { finalProject, stageReferences } from '@/lib/project-course/final-project';

export const metadata = { title: '体验业务助理 · Agent Lab' };

export default function ExperiencePage() {
  return <CourseShell navigation={projectNavigation}><ProjectExperience finalProject={finalProject} stages={stageReferences} /></CourseShell>;
}
