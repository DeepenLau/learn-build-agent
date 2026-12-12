/* eslint-disable @typescript-eslint/no-explicit-any -- 检查读取的是沙箱返回的松散数据 */
import type { LessonData } from '../types';

// 《从 0 写一个 coding agent》第 2 章。practice 里 @@ 开头是灰色占位行；去掉标记就是参考实现。
// checks 会被序列化后送进沙箱执行，函数体里只能使用 ctx。
const CH2 = '第 2 章 · 改：write 和 edit';

export const codingChapter2: Record<string, LessonData> = {
  'write-tool': {
    num: '2.1', chapter: CH2, title: 'write：新建文件',
    goal: 'write 能在还不存在的目录里新建文件。',
    body: [
      '让 Agent "新建 src/utils/round.js，导出 roundCents"。<code>src/utils</code> 这个目录还不存在，起点代码直接写文件，<code>fs.writeFileSync</code> 抛出 ENOENT。',
      'pi 的 write 先建好上级目录（相当于 <code>mkdir -p</code>），再整个覆盖写入。它只用来新建文件或整篇重写；改几行用后面几课的 edit。',
    ],
    task: ['写文件之前，用 <code>fs.mkdirSync(上级目录, { recursive: true })</code> 建好目录。'],
    api: [
      ['fs.mkdirSync(dir, { recursive: true })', '建目录，上级不存在就一起建，已经存在也不报错。'],
      ['fs.writeFileSync(path, content)', '写文件，已有的整个覆盖。上级目录不存在时抛出 ENOENT。'],
      ['path.dirname(file)', '文件所在的目录。'],
    ],
    hints: ['上级目录是 <code>path.dirname(file)</code>。'],
    after: '建目录这种琐事由工具做掉，模型一次调用就能写好文件。write 会整个覆盖文件，只改大文件里的一行也得把全文重写一遍，既费 token 又容易抄错，所以下一课换成 edit。',
    tryNext: '让 write 覆盖 README.md，再用 read 看看。',
    file: 'write.ts', provides: ['fs', 'path', 'agentLoop'], exports: ['main', 'writeTool'],
    starter: `import fs from "node:fs";
import path from "node:path";

// 已提供：agentLoop()

const writeTool = {
  name: "write",
  description: "新建或整个覆盖一个文件，上级目录不存在时会自动创建",
  parameters: {
    type: "object",
    properties: {
      path: { type: "string", description: "文件路径" },
      content: { type: "string", description: "完整的文件内容" },
    },
    required: ["path", "content"],
  },
  execute(args: { path: string; content: string }) {
    const file = path.resolve(args.path);
    // TODO：上级目录不存在时会报错
    fs.writeFileSync(file, args.content);
    return "已写入 " + args.path;
  },
};

async function main() {
  await agentLoop({
    tools: [writeTool],
    input: [
      {
        role: "user",
        content: "新建 src/utils/round.js，导出 roundCents 函数",
      },
    ],
  });
}
`,
    practice: `import fs from "node:fs";
import path from "node:path";

// 已提供：agentLoop()

const writeTool = {
  name: "write",
  description: "新建或整个覆盖一个文件，上级目录不存在时会自动创建",
  parameters: {
    type: "object",
    properties: {
      path: { type: "string", description: "文件路径" },
      content: { type: "string", description: "完整的文件内容" },
    },
    required: ["path", "content"],
  },
  execute(args: { path: string; content: string }) {
    const file = path.resolve(args.path);
    // 先建好上级目录，已经存在也没关系
@@    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, args.content);
    return "已写入 " + args.path;
  },
};

async function main() {
  await agentLoop({
    tools: [writeTool],
    input: [
      {
        role: "user",
        content: "新建 src/utils/round.js，导出 roundCents 函数",
      },
    ],
  });
}
`,
    checks: [
      { label: '能在新目录里建文件', test: async (ctx) => {
        let error = '';
        try { await ctx.exp.writeTool.execute({ path: 'src/money/yuan.js', content: 'module.exports = {};\n' }); } catch (e: any) { error = e.message; }
        ctx.expect(!error, `写 src/money/yuan.js 时报错：${error}`);
        ctx.expect(ctx.course.read('src/money/yuan.js') === 'module.exports = {};\n', '文件内容不对。');
      }},
      { label: '已有的文件整个覆盖', test: async (ctx) => {
        await ctx.exp.writeTool.execute({ path: 'README.md', content: '# 新的说明\n' });
        ctx.expect(ctx.course.read('README.md') === '# 新的说明\n', `README.md 现在是：${ctx.course.read('README.md')}`);
      }},
      { label: 'Agent 建好了 round.js', test: async (ctx) => {
        await ctx.exp.main();
        const file = ctx.course.read('src/utils/round.js');
        ctx.expect(typeof file === 'string' && file.includes('roundCents'), `src/utils/round.js 的内容是：${file}`);
      }},
    ],
  },

  'edit-tool': {
    num: '2.2', chapter: CH2, title: 'edit：找不到原文就报错',
    goal: 'oldText 不在文件里时，edit 明确报错，不假装改好了。',
    body: [
      '只改一两行时用 edit。pi 的 edit 只要两段文字：<code>oldText</code> 是文件里要换掉的原文，<code>newText</code> 是换成什么。',
      '让 Agent "src/price.js 里的 formatPrice 少了两位小数，修一下"。模拟模型没先读文件，凭印象写了 oldText，少了两个空格。起点代码用 <code>replace</code> 替换，找不到也照样写回、照样回答"替换 1 处"。模型信以为真，文件其实一个字没变。',
    ],
    task: [
      '<code>oldText</code> 是空的，或者文件里找不到它，就抛出错误，说明 oldText 必须和原文一字不差。',
    ],
    api: [['content.includes(text)', '字符串里有没有这一段。'], ['readTool', 'read 工具。']],
    hints: ['用 <code>!args.oldText || !content.includes(args.oldText)</code> 判断。', '错误信息要能指导模型下一步：让它知道该先去读原文。'],
    after: '收到报错后，模型去读了文件，照着原文重新给 oldText。起点代码失败了还报告成功，模型就没有理由回头检查。pi 在精确匹配失败后还会做一次宽松匹配（忽略行尾空白、统一引号），这门课只保留精确匹配。',
    tryNext: '看看轨迹：第一次 edit 返回了什么，模型接着做了什么。',
    modelTip: { prefer: 'mock', why: '真实模型多半会先读文件，照着原文写 oldText，碰不上 edit 找不到原文的情况。' },
    file: 'edit.ts', provides: ['fs', 'path', 'readTool', 'agentLoop'], exports: ['main', 'editTool'],
    realCap: 8,
    starter: `import fs from "node:fs";
import path from "node:path";

// 已提供：readTool、agentLoop()

const editTool = {
  name: "edit",
  description: "把文件里的 oldText 换成 newText。oldText 必须和原文一字不差",
  parameters: {
    type: "object",
    properties: {
      path: { type: "string", description: "文件路径" },
      oldText: {
        type: "string",
        description: "要替换的原文，必须和文件内容一字不差",
      },
      newText: { type: "string", description: "替换成的新内容" },
    },
    required: ["path", "oldText", "newText"],
  },
  execute(args: { path: string; oldText: string; newText: string }) {
    const file = path.resolve(args.path);
    const content = fs.readFileSync(file, "utf8");
    // TODO：oldText 不在文件里，也照样"替换成功"
    fs.writeFileSync(file, content.replace(args.oldText, args.newText));
    return "已在 " + args.path + " 替换 1 处。";
  },
};

async function main() {
  await agentLoop({
    tools: [readTool, editTool],
    input: [
      {
        role: "user",
        content: "src/price.js 里的 formatPrice 少了两位小数，修一下",
      },
    ],
  });
}
`,
    practice: `import fs from "node:fs";
import path from "node:path";

// 已提供：readTool、agentLoop()

const editTool = {
  name: "edit",
  description: "把文件里的 oldText 换成 newText。oldText 必须和原文一字不差",
  parameters: {
    type: "object",
    properties: {
      path: { type: "string", description: "文件路径" },
      oldText: {
        type: "string",
        description: "要替换的原文，必须和文件内容一字不差",
      },
      newText: { type: "string", description: "替换成的新内容" },
    },
    required: ["path", "oldText", "newText"],
  },
  execute(args: { path: string; oldText: string; newText: string }) {
    const file = path.resolve(args.path);
    const content = fs.readFileSync(file, "utf8");
    // 找不到原文就报错，让模型先去读文件
@@    if (!args.oldText || !content.includes(args.oldText)) {
@@      throw new Error(
@@        "在 " +
@@          args.path +
@@          " 里找不到 oldText。" +
@@          "oldText 必须和文件内容一字不差，包括空格和换行。",
@@      );
@@    }
    fs.writeFileSync(file, content.replace(args.oldText, args.newText));
    return "已在 " + args.path + " 替换 1 处。";
  },
};

async function main() {
  await agentLoop({
    tools: [readTool, editTool],
    input: [
      {
        role: "user",
        content: "src/price.js 里的 formatPrice 少了两位小数，修一下",
      },
    ],
  });
}
`,
    checks: [
      { label: '找不到 oldText 时报错', test: async (ctx) => {
        const before = ctx.course.read('src/price.js');
        let error = '';
        try { await ctx.exp.editTool.execute({ path: 'src/price.js', oldText: 'cents/100', newText: 'x' }); } catch (e: any) { error = e.message; }
        ctx.expect(error.includes('找不到'), error ? `报错是"${error}"，要说明找不到 oldText。` : 'oldText 不在文件里，edit 却没有报错。');
        ctx.expect(ctx.course.read('src/price.js') === before, '报错时文件不应该被改动。');
      }},
      { label: '空的 oldText 也报错', test: async (ctx) => {
        let error = '';
        try { await ctx.exp.editTool.execute({ path: 'src/price.js', oldText: '', newText: 'x' }); } catch (e: any) { error = e.message; }
        ctx.expect(error !== '', 'oldText 是空字符串时应该报错，否则 newText 会被插到文件开头。');
      }},
      { label: '找到了就替换', test: async (ctx) => {
        await ctx.exp.editTool.execute({ path: 'src/slug.js', oldText: 'toLowerCase()', newText: 'toLocaleLowerCase()' });
        ctx.expect(ctx.course.read('src/slug.js').includes('toLocaleLowerCase()'), 'src/slug.js 没有被改。');
      }},
      { label: 'Agent 真的修好了 formatPrice', test: async (ctx) => {
        await ctx.exp.main();
        const out = ctx.course.tests().output;
        ctx.expect(out.includes('✔ formatPrice 保留两位小数'), `src/price.js 现在是：\n${ctx.course.read('src/price.js')}`);
      }},
    ],
  },

  'edit-unique': {
    num: '2.3', chapter: CH2, title: 'edit：原文出现多次就拒绝',
    goal: 'oldText 在文件里不止一处时，edit 拒绝修改，请模型多给点上下文。',
    body: [
      '这次让 Agent "src/price.js 里的 formatDiscount 少了两位小数，修一下"。模型读过文件，但 oldText 只给了短短一段 <code>cents / 100;</code>。src/price.js 里 formatPrice 和 formatDiscount 都有这一段，<code>replace</code> 只换第一处，结果改到了 formatPrice 头上。',
      'pi 要求每段 oldText 在文件里只出现一次，出现多次就报错，请模型多带几行上下文。',
    ],
    task: [
      '数一数 oldText 在文件里出现了几次，可以用 <code>content.split(oldText).length - 1</code>。',
      '0 次按上一课报错；多于 1 次时报错，写出出现了几次。',
    ],
    api: [['readTool', 'read 工具。']],
    hints: ['先算出 <code>count</code>，再用它分别判断 0 次和多次。'],
    after: 'oldText 只能出现一次，模型就得把要改的位置交代清楚，replace 也不会再悄悄改到第一处。错误信息里写出次数，模型就知道该多带几行上下文。',
    tryNext: '在轨迹里对比模型前后两次给的 oldText。',
    modelTip: { prefer: 'mock', why: '真实模型给的 oldText 一般够长，很少在文件里出现两次，碰不上这一课要处理的情况。' },
    file: 'edit-unique.ts', provides: ['fs', 'path', 'readTool', 'agentLoop'], exports: ['main', 'editTool'],
    realCap: 8,
    starter: `import fs from "node:fs";
import path from "node:path";

// 已提供：readTool、agentLoop()

const editTool = {
  name: "edit",
  description:
    "把文件里的 oldText 换成 newText。oldText 必须和原文一字不差，并且只出现一次",
  parameters: {
    type: "object",
    properties: {
      path: { type: "string", description: "文件路径" },
      oldText: {
        type: "string",
        description: "要替换的原文，必须和文件内容一字不差",
      },
      newText: { type: "string", description: "替换成的新内容" },
    },
    required: ["path", "oldText", "newText"],
  },
  execute(args: { path: string; oldText: string; newText: string }) {
    const file = path.resolve(args.path);
    const content = fs.readFileSync(file, "utf8");
    if (!args.oldText || !content.includes(args.oldText)) {
      throw new Error(
        "在 " +
          args.path +
          " 里找不到 oldText。" +
          "oldText 必须和文件内容一字不差，包括空格和换行。",
      );
    }
    // TODO：出现好几处时，只换了第一处
    fs.writeFileSync(file, content.replace(args.oldText, args.newText));
    return "已在 " + args.path + " 替换 1 处。";
  },
};

async function main() {
  await agentLoop({
    tools: [readTool, editTool],
    input: [
      {
        role: "user",
        content: "src/price.js 里的 formatDiscount 少了两位小数，修一下",
      },
    ],
  });
}
`,
    practice: `import fs from "node:fs";
import path from "node:path";

// 已提供：readTool、agentLoop()

const editTool = {
  name: "edit",
  description:
    "把文件里的 oldText 换成 newText。oldText 必须和原文一字不差，并且只出现一次",
  parameters: {
    type: "object",
    properties: {
      path: { type: "string", description: "文件路径" },
      oldText: {
        type: "string",
        description: "要替换的原文，必须和文件内容一字不差",
      },
      newText: { type: "string", description: "替换成的新内容" },
    },
    required: ["path", "oldText", "newText"],
  },
  execute(args: { path: string; oldText: string; newText: string }) {
    const file = path.resolve(args.path);
    const content = fs.readFileSync(file, "utf8");
    // 数一数 oldText 出现了几次
@@    const count = content.split(args.oldText).length - 1;
@@    if (!args.oldText || count === 0) {
      throw new Error(
        "在 " +
          args.path +
          " 里找不到 oldText。" +
          "oldText 必须和文件内容一字不差，包括空格和换行。",
      );
    }
    // 不止一处：让模型多带点上下文
@@    if (count > 1) {
@@      throw new Error(
@@        "oldText 在 " +
@@          args.path +
@@          " 里出现了 " +
@@          count +
@@          " 次，必须唯一。" +
@@          "多带几行上下文再试。",
@@      );
@@    }
    fs.writeFileSync(file, content.replace(args.oldText, args.newText));
    return "已在 " + args.path + " 替换 1 处。";
  },
};

async function main() {
  await agentLoop({
    tools: [readTool, editTool],
    input: [
      {
        role: "user",
        content: "src/price.js 里的 formatDiscount 少了两位小数，修一下",
      },
    ],
  });
}
`,
    checks: [
      { label: '出现多次时报错，并写出次数', test: async (ctx) => {
        const before = ctx.course.read('src/price.js');
        let error = '';
        try { await ctx.exp.editTool.execute({ path: 'src/price.js', oldText: 'cents / 100;', newText: 'x' }); } catch (e: any) { error = e.message; }
        ctx.expect(error.includes('2 次'), error ? `报错是"${error}"，要写出出现了 2 次。` : 'oldText 出现了 2 次，edit 却没有报错。');
        ctx.expect(ctx.course.read('src/price.js') === before, '报错时文件不应该被改动。');
      }},
      { label: '找不到时照样报错', test: async (ctx) => {
        let error = '';
        try { await ctx.exp.editTool.execute({ path: 'src/price.js', oldText: '不存在的内容', newText: 'x' }); } catch (e: any) { error = e.message; }
        ctx.expect(error.includes('找不到'), `报错是"${error}"`);
      }},
      { label: 'Agent 改的是 formatDiscount', test: async (ctx) => {
        await ctx.exp.main();
        const file = ctx.course.read('src/price.js');
        ctx.expect(file.includes('return "¥" + cents / 100;'), `formatPrice 被改动了：\n${file}`);
        ctx.expect(file.includes('return "-¥" + (cents / 100).toFixed(2);'), `formatDiscount 没改好：\n${file}`);
      }},
    ],
    mistakes: [{ name: '多次时没有拦下', replace: ['    if (count > 1) {', '    if (count > 2) {'], fails: '出现多次时报错，并写出次数' }],
  },

  'multi-edit': {
    num: '2.4', chapter: CH2, title: 'edit：几处一起改，要么全改要么不改',
    goal: 'edit 一次接收好几处修改：全部检查通过才写回，有一处不对就一个字都不改。',
    body: [
      'pi 的 edit 参数是一个数组 <code>edits</code>：同一个文件要改几处，一次全交上来，每一处都在<b>原文件</b>里找。',
      '让 Agent "src/price.js 里的 formatPrice 和 formatDiscount 都保留两位小数，一次改好"。模拟模型交上来的第二处 oldText 写错了。起点代码一处一处改、一处一处写回：第一处已经写进文件，第二处才报错。模拟模型接着重新读文件，把两处一起再交一次，可第一处的原文已经不在了，又报错。文件停在改了一半的样子。',
    ],
    task: [
      '先检查每一处：oldText 在原文件里正好出现一次，记下它的起止位置。有一处不行就抛错，文件不动。',
      '全部通过后，在原文件上把几处一起换掉，只写回一次。从后往前换，前面的位置不会被打乱。',
    ],
    api: [['content.indexOf(text)', '这一段在字符串里的起始位置。'], ['readTool', 'read 工具。']],
    hints: ['用 <code>args.edits.map</code> 算出每处的 <code>{ start, end, newText }</code>，检查不通过就在 map 里直接 throw。', '按 start 从大到小排序，<code>result.slice(0, start) + newText + result.slice(end)</code>。'],
    after: '要么全改、要么不改，模型收到报错时就能确定文件还是原样，改好参数重试一次即可。pi 还会检查几处有没有重叠、替换后内容有没有变化；第 3 章起已提供的 editTool 也检查了重叠。',
    tryNext: '把 main 里的问题换成 "src/price.js 里的 formatDiscount 少了两位小数，修一下"，看看模型这次怎么用 edits。',
    modelTip: { prefer: 'mock', why: '真实模型多半一次就把几处 oldText 都写对，看不到有一处出错时整个文件保持原样。' },
    file: 'multi-edit.ts', provides: ['fs', 'path', 'readTool', 'agentLoop'], exports: ['main', 'editTool'],
    realCap: 12,
    starter: `import fs from "node:fs";
import path from "node:path";

// 已提供：readTool、agentLoop()

const editTool = {
  name: "edit",
  description:
    "精确替换文件里的文字，一次可以改几处。每处 oldText 都必须在原文件里只出现一次",
  parameters: {
    type: "object",
    properties: {
      path: { type: "string", description: "文件路径" },
      edits: {
        type: "array",
        description: "要替换的几处，每处都对照原文件匹配",
        items: {
          type: "object",
          properties: {
            oldText: { type: "string" },
            newText: { type: "string" },
          },
          required: ["oldText", "newText"],
        },
      },
    },
    required: ["path", "edits"],
  },
  execute(args: {
    path: string;
    edits: { oldText: string; newText: string }[];
  }) {
    const file = path.resolve(args.path);
    // TODO：一处一处改、一处一处写回，中途出错文件就停在一半
    args.edits.forEach((edit, i) => {
      const content = fs.readFileSync(file, "utf8");
      const count = content.split(edit.oldText).length - 1;
      if (!edit.oldText || count !== 1) {
        throw new Error(
          "edits[" + i + "]：oldText 出现了 " + count + " 次，必须正好一次。",
        );
      }
      fs.writeFileSync(file, content.replace(edit.oldText, edit.newText));
    });
    return "已在 " + args.path + " 替换 " + args.edits.length + " 处。";
  },
};

async function main() {
  await agentLoop({
    tools: [readTool, editTool],
    input: [
      {
        role: "user",
        content:
          "src/price.js 里的 formatPrice 和 formatDiscount 都保留两位小数，一次改好",
      },
    ],
  });
}
`,
    practice: `import fs from "node:fs";
import path from "node:path";

// 已提供：readTool、agentLoop()

const editTool = {
  name: "edit",
  description:
    "精确替换文件里的文字，一次可以改几处。每处 oldText 都必须在原文件里只出现一次",
  parameters: {
    type: "object",
    properties: {
      path: { type: "string", description: "文件路径" },
      edits: {
        type: "array",
        description: "要替换的几处，每处都对照原文件匹配",
        items: {
          type: "object",
          properties: {
            oldText: { type: "string" },
            newText: { type: "string" },
          },
          required: ["oldText", "newText"],
        },
      },
    },
    required: ["path", "edits"],
  },
  execute(args: {
    path: string;
    edits: { oldText: string; newText: string }[];
  }) {
    const file = path.resolve(args.path);
@@    const content = fs.readFileSync(file, "utf8");
    // 先全部检查：每处都要在原文件里正好出现一次
@@    const spans = args.edits.map((edit, i) => {
@@      const count = content.split(edit.oldText).length - 1;
@@      if (!edit.oldText || count !== 1) {
@@        throw new Error(
@@          "edits[" + i + "]：oldText 出现了 " + count + " 次，必须正好一次。",
@@        );
@@      }
@@      const start = content.indexOf(edit.oldText);
@@      return { start, end: start + edit.oldText.length, newText: edit.newText };
@@    });
    // 再从后往前一起换掉，只写回一次
@@    let result = content;
@@    for (const span of spans.sort((a, b) => b.start - a.start)) {
@@      result =
@@        result.slice(0, span.start) + span.newText + result.slice(span.end);
@@    }
@@    fs.writeFileSync(file, result);
    return "已在 " + args.path + " 替换 " + args.edits.length + " 处。";
  },
};

async function main() {
  const result = await agentLoop({
    tools: [readTool, editTool],
    input: [
      {
        role: "user",
        content:
          "src/price.js 里的 formatPrice 和 formatDiscount 都保留两位小数，一次改好",
      },
    ],
  });
}
`,
    checks: [
      { label: '有一处不对，文件一个字都不改', test: async (ctx) => {
        const before = ctx.course.read('src/price.js');
        let error = '';
        try {
          await ctx.exp.editTool.execute({ path: 'src/price.js', edits: [
            { oldText: 'return "¥" + cents / 100;', newText: 'return "¥" + (cents / 100).toFixed(2);' },
            { oldText: '不存在的内容', newText: 'x' },
          ] });
        } catch (e: any) { error = e.message; }
        ctx.expect(error.includes('edits[1]'), error ? `报错是"${error}"，要指出是第几处（edits[1]）。` : '第二处找不到，edit 却没有报错。');
        ctx.expect(ctx.course.read('src/price.js') === before, `第二处报错了，第一处却已经写进了文件：\n${ctx.course.read('src/price.js')}`);
      }},
      { label: '几处一起改好', test: async (ctx) => {
        await ctx.exp.editTool.execute({ path: 'src/price.js', edits: [
          { oldText: 'return "¥" + cents / 100;', newText: 'return "¥" + (cents / 100).toFixed(2);' },
          { oldText: 'return "-¥" + cents / 100;', newText: 'return "-¥" + (cents / 100).toFixed(2);' },
        ] });
        const out = ctx.course.tests().output;
        ctx.expect(out.includes('✔ formatPrice 保留两位小数') && out.includes('✔ formatDiscount 保留两位小数'), `改完 src/price.js 是：\n${ctx.course.read('src/price.js')}`);
      }},
      { label: '每处都对照原文件匹配', test: async (ctx) => {
        let error = '';
        try {
          await ctx.exp.editTool.execute({ path: 'src/slug.js', edits: [
            { oldText: 'function slugify(title) {', newText: 'function slugify(title) {\n  // TODO' },
            { oldText: '// TODO', newText: '// 已检查' },
          ] });
        } catch (e: any) { error = e.message; }
        ctx.expect(error !== '', '第二处的 oldText 只出现在第一处的 newText 里，原文件里没有，应该报错。');
      }},
      { label: 'Agent 一次改好了两处', test: async (ctx) => {
        await ctx.exp.main();
        const file = ctx.course.read('src/price.js');
        ctx.expect(file.includes('return "¥" + (cents / 100).toFixed(2);') && file.includes('return "-¥" + (cents / 100).toFixed(2);'), `src/price.js 现在是：\n${file}`);
      }},
    ],
    mistakes: [{ name: '替换时没从后往前', replace: ['spans.sort((a, b) => b.start - a.start)', 'spans.sort((a, b) => a.start - b.start)'], fails: '几处一起改好' }],
  },

  'fix-agent': {
    num: '2.5', chapter: CH2, title: '综合：读、改、再确认',
    goal: '带上 write 和 edit，Agent 自己找到 cartSummary、改好它，再读一遍确认。',
    body: [
      '把这一章的 write 和 edit（2.4 的版本）拼到同一个文件里，和已提供的三个只读工具一起交给 Agent。',
      '任务是"cartSummary 的件数应该按数量算，帮我改一下"。起点代码只给了只读工具，Agent 看得到问题，却没法动手。',
    ],
    task: [
      '写好 <code>writeTool</code> 和 <code>editTool</code> 的 execute：write 先建上级目录；edit 先检查每一处，全部通过再一起替换、写回一次。',
      '把它们加进 <code>tools</code>。',
    ],
    api: [['lsTool / readTool / grepTool', '第 1 章的三个只读工具。'], ['agentLoop({ tools, input })', '第 0 章写的循环。']],
    hints: ['两个 execute 都可以照抄 2.1 和 2.4 的写法。', '工具顺序不影响结果，模型按名字调用。'],
    after: '模拟模型改完又读了一遍文件，确认改动真的写进去了。下一章让 Agent 自己跑测试，用测试结果来确认。',
    tryNext: '在轨迹里找到模型改完以后多读的那一次 read，看看它拿什么来确认改动。',
    modelTip: { prefer: 'real', why: '综合课，看看自己写的 Agent 碰上真实模型，能不能读、改、再确认，把事做成。' },
    file: 'fix-agent.ts', provides: ['fs', 'path', 'lsTool', 'readTool', 'grepTool', 'agentLoop'], exports: ['main', 'writeTool', 'editTool'],
    realCap: 12,
    starter: `import fs from "node:fs";
import path from "node:path";

// 已提供：lsTool、readTool、grepTool、agentLoop()

const writeTool = {
  name: "write",
  description: "新建或整个覆盖一个文件，上级目录不存在时会自动创建",
  parameters: {
    type: "object",
    properties: {
      path: { type: "string", description: "文件路径" },
      content: { type: "string", description: "完整的文件内容" },
    },
    required: ["path", "content"],
  },
  execute(args: { path: string; content: string }) {
    // TODO：还没实现
    return "write 还没实现";
  },
};

const editTool = {
  name: "edit",
  description:
    "精确替换文件里的文字，一次可以改几处。每处 oldText 都必须在原文件里只出现一次",
  parameters: {
    type: "object",
    properties: {
      path: { type: "string", description: "文件路径" },
      edits: {
        type: "array",
        description: "要替换的几处，每处都对照原文件匹配",
        items: {
          type: "object",
          properties: {
            oldText: { type: "string" },
            newText: { type: "string" },
          },
          required: ["oldText", "newText"],
        },
      },
    },
    required: ["path", "edits"],
  },
  execute(args: {
    path: string;
    edits: { oldText: string; newText: string }[];
  }) {
    // TODO：还没实现
    return "edit 还没实现";
  },
};

// TODO：只给了只读工具
const tools = [lsTool, readTool, grepTool];

async function main() {
  await agentLoop({
    tools,
    input: [
      { role: "user", content: "cartSummary 的件数应该按数量算，帮我改一下" },
    ],
  });
}
`,
    practice: `import fs from "node:fs";
import path from "node:path";

// 已提供：lsTool、readTool、grepTool、agentLoop()

const writeTool = {
  name: "write",
  description: "新建或整个覆盖一个文件，上级目录不存在时会自动创建",
  parameters: {
    type: "object",
    properties: {
      path: { type: "string", description: "文件路径" },
      content: { type: "string", description: "完整的文件内容" },
    },
    required: ["path", "content"],
  },
  execute(args: { path: string; content: string }) {
@@    const file = path.resolve(args.path);
@@    fs.mkdirSync(path.dirname(file), { recursive: true });
@@    fs.writeFileSync(file, args.content);
@@    return "已写入 " + args.path;
  },
};

const editTool = {
  name: "edit",
  description:
    "精确替换文件里的文字，一次可以改几处。每处 oldText 都必须在原文件里只出现一次",
  parameters: {
    type: "object",
    properties: {
      path: { type: "string", description: "文件路径" },
      edits: {
        type: "array",
        description: "要替换的几处，每处都对照原文件匹配",
        items: {
          type: "object",
          properties: {
            oldText: { type: "string" },
            newText: { type: "string" },
          },
          required: ["oldText", "newText"],
        },
      },
    },
    required: ["path", "edits"],
  },
  execute(args: {
    path: string;
    edits: { oldText: string; newText: string }[];
  }) {
@@    const file = path.resolve(args.path);
@@    const content = fs.readFileSync(file, "utf8");
    // 先全部检查，再一起替换
@@    const spans = args.edits.map((edit, i) => {
@@      const count = content.split(edit.oldText).length - 1;
@@      if (!edit.oldText || count !== 1) {
@@        throw new Error(
@@          "edits[" + i + "]：oldText 出现了 " + count + " 次，必须正好一次。",
@@        );
@@      }
@@      const start = content.indexOf(edit.oldText);
@@      return { start, end: start + edit.oldText.length, newText: edit.newText };
@@    });
@@    let result = content;
@@    for (const span of spans.sort((a, b) => b.start - a.start)) {
@@      result =
@@        result.slice(0, span.start) + span.newText + result.slice(span.end);
@@    }
@@    fs.writeFileSync(file, result);
@@    return "已在 " + args.path + " 替换 " + args.edits.length + " 处。";
  },
};

// 只读工具加上 write 和 edit
@@const tools = [lsTool, readTool, grepTool, writeTool, editTool];

async function main() {
  const result = await agentLoop({
    tools,
    input: [
      { role: "user", content: "cartSummary 的件数应该按数量算，帮我改一下" },
    ],
  });
}
`,
    checks: [
      { label: 'cartSummary 按数量计件了', test: async (ctx) => {
        await ctx.exp.main();
        const out = ctx.course.tests().output;
        ctx.expect(out.includes('✔ cartSummary 的件数按数量算'), `src/cart.js 现在是：\n${ctx.course.read('src/cart.js')}`);
      }},
      { label: '改完又读了一遍确认', test: async (ctx) => {
        await ctx.exp.main();
        const said = ctx.logs().map((l: any) => l.t + (l.w ? '' : '\n')).join('');
        ctx.expect(said.includes('重新读了一遍'), `Agent 的回答是：${said}`);
      }},
      { label: 'write 能在新目录里建文件', test: async (ctx) => {
        await ctx.exp.writeTool.execute({ path: 'src/money/yuan.js', content: 'module.exports = {};\n' });
        ctx.expect(ctx.course.read('src/money/yuan.js') === 'module.exports = {};\n', 'src/money/yuan.js 没有写成。');
      }},
      { label: 'edit 有一处不对就一个字都不改', test: async (ctx) => {
        const before = ctx.course.read('src/price.js');
        let error = '';
        try {
          await ctx.exp.editTool.execute({ path: 'src/price.js', edits: [
            { oldText: 'return "¥" + cents / 100;', newText: 'x' },
            { oldText: 'cents / 100;', newText: 'y' },
          ] });
        } catch (e: any) { error = e.message; }
        ctx.expect(error !== '' && ctx.course.read('src/price.js') === before, error ? '第二处出现了 2 次，报错了，但文件已经被改动。' : '第二处的 oldText 出现了 2 次，edit 却没有报错。');
      }},
    ],
  },
};
