import { Suspense } from 'react';
import type { Metadata } from 'next';
import { KnowledgeMapContent } from '@/components/course/knowledge-map-content';
import { SiteTopRail } from '@/components/course/site-top-rail';
import { buildCurriculumCatalog } from '@/lib/project-course/site-data';

export const metadata: Metadata = {
  title: '原知识点与新版位置 · Agent Lab',
  description: '检索原 17 章 208 项知识点在新版 108 课工程中的承载课时、源码锚点与验收规则。',
};

export default function KnowledgeMapPage({ searchParams }: PageProps<'/knowledge-map'>) {
  const catalog = buildCurriculumCatalog();
  return (
    <div className="bp-outer-shell">
      <a className="skip-to-content" href="#main-stage">
        跳至知识点映射
      </a>
      <SiteTopRail
        activePage="knowledge"
        lessons={catalog.lessons}
        requiredTotal={catalog.requiredTotal}
      />
      <main id="main-stage" className="bp-outer-main">
        <Suspense
          fallback={
            <div className="bp-wrap bp-catalog-page">
              <h1 className="bp-page-h1">原知识点与新版工程位置映射</h1>
              <p role="status" className="text-sm text-muted-foreground">
                正在读取 208 项知识点对应表…
              </p>
            </div>
          }
        >
          <KnowledgeMapContent searchParams={searchParams} />
        </Suspense>
      </main>
    </div>
  );
}
