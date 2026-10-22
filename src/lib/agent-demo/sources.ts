import 'server-only';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { demoProgram } from './program';

export interface DemoSource {
  id: string;
  title: string;
  path: string;
  description: string;
  code: string;
}

// Only these project files are published. Never accept a path from the browser.
const files = [
  { title: '会话、恢复与报告', path: 'src/lib/agent-demo/session.ts', description: '保存查询结果，处理停止与恢复，并根据数据生成结论和待审批报告。', load: () => readFile(join(process.cwd(), 'src/lib/agent-demo/session.ts'), 'utf8') },
  { title: '问题与追问', path: 'src/lib/agent-demo/question.ts', description: '从课程支持的问法中提取月份、地区，并沿用上一轮查询条件。', load: () => readFile(join(process.cwd(), 'src/lib/agent-demo/question.ts'), 'utf8') },
  { title: '对话界面', path: 'src/components/course/agent-demo.tsx', description: '连接对话输入、执行轨迹、来源记录和报告审批，批准后下载报告。', load: () => readFile(join(process.cwd(), 'src/components/course/agent-demo.tsx'), 'utf8') },
  { title: '界面样式', path: 'src/components/course/agent-demo.css', description: '成品体验的布局、颜色和手机适配；主题变量由课程网页提供。', load: () => readFile(join(process.cwd(), 'src/components/course/agent-demo.css'), 'utf8') },
  { title: '运行请求与模拟响应', path: 'src/lib/agent-demo/program.ts', description: '组装运行代码、课程数据与执行上限，并提供模拟模式使用的模型响应。', load: () => readFile(join(process.cwd(), 'src/lib/agent-demo/program.ts'), 'utf8') },
];

export async function getDemoSources(): Promise<DemoSource[]> {
  'use cache';
  return [
    { id: 'runtime', title: '运行代码', path: 'src/lib/agent-demo/program.ts · 展开后的运行代码', description: '这是成品体验实际交给沙箱的代码，已展开查询工具。先看模型如何调用工具，再看查询结果怎样传回模型。', code: demoProgram },
    ...await Promise.all(files.map(async ({ load, ...file }) => ({ ...file, id: file.path, code: await load() }))),
  ];
}
