'use client';

import { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  CircleDot,
  Download,
  ExternalLink,
  ListTree,
  PanelLeftOpen,
  Search,
  Settings2,
  ShieldCheck,
  X,
} from 'lucide-react';
import { ReadOnlyCodeView } from '@/components/code-view';
import { AppTopRail } from '@/components/course/app-top-rail';
import { CourseLink as Link } from '@/components/course/course-link';
import { LearningRecordsModal } from '@/components/course/learning-records-modal';
import { useModelSettings } from '@/components/course/model-settings';
import {
  useLegacyRecordsProbe,
  useProjectProgressV2,
} from '@/components/course/project-progress-v2-provider';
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
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import type { ProjectSource } from '@/lib/execution/types';
import type { McpSource } from '@/lib/mcp/sources';
import {
  apiKeyValid,
  configValid,
  modelNameValid,
  providers,
  type ModelConfig,
  type Provider,
} from '@/lib/models/config';
import type { ModelSource } from '@/lib/models/sources';
import type { ProjectLesson } from '@/lib/project-course/guide';
import {
  searchProjectNavigation,
  type ProjectNavigationItem,
} from '@/lib/project-course/navigation';
import type { LessonProgressStatus } from '@/lib/project-course/progress-v2';
import { projectStageTitle } from '@/lib/project-course/stages';
import { getLessonNeighborNavigation } from '@/lib/project-course/workspace-helpers';
import { cn } from '@/lib/utils';

export interface WorkspaceTopRailProps {
  lesson: ProjectLesson;
  navigation: readonly ProjectNavigationItem[];
  mountedProject: ProjectSource;
  mountedSnapshotLabel: string;
  lessonStatus: LessonProgressStatus;
  justPassed?: boolean;
  isDesktop: boolean;
  leftCollapsed: boolean;
  onExpandLeft: () => void;
  modelSources?: ModelSource[];
  mcpSources?: McpSource[];
}

const STATUS_META: Record<
  LessonProgressStatus,
  { label: string; shortLabel: string; className: string }
> = {
  unstarted: {
    label: '未开始',
    shortLabel: '未开始',
    className: 'bg-muted text-muted-foreground',
  },
  'dialog-completed': {
    label: '已完成对话 · 待跑验收',
    shortLabel: '已完成对话',
    className: 'bg-[var(--role-builder-soft)] text-[var(--role-builder)]',
  },
  passed: {
    label: '已通过验收',
    shortLabel: '已通过',
    className: 'bg-[var(--role-agent-soft)] text-[var(--role-agent)] font-semibold',
  },
};

function groupByStage(items: readonly ProjectNavigationItem[]) {
  const groups: { key: string; title: string; optional: boolean; items: ProjectNavigationItem[] }[] = [];
  const byKey = new Map<string, (typeof groups)[number]>();
  for (const item of items) {
    const key = item.optional ? 'E0' : item.stage;
    let bucket = byKey.get(key);
    if (!bucket) {
      bucket = {
        key,
        title: item.optional ? '真实模型配置（选修）' : projectStageTitle(item.stage),
        optional: item.optional,
        items: [],
      };
      byKey.set(key, bucket);
      groups.push(bucket);
    }
    bucket.items.push(item);
  }
  return groups;
}

