import { ProjectProgressProvider } from '@/components/course/project-progress';
import { ProjectDraftProvider } from '@/components/course/project-draft-provider';

export default function ProjectLayout({ children }: LayoutProps<'/project'>) {
  return <ProjectProgressProvider><ProjectDraftProvider>{children}</ProjectDraftProvider></ProjectProgressProvider>;
}
