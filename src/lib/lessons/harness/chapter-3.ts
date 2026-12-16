/* eslint-disable @typescript-eslint/no-explicit-any -- 检查读取的是沙箱返回的松散数据 */
import type { LessonData } from '../types';

// 《从零写一个 Agent Harness》第 3 章。practice 里 @@ 开头是灰色占位行；去掉标记就是参考实现。
// checks 会被序列化后送进沙箱执行，函数体里只能使用 ctx。
const CH3 = '第 3 章 · Skills';

export const harnessChapter3: Record<string, LessonData> = {
  'skill-index': {
    num: '3.1',
    chapter: CH3,
    title: '扫描 frontmatter 生成技能索引',
    goal: '只从 .agents/skills/*/SKILL.md 的 frontmatter 读取 name 和 description 拼成索引，不把完整正文放进系统提示词。',
    body: [
      '前置：第 0.2 课（把状态拼在请求末尾）。从这一课起，<code>billing</code> 项目在 <code>.agents/skills/</code> 下新增了两份技能：<code>tax-rules/SKILL.md</code>（附带 <code>references/tax-table.md</code>）和 <code>invoice-format/SKILL.md</code>。两份文件按 Agent Skills 规范在开头用 YAML frontmatter 写明 <code>name</code> 和 <code>description</code>。',
      '如果把每份规范全文直接贴进系统提示词，不管当前任务用不用得到，每轮请求都要带着它们。起点代码就是这样做的：这次任务只是读 <code>src/price.js</code> 说明 <code>formatMoney</code> 的参数单位，和计税、账单排版没有关系，两份 <code>SKILL.md</code> 的正文却让系统提示词涨到 1230 个字符。先点「运行起点代码」，看输出面板里的提示词字符数，再切到「轨迹」看发给模型的 <code>instructions</code>。',
      '按 Agent Skills 的三层渐进式披露，启动时只做第一层（发现）：扫描 <code>.agents/skills/</code> 下的子目录，用已经写好的 <code>parseFrontmatter</code> 拆出每份 <code>SKILL.md</code> 的 <code>name</code> 和 <code>description</code>，拼进 <code>&lt;available_skills&gt;</code>。正文留到任务命中时再按需加载（下一课 3.2）。',
    ],
    task: [
      '修改 <code>buildSkillIndex(skillsDir)</code>：先判断目录是否存在，不存在就返回空字符串。',
      '遍历排序后的目录项，检查每个子目录下是否有 <code>SKILL.md</code>，没有就跳过。',
      '用 <code>parseFrontmatter</code> 取出 <code>meta.name</code> 和 <code>meta.description</code>，两者都有时拼成一行 <code>- name: description</code>。',
      '没有扫到任何有效技能时返回空字符串，否则包在 <code>&lt;available_skills&gt;</code> 标签里返回。',
    ],
    api: [
      ['parseFrontmatter(raw)', '已写好：拆出 Markdown 开头的 YAML frontmatter 与正文，返回 { meta, body }。'],
      ['fs.existsSync(p) / fs.readdirSync(dir) / fs.readFileSync(p, "utf8")', 'Node 文件系统方法，操作内存里的 billing 项目。'],
      ['path.join(...parts) / path.resolve(p)', '拼接路径与解析相对项目根目录的路径。'],
      ['readTool / agentLoop({ tools, instructions, input })', '已提供的基础读文件工具与模型循环。'],
    ],
    hints: [
      '用 <code>fs.readdirSync(skillsDir).sort()</code> 保证不同环境下扫描顺序一致。',
      '读完文件后写成 <code>const { meta } = parseFrontmatter(fs.readFileSync(file, "utf8"));</code>，只取 <code>meta</code>，丢弃 <code>body</code>。',
    ],
    after: '现在再看输出：系统提示词从 1230 个字符降到 191 个字符，不相关的任务每轮少带一千多字正文。真实仓库有十几份技能时，全量贴进系统提示词会在第一轮就占掉上万 token。下一课补上按需加载正文和参考文件。',
    tryNext: '在 main 开头用 fs.mkdirSync(".agents/skills/refund-policy", { recursive: true }) 和 fs.writeFileSync 写入第三份带 frontmatter 的 SKILL.md，看看索引会不会自动把它扫进来。',
    file: 'skill-index.ts',
    provides: ['fs', 'path', 'readTool', 'agentLoop'],
    exports: ['main', 'parseFrontmatter', 'buildSkillIndex'],
    starter: `import fs from "node:fs";
import path from "node:path";

// 已提供：readTool、agentLoop()

// 已写好：拆出 Markdown 开头的 YAML frontmatter 与正文
function parseFrontmatter(raw: string) {
  const match = raw.match(/^---\\r?\\n([\\s\\S]*?)\\r?\\n---\\r?\\n?([\\s\\S]*)$/);
  if (!match) return { meta: {} as Record<string, string>, body: raw };
  const meta: Record<string, string> = {};
  for (const line of match[1].split(/\\r?\\n/)) {
    const idx = line.indexOf(":");
    if (idx > 0) meta[line.slice(0, idx).trim()] = line.slice(idx + 1).trim();
  }
  return { meta, body: match[2].trim() };
}

function buildSkillIndex(skillsDir: string) {
  if (!fs.existsSync(skillsDir)) return "";
  // TODO：把每份 SKILL.md 的完整正文都拼进了系统提示词
  const blocks: string[] = [];
  for (const entry of fs.readdirSync(skillsDir).sort()) {
    const file = path.join(skillsDir, entry, "SKILL.md");
    if (!fs.existsSync(file)) continue;
    blocks.push(fs.readFileSync(file, "utf8"));
  }
  if (blocks.length === 0) return "";
  return "<available_skills>\\n" + blocks.join("\\n\\n") + "\\n</available_skills>";
}

async function main() {
  const index = buildSkillIndex(path.resolve(".agents/skills"));
  const instructions =
    "你是 billing 项目的代码助手，回答简洁准确。\\n\\n" + index;
  console.log("系统提示词字符数：", instructions.length);
  console.log(index);
  await agentLoop({
    tools: [readTool],
    instructions,
    input: [
      {
        role: "user",
        content: "读取 src/price.js，说明 formatMoney 接收什么单位的金额。",
      },
    ],
  });
}
`,
    practice: `import fs from "node:fs";
import path from "node:path";

// 已提供：readTool、agentLoop()

// 已写好：拆出 Markdown 开头的 YAML frontmatter 与正文
function parseFrontmatter(raw: string) {
  const match = raw.match(/^---\\r?\\n([\\s\\S]*?)\\r?\\n---\\r?\\n?([\\s\\S]*)$/);
  if (!match) return { meta: {} as Record<string, string>, body: raw };
  const meta: Record<string, string> = {};
  for (const line of match[1].split(/\\r?\\n/)) {
    const idx = line.indexOf(":");
    if (idx > 0) meta[line.slice(0, idx).trim()] = line.slice(idx + 1).trim();
  }
  return { meta, body: match[2].trim() };
}

function buildSkillIndex(skillsDir: string) {
  // 只取 frontmatter 里的 name 和 description，不把正文塞进系统提示词
@@  if (!fs.existsSync(skillsDir)) return "";
@@  const lines: string[] = [];
@@  for (const entry of fs.readdirSync(skillsDir).sort()) {
@@    const file = path.join(skillsDir, entry, "SKILL.md");
@@    if (!fs.existsSync(file)) continue;
@@    const { meta } = parseFrontmatter(fs.readFileSync(file, "utf8"));
@@    if (meta.name && meta.description) {
@@      lines.push("- " + meta.name + ": " + meta.description);
@@    }
@@  }
@@  if (lines.length === 0) return "";
@@  return "<available_skills>\\n" + lines.join("\\n") + "\\n</available_skills>";
}

async function main() {
  const index = buildSkillIndex(path.resolve(".agents/skills"));
  const instructions =
    "你是 billing 项目的代码助手，回答简洁准确。\\n\\n" + index;
  console.log("系统提示词字符数：", instructions.length);
  console.log(index);
  await agentLoop({
    tools: [readTool],
    instructions,
    input: [
      {
        role: "user",
        content: "读取 src/price.js，说明 formatMoney 接收什么单位的金额。",
      },
    ],
  });
}
`,
    checks: [
      {
        label: '索引包含每个技能的 name 和 description',
        test: async (ctx) => {
          const index = String(ctx.exp.buildSkillIndex('/workspace/billing/.agents/skills'));
          const taxRaw = String(ctx.course.read('.agents/skills/tax-rules/SKILL.md'));
          const invRaw = String(ctx.course.read('.agents/skills/invoice-format/SKILL.md'));
          const taxDesc = taxRaw.match(/^description:\s*(.+)$/m)?.[1]?.trim() ?? '';
          const invDesc = invRaw.match(/^description:\s*(.+)$/m)?.[1]?.trim() ?? '';
          ctx.expect(
            index.includes('tax-rules') && index.includes('invoice-format'),
            `索引缺少技能名，当前结果：\n${index}`,
          );
          ctx.expect(
            !!taxDesc && index.includes(taxDesc) && !!invDesc && index.includes(invDesc),
            `索引缺少 frontmatter 里的 description，当前结果：\n${index}`,
          );
        },
      },
      {
        label: '索引不包含技能正文，体积明显小于全文拼接',
        test: async (ctx) => {
          const index = String(ctx.exp.buildSkillIndex('/workspace/billing/.agents/skills'));
          const fullLen =
            String(ctx.course.read('.agents/skills/tax-rules/SKILL.md')).length +
            String(ctx.course.read('.agents/skills/invoice-format/SKILL.md')).length;
          ctx.expect(
            !index.includes('references/tax-table.md') && !index.includes('INV-YYYYMM-NNNN'),
            '索引里混入了 SKILL.md 正文，应该只保留 frontmatter 的 name 和 description。',
          );
          ctx.expect(
            index.length < fullLen * 0.4,
            `索引长度是 ${index.length} 字符，全文总长 ${fullLen} 字符，体积没有明显缩小。`,
          );
        },
      },
      {
        label: '目录不存在或混入非技能文件时不报错',
        test: async (ctx) => {
          const missing = ctx.exp.buildSkillIndex('/workspace/billing/.agents/missing');
          ctx.expect(missing === '', `目录不存在时应返回空字符串，实际返回：${JSON.stringify(missing)}`);
          ctx.course.write('.agents/skills/README.md', '# notes\n');
          ctx.course.write('.agents/skills/empty/notes.txt', 'x\n');
          const index = String(ctx.exp.buildSkillIndex('/workspace/billing/.agents/skills'));
          ctx.expect(
            index.includes('tax-rules') && index.includes('invoice-format') && !index.includes('README.md'),
            `遇到非技能文件时索引异常：\n${index}`,
          );
        },
      },
      {
        label: '运行 main 时系统提示词只含索引，且正常完成任务',
        test: async (ctx) => {
          await ctx.exp.main();
          const rounds = ctx.trace().filter((s: any) => s.kind === 'model');
          ctx.expect(rounds.length >= 2, `至少应有 2 轮模型请求（读文件再回答），实际只有 ${rounds.length} 轮。`);
          const ins = String(rounds[0].request?.instructions ?? '');
          ctx.expect(
            ins.includes('tax-rules') &&
              ins.includes('invoice-format') &&
              !ins.includes('references/tax-table.md') &&
              !ins.includes('INV-YYYYMM-NNNN'),
            `系统提示词没有只放索引：\n${ins.slice(0, 300)}`,
          );
          const reply = String(rounds[rounds.length - 1].response?.output_text ?? '');
          ctx.expect(
            reply.includes('formatMoney') && reply.includes('cents'),
            `最终回答缺少 formatMoney 说明：${reply}`,
          );
        },
      },
    ],
    mistakes: [
      {
        name: '把整份 SKILL.md 正文拼进索引',
        replace: [
          'lines.push("- " + meta.name + ": " + meta.description);',
          'lines.push(fs.readFileSync(file, "utf8"));',
        ],
        fails: '索引不包含技能正文，体积明显小于全文拼接',
      },
      {
        name: '只放了技能名，漏掉 description',
        replace: [
          'lines.push("- " + meta.name + ": " + meta.description);',
          'lines.push("- " + meta.name);',
        ],
        fails: '索引包含每个技能的 name 和 description',
      },
      {
        name: '目录不存在时忘了提前返回',
        replace: ['if (!fs.existsSync(skillsDir)) return "";', '// 忘了检查目录是否存在'],
        fails: '目录不存在或混入非技能文件时不报错',
      },
    ],
  },

  'load-skill': {
    num: '3.2',
    chapter: CH3,
    title: 'load_skill：按需返回正文与 baseDir',
    goal: '用 load_skill 工具把技能正文和 baseDir 作为工具结果返回，系统提示词全程不变，并把已加载技能名存进 harness.state。',
    body: [
      '前置：第 3.1 课（扫描 frontmatter 生成技能索引）与第 0.2 课（把状态拼在请求末尾）。这一课直接提供上一课写过的 <code>parseFrontmatter</code> 和 <code>buildSkillIndex</code>，点开上方「已提供」可以看到原代码。',
      '系统提示词里现在只有两行技能索引。这一课让 Agent "按项目里的计税规范，计算 10000 分商品发往 CA 的税额"。起点代码的 <code>load_skill</code> 有两个问题：它把 <code>tax-rules</code> 正文直接拼进 <code>loopOptions.instructions</code>，导致第 2 轮的系统提示词从 191 字符涨到 720 字符（第 4 章会看到这会破坏前缀缓存）；它也没把技能目录 <code>baseDir</code> 告诉模型，模型按正文里的相对路径去读 <code>references/tax-table.md</code>，落到了 <code>/workspace/billing/references/tax-table.md</code>，直接报 ENOENT。',
      '先点「运行起点代码」，在「轨迹」里对照第 1 轮和第 2 轮的 <code>instructions</code>，再看第 2 轮 <code>read</code> 的报错。',
      'Agent Skills 的后两层在这一课一起完成。第二层是激活：<code>load_skill</code> 把 <code>SKILL.md</code> 的正文和技能目录 <code>baseDir</code> 作为工具结果返回，系统提示词保持不变。正文只写步骤和规则，税率表放在技能目录里的另一个文件 <code>references/tax-table.md</code>，正文只给出它的相对路径。第三层是资源：模型用 <code>baseDir</code> 拼出完整路径，要查税率时才用 <code>read</code> 读这个文件。表格这类体积大、会单独更新、不是每次都用得到的内容放进资源文件，正文就能保持短小。',
      '无关的 <code>invoice-format</code> 始终不加载。同时把已加载的技能名去重记进 <code>harness.state.loadedSkills</code>，留给第 4.4 课在压缩上下文后恢复。',
    ],
    task: [
      '修改 <code>createLoadSkillTool</code> 里的 <code>execute(args)</code>：不再修改系统提示词。',
      '把 <code>skill.name</code> 去重后写入 <code>state.loadedSkills</code>（<code>state.loadedSkills</code> 还没初始化时先当成空数组）。',
      '返回包含 <code>skill.baseDir</code> 和 <code>skill.body</code> 的工具结果，例如用 <code>&lt;skill name="..." baseDir="..."&gt;</code> 包裹正文。',
    ],
    api: [
      ['parseFrontmatter(raw) / buildSkillIndex(dir)', '3.1 写过的函数，已直接提供。'],
      ['loadSkills(skillsDir)', '已写好：扫描所有技能，返回按技能名索引的 Map，包含 baseDir 与 body。'],
      ['createHarness({ extensions })', '0.1 写过的组合器；本课把已加载技能名存在 harness.state.loadedSkills 里。'],
      ['readTool / agentLoop({ tools, instructions, input })', '已提供的读文件工具与模型循环。'],
    ],
    hints: [
      '先写 <code>const loaded: string[] = state.loadedSkills ?? [];</code>，判断 <code>!loaded.includes(skill.name)</code> 后再更新 <code>state.loadedSkills</code>。',
      '返回结果里带上 <code>skill.baseDir</code> 和 <code>skill.body</code>，这样模型可以把 <code>references/tax-table.md</code> 拼到 <code>baseDir</code> 下面。',
    ],
    after: '再点开「轨迹」：各轮请求的 instructions 完全相同，load_skill 只加载了 tax-rules，没有加载 invoice-format。模型通过 baseDir 读到了 references/tax-table.md，算出 CA 的 825 分税额，harness.state.loadedSkills 也记下了 ["tax-rules"]。',
    tryNext: '把 main 里用户问题中的 CA 换成 OR 或 NY，运行看看模型怎么用同一张税率表算出免税或不同税率的税额。',
    harnessTab: true,
    file: 'load-skill.ts',
    provides: [
      'fs',
      'path',
      'readTool',
      'agentLoop',
      'createHarness',
      'parseFrontmatter',
      'buildSkillIndex',
    ],
    exports: ['main', 'loadSkills', 'createLoadSkillTool'],
    starter: `import fs from "node:fs";
import path from "node:path";

// 已提供：readTool、agentLoop()、createHarness()、parseFrontmatter()、buildSkillIndex()

type Skill = {
  name: string;
  description: string;
  baseDir: string;
  body: string;
};

// 已写好：扫描所有技能的元信息、目录路径和正文
function loadSkills(skillsDir: string): Map<string, Skill> {
  const map = new Map<string, Skill>();
  if (!fs.existsSync(skillsDir)) return map;
  for (const entry of fs.readdirSync(skillsDir).sort()) {
    const baseDir = path.join(skillsDir, entry);
    const file = path.join(baseDir, "SKILL.md");
    if (!fs.existsSync(file)) continue;
    const { meta, body } = parseFrontmatter(fs.readFileSync(file, "utf8"));
    if (meta.name) {
      map.set(meta.name, {
        name: meta.name,
        description: meta.description ?? "",
        baseDir,
        body,
      });
    }
  }
  return map;
}

function createLoadSkillTool(
  skills: Map<string, Skill>,
  state: Record<string, any>,
  loopOptions?: { instructions?: string },
) {
  return {
    name: "load_skill",
    description: "按技能名称加载完整正文和技能目录 baseDir",
    parameters: {
      type: "object",
      properties: {
        name: { type: "string", description: "要加载的技能名称" },
      },
      required: ["name"],
    },
    execute(args: { name: string }) {
      const skill = skills.get(args.name);
      if (!skill) throw new Error("没有找到技能：" + args.name);
      // TODO：把正文拼进了系统提示词，既改动了前缀，也没返回 baseDir
      if (loopOptions) {
        loopOptions.instructions =
          (loopOptions.instructions ?? "") + "\\n\\n" + skill.body;
      }
      return "已加载技能：" + skill.name;
    },
  };
}

async function main() {
  const skillsDir = path.resolve(".agents/skills");
  const skills = loadSkills(skillsDir);
  const harness = createHarness({ extensions: [] });
  harness.state.loadedSkills = [];

  const loopOptions: any = {
    instructions:
      "你是 billing 项目的代码助手，回答简洁准确。\\n\\n" +
      buildSkillIndex(skillsDir),
    input: [
      {
        role: "user",
        content: "按项目里的计税规范，计算 10000 分商品发往 CA 的税额。",
      },
    ],
  };
  const loadSkillTool = createLoadSkillTool(skills, harness.state, loopOptions);
  loopOptions.tools = [readTool, loadSkillTool];

  const result = await agentLoop(loopOptions);
  console.log("已加载技能：", harness.state.loadedSkills.join(", ") || "无");
  return { result, state: harness.state };
}
`,
    practice: `import fs from "node:fs";
import path from "node:path";

// 已提供：readTool、agentLoop()、createHarness()、parseFrontmatter()、buildSkillIndex()

type Skill = {
  name: string;
  description: string;
  baseDir: string;
  body: string;
};

// 已写好：扫描所有技能的元信息、目录路径和正文
function loadSkills(skillsDir: string): Map<string, Skill> {
  const map = new Map<string, Skill>();
  if (!fs.existsSync(skillsDir)) return map;
  for (const entry of fs.readdirSync(skillsDir).sort()) {
    const baseDir = path.join(skillsDir, entry);
    const file = path.join(baseDir, "SKILL.md");
    if (!fs.existsSync(file)) continue;
    const { meta, body } = parseFrontmatter(fs.readFileSync(file, "utf8"));
    if (meta.name) {
      map.set(meta.name, {
        name: meta.name,
        description: meta.description ?? "",
        baseDir,
        body,
      });
    }
  }
  return map;
}

function createLoadSkillTool(
  skills: Map<string, Skill>,
  state: Record<string, any>,
) {
  return {
    name: "load_skill",
    description: "按技能名称加载完整正文和技能目录 baseDir",
    parameters: {
      type: "object",
      properties: {
        name: { type: "string", description: "要加载的技能名称" },
      },
      required: ["name"],
    },
    execute(args: { name: string }) {
      const skill = skills.get(args.name);
      if (!skill) throw new Error("没有找到技能：" + args.name);
      // 记录已加载技能名，把 baseDir 和正文作为工具结果返回，不改系统提示词
@@      const loaded: string[] = state.loadedSkills ?? [];
@@      if (!loaded.includes(skill.name)) {
@@        state.loadedSkills = [...loaded, skill.name];
@@      }
@@      return [
@@        '<skill name="' + skill.name + '" baseDir="' + skill.baseDir + '">',
@@        skill.body,
@@        "</skill>",
@@      ].join("\\n");
    },
  };
}

async function main() {
  const skillsDir = path.resolve(".agents/skills");
  const skills = loadSkills(skillsDir);
  const harness = createHarness({ extensions: [] });
  harness.state.loadedSkills = [];

  const loadSkillTool = createLoadSkillTool(skills, harness.state);
  const result = await agentLoop({
    tools: [readTool, loadSkillTool],
    instructions:
      "你是 billing 项目的代码助手，回答简洁准确。\\n\\n" +
      buildSkillIndex(skillsDir),
    input: [
      {
        role: "user",
        content: "按项目里的计税规范，计算 10000 分商品发往 CA 的税额。",
      },
    ],
  });

  console.log("已加载技能：", harness.state.loadedSkills.join(", ") || "无");
  return { result, state: harness.state };
}
`,
    checks: [
      {
        label: 'load_skill 返回技能正文和 baseDir，未知技能报错',
        test: async (ctx) => {
          const skills = ctx.exp.loadSkills('/workspace/billing/.agents/skills');
          const state: Record<string, any> = {};
          const tool = ctx.exp.createLoadSkillTool(skills, state);
          const out = String(await tool.execute({ name: 'tax-rules' }));
          ctx.expect(
            out.includes('/workspace/billing/.agents/skills/tax-rules'),
            `返回结果里没有包含 baseDir，实际返回：\n${out}`,
          );
          ctx.expect(
            out.includes('references/tax-table.md'),
            `返回结果里没有包含技能正文，实际返回：\n${out}`,
          );
          let threw = false;
          try {
            await tool.execute({ name: 'no-such-skill' });
          } catch {
            threw = true;
          }
          ctx.expect(threw, '加载不存在的技能时应该抛出错误。');
        },
      },
      {
        label: '已加载技能名记进 harness.state.loadedSkills 且不重复',
        test: async (ctx) => {
          const skills = ctx.exp.loadSkills('/workspace/billing/.agents/skills');
          const state: Record<string, any> = {};
          const tool = ctx.exp.createLoadSkillTool(skills, state);
          await tool.execute({ name: 'tax-rules' });
          await tool.execute({ name: 'tax-rules' });
          ctx.expect(
            Array.isArray(state.loadedSkills) &&
              state.loadedSkills.length === 1 &&
              state.loadedSkills[0] === 'tax-rules',
            `state.loadedSkills 应为 ["tax-rules"]，实际是：${JSON.stringify(state.loadedSkills)}`,
          );
        },
      },
      {
        label: '各轮请求的系统提示词完全一致，正文不写进系统提示词',
        test: async (ctx) => {
          const out = await ctx.exp.main();
          const rounds = ctx.trace().filter((s: any) => s.kind === 'model');
          ctx.expect(
            rounds.length >= 3,
            `至少应有 3 轮模型请求（加载技能、读税率表、给出税额），实际只有 ${rounds.length} 轮。`,
          );
          const baseIns = rounds[0].request?.instructions;
          ctx.expect(
            typeof baseIns === 'string' && !baseIns.includes('references/tax-table.md'),
            '技能正文不应出现在系统提示词 instructions 里。',
          );
          for (let i = 1; i < rounds.length; i++) {
            ctx.expect(
              rounds[i].request?.instructions === baseIns,
              `第 ${i + 1} 轮的系统提示词被改动了。`,
            );
          }
          ctx.expect(
            Array.isArray(out?.state?.loadedSkills) &&
              out.state.loadedSkills.length === 1 &&
              out.state.loadedSkills[0] === 'tax-rules',
            `运行结束后 harness.state.loadedSkills 应为 ["tax-rules"]，实际是：${JSON.stringify(out?.state?.loadedSkills)}`,
          );
        },
      },
      {
        label: '只加载匹配任务的技能，通过 baseDir 读到参考文件并算出正确税额',
        test: async (ctx) => {
          await ctx.exp.main();
          const rounds = ctx.trace().filter((s: any) => s.kind === 'model');
          const calls = rounds.flatMap((r: any) =>
            (r.response?.output ?? []).filter((item: any) => item.type === 'function_call'),
          );
          const loadedNames = calls
            .filter((c: any) => c.name === 'load_skill')
            .map((c: any) => JSON.parse(c.arguments || '{}').name);
          ctx.expect(
            loadedNames.includes('tax-rules'),
            `没有调用 load_skill 加载 tax-rules，实际调用：${JSON.stringify(loadedNames)}`,
          );
          ctx.expect(
            !loadedNames.includes('invoice-format'),
            `无关技能 invoice-format 不应被加载，实际调用：${JSON.stringify(loadedNames)}`,
          );
          const readPaths = calls
            .filter((c: any) => c.name === 'read')
            .map((c: any) => String(JSON.parse(c.arguments || '{}').path ?? ''));
          ctx.expect(
            readPaths.some((p: string) => p.includes('.agents/skills/tax-rules/references/tax-table.md')),
            `没有通过 baseDir 读取参考文件，实际读取路径：${JSON.stringify(readPaths)}`,
          );
          const lastInput = Array.isArray(rounds[rounds.length - 1]?.request?.input)
            ? rounds[rounds.length - 1].request.input
            : [];
          const hasEnoent = lastInput.some(
            (item: any) =>
              item?.type === 'function_call_output' && String(item.output ?? '').includes('ENOENT'),
          );
          ctx.expect(!hasEnoent, '读取参考文件时发生了 ENOENT，相对路径没有通过 baseDir 解析。');
          const reply = String(rounds[rounds.length - 1]?.response?.output_text ?? '');
          ctx.expect(reply.includes('825'), `最终回答没有算出 CA 的 825 分税额：${reply}`);
        },
      },
    ],
    mistakes: [
      {
        name: '返回正文时漏掉 baseDir',
        replace: [
          '\'<skill name="\' + skill.name + \'" baseDir="\' + skill.baseDir + \'">\',',
          '\'<skill name="\' + skill.name + \'">\',',
        ],
        fails: 'load_skill 返回技能正文和 baseDir，未知技能报错',
      },
      {
        name: '忘了把已加载技能名记进 state.loadedSkills',
        replace: [
          'if (!loaded.includes(skill.name)) {\n        state.loadedSkills = [...loaded, skill.name];\n      }',
          '// 忘了记录到 state.loadedSkills',
        ],
        fails: '已加载技能名记进 harness.state.loadedSkills 且不重复',
      },
      {
        name: '重复加载同一技能时没去重',
        replace: [
          'if (!loaded.includes(skill.name)) {\n        state.loadedSkills = [...loaded, skill.name];\n      }',
          'state.loadedSkills = [...loaded, skill.name];',
        ],
        fails: '已加载技能名记进 harness.state.loadedSkills 且不重复',
      },
    ],
  },
};
