import { ProjectContextProvider } from '@/components/course/project-context-provider';

export default function ProjectLayout({ children }: LayoutProps<'/project'>) {
  return <ProjectContextProvider>{children}</ProjectContextProvider>;
}
