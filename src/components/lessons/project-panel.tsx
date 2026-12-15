'use client';

import { createContext, useContext, useMemo, useState } from 'react';
import { ChevronDownIcon, ChevronRightIcon, FileIcon, FolderIcon } from 'lucide-react';
import { useI18n } from '@/components/i18n-provider';
import { cn } from '@/lib/utils';
import { courseDisplayPath } from '@/lib/lessons/project-files';
import { buildTree, diffFileLines, splitLines, type FileStatus, type ProjectFile, type TreeNode } from '@/lib/lessons/coding/project-view';
import type { CourseId } from '@/lib/lessons/types';
import { escapeHtml, highlightLines } from './highlight';

// 「项目」页签：左边 shop 项目的目录树，右边只读查看文件。运行中和运行过以后可以切到「运行中 / 运行后」，看 Agent 改了哪些文件、改了哪几行

export type ProjectSide = 'start' | 'after';

/** 课文和轨迹里的文件路径点了能跳到「项目」页签。resolve 把路径换成项目里存在的文件，不存在就是 null。 */
export const ProjectLinkContext = createContext<{ resolve: (target: string) => string | null; open: (path: string) => void } | null>(null);
export const useProjectLink = () => useContext(ProjectLinkContext);

const STATUS_META: Record<FileStatus, { mark: string; className: string }> = {
  added: { mark: 'A', className: 'text-role-agent' },
  modified: { mark: 'M', className: 'text-status-amber' },
  removed: { mark: 'D', className: 'text-destructive' },
};

/** 只有 JavaScript 和 JSON 着色，其他文件按原样显示。 */
const renderLines = (path: string, text: string) => (/\.(c|m)?js$|\.json$/.test(path) ? highlightLines(text) : splitLines(text).map(escapeHtml));

interface ProjectPanelProps {
  course?: CourseId;
  start: ProjectFile[];
  /** 上一次运行之后的文件，没运行过是 null。运行中是到目前为止的文件。 */
  after: ProjectFile[] | null;
  /** 正在运行：after 还会变。 */
  live?: boolean;
  side: ProjectSide;
  onSide: (side: ProjectSide) => void;
  selected: string | null;
  onSelect: (path: string) => void;
}

export function ProjectPanel({ course = 'coding-agent', start, after, live = false, side, onSide, selected, onSelect }: ProjectPanelProps) {
  const { messages, t } = useI18n();
  const pm = messages.project;
  const displayPath = (path: string) => courseDisplayPath(path, course);
  const showAfter = side === 'after' && after != null;
  const files = showAfter ? after : start;
  const tree = useMemo(() => buildTree(files), [files]);
  const changed = after?.filter((f) => f.status) ?? [];
  // 没选过文件时：运行后先看第一个改动，否则看这一课新加的文件，再不然看 README
  const fallback = (showAfter && changed[0]) || files.find((f) => f.isNew) || files.find((f) => f.path.endsWith('/README.md')) || files[0];
  const current = files.find((f) => f.path === selected) ?? (selected ? null : fallback);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex flex-none flex-wrap items-center gap-x-3 gap-y-1.5 border-b px-3 py-1.5 text-xs text-muted-foreground">
        {after && (
          <div role="group" aria-label={pm.sideGroupAria} className="flex rounded-md border p-0.5">
            {(['start', 'after'] as const).map((s) => (
              <button key={s} type="button" aria-pressed={side === s} onClick={() => onSide(s)} className="rounded-sm px-2 py-0.5 hover:text-foreground aria-pressed:bg-muted aria-pressed:text-foreground">
                {s === 'start' ? pm.sideStart : live ? pm.sideLive : pm.sideAfter}
              </button>
            ))}
          </div>
        )}
        <span className="min-w-0 truncate">
          {!after ? pm.descInitial
            : !showAfter ? pm.descStart
            : live ? (changed.length ? t(pm.descLive, { count: changed.length }) : pm.descLiveUnchanged)
            : changed.length ? t(pm.descChanged, { count: changed.length }) : pm.descUnchanged}
        </span>
        <select
          aria-label={pm.selectFileAria}
          className="ml-auto h-7 max-w-full min-w-0 rounded-md border bg-background px-1.5 font-mono text-xs text-foreground sm:hidden"
          value={current?.path ?? ''}
          onChange={(e) => onSelect(e.target.value)}
        >
          {!current && <option value="">{pm.selectFilePlaceholder}</option>}
          {files.map((f) => <option key={f.path} value={f.path}>{(f.status ? STATUS_META[f.status].mark + ' ' : '') + displayPath(f.path)}</option>)}
        </select>
      </div>
      <div className="flex min-h-0 flex-1">
        <nav aria-label={pm.projectFilesAria} className="w-56 flex-none overflow-auto border-r py-1 max-sm:hidden">
          <Tree nodes={tree} depth={0} selected={current?.path ?? null} onSelect={onSelect} />
        </nav>
        <div className="flex min-w-0 flex-1 flex-col">
          {current
            ? <FileView file={current} showDiff={showAfter} formatPath={displayPath} />
            : <p className="px-3.5 py-3 text-[13px] text-muted-foreground">{showAfter ? pm.missingAfter : pm.missingStart}{selected && <> <span className="font-mono" dir="ltr">{displayPath(selected)}</span></>}</p>}
        </div>
      </div>
    </div>
  );
}

