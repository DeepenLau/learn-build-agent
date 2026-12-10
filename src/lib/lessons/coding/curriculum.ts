import type { ChapterOutline } from '../types';
import { defineCourse } from '../course-data';
import { codingChapter0 } from './chapter-0';
import { codingChapter1 } from './chapter-1';
import { codingChapter2 } from './chapter-2';
import { codingChapter3 } from './chapter-3';
import { codingChapter4 } from './chapter-4';
import { codingChapter5 } from './chapter-5';
import { codingChapter6 } from './chapter-6';
import { codingChapter7 } from './chapter-7';
import { codingChapterE } from './chapter-e';

// 《从 0 写一个 coding agent》的目录：第三列是已上线课时的 id。
// 工具、循环、系统提示词、压缩、钩子和会话的写法都参照开源的 pi（earendil-works/pi，MIT）。
export const codingCurriculum: ChapterOutline[] = [
  { n: 0, title: '从对话到 coding agent', goal: '把文件交给模型，再让模型自己要文件，一直循环到它说完', lessons: [
    ['0.1', '把文件内容交给模型', 'show-file'],
    ['0.2', '让模型自己要文件', 'read-tool'],
    ['0.3', '循环到模型说完为止', 'agent-loop'],
  ]},
  { n: 1, title: '读：看清项目', goal: '写好 ls、read、grep 三个只读工具，Agent 能自己找到要看的代码', lessons: [
    ['1.1', 'ls：分清文件和目录', 'ls-tool'],
    ['1.2', 'read：大文件分段读', 'read-range'],
    ['1.3', 'grep：按内容找代码', 'grep-tool'],
    ['1.4', '综合：只读的项目助手', 'read-agent'],
  ]},
  { n: 2, title: '改：write 和 edit', goal: '新建文件，按原文精确替换，改不准就明确报错', lessons: [
    ['2.1', 'write：新建文件', 'write-tool'],
    ['2.2', 'edit：找不到原文就报错', 'edit-tool'],
    ['2.3', 'edit：原文出现多次就拒绝', 'edit-unique'],
    ['2.4', 'edit：几处一起改，要么全改要么不改', 'multi-edit'],
    ['2.5', '综合：读、改、再确认', 'fix-agent'],
  ]},
  { n: 3, title: '跑：bash 与测试', goal: '运行命令，把输出、退出码和超时如实交回模型', lessons: [
    ['3.1', 'bash：交回输出和退出码', 'bash-tool'],
    ['3.2', '输出太长，只留最后几行', 'tail-output'],
    ['3.3', '命令不结束，到点就停', 'bash-timeout'],
    ['3.4', '综合：修到测试全绿', 'green-agent'],
  ]},
  { n: 4, title: '提示词与上下文', goal: '生成系统提示词、带上 AGENTS.md，对话太长时压缩', lessons: [
    ['4.1', '从工具定义生成系统提示词', 'system-prompt'],
    ['4.2', '一路往上找 AGENTS.md', 'agents-md'],
    ['4.3', '上下文快满了：压缩早期对话', 'compaction'],
    ['4.4', '摘要里记下读过和改过的文件', 'compaction-files'],
  ]},
  { n: 5, title: '钩子与控制', goal: '工具执行前拦一道，危险操作先问人，用户随时插话', lessons: [
    ['5.1', '工具执行前先过钩子', 'tool-hook'],
    ['5.2', '危险命令先问人', 'permission-gate'],
    ['5.3', '受保护的文件不许改', 'protected-paths'],
    ['5.4', '用户中途插话', 'steering'],
  ]},
  { n: 6, title: '会话', goal: '把对话存成 JSONL，下次接着聊，还能从中间分叉', lessons: [
    ['6.1', '把会话存成 JSONL', 'session-jsonl'],
    ['6.2', '读回会话接着聊', 'session-resume'],
    ['6.3', '会话树：只走当前分支', 'session-tree'],
  ]},
  { n: 7, title: '结业', goal: '只给需求和检查，拼出你自己的 mini pi', lessons: [
    ['7.1', '组装 mini pi，修好整个项目', 'mini-pi'],
  ]},
  { n: 'E', title: '选修（互不依赖）', goal: '把 Agent 接到界面上：进度事件、只给人看的 diff、没有界面时的确认', lessons: [
    ['E1', '循环发出进度事件', 'loop-events'],
    ['E2', 'diff 给人看，不给模型', 'edit-details'],
    ['E3', '没有界面时的确认', 'headless-confirm'],
  ]},
];

/** 《从 0 写一个 coding agent》。 */
export const codingAgent = defineCourse('coding-agent', codingCurriculum, {
  ...codingChapter0,
  ...codingChapter1,
  ...codingChapter2,
  ...codingChapter3,
  ...codingChapter4,
  ...codingChapter5,
  ...codingChapter6,
  ...codingChapter7,
  ...codingChapterE,
});
