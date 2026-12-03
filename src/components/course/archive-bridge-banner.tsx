import { CourseLink as Link } from '@/components/course/course-link';

export interface ArchiveBridgeBannerProps {
  /** Optional legacy lesson id so the knowledge-map link jumps straight to it. */
  lessonId?: string;
}

export function ArchiveBridgeBanner({ lessonId }: ArchiveBridgeBannerProps) {
  const knowledgeHref = lessonId
    ? `/knowledge-map?q=${encodeURIComponent(lessonId)}`
    : '/knowledge-map';

  return (
    <div className="bp-archive-bridge" role="region" aria-label="旧版归档返回新版入口">
      <div className="min-w-0 leading-relaxed">
        <strong>旧版只读归档</strong> · 保留早期第 0 至 4 章 64 节单文件旧课原文与个人旧草稿导出；旧版完成标记不计入新版工程验收。
      </div>
      <div className="flex flex-wrap items-center gap-2 shrink-0">
        <Link href={knowledgeHref} className="bp-btn-surface bp-compact">
          查找知识点在新版的位置
        </Link>
        <Link href="/curriculum" className="bp-btn-primary bp-compact">
          返回新版 108 课目录 →
        </Link>
      </div>
    </div>
  );
}
