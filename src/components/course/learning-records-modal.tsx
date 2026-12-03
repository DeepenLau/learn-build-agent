'use client';

import { useState, type ReactElement } from 'react';
import {
  AlertTriangle,
  Archive,
  Download,
  ExternalLink,
  FileArchive,
  FileJson,
  RefreshCw,
} from 'lucide-react';
import { CourseLink as Link } from '@/components/course/course-link';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { buildRawLegacyBackupPayload } from '@/lib/project-course/legacy-records-probe';
import { buildLegacyProjectZip } from '@/lib/project-course/pkzip';
import { cn } from '@/lib/utils';
import {
  useLegacyRecordsProbe,
  useProjectProgressV2,
} from './project-progress-v2-provider';

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function triggerJsonDownload(value: unknown, filename: string) {
  const blob = new Blob([`${JSON.stringify(value, null, 2)}\n`], {
    type: 'application/json;charset=utf-8',
  });
  triggerBlobDownload(blob, filename);
}

export interface LearningRecordsModalProps {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Optional custom trigger element rendered inside DialogTrigger. Omit to use the built-in rail button when uncontrolled. */
  trigger?: ReactElement;
  /** When true, hides the default trigger button (use with controlled open/onOpenChange). */
  hideTrigger?: boolean;
  triggerClassName?: string;
  compactTriggerLabel?: boolean;
}

