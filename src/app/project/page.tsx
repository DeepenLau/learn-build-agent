import type { Metadata } from 'next';
import { ProjectEntryRedirect } from '@/components/course/project-entry-redirect';
import { buildCurriculumCatalog } from '@/lib/project-course/site-data';

export const metadata: Metadata = {
  title: '进入课程工作区 · Agent Lab',
  description: '按本地学习进度自动进入上次停留课时或主线第 1 课。',
};

export default function ProjectPage() {
  const catalog = buildCurriculumCatalog();
  return (
    <ProjectEntryRedirect
      lessons={catalog.lessons}
      requiredTotal={catalog.requiredTotal}
    />
  );
}
