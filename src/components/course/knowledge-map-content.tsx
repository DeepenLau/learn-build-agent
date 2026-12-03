import { KnowledgeMapView } from '@/components/course/knowledge-map-view';
import {
  buildKnowledgeMapCatalog,
  type KnowledgeMapCategoryFilter,
} from '@/lib/project-course/site-data';

const validCategories = new Set<KnowledgeMapCategoryFilter>([
  'all',
  '主线',
  '主线＋选修',
  '选做',
  '选修',
  'published',
]);

export async function KnowledgeMapContent({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const query = typeof params.q === 'string' ? params.q.trim() : '';
  const chParam = typeof params.ch === 'string' ? params.ch.trim() : 'all';
  const catParam = typeof params.cat === 'string' ? params.cat.trim() : 'all';

  const catalog = buildKnowledgeMapCatalog();
  const validChapterIds = new Set(catalog.chapters.map(chapter => chapter.id));
  const initialChapter = validChapterIds.has(chParam) ? chParam : 'all';
  const initialCategory: KnowledgeMapCategoryFilter = validCategories.has(
    catParam as KnowledgeMapCategoryFilter,
  )
    ? (catParam as KnowledgeMapCategoryFilter)
    : 'all';

  return (
    <KnowledgeMapView
      catalog={catalog}
      initialQuery={query}
      initialChapter={initialChapter}
      initialCategory={initialCategory}
    />
  );
}
