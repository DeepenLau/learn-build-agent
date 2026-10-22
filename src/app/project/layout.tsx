import { ProjectContextProvider } from '@/components/course/project-context-provider';
import { ProjectProgressProvider } from '@/components/course/project-progress';
import { ProjectDraftProvider } from '@/components/course/project-draft-provider';

export default function ProjectLayout({ children }: LayoutProps<'/project'>) {
  return <ProjectProgressProvider><ProjectDraftProvider><ProjectContextProvider>{children}</ProjectContextProvider></ProjectDraftProvider></ProjectProgressProvider>;
}
