'use client';

import Link from 'next/link';
import { useMemo } from 'react';
import { PinIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { lessonHref } from '@/lib/lessons/catalog';
import type { ProvidedPreview } from '@/lib/lessons/provided';
import type { CourseId } from '@/lib/lessons/types';
import { highlightLines } from './highlight';

/** 文件栏下面一排已提供的函数，点一个弹出它的实现，不用翻回前面的课。 */
export function ProvidedBar({ course, previews, onPin }: { course: CourseId; previews: ProvidedPreview[]; onPin: (preview: ProvidedPreview) => void }) {
  if (previews.length === 0) return null;
  return (
    <div className="flex flex-none items-center gap-1.5 overflow-x-auto border-b px-3 py-1 text-xs text-muted-foreground">
      <span className="flex-none">已提供</span>
      {previews.map((preview) => (
        <Popover key={preview.name}>
          <PopoverTrigger
            render={<button type="button" className="flex-none rounded-sm px-1.5 py-0.5 font-mono text-[12px] text-foreground hover:bg-muted aria-expanded:bg-muted" />}
          >
            {preview.name}
          </PopoverTrigger>
          <PopoverContent align="start" className="w-[min(40rem,calc(100vw-2rem))] gap-0 p-0">
            <ProvidedView course={course} preview={preview} codeClassName="max-h-[min(24rem,55dvh)]" />
            <div className="flex justify-end border-t px-2 py-1.5">
              <Button variant="ghost" size="xs" onClick={() => onPin(preview)}><PinIcon />固定到下方面板</Button>
            </div>
          </PopoverContent>
        </Popover>
      ))}
    </div>
  );
}

/** 一个已提供函数的说明和代码。弹出卡片和下方面板共用。 */
export function ProvidedView({ course, preview, codeClassName }: { course: CourseId; preview: ProvidedPreview; codeClassName?: string }) {
  const html = useMemo(() => (preview.code ? highlightLines(preview.code).join('\n') : ''), [preview.code]);
  return (
    <div className="flex min-h-0 flex-col">
      <div className="px-3 pt-2.5 pb-2 text-[13px]">
        <div className="flex flex-wrap items-baseline gap-x-2">
          <span className="font-mono font-medium text-foreground">{preview.name}</span>
          <span className="text-xs text-muted-foreground">
            {preview.from
              ? <>出自 <Link href={lessonHref(course, preview.from.id)} className="text-primary hover:underline">{preview.from.num} {preview.from.title}</Link></>
              : preview.code ? '课程模拟的，不用自己写，下面是简化版实现' : '课程模拟的，不用自己写'}
          </span>
        </div>
        {preview.desc && <p className="mt-1 text-muted-foreground">{preview.desc}</p>}
        {preview.note && <p className="mt-1 text-muted-foreground">{preview.note}</p>}
      </div>
      {html && (
        <pre
          className={`m-0 overflow-auto border-t bg-muted/40 px-3 py-2.5 font-mono text-[12.5px] leading-5 whitespace-pre ${codeClassName ?? ''}`}
          dangerouslySetInnerHTML={{ __html: html }}
        />
      )}
    </div>
  );
}
