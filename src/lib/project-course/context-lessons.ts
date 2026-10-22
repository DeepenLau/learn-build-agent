import type { GuideBlock, ProjectLesson } from './guide';
import type { ProjectSource } from '../execution/types';
import { contextStarter, contextLifecycleProject, contextProject, contextPairingStarter, contextFollowupStarter } from './context-project';

const code = (project: ProjectSource, file: string): GuideBlock => ({ kind: 'code', version: 'reference', file, startLine: 1, endLine: project.files[file].trimEnd().split('\n').length });
const input = '2026-10 华东销售额是多少？';
const sample = { answer: '已根据查询事实组织说明，金额单位为分。', facts: [{ status: 'found', amountCents: 180000, rowIds: ['s5', 's6'], filters: { month: '2026-10', region: '华东' }, dataset: 'course-sales-v1', unit: '分' }], errors: [] };
const common = { stage: 'S3', version: '1', checksVersion: '1', status: 'published' as const, streaming: true, input, sampleOutput: sample, sampleResult: sample };
export const contextLessons: ProjectLesson[] = [
  {
    ...common, id: 'context-lifecycle', title: '让完整对话留在选中的会话', order: 400, check: 'context-lifecycle',
    prerequisites: ['完成「沿首个错误修复查询与比较」，能核对 runAgent 的完整工具轮和事实来源；无需真实模型配置'], legacyTopics: ['3.1', '3.2'],
    starter: contextStarter, reference: contextLifecycleProject,
    blocks: [
      { kind: 'observe', text: '先运行自己的销售工程，再问“那上个月呢？”。上一版每次都重建 history，没有带上前一个问题的月份。本课先保存完成的轮次，下一课再把它们送入新请求。' },
      { kind: 'text', text: '一次运行的请求数、工具数和取消信号在结束后释放。会话把多次运行的完整对话轮连在一起，可以新建或选回旧会话。长期偏好会在记忆课单独实现；工程检查点保存代码，任务检查点保存未完成业务的位置，都不由“新建空会话”操作替代。' },
      { kind: 'task', text: '点击“补入本课提供的文件”取得 context-session.ts 和 context-prompt.ts。已有 agent.ts、main.ts、contracts.ts 不会覆盖。新文件提供会话结构、校验、整轮选择和追加函数；本课接入保存，后两课再拆解历史与配对。先在现有 Adapters 中增加可选 session：id、异步 load() 和 save(value)，保留所有模型、流式和工具接口。' },
      code(contextLifecycleProject, 'src/contracts.ts'),
      { kind: 'task', text: '在已有 runAgent 增加可选第四参数 context。history 从 context.items 和本次用户问题开始；用户问题仍只在这里追加一次。记录旧历史长度，在成功终答时通过 onTurn 交回本轮新增项。把完整 response.output 的追加移到决策后，包含最终响应；移除工具分支原来那次重复追加。计数、派发、工具列表和事实核验继续沿用，不另写循环。' },
      code(contextLifecycleProject, 'src/agent.ts'), { kind: 'diff', file: 'src/agent.ts' },
      { kind: 'text', text: '有 context 时，第一次 buildRequest 也使用 history 数组；旧的三参数调用仍可只发送字符串。finish 先得到已经通过原有规则的答案，再把本轮输出交回 main。onTurn 不会替你保存，失败或停止也不会经过这个成功出口。' },
      { kind: 'task', text: '在自己的 main 中导入 readSession、appendTurn，先读取选中会话，注册工具并调用原 runAgent；将已有 instructions 与 contextInstructions 合并，保留自己的角色规则，并明确缺月份时先澄清。本课先传 items: []，用 onTurn 接收完整轮；运行成功后 await session.save，再返回原答案结构。保留自己的输入整理、角色指令、查询注册和预算规则，按参考接这些位置即可。' },
      code(contextLifecycleProject, 'src/context-prompt.ts'), code(contextLifecycleProject, 'src/main.ts'), { kind: 'diff', file: 'src/main.ts' },
      { kind: 'observe', text: '明确查询两个不同月份，展开“查看已保存会话内容”：每次完整结束后修订增加，记录中有两个完整轮。新建空会话后内容为空；选回原会话仍能看到旧轮次，工程文件不变。这一版尚未发送旧历史，追问仍不能沿用锚点。' },
      { kind: 'text', text: '网页把会话放在独立的本地记录中；下载工程由本地服务保存到 .project-conversations.json。每个会话最多 16 KB，最多 8 个会话。界面显示“仅在内存”时没有可靠保存，请导出备份。核心成功返回后宿主才提交；停止或失败只保留本次结果区的已有证据，不提交残缺轮。下方行为检查使用独立模拟会话，不改你的个人会话。' },
      { kind: 'check' },
    ],
  },
  {
    ...common, id: 'context-output', title: '把完整输出带入下一次请求', order: 410, check: 'context-output',
    prerequisites: ['完成「让完整对话留在选中的会话」，能找到已保存的用户问题、模型 output 和回执'], legacyTopics: ['1.6', '3.2', '3.3', '10.3'],
    starter: contextLifecycleProject, reference: contextProject,
    blocks: [
      { kind: 'observe', text: '先运行一个明确的月份查询，再看下一次模型请求。起点虽然保存了会话，main 仍传 items: []，所以请求里只有本次问题。找到这条接线，再比较会话中的完整项与界面展示的回答文字。' },
      { kind: 'text', text: 'output_text 用于展示；output 还包含 reasoning、message、function_call 等供应商项。工具执行后添加同 call_id 的 function_call_output，最后一轮的完整 output 也要保存。不要用回答字符串重建历史，更不要把工具结果中的文字提到 instructions 里。' },
      code(contextProject, 'src/context-session.ts'),
      { kind: 'task', text: '本课只改已接线的 main：导入 historyFor，把 items: [] 改为 items: historyFor(session)。context-session.ts 已提供该函数，先选最近的完整轮，再展开其中的原始项。保留 runAgent 追加本次问题的唯一入口，不在 main 再追加一次。' },
      code(contextProject, 'src/main.ts'), { kind: 'diff', file: 'src/main.ts' },
      { kind: 'observe', text: '改好后先重新明确查询“2026-10 华东销售额是多少？”，再问“那上个月呢？”。第二次请求应包含旧用户问题、完整模型输出和对应回执，再出现本次追问。实际工具参数应是 2026-09 华东，150000 分来自 s1/s2；旧 10 月的 s5/s6 不能冒充这次新查询。' },
      { kind: 'text', text: '参考实现保存最近 8 个完整轮，发送最近 3 个完整轮，并保留会话格式版本。这里先用明确的轮数上限；按 Token 预算选择与摘要会在上下文预算课展开。供应商支持的非文本项原样保留，超过请求或会话上限时明确失败，不偷偷拆掉工具配对。' },
      { kind: 'task', text: '刷新网页后选回同一会话，再发一个明确问题；下载工程关闭服务并重新启动后也做一次。核对已完成的轮次还在，当前运行的计数重新开始。源码工程包不带网页个人会话，本地第一次启动是空会话。' },
      { kind: 'check' },
    ],
  },
  {
    ...common, id: 'context-pairing', title: '按完整轮保留调用与回执', order: 420, check: 'context-pairing',
    prerequisites: ['完成「把完整输出带入下一次请求」，能按 call_id 在历史中找到原调用和反馈'], legacyTopics: ['2.9', '2.10', '3.3', '3.4'],
    starter: contextPairingStarter, reference: contextProject,
    blocks: [
      { kind: 'observe', text: '继续自己的工程时，先明确查询再追问，核对历史里的每个回执都能找到原调用。参考起点故意在 historyFor 中过滤掉 function_call；需要复现故障时先保留当前工程再切过去。首次明确问题仍可运行，第二次追问却会失去完整关系。' },
      { kind: 'text', text: '同一轮内调用标识不能重复；调用必须先于它唯一的回执，也不能留下孤立回执或待处理调用。一次会话可以包含不同轮中相同的供应商 call_id，校验按用户轮分组，不能用一个全局 Map 把较早项覆盖。' },
      code(contextProject, 'src/context-session.ts'),
      { kind: 'task', text: '如果使用故障起点，只修 historyFor：先选完整 turns，再展开全部 items，保留 reasoning、调用、回执和终答。若自己的实现已正确就保留它，直接运行检查。readSession 已提供字段、版本和轮次完整性校验，失败记录不会自动当成空会话。' },
      { kind: 'diff', file: 'src/context-session.ts' },
      { kind: 'observe', text: '检查会注入未知会话版本、孤立回执和夹入 system 指令的历史。它们应在本次模型请求前失败，原会话没有新修订。主动停止一轮查询后再追问，也不能把停止前的残缺调用当作已完成锚点。' },
      { kind: 'text', text: '工具输出是 function_call_output.output 中的数据，即使内容看起来像指令，也不改变当前 instructions 或工具允许范围。格式合法不保证模型永远不受误导；这里验证的是历史边界和真实执行许可，不把一句“已安全处理”当作通过依据。' },
      { kind: 'check' },
    ],
  },
  {
    ...common, id: 'context-followups', title: '换月份与渠道复验连续追问', order: 430, check: 'context-followups',
    prerequisites: ['完成「按完整轮保留调用与回执」和销售渠道查询，能核对 filters、金额与 rowIds'], legacyTopics: ['3.5', '3.1', '10.3'],
    starter: contextFollowupStarter, reference: contextProject,
    blocks: [
      { kind: 'observe', text: '先用自己的工程运行明确查询，再依次问“那上个月呢？”“同月华南呢？”和“改为线下”。每次都看实际工具参数与来源，不只看回答文字。参考起点故意在 main 又追加了一遍当前问题；若使用它，先找到重复项再修复。' },
      { kind: 'task', text: '本次问题由 runAgent 追加一次，main 只传 historyFor(session)。不要在核心里用正则解释“上个月”或硬改查询月份；真实模式把原问题和完整历史交给模型，让模型提出工具参数，程序继续执行参数和事实校验。已有正确实现可直接做下面的迁移检查。' },
      code(contextProject, 'src/main.ts'), { kind: 'diff', file: 'src/main.ts' },
      { kind: 'text', text: '模拟器只支持明确年月/地区问题，以及“上个月”“同月”加地区、改线上/线下这几类追问，用来检查历史携带与执行范围。它从同会话已配对的查询结果取锚点，再运行同一查询函数，不在学习者核心中增加问法解析器。多个不同月份或地区无法确定锚点时先澄清。' },
      { kind: 'observe', text: '新建空会话后直接问“那上个月呢？”：允许一次模型请求提出澄清，但不应查询数据。选回旧会话再继续，月份和渠道应来自旧会话。换代码、回看旧课和新建会话是三种操作，不能互相冒充。' },
      { kind: 'task', text: '运行检查，核对 2026-01 到 2025-12 的跨年追问、地区变化和线下过滤。检查使用另一批公开记录，并在后续查询改金额和来源；已有历史结论不能盖过新工具事实。再下载当前工程，在本地选择同一会话重复明确查询、追问和新会话澄清。' },
      { kind: 'text', text: '检查始终使用独立的模拟会话，不会写入你的个人会话。真实模型理解与表达质量需要另行观察；配置选做不是本课前置。本课保存完成对话，尚未实现任务中断位置或副作用恢复。' },
      { kind: 'check' },
    ],
  },
];
