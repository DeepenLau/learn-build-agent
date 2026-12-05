'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowRight, Play } from 'lucide-react';
import { hangingIndentStyle, TokenLine } from '@/components/code-view/token-line';
import { CourseLink as Link } from '@/components/course/course-link';
import { LearningRecordsModal } from '@/components/course/learning-records-modal';
import { useProjectProgressV2 } from '@/components/course/project-progress-v2-provider';
import { SiteTopRail } from '@/components/course/site-top-rail';
import {
  resolveResumeLessonMeta,
  type CurriculumCatalog,
  type HeroWorkbenchSlice,
} from '@/lib/project-course/site-types';

const EVO_ACTS = [
  {
    index: 0,
    title: '第 1 阶段 · S1 至 S2 最小闭环与参数校验',
    filesLabel: '3 → 17 文件',
    desc: '从单次模型请求出发，补齐流式传输、工具参数白名单与失败步骤轨迹定位。',
    pill: '当前范围：S1 至 S2 核心请求与工具主干',
    c1: false,
    c2: false,
    standalone: false,
    targetFiles: 17,
  },
  {
    index: 1,
    title: '第 2 阶段 · S3 至 S5 会话审批与断点续跑',
    filesLabel: '17 → 42 文件',
    desc: '接入上下文预算、显式授权偏好、人工审批回执绑定与进程中断后无重复查询恢复。',
    pill: '当前范围：S3 至 S5 会话预算、报告审批与断点续跑',
    c1: true,
    c2: false,
    standalone: false,
    targetFiles: 42,
  },
  {
    index: 2,
    title: '第 3 阶段 · S6 至 S8 协议通信与容错隔离',
    filesLabel: '42 → 78 文件',
    desc: '打通 MCP 子进程通信、受限代码分析沙盒、预算重试熔断与外部敌意内容隔离。',
    pill: '当前范围：S6 至 S8 MCP 通信、受限分析与容错隔离',
    c1: true,
    c2: true,
    standalone: false,
    targetFiles: 78,
  },
  {
    index: 3,
    title: '第 4 阶段 · S9 至 S10 基准评测与独立交付',
    filesLabel: '86 个模块',
    desc: '用固定样本对比两个源码版本，导出包含本地 Web 界面与 MCP 服务的独立可运行工程。',
    pill: '当前范围：S9 至 S10 双版本基准评测与本地独立交付包',
    c1: true,
    c2: true,
    standalone: true,
    targetFiles: 86,
  },
] as const;

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

export interface HomeViewProps {
  catalog: CurriculumCatalog;
  slices: HeroWorkbenchSlice[];
}

