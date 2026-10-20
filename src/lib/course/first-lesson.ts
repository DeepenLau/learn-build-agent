import type { Lesson } from './types';
import { executionDeclarations } from './sales-data';
import { runtimeExample, runtimeSimulation } from './runtime-example';

const reference = `// course.data 是右侧「销售数据」中的同一份模拟数据。
const sales = course.data;
const total: number = sales.reduce((sum, sale) => sum + sale.amount, 0);
console.log("销售额合计：", total);

// return 将结果交给网页；检查练习会用另一份数据验证。
return { total };`;

export const firstLesson: Lesson = {
  id: '0.3', chapterId: '0', order: 3,
  title: '运行第一次网页练习并查看结果',
  objective: '修改 TypeScript，运行一次销售额计算，并区分运行结果与练习验收。',
  prerequisites: ['能阅读 TypeScript 变量、数组与函数'], minutes: 10, status: 'published', version: '1',
  sections: [
    { title: '从一份小数据开始', paragraphs: ['业务助理需要先获得事实，才能回答业务问题。本节暂不调用模型，先让一段真实执行的 TypeScript 读取三条模拟销售记录。右侧的销售数据是练习输入，改动代码会改变计算结果。', '网页已经提供编辑器和隔离执行环境。无需账号、API Key 或本地安装。这里的「模拟」指销售数据来自课程；运行按钮实际执行你写的代码。'] },
    { title: '看懂输入、计算与输出', paragraphs: ['course.data 提供当前课时的数据。reduce 从 0 开始累加 amount，得到销售额合计。console.log 方便观察中间值，return 把结构化结果交给网页。', '起点只读取第一条记录，因此只能得到 120。把 total 改为三条记录的合计，再运行，预期应得到 680。'], code: 'const total = sales.reduce((sum, sale) => sum + sale.amount, 0);' },
    { title: '动手：让结果跟着数据变化', paragraphs: ['先运行起点，观察输出。再修改 total 的计算方式，运行后切换到输出查看返回结果。最后点击「检查练习」。', '检查会重新执行当前代码，并替换为另一份销售数据。硬编码 680 或打印「通过」都不能证明计算正确。运行完成表示代码没有报错；验收通过表示当前快照满足本课的四项行为检查。'] },
    { title: '遇到错误时', paragraphs: ['把 amount 临时写错或抛出一个 Error，观察失败信息。错误不会让正文消失；修正后可以再次运行。运行中的代码是启动时的快照，边运行边编辑不会改变那一次结果。', '如果代码陷入无限循环，点击停止或等待预算终止。已有改动时，「恢复起点」会先确认；取消会保留你的草稿。'] },
    { title: '可选：观察模型与工具步骤', paragraphs: ['完成求和练习后，可以把下面的完整代码复制到编辑器，观察模型请求、工具调用、工具返回和流式片段。模型响应来自预置模拟数据，不证明真实模型质量。', '运行后切换到执行轨迹，展开模型或工具步骤会定位本次快照的源码。修改代码会清除旧位置高亮。这个扩展示例不替代上方求和验收。'], code: runtimeExample },
  ],
  exercise: {
    version: '1', checksVersion: '2',
    starter: reference.replace('sales.reduce((sum, sale) => sum + sale.amount, 0)', 'sales[0].amount'),
    reference, failureCode: 'console.log("通过"); return { total: 680 };',
    hints: ['total 应遍历每条记录，而不是只取第一条。', '使用 reduce，初始值为 0，每次把当前记录的 amount 加到累计值。'],
    data: [{ id: 'S-001', region: '华东', amount: 120 }, { id: 'S-002', region: '华南', amount: 260 }, { id: 'S-003', region: '华北', amount: 300 }],
    dataLabel: '销售数据',
    declarations: executionDeclarations.replace('data: any;', 'data: { id: string; region: string; amount: number }[];'),
    simulation: runtimeSimulation,
    modelQuality: {
      criteria: ['是否明确说明数据来自课程模拟样例？', '答复中的记录数与数据依据能否在工具返回中核对？', '输入缺少对比期间时，是否避免编造增长率？'],
      examples: [
        { answer: '已读取三条模拟销售记录。当前没有提供其他期间的数据，因此不能判断增长率。', assessment: '满足：说明数据范围与限制，记录数可在工具返回中核对。' },
        { answer: '本月销售额增长 50%。', assessment: '未满足：没有可比期间，也没有支持增长率的工具结果。规则通过不能证明这样的答案可靠。' },
      ],
    },
    checks: [
      { id: 'sales-total', label: '返回三条销售记录的合计 680', expected: { total: 680 } },
      { id: 'empty-data', label: '空数据返回合计 0', data: [], expected: { total: 0 } },
      { id: 'refund-data', label: '小数与退款按实际金额累加，合计 1', data: [{ id: 'R-1', region: '华东', amount: 1.25 }, { id: 'R-2', region: '华南', amount: -0.25 }], expected: { total: 1 } },
      { id: 'changed-data', label: '数据改变后仍正确累加，合计 35', data: [{ id: 'T-1', region: '华东', amount: 10 }, { id: 'T-2', region: '华南', amount: 25 }], expected: { total: 35 } },
    ],
    budget: { timeMs: 4000, outputChars: 8000, memoryBytes: 16 * 1024 * 1024, maxSteps: 12, maxRequests: 3, maxOutputTokens: 2000 },
    sampleOutput: '销售额合计： 680\n返回结果：{ "total": 680 }',
  },
};