function Tree({ nodes, depth, selected, onSelect }: { nodes: TreeNode[]; depth: number; selected: string | null; onSelect: (path: string) => void }) {
  return (
    <ul className="m-0 list-none p-0">
      {nodes.map((node) => node.children
        ? <DirRow key={node.path} node={node} depth={depth} selected={selected} onSelect={onSelect} />
        : <li key={node.path}><FileRow node={node} depth={depth} active={node.path === selected} onSelect={onSelect} /></li>)}
    </ul>
  );
}

const indent = (depth: number) => ({ paddingInlineStart: `${0.5 + depth * 0.75}rem` });

function DirRow({ node, depth, selected, onSelect }: { node: TreeNode; depth: number; selected: string | null; onSelect: (path: string) => void }) {
  const [open, setOpen] = useState(true);
  const Chevron = open ? ChevronDownIcon : ChevronRightIcon;
  return (
    <li>
      <button type="button" aria-expanded={open} onClick={() => setOpen((v) => !v)} style={indent(depth)} className="flex w-full items-center gap-1 py-0.5 pe-2 text-start font-mono text-[12.5px] text-muted-foreground hover:bg-muted hover:text-foreground">
        <Chevron className="size-3 flex-none" />
        <FolderIcon className="size-3.5 flex-none" />
        <span className="truncate">{node.name}</span>
      </button>
      {open && <Tree nodes={node.children!} depth={depth + 1} selected={selected} onSelect={onSelect} />}
    </li>
  );
}

function FileRow({ node, depth, active, onSelect }: { node: TreeNode; depth: number; active: boolean; onSelect: (path: string) => void }) {
  const { messages } = useI18n();
  const pm = messages.project;
  const statusLabel = (s: FileStatus) => (s === 'added' ? pm.statusAdded : s === 'modified' ? pm.statusModified : pm.statusRemoved);
  const file = node.file!;
  const status = file.status && STATUS_META[file.status];
  return (
    <button
      type="button"
      aria-current={active || undefined}
      title={file.status ? statusLabel(file.status) : file.isNew ? pm.newInLesson : undefined}
      onClick={() => onSelect(file.path)}
      style={indent(depth)}
      className={cn('flex w-full items-center gap-1 py-0.5 pe-2 text-start font-mono text-[12.5px] hover:bg-muted', active && 'bg-muted text-foreground', file.status === 'removed' && 'line-through')}
    >
      <span className="size-3 flex-none" />
      <FileIcon className="size-3.5 flex-none text-muted-foreground" />
      <span className={cn('min-w-0 flex-1 truncate', status?.className)}>{node.name}</span>
      {status
        ? <span className={cn('flex-none text-[11px] font-medium', status.className)}>{status.mark}</span>
        : file.isNew && <span className="flex-none rounded-sm bg-primary-soft px-1 font-sans text-[11px] text-primary-soft-foreground">{pm.newBadge}</span>}
    </button>
  );
}

