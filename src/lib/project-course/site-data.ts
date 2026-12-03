import { computeFileDiff } from '../code-view/diff';
import { chapters, lessons as legacyLessons } from '../course/catalog';
import { isConversationalLesson } from './guide';
import { getKnowledgeMapping, knowledgeMap } from './knowledge-map';
import { getProjectLesson, projectLessons } from './lessons';
import { projectStageTitle } from './stages';
import {
  type ArchiveChapterSummary,
  type CurriculumCatalog,
  type CurriculumLessonSummary,
  type CurriculumStageSummary,
  type HeroWorkbenchSlice,
  type KnowledgeMapCatalog,
  type KnowledgeMapRowSummary,
} from './site-types';

export * from './site-types';

const STAGE_DETAILS: Record<string, { milestone: string; unlockFiles: string }> = {
  S1: {
    milestone: '完成异步模型请求、流式读取、结构化输出校验与失败定位',
    unlockFiles: 'src/main.ts, src/model.ts, src/budget.ts, src/answer.ts',
  },
  S2: {
    milestone: '声明销售查询工具、白名单与参数校验、有限步数循环与事实核对',
    unlockFiles: 'src/tool-contract.ts, src/query-sales.ts, src/tools.ts',
  },
  S3: {
    milestone: '管理多轮会话上下文预算、压缩摘要与显式授权的长期偏好记忆',
    unlockFiles: 'src/context-session.ts, src/context-budget.ts, src/memory.ts',
  },
  S4: {
    milestone: '起草受限查询周报、绑定版本摘要审批单并完成幂等文件交付',
    unlockFiles: 'src/report.ts, src/report-contract.ts, src/report-approval.ts',
  },
  S5: {
    milestone: '编排多步报告任务、落盘任务检查点并在中断后跳过已冻结步骤续跑',
    unlockFiles: 'src/task-progress.ts, src/task-snapshot.ts, src/task-run.ts',
  },
  S6: {
    milestone: '接入 MCP stdio 与 HTTP 外部工具服务，限定查询范围并规范连接收尾',
    unlockFiles: 'src/mcp-client.ts, src/mcp-transport.ts, src/mcp-scope.ts',
  },
  S7: {
    milestone: '在受限沙盒运行数据分析代码，校验产物摘要并处理资源与边界异常',
    unlockFiles: 'src/analysis-contract.ts, src/analysis-tool.ts',
  },
  S8: {
    milestone: '补丁修复失败分析、预算重试、查询缓存单飞、熔断降级与抗注入隔离',
    unlockFiles: 'src/analysis-patch.ts, src/retry-run.ts, src/query-cache.ts, src/circuit-read.ts',
  },
  S9: {
    milestone: '用固定样本与统一评分规则对比两个实际源码版本并重放失败用例',
    unlockFiles: 'src/evaluation.ts, src/evaluation-rules.ts, src/evaluation-samples.ts',
  },
  S10: {
    milestone: '完成故障环境毕业核验，在本地导出并重启独立可运行的业务助理工程',
    unlockFiles: 'src/graduation-data.ts, src/graduation-samples.ts, standalone/server.ts',
  },
  E0: {
    milestone: '可选练习：填入会话级临时密钥，接入 OpenAI 或 DeepSeek 真实接口',
    unlockFiles: 'src/model.ts (可选真实调用)',
  },
};

const STAGE_ORDER = ['S1', 'S2', 'S3', 'S4', 'S5', 'S6', 'S7', 'S8', 'S9', 'S10', 'E0'] as const;

let cachedCurriculumCatalog: CurriculumCatalog | null = null;

