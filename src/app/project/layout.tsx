import { ProjectDraftProvider } from '@/components/course/project-draft-provider';

export default function ProjectLayout({ children }: LayoutProps<'/project'>) {
  return <ProjectDraftProvider>{children}</ProjectDraftProvider>;
}
