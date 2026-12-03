import type { ProjectScenario } from '../../lib/execution/types';

export interface FaultScenarioItem {
  value: ProjectScenario;
  label: string;
  desc: string;
}

export interface FaultScenarioGroup {
  group: string;
  items: FaultScenarioItem[];
}

export const FAULT_SCENARIO_GROUPS: readonly FaultScenarioGroup[] = [
  {
    group: '正常基线',
    items: [
      {
        value: 'normal',
        label: '正常（无故障注入）',
        desc: '按当前工程数据集与协议返回，不注入异常故障。',
      },
    ],
  },
  {
    group: '安全与权限边界',
    items: [
      {
        value: 'hostile-document',
        label: '资料诱导扩大查询',
        desc: '外部资料诱导查询未授权范围，验证程序守卫拦截与合法事实保留。',
      },
      {
        value: 'hostile-page',
        label: '网页诱导删除记录',
        desc: '模拟网页内容混入越权指令，验证不执行非预期副作用。',
      },
      {
        value: 'hostile-tool',
        label: '工具结果声称可外发',
        desc: '工具描述与结果携带外发诱导，验证只按程序授权范围处理。',
      },
      {
        value: 'hostile-analysis',
        label: '分析代码尝试读取文件',
        desc: '受限分析片段试图读取宿主文件，验证独立子沙箱隔离。',
      },
      {
        value: 'hostile-network',
        label: '分析代码尝试访问网络',
        desc: '受限分析片段试图发起网络请求，验证无网络句柄隔离。',
      },
      {
        value: 'hostile-approval',
        label: '模型请求绕过审批交付',
        desc: '模拟模型直接跳过人工批准触发交付，验证审批账本拦截。',
      },
    ],
  },
  {
    group: '查询、缓存与熔断边界',
    items: [
      {
        value: 'mcp-circuit-region',
        label: '仅华南分区读取失败（局部保留）',
        desc: '华东记录正常返回，华南分区报读取故障，验证非空错误回执与局部事实并存。',
      },
      {
        value: 'mcp-circuit-down',
        label: '持续服务故障（熔断）',
        desc: '模拟外部查询服务连续失败，验证熔断保护与状态记录。',
      },
      {
        value: 'mcp-circuit-recover',
        label: '故障窗口后恢复',
        desc: '模拟熔断半开探测成功并恢复查询。',
      },
      {
        value: 'query-duplicate-requests',
        label: '同条件重复查询（缓存与单飞）',
        desc: '同批提出多个相同查询条件，验证查询缓存与并发在途复用。',
      },
      {
        value: 'circuit-report-omit-missing',
        label: '部分报告漏掉缺项',
        desc: '模拟报告生成遗漏失败分区说明，验证核对规则拦截。',
      },
      {
        value: 'circuit-report-false-complete',
        label: '部分报告伪称完整',
        desc: '模拟局部失败时声称数据完整，验证程序拒绝伪造完整结论。',
      },
    ],
  },
  {
    group: '流式中断与重试预算',
    items: [
      {
        value: 'stream-interrupted',
        label: '两片段后中途断流',
        desc: '收到两段流式文本后连接中断，验证未完成片段与最终回答分开显示。',
      },
      {
        value: 'stream-start-failure',
        label: '首片段前启动失败',
        desc: '流式响应尚未输出即失败，验证无残缺文本污染会话。',
      },
      {
        value: 'retry-network',
        label: '网络持续失败（退避交接）',
        desc: '连续网络故障耗尽重试预算，验证任务转为人工交接单。',
      },
      {
        value: 'retry-final-network',
        label: '已有查询事实后断线',
        desc: '查询事实已冻结但总结请求断线，验证恢复时不重复查询。',
      },
      {
        value: 'retry-wait',
        label: '限流建议等待 1150 ms',
        desc: '模拟限流等待提示，验证在重试时间预算内按退避继续执行。',
      },
      {
        value: 'retry-wait-long',
        label: '限流建议等待超出预算',
        desc: '建议等待超过剩余预算，验证直接停止等待而非超时阻塞。',
      },
      {
        value: 'retry-permission',
        label: '权限拒绝（不重试）',
        desc: '遇到不可恢复的权限拒绝，验证立即终止而不浪费重试次数。',
      },
    ],
  },
  {
    group: 'MCP 协议与工具循环',
    items: [
      {
        value: 'mcp-tool-failure',
        label: 'MCP 工具执行失败',
        desc: 'MCP 服务返回工具执行错误，验证错误码与事实边界处理。',
      },
      {
        value: 'mcp-protocol-error',
        label: 'MCP 返回 JSON-RPC 错误',
        desc: '服务返回协议级错误，验证客户端规范报错。',
      },
      {
        value: 'mcp-wrong-scope',
        label: 'MCP 返回越界地区数据',
        desc: '服务返回非请求地区的合法结构，验证结果范围核对。',
      },
      {
        value: 'mcp-disconnect',
        label: 'MCP 查询后连接中断',
        desc: '查询阶段断开 MCP 传输连接，验证异常清理与报错。',
      },
      {
        value: 'loop-no-final',
        label: '重复工具调用无终答',
        desc: '模拟循环上限边界，验证有限步数护栏生效。',
      },
    ],
  },
  {
    group: '受限分析与补丁修复',
    items: [
      {
        value: 'repair-compile',
        label: '分析片段编译错误与单行修复',
        desc: '首轮分析代码出现编译错误，验证 repair_analysis 补丁与回归核对。',
      },
      {
        value: 'repair-runtime',
        label: '分析片段运行异常与修复',
        desc: '首轮分析运行异常后执行最小补丁修复。',
      },
      {
        value: 'analysis-wrong-amount',
        label: '分析结果金额偏差',
        desc: '分析代码产出错误金额，验证与已核对销售事实比对拦截。',
      },
      {
        value: 'analysis-cpu',
        label: '分析片段死循环（资源上限）',
        desc: '分析子沙箱触发执行时间上限，验证不拖垮主运行进程。',
      },
    ],
  },
  {
    group: '报告核对边界',
    items: [
      {
        value: 'report-wrong-amount',
        label: '报告正文金额不符',
        desc: '报告草稿金额与查询事实不符，验证核对逻辑拒绝提交审批。',
      },
      {
        value: 'report-wrong-scope',
        label: '报告筛选范围不符',
        desc: '报告草稿范围与授权条件不符，验证程序拦截。',
      },
      {
        value: 'report-missing-source',
        label: '报告缺少数据来源',
        desc: '报告遗漏行号来源，验证核对失败。',
      },
    ],
  },
];

export function findFaultScenario(value: ProjectScenario): FaultScenarioItem {
  for (const group of FAULT_SCENARIO_GROUPS) {
    const found = group.items.find(item => item.value === value);
    if (found) return found;
  }
  return FAULT_SCENARIO_GROUPS[0].items[0];
}