export function LearningRecordsModal({
  open,
  onOpenChange,
  trigger,
  hideTrigger = false,
  triggerClassName,
  compactTriggerLabel = false,
}: LearningRecordsModalProps) {
  const progress = useProjectProgressV2();
  const { probe, loaded: probeLoaded, refresh } = useLegacyRecordsProbe();
  const [receipt, setReceipt] = useState('');
  const [error, setError] = useState('');
  const [busyTar, setBusyTar] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const hasAmberAlert = probeLoaded && probe.hasLegacyHandwrittenRecords;
  const legacyDraft = probe.draft.parsed;
  const hasCorruptedOrMigrationRaw =
    probe.draft.corrupted ||
    probe.draft.migrationOriginalRaw !== null ||
    probe.progressV1.corrupted ||
    probe.progressV1.migrationOriginalRaw !== null;

  function handleExportV2Progress() {
    setError('');
    try {
      const filename = 'agent-lab-progress-v2.json';
      triggerJsonDownload(
        {
          exportedAt: new Date().toISOString(),
          ...progress.record,
          ...(progress.originalRaw !== null ? { unreadableOriginal: progress.originalRaw } : {}),
        },
        filename,
      );
      setReceipt(`已开始下载 ${filename}。`);
    } catch {
      setError('学习进度导出未能启动，请重试。');
    }
  }

  function handleExportLegacyZip() {
    if (!legacyDraft) return;
    setError('');
    try {
      const built = buildLegacyProjectZip(legacyDraft.current, {
        checkpointCount: legacyDraft.checkpoints.length,
      });
      const safeBytes = new Uint8Array(built.bytes);
      triggerBlobDownload(new Blob([safeBytes], { type: 'application/zip' }), built.filename);
      setReceipt(`已开始下载 ${built.filename}，解压后可直接查看全部源码与 manifest.json。`);
    } catch {
      setError('历史源码包生成失败，浏览器原记录未被修改。');
    }
  }

  function handleExportLegacyCheckpoints() {
    if (!legacyDraft) return;
    setError('');
    try {
      const filename = `legacy-project-checkpoints-r${legacyDraft.current.revision}.json`;
      triggerJsonDownload(legacyDraft, filename);
      setReceipt(`已开始下载 ${filename}。`);
    } catch {
      setError('历史检查点导出未能启动，原记录未被修改。');
    }
  }

  async function handleExportLegacyTar() {
    if (!legacyDraft) return;
    setBusyTar(true);
    setError('');
    try {
      const response = await fetch('/api/project-export', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(legacyDraft.current.project),
      });
      if (!response.ok) {
        throw new Error('export failed');
      }
      const bytes = await response.arrayBuffer();
      const filename = `legacy-business-assistant-r${legacyDraft.current.revision}.tar`;
      triggerBlobDownload(new Blob([bytes], { type: 'application/x-tar' }), filename);
      setReceipt(`已开始下载可运行归档 ${filename}。`);
    } catch {
      setError('可运行归档导出失败，请改用 .zip 源码备份导出。');
    } finally {
      setBusyTar(false);
    }
  }

  function handleExportRawLegacyBackup() {
    setError('');
    try {
      const filename = 'legacy-records-raw-backup.json';
      triggerJsonDownload(buildRawLegacyBackupPayload(probe), filename);
      setReceipt(`已开始下载原始备份 ${filename}。`);
    } catch {
      setError('原始记录导出未能启动，原存储未被修改。');
    }
  }

  function handleExportLegacyV1Progress() {
    if (probe.progressV1.raw === null) return;
    setError('');
    try {
      const filename = 'legacy-project-progress-v1.json';
      triggerBlobDownload(
        new Blob([probe.progressV1.raw], { type: 'application/json;charset=utf-8' }),
        filename,
      );
      setReceipt(`已开始下载 ${filename}。`);
    } catch {
      setError('旧版进度导出未能启动，原记录未被修改。');
    }
  }

  async function handleRefreshProbe() {
    setRefreshing(true);
    setError('');
    try {
      await refresh();
      setReceipt('已重新检查当前浏览器的本地记录。');
    } finally {
      setRefreshing(false);
    }
  }

  const defaultTrigger = (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      aria-label={hasAmberAlert ? '学习记录与备份（检测到历史手写记录）' : '学习记录与备份'}
      title={hasAmberAlert ? '学习记录与历史备份（检测到本地历史手写记录）' : '学习记录与备份'}
      className={cn(
        'relative gap-1.5 text-muted-foreground hover:text-foreground',
        triggerClassName,
      )}
    >
      <Archive className="size-4" aria-hidden="true" />
      <span className={cn('text-xs', compactTriggerLabel && 'hidden sm:inline')}>
        学习记录与备份
      </span>
      {hasAmberAlert ? (
        <span
          data-legacy-alert="true"
          aria-hidden="true"
          className="size-2 rounded-full bg-[var(--status-amber)]"
        />
      ) : null}
    </Button>
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {!hideTrigger ? <DialogTrigger render={trigger ?? defaultTrigger} /> : null}
      <DialogContent className="sm:max-w-lg max-h-[85dvh] overflow-y-auto p-5">
        <DialogHeader>
          <DialogTitle>学习记录与备份</DialogTitle>
          <DialogDescription>
            学习进度保存在当前浏览器中。下面提供新版进度备份和旧版手写记录只读导出。
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4">
          <section className="rounded-md border border-border bg-card p-3.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-foreground">当前学习进度</h3>
              <span className="font-mono text-xs tabular-nums text-primary">
                已通过 {progress.summary.passedCount} / {progress.summary.requiredTotal}
              </span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
              主线 {progress.summary.requiredTotal} 课中，已通过验收 {progress.summary.passedCount} 课，已完成对话{' '}
              {progress.summary.dialogCompletedCount} 课，未开始 {progress.summary.unstartedCount} 课。
              {progress.summary.optionalPassedCount > 0
                ? ` 选做 E0 已通过 ${progress.summary.optionalPassedCount} / ${progress.summary.optionalTotal} 课，单独统计，不计入 108 课主线分母。`
                : ''}
            </p>
            {progress.importedFromV1 ? (
              <p className="mt-1.5 text-xs text-muted-foreground">
                首次加载时已以只读方式导入旧版中仍匹配的验收记录与已读标记，旧版原数据保持原样。
              </p>
            ) : null}
            {progress.error ? (
              <p role="alert" className="mt-2 text-xs text-destructive">
                {progress.error}
              </p>
            ) : null}
            <div className="mt-3 flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                onClick={handleExportV2Progress}
                disabled={!progress.loaded}
              >
                <Download className="size-3.5" aria-hidden="true" />
                导出新版进度 (.json)
              </Button>
            </div>
          </section>

          {probe.hasAnyLegacyRecords ? (
            <section className="rounded-md border border-border bg-card p-3.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-foreground">历史记录只读备份</h3>
                {probe.hasLegacyHandwrittenRecords ? (
                  <span className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs font-medium bg-[var(--status-amber-soft)] text-[var(--status-amber)]">
                    <AlertTriangle className="size-3" aria-hidden="true" />
                    检测到历史记录
                  </span>
                ) : null}
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                当前浏览器留有早期版本的本地记录。新版工作区不会写入或删除这些数据，可随时导出保存到本地。
              </p>

              {legacyDraft ? (
                <div className="mt-3 rounded border border-border bg-muted/60 p-3">
                  <div className="text-xs font-medium text-foreground">
                    历史手写工程快照（修订 #{legacyDraft.current.revision}）
                  </div>
                  <div className="mt-0.5 font-mono text-xs tabular-nums text-muted-foreground">
                    {Object.keys(legacyDraft.current.project.files).length} 个 TypeScript 文件 ·{' '}
                    {legacyDraft.checkpoints.length} 个历史检查点
                  </div>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    <Button type="button" size="sm" variant="outline" onClick={handleExportLegacyZip}>
                      <FileArchive className="size-3.5" aria-hidden="true" />
                      导出手写工程 (.zip)
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={handleExportLegacyCheckpoints}
                    >
                      <FileJson className="size-3.5" aria-hidden="true" />
                      导出检查点 (.json)
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      disabled={busyTar}
                      onClick={handleExportLegacyTar}
                    >
                      {busyTar ? '正在打包…' : '导出可运行包 (.tar)'}
                    </Button>
                  </div>
                </div>
              ) : null}

              {hasCorruptedOrMigrationRaw ? (
                <div className="mt-3 rounded border border-border bg-[var(--status-amber-soft)]/50 p-3">
                  <p className="text-xs leading-relaxed text-foreground">
                    检测到损坏或迁移前保留的原始记录。原存储未被覆盖，可以直接导出原始字符串备份。
                  </p>
                  <div className="mt-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={handleExportRawLegacyBackup}
                    >
                      <FileJson className="size-3.5" aria-hidden="true" />
                      导出损坏或未迁移原文 (.json)
                    </Button>
                  </div>
                </div>
              ) : null}

              {probe.progressV1.present && !probe.progressV1.corrupted && probe.progressV1.raw !== null ? (
                <div className="mt-2.5">
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={handleExportLegacyV1Progress}
                  >
                    <FileJson className="size-3.5" aria-hidden="true" />
                    导出旧版进度原记录 (.json)
                  </Button>
                </div>
              ) : null}
            </section>
          ) : null}

          <section className="rounded-md border border-border bg-card p-3.5">
            <h3 className="text-sm font-semibold text-foreground">旧版 64 课单文件归档</h3>
            <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
              早期第 0 至 4 章共 64 节单文件旧课与单课草稿保留在只读归档页，不会并入新版进度。
            </p>
            <div className="mt-2.5">
              <Link
                href="/archive"
                className="inline-flex items-center gap-1.5 rounded-md border border-border bg-background px-2.5 py-1.5 text-xs font-medium text-foreground no-underline hover:bg-muted"
              >
                <span>打开旧版归档 (/archive)</span>
                <ExternalLink className="size-3.5" aria-hidden="true" />
              </Link>
            </div>
          </section>

          {receipt ? (
            <p
              role="status"
              className="rounded border border-border bg-muted/60 px-3 py-2 text-xs text-foreground"
            >
              {receipt}
            </p>
          ) : null}
          {error ? (
            <p
              role="alert"
              className="rounded border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
            >
              {error}
            </p>
          ) : null}
        </div>

        <DialogFooter className="sm:justify-between">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={refreshing}
            onClick={handleRefreshProbe}
          >
            <RefreshCw className={cn('size-3.5', refreshing && 'animate-spin')} aria-hidden="true" />
            重新检测本地记录
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