export function WorkspaceTopRail({
  lesson,
  navigation,
  mountedProject,
  mountedSnapshotLabel,
  lessonStatus,
  justPassed = false,
  isDesktop,
  leftCollapsed,
  onExpandLeft,
  modelSources,
  mcpSources,
}: WorkspaceTopRailProps) {
  const progress = useProjectProgressV2();
  const { probe, loaded: probeLoaded } = useLegacyRecordsProbe();
  const models = useModelSettings();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [envOpen, setEnvOpen] = useState(false);
  const [draftConfig, setDraftConfig] = useState<ModelConfig>({
    provider: 'openai',
    apiKey: '',
    model: providers.openai.defaultModel,
  });
  const [attempted, setAttempted] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportStatus, setExportStatus] = useState('');

  const neighbors = useMemo(
    () => getLessonNeighborNavigation(navigation, lesson.id),
    [navigation, lesson.id],
  );
  const filteredNav = useMemo(
    () => searchProjectNavigation([...navigation], searchQuery),
    [navigation, searchQuery],
  );
  const stageGroups = useMemo(() => groupByStage(filteredNav), [filteredNav]);

  const statusMeta = STATUS_META[lessonStatus];
  const hasLegacyAlert = probeLoaded && probe.hasLegacyHandwrittenRecords;
  const experienceHref = lesson.optional ? '/experience' : `/experience?stage=${lesson.stage}`;

  const keyError = attempted && !apiKeyValid(draftConfig.apiKey);
  const modelError = attempted && !modelNameValid(draftConfig.model);

  function handleEnvOpenChange(next: boolean) {
    if (next) {
      setDraftConfig(
        models.config
          ? { ...models.config }
          : { provider: 'openai', apiKey: '', model: providers.openai.defaultModel },
      );
      setAttempted(false);
    } else {
      setDraftConfig({
        provider: 'openai',
        apiKey: '',
        model: providers.openai.defaultModel,
      });
    }
    setEnvOpen(next);
  }

  async function handleExportProject() {
    if (exporting) return;
    setExporting(true);
    setExportStatus('');
    try {
      const response = await fetch('/api/project-export', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          id: mountedProject.id,
          version: mountedProject.version,
          entry: mountedProject.entry,
          files: mountedProject.files,
        }),
      });
      if (!response.ok) {
        throw new Error('导出失败，请重试。');
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'my-business-assistant.tar';
      anchor.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setExportStatus(`已导出 ${mountedSnapshotLabel}（${mountedProject.version}）`);
    } catch (caught) {
      setExportStatus(caught instanceof Error ? caught.message : '导出失败，请重试。');
    } finally {
      setExporting(false);
    }
  }

  return (
    <AppTopRail
      leading={
        <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
          <SheetTrigger
            render={
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="打开课程目录"
                title="课程目录"
                className="relative text-muted-foreground hover:text-foreground"
              />
            }
          >
            <ListTree className="size-4" aria-hidden="true" />
            {hasLegacyAlert ? (
              <span
                aria-hidden="true"
                className="absolute top-1 right-1 size-1.5 rounded-full bg-[var(--status-amber)]"
              />
            ) : null}
          </SheetTrigger>
          <SheetContent side="left" className="w-[340px] max-w-[90vw] gap-0 p-0">
            <SheetHeader className="border-b border-border px-4 py-3.5 pr-12">
              <SheetTitle className="text-sm font-semibold">课程目录</SheetTitle>
              <SheetDescription className="font-mono text-xs tabular-nums">
                主线已通过 {progress.summary.passedCount}/{progress.summary.requiredTotal} ·
                已完成对话 {progress.summary.dialogCompletedCount}
              </SheetDescription>
              <div className="relative mt-2.5">
                <Search
                  className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  aria-label="搜索课时"
                  placeholder="按标题、阶段或旧课号搜索…"
                  value={searchQuery}
                  onChange={event => setSearchQuery(event.target.value)}
                  className="h-8 w-full rounded-[5px] border border-border bg-background pr-7 pl-8 text-xs text-foreground outline-none focus:border-primary"
                />
                {searchQuery ? (
                  <button
                    type="button"
                    aria-label="清除搜索"
                    onClick={() => setSearchQuery('')}
                    className="absolute top-1/2 right-2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    <X className="size-3.5" aria-hidden="true" />
                  </button>
                ) : null}
              </div>
            </SheetHeader>

            <nav
              aria-label="课程阶段目录"
              className="flex-1 overflow-y-auto px-3 py-3"
            >
              {stageGroups.length === 0 ? (
                <p className="px-2 py-6 text-center text-xs text-muted-foreground">
                  没有匹配的课时，可以尝试阶段代号（如 S1、S9）或关键词。
                </p>
              ) : (
                <div className="flex flex-col gap-3">
                  {stageGroups.map(group => {
                    const bucket = progress.summary.byStage[group.key];
                    const hasCurrent = group.items.some(item => item.id === lesson.id);
                    return (
                      <details
                        key={group.key}
                        open={hasCurrent || Boolean(searchQuery.trim())}
                        className="group"
                      >
                        <summary className="flex cursor-pointer list-none items-center justify-between gap-2 rounded-[5px] px-2 py-1.5 text-xs font-semibold text-foreground hover:bg-muted">
                          <span className="flex min-w-0 items-center gap-2">
                            <span className="font-mono text-[11px] text-primary">
                              {group.key}
                            </span>
                            <span className="truncate">{group.title}</span>
                          </span>
                          <span className="shrink-0 font-mono text-[11px] font-normal tabular-nums text-muted-foreground">
                            {bucket ? `${bucket.passed}/${bucket.total}` : `${group.items.length}`}
                          </span>
                        </summary>
                        <ul className="mt-1 flex flex-col gap-0.5 pl-1">
                          {group.items.map(item => {
                            const status = progress.getLessonStatus(item.id);
                            const isCurrent = item.id === lesson.id;
                            return (
                              <li key={item.id}>
                                <Link
                                  href={`/project/${item.id}`}
                                  aria-current={isCurrent ? 'page' : undefined}
                                  onClick={() => setDrawerOpen(false)}
                                  className={cn(
                                    'flex items-center gap-2 rounded-[5px] px-2 py-1.5 text-xs no-underline transition-colors',
                                    isCurrent
                                      ? 'bg-[var(--primary-soft)] font-semibold text-[var(--primary-soft-foreground)]'
                                      : 'text-foreground/85 hover:bg-muted hover:text-foreground',
                                  )}
                                >
                                  {status === 'passed' ? (
                                    <CheckCircle2
                                      className="size-3.5 shrink-0 text-[var(--role-agent)]"
                                      aria-label="已通过验收"
                                    />
                                  ) : status === 'dialog-completed' ? (
                                    <CircleDot
                                      className="size-3.5 shrink-0 text-[var(--role-builder)]"
                                      aria-label="已完成对话"
                                    />
                                  ) : (
                                    <Circle
                                      className="size-3.5 shrink-0 text-muted-foreground/55"
                                      aria-label="未开始"
                                    />
                                  )}
                                  <span className="min-w-0 flex-1 truncate">{item.title}</span>
                                </Link>
                              </li>
                            );
                          })}
                        </ul>
                      </details>
                    );
                  })}
                </div>
              )}
            </nav>

            <SheetFooter className="border-t border-border bg-[var(--bg-canvas)] px-3 py-2.5">
              <div className="flex items-center justify-between gap-2">
                <LearningRecordsModal triggerClassName="w-full justify-start px-2" />
                <Link
                  href="/curriculum"
                  onClick={() => setDrawerOpen(false)}
                  className="shrink-0 text-xs text-muted-foreground no-underline hover:text-foreground"
                >
                  全部目录
                </Link>
              </div>
            </SheetFooter>
          </SheetContent>
        </Sheet>
      }
      left={
        <div className="flex min-w-0 items-center gap-2">
          <span aria-hidden="true" className="hidden h-4 w-px bg-border sm:block" />

          {isDesktop && leftCollapsed ? (
            <Button
              type="button"
              variant="outline"
              size="xs"
              onClick={onExpandLeft}
              className="gap-1"
            >
              <PanelLeftOpen className="size-3.5" aria-hidden="true" />
              <span>展开导学</span>
            </Button>
          ) : null}

          <div
            aria-label="课时切换面包屑"
            className="inline-flex h-[30px] min-w-0 shrink items-center overflow-hidden rounded-[5px] border border-border bg-muted/80"
          >
            {neighbors.prev ? (
              <Link
                href={`/project/${neighbors.prev.id}`}
                aria-label={`上一课：${neighbors.prev.title}`}
                title={`上一课：${neighbors.prev.title}`}
                className="inline-grid h-full w-6 shrink-0 place-items-center text-muted-foreground no-underline hover:bg-accent hover:text-foreground sm:w-7"
              >
                <ChevronLeft className="size-3.5" aria-hidden="true" />
              </Link>
            ) : (
              <span
                aria-disabled="true"
                className="inline-grid h-full w-6 shrink-0 place-items-center text-muted-foreground/35 sm:w-7"
              >
                <ChevronLeft className="size-3.5" aria-hidden="true" />
              </span>
            )}

            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="inline-flex h-full min-w-0 items-center gap-1.5 border-x border-border px-2 text-xs hover:bg-accent sm:gap-2 sm:px-2.5"
            >
              <span className="shrink-0 whitespace-nowrap font-mono font-semibold tabular-nums text-foreground">
                {neighbors.badgeText}
              </span>
              <span className="hidden max-w-[200px] truncate text-muted-foreground md:inline lg:max-w-[260px]">
                {lesson.title}
              </span>
            </button>

            {neighbors.next ? (
              <Link
                href={`/project/${neighbors.next.id}`}
                aria-label={`下一课：${neighbors.next.title}`}
                title={`下一课：${neighbors.next.title}`}
                className="inline-grid h-full w-6 shrink-0 place-items-center text-muted-foreground no-underline hover:bg-accent hover:text-foreground sm:w-7"
              >
                <ChevronRight className="size-3.5" aria-hidden="true" />
              </Link>
            ) : (
              <span
                aria-disabled="true"
                className="inline-grid h-full w-6 shrink-0 place-items-center text-muted-foreground/35 sm:w-7"
              >
                <ChevronRight className="size-3.5" aria-hidden="true" />
              </span>
            )}
          </div>

          <span
            data-lesson-progress={lessonStatus}
            className={cn(
              'hidden h-[26px] shrink-0 items-center gap-1.5 rounded-full px-2.5 text-xs transition-colors sm:inline-flex',
              statusMeta.className,
              justPassed && 'motion-safe:animate-pulse',
            )}
          >
            <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
            <span className="hidden xl:inline">{statusMeta.label}</span>
            <span className="xl:hidden">{statusMeta.shortLabel}</span>
          </span>

          {lessonStatus === 'passed' && neighbors.next ? (
            <Link
              href={`/project/${neighbors.next.id}`}
              data-primary-cta="next-lesson"
              className="inline-flex h-[30px] shrink-0 items-center gap-1.5 rounded-[5px] bg-primary px-3 text-xs font-semibold text-primary-foreground no-underline shadow-xs transition-opacity hover:opacity-90"
            >
              <span>下一课</span>
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          ) : null}
        </div>
      }
      right={
        <div className="flex items-center gap-1.5">
          {exportStatus ? (
            <span
              role="status"
              className="hidden max-w-[200px] truncate text-xs text-muted-foreground xl:inline"
              title={exportStatus}
            >
              {exportStatus}
            </span>
          ) : null}

          <Link
            href={experienceHref}
            className="hidden h-7 items-center gap-1 rounded-[5px] border border-border px-2.5 text-xs text-muted-foreground no-underline hover:bg-muted hover:text-foreground md:inline-flex"
          >
            <span>成品体验</span>
            <ExternalLink className="size-3" aria-hidden="true" />
          </Link>

          <Dialog open={envOpen} onOpenChange={handleEnvOpenChange}>
            <DialogTrigger
              render={
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  aria-label="运行环境与真实调用设置"
                  className={cn(
                    'hidden h-7 gap-1.5 px-2.5 text-xs font-normal sm:inline-flex',
                    models.mode === 'real'
                      ? 'border-[var(--role-agent)] bg-[var(--role-agent-soft)] text-[var(--role-agent)] font-medium'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                />
              }
            >
              <Settings2 className="size-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">
                {models.mode === 'real' ? '真实调用' : '模拟响应'}
              </span>
            </DialogTrigger>
            <DialogContent className="max-h-[85dvh] overflow-y-auto p-5 sm:max-w-lg">
              <DialogHeader>
                <DialogTitle>运行环境与真实模型配置（选做）</DialogTitle>
                <DialogDescription>
                  默认使用模拟响应即可完成全部必修课。配置真实 API Key 后可手动切换到真实调用测试，正式行为验收固定使用模拟环境且零扣费。
                </DialogDescription>
              </DialogHeader>

              <div className="flex flex-col gap-4">
                <section className="rounded-md border border-border bg-muted/40 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-foreground">
                      当前模式：{models.mode === 'real' ? '真实调用' : '模拟响应'}
                    </span>
                    <span className="text-muted-foreground">
                      {models.config
                        ? `${providers[models.config.provider].label} · ${models.config.model}${
                            models.verified.length ? ` · 已收到 ${models.verified.join('、')}` : ''
                          }`
                        : '尚未配置真实密钥'}
                    </span>
                  </div>
                  <div className="mt-2.5 flex gap-2">
                    <Button
                      type="button"
                      size="xs"
                      variant={models.mode === 'simulated' ? 'default' : 'outline'}
                      onClick={() => models.setMode('simulated')}
                    >
                      模拟响应（默认）
                    </Button>
                    <Button
                      type="button"
                      size="xs"
                      variant={models.mode === 'real' ? 'default' : 'outline'}
                      disabled={!models.config}
                      onClick={() => models.setMode('real')}
                    >
                      真实调用{!models.config ? '（请先应用配置）' : ''}
                    </Button>
                  </div>
                </section>

                <form
                  className="flex flex-col gap-3"
                  onSubmit={event => {
                    event.preventDefault();
                    setAttempted(true);
                    if (configValid(draftConfig)) {
                      models.apply(draftConfig);
                      setEnvOpen(false);
                    }
                  }}
                >
                  <label className="flex flex-col gap-1 text-xs">
                    <span className="font-medium text-foreground">模型供应商</span>
                    <select
                      aria-label="供应商"
                      value={draftConfig.provider}
                      onChange={event => {
                        const provider = event.target.value as Provider;
                        setDraftConfig({
                          provider,
                          apiKey: '',
                          model: providers[provider].defaultModel,
                        });
                        setAttempted(false);
                      }}
                      className="h-9 rounded-[5px] border border-border bg-background px-2.5 text-xs text-foreground"
                    >
                      <option value="openai">OpenAI</option>
                      <option value="deepseek">DeepSeek</option>
                    </select>
                  </label>

                  <label className="flex flex-col gap-1 text-xs">
                    <span className="font-medium text-foreground">API Key</span>
                    <input
                      type="password"
                      autoComplete="off"
                      spellCheck={false}
                      aria-label="API Key"
                      aria-invalid={keyError}
                      value={draftConfig.apiKey}
                      onChange={event =>
                        setDraftConfig({ ...draftConfig, apiKey: event.target.value.trim() })
                      }
                      placeholder="仅保存在当前页面内存"
                      className="h-9 rounded-[5px] border border-border bg-background px-2.5 font-mono text-xs text-foreground"
                    />
                    {keyError ? (
                      <span role="alert" className="text-xs text-destructive">
                        请填写有效格式的 API Key（8 到 512 个非空 ASCII 字符）。
                      </span>
                    ) : null}
                  </label>

                  <label className="flex flex-col gap-1 text-xs">
                    <span className="font-medium text-foreground">模型名称</span>
                    <input
                      aria-label="模型名称"
                      autoComplete="off"
                      spellCheck={false}
                      aria-invalid={modelError}
                      value={draftConfig.model}
                      onChange={event =>
                        setDraftConfig({ ...draftConfig, model: event.target.value.trim() })
                      }
                      className="h-9 rounded-[5px] border border-border bg-background px-2.5 font-mono text-xs text-foreground"
                    />
                    {modelError ? (
                      <span role="alert" className="text-xs text-destructive">
                        请填写模型名，最多 100 个字母、数字或 . _ : / -。
                      </span>
                    ) : null}
                  </label>

                  <label className="flex flex-col gap-1 text-xs">
                    <span className="font-medium text-foreground">固定服务地址（只读）</span>
                    <input
                      aria-label="服务地址"
                      value={providers[draftConfig.provider].baseURL}
                      readOnly
                      className="h-9 rounded-[5px] border border-border bg-muted px-2.5 font-mono text-xs text-muted-foreground"
                    />
                  </label>

                  <p className="flex items-start gap-2 rounded-[5px] border border-border bg-muted/50 p-2.5 text-xs leading-relaxed text-muted-foreground">
                    <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                    <span>
                      密钥仅留在当前页面内存中，通过本站后端临时转发；不写入代码、执行轨迹、学习进度或导出包，刷新页面后自动清空。
                    </span>
                  </p>

                  <DialogFooter className="pt-1">
                    <Button type="button" variant="outline" size="sm" onClick={() => setEnvOpen(false)}>
                      关闭
                    </Button>
                    <Button type="submit" size="sm">
                      应用临时配置
                    </Button>
                  </DialogFooter>
                </form>

                {modelSources?.length ? (
                  <details className="rounded-md border border-border p-3 text-xs">
                    <summary className="cursor-pointer font-medium text-foreground">
                      查看预置宿主模型适配源码（只读 · {modelSources.length} 个文件）
                    </summary>
                    <p className="mt-1.5 text-muted-foreground">
                      这些代码运行在可信宿主侧，密钥不会暴露给沙箱。
                    </p>
                    <div className="mt-2.5 flex flex-col gap-2">
                      {modelSources.map(source => (
                        <details key={source.path} className="rounded border border-border">
                          <summary className="cursor-pointer px-2.5 py-1.5 font-mono text-xs">
                            {source.title} · {source.path}
                          </summary>
                          <div className="max-h-56 overflow-y-auto border-t border-border">
                            <ReadOnlyCodeView code={source.code} filePath={source.path} />
                          </div>
                        </details>
                      ))}
                    </div>
                  </details>
                ) : null}

                {mcpSources?.length ? (
                  <details className="rounded-md border border-border p-3 text-xs">
                    <summary className="cursor-pointer font-medium text-foreground">
                      查看预置 MCP SDK 宿主源码（只读 · {mcpSources.length} 个文件）
                    </summary>
                    <p className="mt-1.5 text-muted-foreground">
                      网页端通过 SDK 内存协议运行；下载独立工程后可在本地通过{' '}
                      {lesson.mcpHttp ? 'Streamable HTTP 或 stdio' : 'stdio'} 连接同一服务。
                    </p>
                    <div className="mt-2.5 flex flex-col gap-2">
                      {mcpSources.map(source => (
                        <details key={source.path} className="rounded border border-border">
                          <summary className="cursor-pointer px-2.5 py-1.5 font-mono text-xs">
                            {source.title} · {source.path}
                          </summary>
                          <div className="max-h-56 overflow-y-auto border-t border-border">
                            <ReadOnlyCodeView code={source.code} filePath={source.path} />
                          </div>
                        </details>
                      ))}
                    </div>
                  </details>
                ) : null}
              </div>
            </DialogContent>
          </Dialog>

          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={exporting}
            onClick={() => void handleExportProject()}
            title={`导出当前挂载版本（${mountedSnapshotLabel} · ${mountedProject.version}）`}
            className="hidden h-7 gap-1.5 px-2.5 text-xs font-normal text-muted-foreground hover:text-foreground sm:inline-flex"
          >
            <Download className="size-3.5" aria-hidden="true" />
            <span>{exporting ? '导出中…' : '下载工程'}</span>
          </Button>
        </div>
      }
    />
  );
}
