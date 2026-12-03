import type { Metadata } from 'next';
import { CurriculumView } from '@/components/course/curriculum-view';
import { futureCourses } from '@/lib/project-course/future-courses';
import { buildCurriculumCatalog } from '@/lib/project-course/site-data';

export const metadata: Metadata = {
  title: '新版课程目录 · Agent Lab',
  description: '浏览 S1 至 S10 共 108 节必修课时、E0 真实模型连接选做课与三态学习进度。',
};

export default function CurriculumPage() {
  const catalog = buildCurriculumCatalog();
  return <CurriculumView catalog={catalog} futureCourses={futureCourses} />;
}