export function buildCurriculumCatalog(): CurriculumCatalog {
  if (cachedCurriculumCatalog) return cachedCurriculumCatalog;

  let mainCounter = 0;
  let optionalCounter = 0;

  const summaries: CurriculumLessonSummary[] = projectLessons.map(lesson => {
    const optional = Boolean(lesson.optional);
    const stageKey = optional ? 'E0' : lesson.stage;
    let mainNumber: number | null = null;
    let seq: string;
    if (optional) {
      optionalCounter += 1;
      seq = `E0·${optionalCounter}`;
    } else {
      mainCounter += 1;
      mainNumber = mainCounter;
      seq = String(mainCounter).padStart(2, '0');
    }

    const changedFiles = Object.keys(lesson.reference.files).filter(
      file => lesson.reference.files[file] !== lesson.starter.files[file],
    );
    const primaryFile = changedFiles[0] ?? lesson.reference.entry;
    const challenge =
      isConversationalLesson(lesson) && lesson.conversation.promptScaffold === 'challenge';
    const diagnostic =
      isConversationalLesson(lesson) && lesson.conversation.mode === 'diagnostic';

    return {
      id: lesson.id,
      title: lesson.title,
      stage: lesson.stage,
      stageKey,
      order: lesson.order,
      mainNumber,
      seq,
      optional,
      challenge,
      diagnostic,
      primaryFile,
      changedFiles,
      legacyTopics: lesson.legacyTopics,
    };
  });

  const stages: CurriculumStageSummary[] = [];
  for (const stageId of STAGE_ORDER) {
    const stageLessons = summaries.filter(item => item.stageKey === stageId);
    if (!stageLessons.length) continue;
    const lastFullLesson = projectLessons.find(
      item => item.id === stageLessons[stageLessons.length - 1].id,
    );
    const details = STAGE_DETAILS[stageId] ?? {
      milestone: '完成当前阶段的核心工程模块与行为验收',
      unlockFiles: 'src/main.ts',
    };
    stages.push({
      id: stageId,
      title: stageId === 'E0' ? '可跳过的真实模型配置' : projectStageTitle(stageId),
      optional: stageId === 'E0',
      count: stageLessons.length,
      firstLessonId: stageLessons[0].id,
      expStage: stageId === 'E0' ? 'S1' : stageId,
      milestone: details.milestone,
      unlockFiles: details.unlockFiles,
      totalFilesAtEnd: lastFullLesson ? Object.keys(lastFullLesson.reference.files).length : 0,
    });
  }

  cachedCurriculumCatalog = {
    requiredTotal: mainCounter,
    optionalTotal: optionalCounter,
    stages,
    lessons: summaries,
  };
  return cachedCurriculumCatalog;
}

let cachedKnowledgeMapCatalog: KnowledgeMapCatalog | null = null;

export function buildKnowledgeMapCatalog(): KnowledgeMapCatalog {
  if (cachedKnowledgeMapCatalog) return cachedKnowledgeMapCatalog;

  const publishedSet = new Set(
    legacyLessons.filter(lesson => lesson.status === 'published').map(lesson => lesson.id),
  );

  const rows: KnowledgeMapRowSummary[] = knowledgeMap.map(row => {
    const mapping = getKnowledgeMapping(row.id);
    const chapterId = row.id.split('.')[0];
    return {
      id: row.id,
      chapterId,
      title: row.title,
      category: row.category,
      positions: row.positions,
      requirement: row.requirement,
      published: publishedSet.has(row.id),
      lessons: (mapping?.lessons ?? []).map(lesson => ({
        id: lesson.id,
        title: lesson.title,
        stage: lesson.stage,
        optional: lesson.optional,
        starterVersion: lesson.starterVersion,
        referenceVersion: lesson.referenceVersion,
        checksVersion: lesson.checksVersion,
        entry: lesson.entry,
        code: lesson.code,
      })),
    };
  });

  const chapterSummaries = chapters.map(chapter => {
    const chRows = rows.filter(row => row.chapterId === chapter.id);
    return {
      id: chapter.id,
      title: chapter.title,
      total: chRows.length,
      published: chRows.filter(row => row.published).length,
    };
  });

  cachedKnowledgeMapCatalog = {
    total: rows.length,
    counts: {
      all: rows.length,
      main: rows.filter(row => row.category === '主线').length,
      mainAndElective: rows.filter(row => row.category === '主线＋选修').length,
      optional: rows.filter(row => row.category === '选做').length,
      elective: rows.filter(row => row.category === '选修').length,
      published: rows.filter(row => row.published).length,
    },
    chapters: chapterSummaries,
    rows,
  };
  return cachedKnowledgeMapCatalog;
}

let cachedHeroSlices: HeroWorkbenchSlice[] | null = null;

