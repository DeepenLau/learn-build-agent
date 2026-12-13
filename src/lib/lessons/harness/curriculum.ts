import type { ChapterOutline } from '../types';
import { defineCourse } from '../course-data';
import { harnessChapter0 } from './chapter-0';
import { harnessChapter1 } from './chapter-1';
import { harnessChapter2 } from './chapter-2';
import { harnessChapter3 } from './chapter-3';
import { harnessChapter4 } from './chapter-4';
import { harnessChapter5 } from './chapter-5';
import { harnessChapter6 } from './chapter-6';
import { harnessChapter7 } from './chapter-7';
import { harnessChapterE } from './chapter-e';

// 《从零写一个 Agent Harness》的目录：第三列是已上线课时的 id。
export const harnessCurriculum: ChapterOutline[] = [
  {
    n: 0,
    title: 'Harness 骨架',
    goal: '把多条钩子组合成管线，再把动态状态拼在每次请求的末尾',
    lessons: [
      ['0.1', '组合多条钩子', 'hook-pipeline'],
      ['0.2', '把状态拼在请求末尾', 'tail-reminder'],
    ],
  },
  {
    n: 1,
    title: '反馈、停机与回退',
    goal: '改完自动跑模块测试、停机前跑全量测试、失败时回退快照并拦住重复调用',
    lessons: [
      ['1.1', '改完自动跑对应模块测试', 'module-tests'],
      ['1.2', '停机门禁：全量测试通过才算做完', 'stop-gate'],
      ['1.3', '写前快照与失败回退', 'snapshot-rollback'],
      ['1.4', '重复调用熔断', 'doom-loop'],
    ],
  },
  {
    n: 2,
    title: '模式与任务清单',
    goal: '不改工具列表实现只读规划，批准后切回执行，并用清单盯住多步任务',
    lessons: [
      ['2.1', 'Plan Mode：不改工具列表，在钩子里拦写', 'plan-mode'],
      ['2.2', 'exit_plan_mode：等人工批准再切换', 'plan-approval'],
      ['2.3', 'update_plan：维护任务清单', 'update-plan'],
      ['2.4', '综合：先规划、批准后再执行', 'plan-agent'],
    ],
  },
  {
    n: 3,
    title: 'Skills',
    goal: '系统提示词里只放技能索引，命中任务时再按需加载正文与参考文件',
    lessons: [
      ['3.1', '扫描 frontmatter 生成技能索引', 'skill-index'],
      ['3.2', 'load_skill：按需返回正文与 baseDir', 'load-skill'],
    ],
  },
  {
    n: 4,
    title: '上下文预算与前缀稳定',
    goal: '测量相邻请求的相同前缀字节数，大输出落盘、批量裁剪旧结果、压缩后恢复状态',
    lessons: [
      ['4.1', '保持请求前缀稳定', 'stable-prefix'],
      ['4.2', '超大工具输出落盘到 /tmp', 'spill-to-tmp'],
      ['4.3', '攒到阈值再批量裁剪旧输出', 'batch-prune'],
      ['4.4', '压缩后恢复工作状态', 'compaction-state'],
    ],
  },
  {
    n: 5,
    title: 'Sub-Agent',
    goal: '用独立上下文派发探索任务，按角色限制权限与深度，并把取消信号传下去',
    lessons: [
      ['5.1', 'spawn_agent：用独立上下文做探索', 'spawn-agent'],
      ['5.2', '角色表：限制工具、步数和嵌套深度', 'agent-types'],
      ['5.3', '并行派发与取消传播', 'parallel-abort'],
    ],
  },
  {
    n: 6,
    title: '隔离、合并与审查',
    goal: '给并行子 Agent 分配隔离工作区，做文件级三方合并，再加一轮独立审查',
    lessons: [
      ['6.1', 'Overlay Worktree：隔离并行修改', 'overlay-worktree'],
      ['6.2', '文件级三方合并与冲突报告', 'three-way-merge'],
      ['6.3', '独立审查闭环', 'review-loop'],
    ],
  },
  {
    n: 7,
    title: '结业',
    goal: '只给需求和检查，组装 mini-harness 并补上一条你自己的策略',
    lessons: [['7.1', '组装 mini-harness', 'mini-harness']],
  },
  {
    n: 'E',
    title: '选修（互不依赖）',
    goal: '权限规则表、Tool Search、裸循环与 Harness 对比评测、跨子 Agent 预算汇总',
    lessons: [
      ['E1', '权限规则表：allow / deny / ask', 'permission-rules'],
      ['E2', 'Tool Search：按需发现工具', 'tool-search'],
      ['E3', '裸循环与 Harness 对比评测', 'harness-eval'],
      ['E4', '跨子 Agent 预算汇总', 'subagent-budget'],
    ],
  },
];

/** 《从零写一个 Agent Harness》。 */
export const agentHarness = defineCourse('agent-harness', harnessCurriculum, {
  ...harnessChapter0,
  ...harnessChapter1,
  ...harnessChapter2,
  ...harnessChapter3,
  ...harnessChapter4,
  ...harnessChapter5,
  ...harnessChapter6,
  ...harnessChapter7,
  ...harnessChapterE,
});