const ROW_TONE = { same: '', add: 'bg-role-agent-soft', del: 'bg-destructive/10' } as const;
const SIGN = { same: ' ', add: '+', del: '-' } as const;

function FileView({ file, showDiff, formatPath }: { file: ProjectFile; showDiff: boolean; formatPath: (path: string) => string }) {
  const { messages } = useI18n();
  const pm = messages.project;
  const statusLabel = (s: FileStatus) => (s === 'added' ? pm.statusAdded : s === 'modified' ? pm.statusModified : pm.statusRemoved);
  const status = showDiff && file.status ? STATUS_META[file.status] : null;
  const rows = useMemo(() => {
    if (!status) return renderLines(file.path, file.content).map((html, i) => ({ kind: 'same' as const, no: i + 1, html }));
    if (file.status === 'removed') return renderLines(file.path, file.before ?? '').map((html, i) => ({ kind: 'del' as const, no: i + 1, html }));
    if (file.status === 'added') return renderLines(file.path, file.content).map((html, i) => ({ kind: 'add' as const, no: i + 1, html }));
    const oldLines = renderLines(file.path, file.before ?? ''), newLines = renderLines(file.path, file.content);
    return diffFileLines(file.before ?? '', file.content).map((d) => ({
      kind: d.kind,
      no: d.newNo ?? d.oldNo!,
      html: d.kind === 'del' ? oldLines[d.oldNo! - 1] ?? '' : newLines[d.newNo! - 1] ?? '',
    }));
  }, [file, status]);
  const added = rows.filter((r) => r.kind === 'add').length, removed = rows.filter((r) => r.kind === 'del').length;

  return (
    <>
      <div className="flex flex-none flex-wrap items-baseline gap-x-2 border-b px-3 py-1.5 text-xs">
        <span dir="ltr" className={cn('font-mono text-[12.5px] text-foreground', file.status === 'removed' && showDiff && 'line-through')}>{formatPath(file.path)}</span>
        {status && file.status && <span className={status.className}>{statusLabel(file.status)}</span>}
        {status && file.status === 'modified' && <span className="text-muted-foreground"><span className="text-role-agent">+{added}</span> <span className="text-destructive">-{removed}</span></span>}
        {!status && file.isNew && <span className="text-muted-foreground">{pm.newInLesson}</span>}
        <span className="ms-auto text-muted-foreground">{pm.readOnly}</span>
      </div>
      <div className="min-h-0 flex-1 overflow-auto bg-muted/40">
        {rows.length === 0
          ? <p className="px-3.5 py-3 text-[13px] text-muted-foreground">{pm.emptyFile}</p>
          : <pre dir="ltr" className="m-0 min-w-fit py-1.5 text-left font-mono text-[12.5px] leading-5">
              {rows.map((r, i) => (
                <div key={i} className={cn('flex', ROW_TONE[r.kind])}>
                  <span className="w-10 flex-none pr-2 text-right text-muted-foreground/70 select-none">{r.kind === 'del' && file.status === 'modified' ? '' : r.no}</span>
                  {status && <span className={cn('w-4 flex-none select-none', r.kind === 'add' ? 'text-role-agent' : r.kind === 'del' ? 'text-destructive' : '')}>{SIGN[r.kind]}</span>}
                  <span className="pr-3 whitespace-pre" dangerouslySetInnerHTML={{ __html: r.html || ' ' }} />
                </div>
              ))}
            </pre>}
      </div>
    </>
  );
}
