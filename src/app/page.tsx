import type { Metadata } from 'next';
import { HomeView } from '@/components/course/home-view';
import {
  buildCurriculumCatalog,
  buildHeroWorkbenchSlices,
} from '@/lib/project-course/site-data';

export const metadata: Metadata = {
  title: 'Agent Lab · 对话式业务助理 Agent 工程实践课程',
  description:
    '围绕同一份可独立导出的 TypeScript 成品工程，用开发提示词推进补丁，在浏览器沙箱跑通业务助理 Agent 验收。',
};

export default function Home() {
  const catalog = buildCurriculumCatalog();
  const slices = buildHeroWorkbenchSlices();
  return <HomeView catalog={catalog} slices={slices} />;
}
