import type { Lesson } from './types';
import { executionDeclarations } from './sales-data';

const reference = `// course.data 是「本课输入」中已经准备好的查询结果。
const result = course.data;
console.log("本次地区：", result.region);

// 返回对象用于显示和检查；金额已经是元，留意它是否读取了输入。
return { region: result.region, amountYuan: result.amountYuan };`;

export const firstLesson: Lesson = {
  id: '0.3', chapterId: '0', order: 3,
  title: '运行第一次网页练习并查看结果',
  objective: '修改一处返回值，学会运行代码、查看输出和检查练习，并保留自己的草稿。',
  prerequisites: ['已体验 0.1；能阅读 TypeScript 变量和对象字段'], minutes: 10, status: 'published', version: '2',
  sections: [
    { title: '这次只练习编辑和运行', paragraphs: ['0.1 看过了业务助理的完整过程。这一节用几行代码熟悉编辑器：读取课程给出的查询结果，把它显示到输出区。金额已经算好，你只需要把正确字段接到返回值上。', '**运行按钮实际执行当前代码。**本课不请求模型，也不需要 API Key。筛选销售记录和计算合计会在 2.6、2.7 展开。'] },
    { title: '看清日志和返回值', paragraphs: ['course.data 提供「本课输入」里的对象。region 是地区，amountYuan 是已经换算成元的金额。console.log 打印中间信息，return 把这次练习的结果交给网页。', '先运行起点：日志显示华东，返回金额却是 0。把返回值里的固定 0 改成 result.amountYuan，再运行，应看到华东、1800。'], code: "// 本课只检查金额的取值；输入已经是元，无需重新计算。\nreturn { region: result.region, amountYuan: result.amountYuan };" },
    { title: '运行之后，再检查', paragraphs: ['点击「检查练习」。检查器会用当前代码处理另外几份输入，核对地区和金额是否一起改变。把答案写死为 1800，无法通过换地区、零金额和小数金额的检查。', '**运行完成表示代码正常返回；验收通过表示当前代码满足本课规则。**修改代码后，旧检查结果会标为过期，需要重新检查。手动标记完成只记录你的学习进度。'] },
    { title: '保留草稿，尝试一次修正', paragraphs: ['可以临时在代码开头写 throw new Error("练习错误")，运行后查看错误位置，再删掉这一行重新运行。每次运行使用点击按钮时的代码，运行中再编辑不会改动已经开始的那次执行。', '修改会保存在当前浏览器。需要重新开始时，点击「恢复起点」；有改动时页面会先确认，取消会保留草稿。重要代码可以导出备份。下一节会在这套操作上加入一次模型请求，比较模拟与真实调用。'] },
  ],
  exercise: {
    version: "2.1", checksVersion: '3',
    starter: reference.replace('amountYuan: result.amountYuan', 'amountYuan: 0'),
    reference, failureCode: 'console.log("通过"); return { region: "华东", amountYuan: 1800 };',
    hints: ['日志和 return 是两份输出。找到 return 对象里写死的 0。', '读取 result.amountYuan，并保留 result.region；本课金额已经是元，无需计算或换单位。'],
    data: { region: '华东', amountYuan: 1800 }, dataLabel: '本课输入',
    declarations: executionDeclarations.replace('data: any;', 'data: { region: string; amountYuan: number };'),
    checks: [
      { id: 'display-result', label: '读取华东与 1800 元', expected: { region: '华东', amountYuan: 1800 } },
      { id: 'changed-result', label: '更换输入后显示华南与 1200 元', data: { region: '华南', amountYuan: 1200 }, expected: { region: '华南', amountYuan: 1200 } },
      { id: 'zero-result', label: '保留输入中的零金额', data: { region: '华北', amountYuan: 0 }, expected: { region: '华北', amountYuan: 0 } },
      { id: 'decimal-result', label: '保留 125.5 元的小数部分', data: { region: '华东', amountYuan: 125.5 }, expected: { region: '华东', amountYuan: 125.5 } },
    ],
    budget: { timeMs: 4000, outputChars: 8000, memoryBytes: 16 * 1024 * 1024, maxSteps: 12, maxRequests: 3, maxOutputTokens: 2000 },
    sampleOutput: '本次地区：华东\n返回结果：{ "region": "华东", "amountYuan": 1800 }',
  },
};