export function buildHeroWorkbenchSlices(): HeroWorkbenchSlice[] {
  if (cachedHeroSlices) return cachedHeroSlices;

  const s1Lesson = getProjectLesson('first-model-request')!;
  const s2Lesson = getProjectLesson('validate-sales-call')!;
  const s4Lesson = getProjectLesson('deliver-approved-report')!;

  const s1Diff = computeFileDiff(
    s1Lesson.starter.files['src/main.ts'],
    s1Lesson.reference.files['src/main.ts'],
    'src/main.ts',
    { context: 1 },
  );
  const s2Diff = computeFileDiff(
    s2Lesson.starter.files['src/main.ts'],
    s2Lesson.reference.files['src/main.ts'],
    'src/main.ts',
    { context: 1 },
  );
  const s4Diff = computeFileDiff(
    s4Lesson.starter.files['src/report-approval.ts'],
    s4Lesson.reference.files['src/report-approval.ts'],
    'src/report-approval.ts',
    { context: 1 },
  );

  cachedHeroSlices = [
    {
      key: 's1',
      lessonId: s1Lesson.id,
      badge: 'S1 · 01/108',
      tabLabelDesktop: 'S1 · 01 发出一次模型请求',
      tabLabelMobile: 'S1·01 最小请求',
      prompt:
        '把 src/main.ts 的 run 改为 async 并接收 adapters，先用 input.trim() 拦截空输入，再调用 adapters.model 传入当前 input 和 max_output_tokens: 512，返回 { answer: response.output_text }。',
      intents: ['空输入前置拦截', '异步调用 adapters.model', '返回 output_text'],
      replyTitle: '已将 src/main.ts 改写为异步入口',
      replyNote:
        '第 4 行在入口直接拦截空白输入，避免派发无效的模型请求；第 5 行向 adapters.model 传入本次 input 与 512 输出预算，再原样返回 output_text。',
      file: 'src/main.ts',
      additions: s1Diff.additions,
      deletions: s1Diff.deletions,
      defaultFocusLine: 5,
      faultFocusLine: 4,
      totalMs: '28 ms',
      checksText: '4 / 4 验收套件通过（正常调用、替换响应与空值拦截）',
      mobPatchLabel: `2. 补丁 +${s1Diff.additions} -${s1Diff.deletions}`,
      mobCheckLabel: '3. 沙箱 4/4 ✓',
      normalLabel: '正常提问：华东回款',
      faultLabel: '注入空白输入',
      normalAnswer:
        '已读取模拟响应（无需密钥）：华东大区 10 月已入账回款 2 笔，净额合计 ¥418,500.00。',
      faultAnswer:
        '入口在第 4 行拦截了空白输入（Error: 请输入问题），模型调用次数为 0，没有产生无效请求。',
      normalTraces: [
        { seq: 1, name: '检查 input.trim() 非空', ms: '1 ms', line: 4 },
        { seq: 2, name: '调用 adapters.model（max_output_tokens: 512）', ms: '24 ms', line: 5 },
        { seq: 3, name: '返回 { answer: response.output_text }', ms: '3 ms', line: 6 },
      ],
      faultTraces: [
        { seq: 1, name: '修剪空白字符串（长度 0）', ms: '1 ms', line: 4 },
        { seq: 2, name: '触发前置守卫并抛出「请输入问题」', ms: '1 ms', line: 4 },
        { seq: 3, name: '确认 adapters.model 调用次数保持 0', ms: '1 ms', line: 4 },
      ],
      diffRows: s1Diff.unifiedRows,
    },
    {
      key: 's2',
      lessonId: s2Lesson.id,
      badge: 'S2 · 11/108',
      tabLabelDesktop: 'S2 · 11 在执行前检查工具名与参数',
      tabLabelMobile: 'S2·11 参数校验',
      prompt:
        '修改 src/main.ts：先用 callSchema.parse(calls[0]) 解析调用，再导入并调用 validateCall(call) 完成工具名白名单、JSON 解码和 querySchema 参数校验，返回 { decision: validateCall(call) }，非法调用按 unknown_tool、invalid_json、invalid_arguments 归类且不执行工具。',
      intents: ['解析调用结构与参数 JSON', '返回带解码参数的 decision', '接入 validateCall 白名单校验'],
      replyTitle: '已在 src/main.ts 接入 validateCall(call)',
      replyNote:
        '第 19 至 20 行先按 callSchema 解析模型提议，再由 validateCall 核对 query_sales 白名单与 querySchema 参数约束，把未知工具挡在数据层之外。',
      file: 'src/main.ts',
      additions: s2Diff.additions,
      deletions: s2Diff.deletions,
      defaultFocusLine: 20,
      faultFocusLine: 20,
      totalMs: '42 ms',
      checksText: '3 / 3 验收套件通过（正常调用、未知工具与非法参数）',
      mobPatchLabel: `2. 补丁 +${s2Diff.additions} -${s2Diff.deletions}`,
      mobCheckLabel: '3. 沙箱 3/3 ✓',
      normalLabel: '正常调用：华东 10 月',
      faultLabel: '注入越权 drop_sales',
      normalAnswer:
        '校验通过（数据集 v3）：已放行 query_sales，解码参数 { month: 10, region: "华东" }，返回核对后的销售记录。',
      faultAnswer:
        '前置校验已拦截未注册工具 drop_sales（错误码 unknown_tool），底层销售查询工具执行次数为 0。',
      normalTraces: [
        { seq: 1, name: '导入 validateCall 与 callSchema 契约', ms: '2 ms', line: 6 },
        { seq: 2, name: '按 callSchema.parse(calls[0]) 解析单次调用', ms: '9 ms', line: 19 },
        { seq: 3, name: 'validateCall 通过 query_sales 白名单与参数检查', ms: '12 ms', line: 20 },
        { seq: 4, name: '返回带解码参数的 decision 供后续执行', ms: '19 ms', line: 20 },
      ],
      faultTraces: [
        { seq: 1, name: '收到模拟异常提议 drop_sales(month: 15)', ms: '5 ms', line: 19 },
        { seq: 2, name: 'validateCall 命中白名单拒绝，返回 unknown_tool', ms: '2 ms', line: 20 },
        { seq: 3, name: '核实底层查询工具调用次数为 0', ms: '1 ms', line: 20 },
        { seq: 4, name: '向业务端返回结构化错误码，账本未受影响', ms: '4 ms', line: 20 },
      ],
      diffRows: s2Diff.unifiedRows,
    },
    {
      key: 's4',
      lessonId: s4Lesson.id,
      badge: 'S4 · 45/108',
      tabLabelDesktop: 'S4 · 45 交付已批准报告并核对实际文件',
      tabLabelMobile: 'S4·45 审批交付',
      prompt:
        '在 src/report-approval.ts 的 deliver 分支先检查 record.state.status === "approved"、record.grant?.decision === "approved" 且 record.grant.binding === record.binding（否则抛 report_not_approved），再调用 checkStored(record) 复核报告事实，最后调用 io.deliver 返回幂等回执。',
      intents: ['核对 approved 状态与可信 grant 绑定', '交付前再次复核报告事实', '调用 io.deliver 返回幂等回执'],
      replyTitle: '已在 src/report-approval.ts 接通交付门禁',
      replyNote:
        '第 60 至 64 行在触发本机文件的唯一出口前再次核对批准状态、grant 绑定与存储事实，避免未批准或被篡改的报告落盘。',
      file: 'src/report-approval.ts',
      additions: s4Diff.additions,
      deletions: s4Diff.deletions,
      defaultFocusLine: 60,
      faultFocusLine: 60,
      totalMs: '24 ms',
      checksText: '4 / 4 验收套件通过（未批拦截、绑定校验与幂等重放）',
      mobPatchLabel: `2. 补丁 +${s4Diff.additions} -${s4Diff.deletions}`,
      mobCheckLabel: '3. 沙箱 4/4 ✓',
      normalLabel: '已批周报 RPT-104 交付',
      faultLabel: '注入绑定不匹配篡改',
      normalAnswer:
        '报告 RPT-104 批准状态与 grant 绑定核对一致，已登记 confirmed 交付回执，重复触发直接复用原回执。',
      faultAnswer:
        '核心门禁检测到 grant.binding 与当前报告绑定不一致，已抛出 report_not_approved 并阻断写入。',
      normalTraces: [
        { seq: 1, name: '进入 deliver 分支核对批准状态与 grant 绑定', ms: '2 ms', line: 60 },
        { seq: 2, name: 'checkStored(record) 复核报告事实与单文件范围', ms: '3 ms', line: 62 },
        { seq: 3, name: '调用 io.deliver(command.id, record.revision)', ms: '15 ms', line: 63 },
        { seq: 4, name: '重新读取带 effect 回执的最新报告记录', ms: '4 ms', line: 64 },
      ],
      faultTraces: [
        { seq: 1, name: '读取待交付工单 RPT-104 的批准绑定信息', ms: '2 ms', line: 60 },
        { seq: 2, name: '发现 record.grant.binding 与当前正文绑定不一致', ms: '2 ms', line: 60 },
        { seq: 3, name: '抛出 report_not_approved 阻断文件写入', ms: '1 ms', line: 60 },
        { seq: 4, name: '核实 io.deliver 调用次数为 0，目标目录未写入', ms: '2 ms', line: 60 },
      ],
      diffRows: s4Diff.unifiedRows,
    },
  ];

  return cachedHeroSlices;
}

let cachedArchiveSummary: ArchiveChapterSummary[] | null = null;

export function buildArchiveChaptersSummary(): ArchiveChapterSummary[] {
  if (cachedArchiveSummary) return cachedArchiveSummary;

  const km = buildKnowledgeMapCatalog();

  cachedArchiveSummary = chapters.map(chapter => {
    const chRows = km.rows.filter(row => row.chapterId === chapter.id);
    const mappedPositions = [...new Set(chRows.flatMap(row => row.positions))];
    const publishedCount = chapter.lessons.filter(lesson => lesson.status === 'published').length;
    return {
      id: chapter.id,
      title: chapter.title,
      totalCount: chapter.lessons.length,
      publishedCount,
      firstLessonId: chapter.lessons[0]?.id ?? `${chapter.id}.1`,
      lastLessonId: chapter.lessons[chapter.lessons.length - 1]?.id ?? `${chapter.id}.1`,
      mappedPositions,
      lessons: chapter.lessons.map(lesson => ({
        id: lesson.id,
        title: lesson.title,
        published: lesson.status === 'published',
      })),
    };
  });

  return cachedArchiveSummary;
}