export function HomeView({ catalog, slices }: HomeViewProps) {
  const { summary, loaded, getLessonStatus } = useProjectProgressV2();
  const [recordsOpen, setRecordsOpen] = useState(false);

  // Hero 3-beat workbench state (default S2·11 pre-rendered at Frame 0)
  const [activeSliceKey, setActiveSliceKey] = useState<'s1' | 's2' | 's4'>('s2');
  const [faultMode, setFaultMode] = useState(false);
  const [mobBeat, setMobBeat] = useState<'1' | '2' | '3'>('2');
  const [focusLine, setFocusLine] = useState<number>(() => {
    const s2 = slices.find(item => item.key === 's2') ?? slices[0];
    return s2?.defaultFocusLine ?? 20;
  });

  // Incremental relay replay state
  const [relayStage, setRelayStage] = useState<0 | 1 | 2 | 3>(0);
  const [pulsingIntent, setPulsingIntent] = useState<number>(-1);
  const [stampLimit, setStampLimit] = useState<number>(999);
  const [steppingTrace, setSteppingTrace] = useState<number>(-1);
  const [stampPop, setStampPop] = useState(false);
  const relayTimersRef = useRef<number[]>([]);

  // Section 2 scroll-driven topology state
  const evoBandRef = useRef<HTMLElement>(null);
  const [evoProgress, setEvoProgress] = useState<number>(0);
  const [manualEvoAct, setManualEvoAct] = useState<number | null>(null);

  // Section 3 caliper draw state
  const dualRef = useRef<HTMLElement>(null);
  const [caliperDrawn, setCaliperDrawn] = useState(false);

  const activeSlice = useMemo(
    () => slices.find(item => item.key === activeSliceKey) ?? slices[0],
    [slices, activeSliceKey],
  );

  const clearRelayTimers = useCallback(() => {
    for (const id of relayTimersRef.current) window.clearTimeout(id);
    relayTimersRef.current = [];
  }, []);

  useEffect(() => clearRelayTimers, [clearRelayTimers]);

  const playRelay = useCallback(
    (slice: HeroWorkbenchSlice, useFault: boolean) => {
      clearRelayTimers();
      const targetFocus = useFault ? slice.faultFocusLine : slice.defaultFocusLine;

      if (prefersReducedMotion()) {
        setRelayStage(0);
        setPulsingIntent(-1);
        setStampLimit(999);
        setSteppingTrace(-1);
        setStampPop(false);
        setFocusLine(targetFocus);
        return;
      }

      setRelayStage(1);
      setStampLimit(-1);
      setSteppingTrace(-1);
      setStampPop(false);

      slice.intents.forEach((_, idx) => {
        relayTimersRef.current.push(
          window.setTimeout(() => setPulsingIntent(idx), idx * 55),
        );
      });

      const addRowIndices: { idx: number; line: number }[] = [];
      slice.diffRows.forEach((row, idx) => {
        if (row.kind === 'add' && row.newLine !== null) {
          addRowIndices.push({ idx, line: row.newLine });
        }
      });

      relayTimersRef.current.push(
        window.setTimeout(() => {
          setPulsingIntent(-1);
          setRelayStage(2);
          addRowIndices.forEach((entry, order) => {
            relayTimersRef.current.push(
              window.setTimeout(() => {
                setStampLimit(entry.idx);
                setFocusLine(entry.line);
              }, order * 38),
            );
          });
        }, 170),
      );

      const traces = useFault ? slice.faultTraces : slice.normalTraces;
      const beat3Start = 200 + Math.max(addRowIndices.length, 3) * 38 + 60;

      relayTimersRef.current.push(
        window.setTimeout(() => {
          setRelayStage(3);
          setStampLimit(999);
          traces.forEach((trace, idx) => {
            relayTimersRef.current.push(
              window.setTimeout(() => {
                setSteppingTrace(idx);
                setFocusLine(trace.line);
              }, idx * 65),
            );
          });
          relayTimersRef.current.push(
            window.setTimeout(() => {
              setSteppingTrace(-1);
              setRelayStage(0);
              setFocusLine(targetFocus);
              setStampPop(true);
              relayTimersRef.current.push(
                window.setTimeout(() => setStampPop(false), 280),
              );
            }, traces.length * 65 + 40),
          );
        }, beat3Start),
      );
    },
    [clearRelayTimers],
  );

  // Scroll-driven topology growth (honors prefers-reduced-motion with full static topology)
  useEffect(() => {
    if (prefersReducedMotion()) {
      const raf = window.requestAnimationFrame(() => setEvoProgress(1));
      return () => window.cancelAnimationFrame(raf);
    }

    let frame = 0;
    const update = () => {
      frame = 0;
      const band = evoBandRef.current;
      if (!band) return;
      const isNarrow = window.matchMedia('(max-width: 960px)').matches;
      if (isNarrow) {
        setEvoProgress(1);
        return;
      }
      const rect = band.getBoundingClientRect();
      const scrollable = Math.max(1, band.offsetHeight - window.innerHeight);
      const passed = Math.max(0, Math.min(scrollable, -(rect.top - 48)));
      const normalized = Math.max(0, Math.min(1, passed / (scrollable * 0.92)));
      setManualEvoAct(null);
      setEvoProgress(normalized);
    };

    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  // Caliper draw on viewport intersection
  useEffect(() => {
    if (prefersReducedMotion()) {
      const raf = window.requestAnimationFrame(() => setCaliperDrawn(true));
      return () => window.cancelAnimationFrame(raf);
    }
    const el = dualRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      entries => {
        if (entries.some(entry => entry.isIntersecting)) {
          setCaliperDrawn(true);
          observer.disconnect();
        }
      },
      { threshold: 0.2 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const hasProgress =
    loaded &&
    (summary.passedCount > 0 ||
      summary.dialogCompletedCount > 0 ||
      Boolean(summary.lastLessonId));

  const resume = useMemo(
    () => resolveResumeLessonMeta(summary.lastLessonId, catalog.lessons),
    [summary.lastLessonId, catalog.lessons],
  );
  const resumeStatus = getLessonStatus(resume.id);
  const resumeStatusLabel =
    resumeStatus === 'passed'
      ? '已通过验收'
      : resumeStatus === 'dialog-completed'
        ? '已完成对话 · 待跑验收'
        : '继续学习';

  const effectiveEvoProgress =
    manualEvoAct !== null ? manualEvoAct / 3 : evoProgress;
  const activeEvoActIndex =
    manualEvoAct !== null
      ? manualEvoAct
      : effectiveEvoProgress < 0.26
        ? 0
        : effectiveEvoProgress < 0.54
          ? 1
          : effectiveEvoProgress < 0.82
            ? 2
            : 3;
  const activeEvoAct = EVO_ACTS[activeEvoActIndex];
  const unlockedFilesCount = Math.round(17 + effectiveEvoProgress * (86 - 17));
  const rigScale = (0.9 + effectiveEvoProgress * 0.1).toFixed(3);
  const rigTranslateY = Math.round((1 - effectiveEvoProgress) * 10);

  const traces = faultMode ? activeSlice.faultTraces : activeSlice.normalTraces;
  const answerText = faultMode ? activeSlice.faultAnswer : activeSlice.normalAnswer;

  function handleSelectSlice(slice: HeroWorkbenchSlice) {
    setActiveSliceKey(slice.key);
    setFaultMode(false);
    setFocusLine(slice.defaultFocusLine);
    playRelay(slice, false);
  }

  function handleToggleFault(nextFault: boolean) {
    clearRelayTimers();
    setRelayStage(0);
    setStampLimit(999);
    setSteppingTrace(-1);
    setFaultMode(nextFault);
    setFocusLine(nextFault ? activeSlice.faultFocusLine : activeSlice.defaultFocusLine);
  }

  const totalMain = summary.requiredTotal || catalog.requiredTotal;

  return (
    <div className="bp-outer-shell">
      <a className="skip-to-content" href="#main-stage">
        跳至主内容
      </a>
      <SiteTopRail
        activePage="home"
        lessons={catalog.lessons}
        requiredTotal={catalog.requiredTotal}
      />

      <main id="main-stage" className="bp-outer-main">
        {/* Screen 1: Spec Header + Single Solid Primary CTA + Full-Width 3-Beat Workbench */}
        <section className="bp-hero-section" aria-label="首屏对话构建实操台">
          <div className="bp-wrap">
            <div className="bp-hero-head">
              <div>
                <h1 className="bp-hero-title">
                  用开发提示词推进补丁，
                  <br />
                  在沙箱里跑通<span className="bp-hero-title-accent">业务助理 Agent</span>。
                </h1>
              </div>

              <div className="bp-hero-lead-col">
                {hasProgress ? (
                  <>
                    <div className="bp-resume-strip">
                      <span className="bp-role-tag bp-tabular" data-tone="agent">
                        核心已通过 {summary.corePassedCount} / {summary.coreTotal}
                      </span>
                      <span>
                        上次停在：
                        <strong>
                          {resume.stage} ·{' '}
                          {resume.mainNumber
                            ? `${String(resume.mainNumber).padStart(2, '0')}/${totalMain}`
                            : resume.seq}{' '}
                          {resume.title}
                        </strong>{' '}
                        <span className="whitespace-nowrap text-muted-foreground">
                          （{resumeStatusLabel}）
                        </span>
                      </span>
                    </div>
                    <div className="bp-hero-actions">
                      <Link href={`/project/${resume.id}`} className="bp-btn-primary">
                        <span>
                          {resume.mainNumber
                            ? `继续 ${resume.stage} · 第 ${resume.mainNumber} 课`
                            : `继续 ${resume.stage} · ${resume.title}`}
                        </span>
                        <ArrowRight className="size-4" aria-hidden="true" />
                      </Link>
                      <Link href="/experience" className="bp-btn-surface">
                        <span className="bp-dot-agent" aria-hidden="true" />
                        <span>试玩成品体验</span>
                      </Link>
                      <Link href="/curriculum" className="bp-text-link">
                        完整目录
                      </Link>
                      <Link href="/project/first-model-request" className="bp-text-link">
                        首课重看
                      </Link>
                    </div>
                  </>
                ) : (
                  <>
                    <p className="bp-hero-lead">
                      围绕同一份可独立导出的 TypeScript 工程，用 108 节主线课掌握工具校验、报告审批、断点恢复与双版本评测。默认使用本地模拟沙箱，无需密钥即可开始。
                    </p>
                    <div className="bp-hero-actions">
                      <Link href="/project/first-model-request" className="bp-btn-primary">
                        <span>从 S1 第 1 课开始构建</span>
                        <ArrowRight className="size-4" aria-hidden="true" />
                      </Link>
                      <Link href="/experience" className="bp-btn-surface">
                        <span className="bp-dot-agent" aria-hidden="true" />
                        <span>先试玩成品业务助理</span>
                      </Link>
                      <Link href="/curriculum" className="bp-text-link">
                        完整目录 →
                      </Link>
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Full-Width 3-Beat Workbench */}
            <div className="bp-relay-workbench">
              <div className="bp-relay-topbar">
                <div className="bp-scen-tabs" role="tablist" aria-label="首屏实操课时切片">
                  {slices.map(slice => (
                    <button
                      key={slice.key}
                      type="button"
                      role="tab"
                      aria-selected={activeSlice.key === slice.key}
                      className="bp-scen-tab"
                      onClick={() => handleSelectSlice(slice)}
                    >
                      <span className="bp-hide-mobile">{slice.tabLabelDesktop}</span>
                      <span className="bp-show-mobile">{slice.tabLabelMobile}</span>
                    </button>
                  ))}
                </div>

                <div className="bp-relay-topbar-right bp-hide-mobile">
                  <div className="bp-relay-steps" aria-hidden="true">
                    <span
                      className="bp-relay-step-pill"
                      data-lit={relayStage === 0 || relayStage >= 1 ? 'true' : 'false'}
                      data-active={relayStage === 1 ? 'true' : 'false'}
                    >
                      1. 提示词意图
                    </span>
                    <span>→</span>
                    <span
                      className="bp-relay-step-pill"
                      data-lit={relayStage === 0 || relayStage >= 2 ? 'true' : 'false'}
                      data-active={relayStage === 2 ? 'true' : 'false'}
                    >
                      2. 多文件补丁
                    </span>
                    <span>→</span>
                    <span
                      className="bp-relay-step-pill"
                      data-lit={relayStage === 0 || relayStage >= 3 ? 'true' : 'false'}
                      data-active={relayStage === 3 ? 'true' : 'false'}
                    >
                      3. 沙箱验收
                    </span>
                  </div>
                  <button
                    type="button"
                    className="bp-btn-surface bp-compact"
                    onClick={() => playRelay(activeSlice, faultMode)}
                  >
                    <Play className="size-3.5" aria-hidden="true" />
                    <span>重演三拍接力</span>
                  </button>
                </div>
              </div>

              {/* Mobile 1 -> 2 -> 3 switcher (Beat 2 Diff shown by default on narrow screens) */}
              <div className="bp-mobile-beat-bar" role="tablist" aria-label="窄屏三拍切换">
                <button
                  type="button"
                  role="tab"
                  aria-selected={mobBeat === '1'}
                  className="bp-mob-beat-btn"
                  onClick={() => setMobBeat('1')}
                >
                  1. 提示词 {activeSlice.intents.length}/{activeSlice.intents.length}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mobBeat === '2'}
                  className="bp-mob-beat-btn"
                  onClick={() => setMobBeat('2')}
                >
                  {activeSlice.mobPatchLabel}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mobBeat === '3'}
                  className="bp-mob-beat-btn"
                  onClick={() => setMobBeat('3')}
                >
                  {activeSlice.mobCheckLabel}
                </button>
              </div>

              <div className="bp-relay-grid" data-mob-beat={mobBeat}>
                {/* Col 1: Builder Channel */}
                <div className="bp-relay-col bp-hero-col-1">
                  <div className="bp-col-head">
                    <span className="bp-role-tag" data-tone="builder">
                      <span className="bp-dot-builder" aria-hidden="true" />
                      模拟编码助手 · 导学对话
                    </span>
                    <span className="font-mono text-muted-foreground bp-tabular">
                      {activeSlice.badge}
                    </span>
                  </div>
                  <div className="bp-col-body">
                    <div className="bp-prompt-sheet">
                      <div className="bp-prompt-meta">
                        <span>学习者输入开发提示词</span>
                        <span className="font-mono bp-tabular">
                          意图要素 {activeSlice.intents.length}/{activeSlice.intents.length}
                        </span>
                      </div>
                      <div className="bp-prompt-quote">{activeSlice.prompt}</div>
                      <div className="bp-intent-list">
                        {activeSlice.intents.map((intent, idx) => (
                          <span
                            key={intent}
                            className="bp-intent-chip"
                            data-pulse={pulsingIntent === idx ? 'true' : undefined}
                          >
                            ✓ {intent}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="bp-builder-reply">
                      <div className="bp-builder-reply-title">{activeSlice.replyTitle}</div>
                      <p className="bp-builder-reply-text">{activeSlice.replyNote}</p>
                    </div>

                    <div className="bp-col-foot">
                      <span>补丁已同步至代码与沙箱</span>
                      <Link
                        href={`/project/${activeSlice.lessonId}`}
                        className="bp-btn-surface bp-compact"
                      >
                        进入本课工作区 →
                      </Link>
                    </div>
                  </div>
                </div>

                {/* Col 2: Cold-Stone Shiki Diff Patch */}
                <div className="bp-relay-col bp-relay-col-code bp-hero-col-2">
                  <div className="bp-col-head">
                    <span className="font-mono font-semibold text-foreground">
                      {activeSlice.file}
                    </span>
                    <span className="font-mono bp-tabular text-muted-foreground">
                      <span>练习起点 → 参考实现</span>
                      <span className="ml-2 font-semibold text-[var(--diff-add-num)]">
                        +{activeSlice.additions}
                      </span>
                      <span className="ml-1.5 font-semibold text-[var(--diff-del-num)]">
                        -{activeSlice.deletions}
                      </span>
                    </span>
                  </div>

                  <div
                    className="bp-hero-diff-body"
                    role="region"
                    aria-label={`${activeSlice.file} 代码补丁预览`}
                  >
                    {activeSlice.diffRows.map((row, idx) => {
                      if (row.kind === 'hunk') {
                        return (
                          <div key={`hunk-${idx}`} className="bp-diff-hunk-header">
                            {row.header}
                          </div>
                        );
                      }
                      const isWaiting = row.kind === 'add' && idx > stampLimit;
                      const lineNum = row.newLine ?? row.oldLine;
                      const isFocused = !isWaiting && row.newLine !== null && row.newLine === focusLine;
                      const sig = row.kind === 'add' ? '+' : row.kind === 'del' ? '-' : ' ';

                      return (
                        <div
                          key={`row-${idx}`}
                          data-hero-line={lineNum ?? undefined}
                          data-kind={row.kind}
                          data-waiting={isWaiting ? 'true' : undefined}
                          data-focused={isFocused ? 'true' : undefined}
                          onClick={
                            row.newLine !== null ? () => setFocusLine(row.newLine!) : undefined
                          }
                          className="bp-hero-code-row"
                        >
                          <span className="bp-hero-code-ln" aria-hidden="true">
                            {lineNum ?? ''}
                          </span>
                          <span className="bp-hero-code-sig" aria-hidden="true">
                            {sig}
                          </span>
                          <span className="bp-code-cell" style={hangingIndentStyle(row.text)}>
                            <TokenLine
                              tokens={row.tokens}
                              emphasisKind={
                                row.kind === 'add'
                                  ? 'add'
                                  : row.kind === 'del'
                                    ? 'del'
                                    : undefined
                              }
                            />
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Col 3: QuickJS Sandbox & Verification Stamp */}
                <div className="bp-relay-col bp-hero-col-3">
                  <div className="bp-col-head">
                    <span className="bp-role-tag" data-tone="agent">
                      <span className="bp-dot-agent" aria-hidden="true" />
                      业务助理 Agent · QuickJS 沙箱
                    </span>
                    <span className="font-mono text-muted-foreground">隔离执行</span>
                  </div>
                  <div className="bp-col-body">
                    <div className="bp-sbx-switch" role="group" aria-label="切换沙箱验证输入">
                      <button
                        type="button"
                        className="bp-sbx-mode-btn"
                        data-active={!faultMode ? 'normal' : undefined}
                        onClick={() => handleToggleFault(false)}
                      >
                        {activeSlice.normalLabel}
                      </button>
                      <button
                        type="button"
                        className="bp-sbx-mode-btn"
                        data-active={faultMode ? 'fault' : undefined}
                        onClick={() => handleToggleFault(true)}
                      >
                        {activeSlice.faultLabel}
                      </button>
                    </div>

                    <div className="bp-sbx-answer">{answerText}</div>

                    <div>
                      <div className="mb-1.5 flex items-center justify-between text-xs text-muted-foreground">
                        <span>执行轨迹（点击步骤联动源码行）</span>
                        <span className="font-mono">确定性模拟</span>
                      </div>
                      <div className="bp-trace-list">
                        {traces.map((trace, idx) => (
                          <button
                            key={`${activeSlice.key}-${faultMode ? 'f' : 'n'}-${trace.seq}`}
                            type="button"
                            className="bp-trace-step"
                            data-focused={focusLine === trace.line ? 'true' : undefined}
                            data-stepping={steppingTrace === idx ? 'true' : undefined}
                            onClick={() => setFocusLine(trace.line)}
                          >
                            <span>
                              {trace.seq}. {trace.name}
                            </span>
                            <span className="font-mono bp-tabular shrink-0">{trace.ms}</span>
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="bp-checks-stamp" data-pop={stampPop ? 'true' : undefined}>
                      <span>✓ {activeSlice.checksText}</span>
                      <span className="font-mono bp-tabular shrink-0">{activeSlice.totalMs}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Screen 2: Sticky Scroll-Driven agent-project/ Open Blueprint Topology */}
        <section
          ref={evoBandRef}
          id="evolution-pin"
          className="bp-evo-band"
          aria-label="同一份工程四阶段拓扑演进"
        >
          <div className="bp-wrap bp-evo-inner">
            <div className="bp-evo-head">
              <h2 className="bp-section-h2">
                不换玩具样例：108 课始终生长在同一份{' '}
                <code className="font-mono">agent-project/</code> 工程上
              </h2>
              <a
                href="#dual-layer-section"
                className="bp-text-link text-xs"
              >
                <span>跳至双层架构说明</span>
                <ArrowDown className="size-3.5" aria-hidden="true" />
              </a>
            </div>

            <div className="bp-evo-grid">
              <div className="bp-evo-acts" role="tablist" aria-label="工程演进四阶段">
                {EVO_ACTS.map(act => (
                  <button
                    key={act.index}
                    type="button"
                    role="tab"
                    aria-selected={activeEvoActIndex === act.index}
                    className="bp-evo-act"
                    onClick={() => setManualEvoAct(act.index)}
                  >
                    <div className="bp-evo-act-top">
                      <span>{act.title}</span>
                      <span className="font-mono text-xs text-muted-foreground shrink-0 bp-tabular">
                        {act.filesLabel}
                      </span>
                    </div>
                    <div className="bp-evo-act-desc">{act.desc}</div>
                  </button>
                ))}
              </div>

              <div className="bp-evo-viewport">
                <div className="bp-evo-board-top">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-mono font-semibold text-foreground">agent-project/</span>
                    <span className="bp-role-tag" data-tone="neutral">
                      {activeEvoAct.pill}
                    </span>
                  </div>
                  <div className="bp-evo-counter">
                    {unlockedFilesCount >= 86
                      ? '86 / 86 模块完整就绪'
                      : `${unlockedFilesCount} / 86 模块已解锁`}
                  </div>
                </div>

                <div
                  className="bp-evo-rig"
                  style={{
                    transform: `translateY(${rigTranslateY}px) scale(${rigScale})`,
                  }}
                >
                  <div className="bp-schem-spine">
                    <div className="bp-schem-head">
                      <span>主干执行链路（S1 至 S2 · 请求预算、流式输出与工具门禁）</span>
                      <span className="font-mono text-xs text-[var(--role-agent)]">已就绪</span>
                    </div>
                    <div className="bp-schem-pipeline">
                      <div className="bp-schem-node">
                        <span>src/main.ts</span>
                        <span>入口</span>
                      </div>
                      <span className="bp-schem-arrow" aria-hidden="true">
                        ──▶
                      </span>
                      <div className="bp-schem-node">
                        <span>src/model.ts</span>
                        <span>流式/预算</span>
                      </div>
                      <span className="bp-schem-arrow" aria-hidden="true">
                        ──▶
                      </span>
                      <div className="bp-schem-node">
                        <span>src/query-sales.ts</span>
                        <span>参数校验</span>
                      </div>
                    </div>
                  </div>

                  <svg
                    className="bp-schem-wiring"
                    viewBox="0 0 740 28"
                    preserveAspectRatio="none"
                    aria-hidden="true"
                  >
                    <path
                      d="M185 0 V14 H555 V0"
                      stroke="var(--border)"
                      strokeWidth="1.2"
                      strokeDasharray="4 3"
                      fill="none"
                    />
                    <line
                      x1="185"
                      y1="14"
                      x2="185"
                      y2="28"
                      stroke="var(--border)"
                      strokeWidth="1.2"
                      strokeDasharray="4 3"
                    />
                    <line
                      x1="555"
                      y1="14"
                      x2="555"
                      y2="28"
                      stroke="var(--border)"
                      strokeWidth="1.2"
                      strokeDasharray="4 3"
                    />
                    <path
                      d="M370 0 V14 H185 V28"
                      stroke="var(--primary)"
                      strokeWidth="2.2"
                      fill="none"
                      opacity={activeEvoAct.c1 ? 1 : 0.2}
                    />
                    <path
                      d="M370 0 V14 H555 V28"
                      stroke="var(--primary)"
                      strokeWidth="2.2"
                      fill="none"
                      opacity={activeEvoAct.c2 ? 1 : 0.2}
                    />
                    <circle cx="370" cy="4" r="3.5" fill="var(--primary)" />
                  </svg>

                  <div className="bp-schem-branches">
                    <div
                      className="bp-schem-branch"
                      data-unlocked={activeEvoAct.c1 ? 'true' : 'false'}
                    >
                      <div className="bp-schem-head">
                        <span>状态账本与审批总线（S3 至 S5）</span>
                        <span
                          className="font-mono text-xs bp-tabular"
                          style={{
                            color: activeEvoAct.c1
                              ? 'var(--role-agent)'
                              : 'var(--muted-foreground)',
                          }}
                        >
                          {activeEvoAct.c1 ? '已就绪' : '待接入 (+25)'}
                        </span>
                      </div>
                      {activeEvoAct.c1 ? (
                        <div className="bp-schem-tree">
                          <div className="bp-schem-row" data-primary="true">
                            <span>├─ src/context-session.ts</span>
                            <span>会话预算</span>
                          </div>
                          <div className="bp-schem-row" data-primary="true">
                            <span>├─ src/report-approval.ts</span>
                            <span>审批绑定</span>
                          </div>
                          <div className="bp-schem-row" data-primary="true">
                            <span>├─ src/task-run.ts</span>
                            <span>断点续跑</span>
                          </div>
                          <div className="bp-schem-row">
                            <span>└─ src/memory.ts</span>
                            <span>授权记忆</span>
                          </div>
                        </div>
                      ) : (
                        <div className="pt-1 font-mono text-xs text-muted-foreground">
                          [ 预留总线插槽：会话预算 / 报告审批 / 断点续跑 ]
                        </div>
                      )}
                    </div>

                    <div
                      className="bp-schem-branch"
                      data-unlocked={activeEvoAct.c2 ? 'true' : 'false'}
                    >
                      <div className="bp-schem-head">
                        <span>外部协议与隔离沙盒（S6 至 S8）</span>
                        <span
                          className="font-mono text-xs bp-tabular"
                          style={{
                            color: activeEvoAct.c2
                              ? 'var(--role-agent)'
                              : 'var(--muted-foreground)',
                          }}
                        >
                          {activeEvoAct.c2 ? '已就绪' : '待接入 (+36)'}
                        </span>
                      </div>
                      {activeEvoAct.c2 ? (
                        <div className="bp-schem-tree">
                          <div className="bp-schem-row" data-primary="true">
                            <span>├─ src/mcp-transport.ts</span>
                            <span>stdio/HTTP</span>
                          </div>
                          <div className="bp-schem-row" data-primary="true">
                            <span>├─ src/analysis-tool.ts</span>
                            <span>受限计算</span>
                          </div>
                          <div className="bp-schem-row" data-primary="true">
                            <span>├─ src/circuit-read.ts</span>
                            <span>退避与熔断</span>
                          </div>
                          <div className="bp-schem-row">
                            <span>└─ src/hostile-evidence.ts</span>
                            <span>抗注入隔离</span>
                          </div>
                        </div>
                      ) : (
                        <div className="pt-1 font-mono text-xs text-muted-foreground">
                          [ 预留总线插槽：MCP 进程 / 受限分析 / 熔断隔离 ]
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                <div
                  className="bp-evo-standalone"
                  data-unlocked={activeEvoAct.standalone ? 'true' : 'false'}
                >
                  <span>
                    {activeEvoAct.standalone ? '✓ 毕业产物已解锁：' : 'S9 至 S10 解锁：'}
                    <code className="font-mono">src/evaluation.ts</code> 双版本基准对比与{' '}
                    <code className="font-mono">standalone/server.ts</code> 本地 127.0.0.1:4102 独立服务
                  </span>
                  <Link href="/experience" className="bp-btn-surface bp-compact">
                    打开成品体验 →
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Screen 3: Open-Canvas Center Caliper Dual-Layer Architecture */}
        <section
          ref={dualRef}
          id="dual-layer-section"
          className="bp-dual-section"
          aria-label="双层 Agent 职责边界"
        >
          <div className="bp-wrap">
            <div className="bp-dual-head">
              <h2 className="bp-section-h2">
                区分「教你推进补丁的助手」与「你交付的业务助理」
              </h2>
              <p className="text-sm text-muted-foreground">
                网页内无需配置外部密钥即可跑完 108 课验收，导出源码没有任何课程黑盒依赖。
              </p>
            </div>

            <svg
              className="bp-caliper-svg"
              data-drawn={caliperDrawn ? 'true' : 'false'}
              viewBox="0 0 1176 42"
              fill="none"
              aria-hidden="true"
            >
              <path
                className="bp-caliper-path"
                d="M588 10 L568 34 H2"
                stroke="var(--border)"
                strokeWidth="1.5"
              />
              <path
                className="bp-caliper-path"
                d="M588 10 L608 34 H1174"
                stroke="var(--border)"
                strokeWidth="1.5"
              />
              <circle cx="290" cy="34" r="4" fill="var(--role-builder)" />
              <circle cx="886" cy="34" r="4" fill="var(--role-agent)" />
            </svg>

            <div className="bp-dual-columns">
              <div>
                <h3 className="bp-dual-col-title">
                  <span className="bp-role-tag" data-tone="builder">
                    教学引导层
                  </span>
                  <span>模拟编码助手</span>
                </h3>
                <p className="bp-prose-limit text-sm leading-relaxed text-muted-foreground">
                  根据你输入的开发提示词核对 2 至 3 项工程意图要素，展示预设多文件补丁与行级原因点拨，不接入外部编码大模型。
                </p>
                <div className="bp-dual-spec-rows">
                  <div className="bp-dual-spec-row">
                    <div className="font-medium text-muted-foreground">执行方式</div>
                    <div className="text-foreground">
                      浏览器本地确定性匹配，零调用计费，缺项时提示思路并提供参考提示词保底。
                    </div>
                  </div>
                  <div className="bp-dual-spec-row">
                    <div className="font-medium text-muted-foreground">代码审阅</div>
                    <div className="text-foreground">
                      只读多文件树与词级 Diff 视图，聚焦判断边界条件、接口契约与改动位置。
                    </div>
                  </div>
                  <div className="bp-dual-spec-row">
                    <div className="font-medium text-muted-foreground">跨课推进</div>
                    <div className="text-foreground">
                      每课从各自练习起点推进到参考实现，随时跳课或刷新恢复，不用手动合并草稿。
                    </div>
                  </div>
                </div>
              </div>

              <div className="bp-dual-divider" aria-hidden="true" />

              <div>
                <h3 className="bp-dual-col-title">
                  <span className="bp-role-tag" data-tone="agent">
                    被构建产物层
                  </span>
                  <span>业务助理 Agent</span>
                </h3>
                <p className="bp-prose-limit text-sm leading-relaxed text-muted-foreground">
                  贯穿课程逐步补齐的真实 TypeScript 工程，负责查询核实销售数据、起草待审报告、恢复中断任务并接受双版本评测。
                </p>
                <div className="bp-dual-spec-rows">
                  <div className="bp-dual-spec-row">
                    <div className="font-medium text-muted-foreground">沙箱验证</div>
                    <div className="text-foreground">
                      在网页 QuickJS 隔离沙箱编译运行源码，注入 10 类模拟故障跑通自动化验收套件。
                    </div>
                  </div>
                  <div className="bp-dual-spec-row">
                    <div className="font-medium text-muted-foreground">真实模型连接</div>
                    <div className="text-foreground">
                      默认使用确定性模拟响应；可在 E0 选修课填入页面会话级临时密钥实测 OpenAI 或 DeepSeek。
                    </div>
                  </div>
                  <div className="bp-dual-spec-row">
                    <div className="font-medium text-muted-foreground">本地独立运行</div>
                    <div className="text-foreground">
                      任意阶段均可下载完整源码包，在本地 IDE 改写并启动独立 Node 与 MCP 服务。
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Screen 4: 11-Row Stage Roadmap Ledger */}
        <section id="roadmap-section" className="bp-roadmap-band" aria-label="工程阶段路线台账">
          <div className="bp-wrap">
            <div className="bp-roadmap-head">
              <h2 className="bp-section-h2">
                10 个主线阶段（{catalog.requiredTotal} 课）与 E0 真实模型连接（
                {catalog.optionalTotal} 课）
              </h2>
              <Link href="/curriculum" className="bp-text-link">
                打开完整 110 课目录与进度筛选 →
              </Link>
            </div>

            <div className="bp-ledger-table">
              {catalog.stages.map(stage => (
                <div key={stage.id} className="bp-ledger-row">
                  <div className="font-mono text-sm font-semibold text-primary whitespace-nowrap">
                    {stage.id}
                  </div>
                  <div className="text-sm font-semibold text-foreground">{stage.title}</div>
                  <div className="font-mono text-xs text-muted-foreground whitespace-nowrap bp-tabular">
                    {stage.count} 课
                  </div>
                  <div className="bp-ledger-unlock min-w-0 text-xs leading-relaxed text-muted-foreground">
                    <span className="text-foreground">{stage.milestone}</span>
                    <span className="ml-1.5 font-mono text-muted-foreground">
                      ({stage.unlockFiles})
                    </span>
                  </div>
                  <div className="bp-ledger-actions flex items-center justify-end gap-2">
                    <Link
                      href={`/experience?stage=${stage.expStage}`}
                      className="bp-btn-quiet"
                    >
                      预览阶段成品
                    </Link>
                    <Link
                      href={`/project/${stage.firstLessonId}`}
                      className="bp-btn-surface bp-compact"
                    >
                      进入首课 →
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* Screen 5: Dark Slate 127.0.0.1:4102 Delivery Dock & Site Footer */}
      <footer id="delivery-dock" className="bp-delivery-band" aria-label="本地交付与全站底部导航">
        <div className="bp-wrap">
          <div className="bp-delivery-grid">
            <div className="bp-term-panel">
              <div className="bp-term-head">
                <span>导出独立工程本地运行实录（standalone）</span>
                <span>Node 22 · QuickJS · MCP HTTP</span>
              </div>
              <div className="font-semibold text-[#ecf1f7]">$ pnpm install &amp;&amp; pnpm start</div>
              <div>[mcp-sales] HTTP 工具子进程已就绪 · 数据集 sales-2026-q4 (v3)</div>
              <div>
                [agent-host] 已加载 <span className="text-[#64deb1]">project/</span> 下 86 个 TypeScript 模块（热加载监听中）
              </div>
              <div>
                [report-lock] 本地交付目录 <span className="font-semibold text-[#ecf1f7]">.course-reports/</span> 写锁校验通过
              </div>
              <div className="text-[#64deb1]">
                ✓ 经营业务助理运行于 http://127.0.0.1:4102
              </div>
            </div>

            <div>
              <h2 className="mb-3 text-2xl font-semibold tracking-tight text-[#ecf1f7]">
                在浏览器完成第一课，结课时带走整套可独立部署的源码。
              </h2>
              <p className="mb-5 max-w-[50ch] text-sm leading-relaxed text-[#b7c5d6]">
                无需注册账号或预置密钥。学习记录保存在当前浏览器，历史手写草稿与 64 节旧版单文件归档保留只读导出通道。
              </p>
              <div className="flex flex-wrap gap-3">
                <Link
                  href={hasProgress ? `/project/${resume.id}` : '/project/first-model-request'}
                  className="bp-btn-jade-bright"
                >
                  {hasProgress
                    ? resume.mainNumber
                      ? `继续 ${resume.stage} · 第 ${resume.mainNumber} 课 →`
                      : `继续 ${resume.stage} · ${resume.title} →`
                    : '从 S1 第 1 课开始构建 →'}
                </Link>
                <Link href="/experience" className="bp-btn-slate-outline">
                  先试玩成品业务助理
                </Link>
                <Link href="/curriculum" className="bp-btn-slate-outline">
                  浏览 {catalog.requiredTotal} 课完整目录
                </Link>
              </div>
            </div>
          </div>

          <div className="bp-site-footer-bar">
            <div>Agent Lab · 对话式业务助理 Agent 工程实践课程</div>
            <div className="flex flex-wrap items-center gap-5">
              <Link href="/curriculum" className="text-[#b7c5d6] hover:text-[#45c4be] no-underline">
                新版课程目录（108+2 课）
              </Link>
              <Link href="/knowledge-map" className="text-[#b7c5d6] hover:text-[#45c4be] no-underline">
                原知识点映射（208 项）
              </Link>
              <button
                type="button"
                onClick={() => setRecordsOpen(true)}
                className="cursor-pointer bg-transparent p-0 text-[#b7c5d6] hover:text-[#45c4be]"
              >
                学习记录与历史草稿备份
              </button>
              <Link href="/archive" className="text-[#b7c5d6] hover:text-[#45c4be] no-underline">
                旧版 64 课只读归档 (/archive)
              </Link>
            </div>
          </div>
        </div>

        <LearningRecordsModal open={recordsOpen} onOpenChange={setRecordsOpen} hideTrigger />
      </footer>
    </div>
  );
}
