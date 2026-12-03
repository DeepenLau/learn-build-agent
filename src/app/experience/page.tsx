import { ProjectExperience } from '@/components/course/project-experience';
import { finalProject, stageReferences } from '@/lib/project-course/final-project';

export const metadata = { title: '成品体验 · Agent Lab' };

export default function ExperiencePage() {
  return <ProjectExperience finalProject={finalProject} stages={stageReferences} />;
}
