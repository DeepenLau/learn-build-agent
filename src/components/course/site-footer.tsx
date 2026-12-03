'use client';

import { useState } from 'react';
import { CourseLink as Link } from '@/components/course/course-link';
import { LearningRecordsModal } from '@/components/course/learning-records-modal';

export function SiteFooter({ note }: { note: string }) {
  const [recordsOpen, setRecordsOpen] = useState(false);

  return (
    <footer className="bp-inner-footer">
      <div>{note}</div>
      <div className="flex flex-wrap items-center gap-4">
        <Link href="/curriculum" className="text-muted-foreground hover:text-primary no-underline">
          新版课程目录（108+2 课）
        </Link>
        <Link href="/knowledge-map" className="text-muted-foreground hover:text-primary no-underline">
          原知识点映射（208 项）
        </Link>
        <button
          type="button"
          onClick={() => setRecordsOpen(true)}
          className="cursor-pointer bg-transparent p-0 text-muted-foreground hover:text-primary"
        >
          学习记录与历史草稿备份
        </button>
        <Link href="/archive" className="text-muted-foreground hover:text-primary no-underline">
          旧版 64 课只读归档 (/archive)
        </Link>
      </div>
      <LearningRecordsModal open={recordsOpen} onOpenChange={setRecordsOpen} hideTrigger />
    </footer>
  );
}
