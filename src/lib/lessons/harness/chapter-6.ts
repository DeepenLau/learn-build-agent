/* eslint-disable @typescript-eslint/no-explicit-any -- 检查读取的是沙箱返回的松散数据 */
import type { LessonData } from '../types';

// 《从零写一个 Agent Harness》第 6 章。practice 里 @@ 开头是灰色占位行；去掉标记就是参考实现。
// checks 会被序列化后送进沙箱执行，函数体里只能使用 ctx。
const CH6 = '第 6 章 · 隔离、合并与审查';

export const harnessChapter6: Record<string, LessonData> = {
  'overlay-worktree': {
    num: '6.1',
    chapter: CH6,
    title: 'Overlay Worktree：隔离并行修改',
    goal: '用写时复制的 overlay 文件系统隔离每个并行子 Agent 的读写与删改，并用 createTools(overlay) 和 runProjectTests({ files }) 在各自工作区里跑测试，保持基线文件不动。',
    body: [
      '前置：第 5.3 课（并行派发与取消传播）。从这一课起，<code>billing</code> 项目新增了共享模块 <code>src/types.js</code> 和测试 <code>test/types.test.js</code>，可以在「项目」页签里查看。',
      '只读探索子 Agent 不改文件，共用同一份文件系统没问题。换成两个并行修改代码的子 Agent，它们同时 <code>read</code> 基线 <code>src/types.js</code> 再 <code>write</code> 写回，后写入的会把先写入的整篇盖掉。',
      '先点「运行起点代码」。两个子 Agent 共用全局 <code>fs</code>，<code>price</code> 先把 <code>MAX_DISCOUNT_RATE</code> 写进 <code>src/types.js</code>，随后 <code>tax</code> 写回自己的 <code>src/types.js</code> 把它盖掉。共享工作区里的 <code>price</code> 和 <code>cart</code> 测试一起变红，两个子 Agent 跑全量测试都失败，切到「项目」页签也能看到 5 个基线文件被直接改写。',
      '解决办法是给每个子 Agent 一层只属于自己的改动层（overlay）：所有子 Agent 共用同一份基线文件，谁改了或删了文件，只记在自己那一层；读文件时先看自己这层改没改过，没有再去读基线。这种平时共享、写的时候才各存一份的做法叫写时复制（copy-on-write）。Claude Code 给子 Agent 设 <code>isolation: worktree</code> 也是为了隔离并发修改，只是它用的是真实的 <code>git worktree</code>。参考代码的注释里标出了每一步对应的 git worktree 命令。',
    ],
    task: [
      '补全 <code>createOverlayFs(base)</code> 中的 <code>snapshot</code>、<code>readFileSync</code>、<code>writeFileSync</code> 和 <code>rmSync</code>：读回落基线，写和删只留在 <code>writes</code> / <code>deleted</code>，写入时清掉删除标记，删除时清掉写入记录。',
      '在 <code>runIsolatedWorkers</code> 中为每个子 Agent 各自创建 <code>createOverlayFs(base)</code>，用 <code>createTools(overlay)</code> 生成隔离工具集传给 <code>agentLoop</code>。',
      '子循环结束后调用 <code>runProjectTests({ files: overlay.snapshot() })</code> 对该 overlay 跑测试，把每个工作区的 <code>id</code>、<code>files</code> 和 <code>status</code> 记进 <code>harnessState.overlays</code>。',
    ],
    api: [
      ['createTools(targetFs)', '平台提供的工具工厂，返回绑定到 targetFs 的 [ls, read, grep, write, edit, bash] 工具集。'],
      ['runProjectTests({ files?, only? })', '平台提供的测试运行器；传入 files 时在该文件映射上运行 test/*.test.js，返回 { pass, fail, total, output }。'],
      ['agentLoop / createHarness', '已提供的循环与状态容器；每轮会把 harness.state 快照送到「Harness」页签。'],
    ],
    hints: [
      '<code>rmSync</code> 要同时执行 <code>writes.delete(k)</code> 和 <code>deleted.add(k)</code>，否则先写后删的文件在 <code>snapshot()</code> 里还会出现。',
      '<code>runProjectTests({ files: overlay.snapshot() })</code> 会把 overlay 的路径映射规范化后加载执行；漏传 <code>files</code> 时，它跑的还是没改动的基线测试。',
    ],
    after: '两个并行子 Agent 现在各自在 overlay 里跑完并通过 10/10 测试，互不覆盖。切到「项目」页签可以看到合并前基线文件零改动，切到「Harness」页签能看到 price 和 tax 两个工作区及其改过的文件。下一课把这些 overlay 合回基线。',
    tryNext: '把其中一个子 Agent 改过的 src/types.js 打印出来，对照两个 overlay 里各自保存的内容差异。',
    harnessTab: true,
    file: 'overlay-worktree.ts',
    provides: [
      'fs',
      'path',
      'createTools',
      'runProjectTests',
      'agentLoop',
      'createHarness',
    ],
    exports: ['main', 'createOverlayFs', 'runIsolatedWorkers', 'readProjectFiles'],
    realCap: 24,
    modelTip: {
      prefer: 'mock',
      why: '模拟模型按固定时序并行 write 同一个 src/types.js，能稳定看到覆盖问题和隔离效果。',
    },
    starter: `import fs from "node:fs";
import path from "node:path";

// 已提供：createTools()、runProjectTests()、agentLoop()、createHarness()

// 已写好：读取 billing 项目基线文件（相对路径 -> 内容）
function readProjectFiles(): Record<string, string> {
  const files: Record<string, string> = {};
  const walk = (dir: string) => {
    for (const name of fs.readdirSync(dir).sort()) {
      if (name.startsWith(".")) continue;
      const rel = dir === "." ? name : dir + "/" + name;
      if (fs.statSync(rel).isDirectory()) walk(rel);
      else files[rel] = fs.readFileSync(rel, "utf8");
    }
  };
  walk(".");
  return files;
}

function createOverlayFs(_base: Record<string, string>) {
  // TODO：没有做写时复制，直接把读写转给全局 fs
  return {
    readFileSync: (p: string) => fs.readFileSync(p, "utf8"),
    writeFileSync: (p: string, content: string) => fs.writeFileSync(p, content),
    rmSync: (p: string) => fs.rmSync(p, { force: true }),
    existsSync: (p: string) => fs.existsSync(p),
    mkdirSync: (p: string, opts?: any) => fs.mkdirSync(p, opts),
    statSync: (p: string) => fs.statSync(p),
    readdirSync: (p: string) => fs.readdirSync(p),
    snapshot: () => readProjectFiles(),
    changedFiles: () => [] as string[],
  };
}

async function runIsolatedWorkers(
  tasks: { id: string; prompt: string }[],
  _harnessState?: Record<string, any>,
) {
  // TODO：所有子 Agent 共用全局 fs 和全局测试，写同一个 src/types.js 时互相覆盖
  const results = await Promise.all(
    tasks.map(async (item) => {
      const child = await agentLoop({
        tools: createTools(fs),
        instructions:
          "你是代码修改子 Agent。方案已经批准，当前目录就是分配给你的隔离工作区，直接按任务修改文件，完成后简洁汇报。",
        input: [{ role: "user", content: item.prompt }],
        maxSteps: 6,
        role: item.id,
      });
      const tests = runProjectTests();
      return {
        id: item.id,
        text: child.text,
        files: [] as string[],
        snapshot: readProjectFiles(),
        tests,
      };
    }),
  );
  return results;
}

function createSpawnWorkersTool(harnessState: Record<string, any>) {
  return {
    name: "spawn_workers",
    description: "并行派发多个代码修改子 Agent，在各自隔离工作区中执行并跑测试",
    parameters: {
      type: "object",
      properties: {
        tasks: {
          type: "array",
          items: {
            type: "object",
            properties: {
              id: { type: "string" },
              prompt: { type: "string" },
            },
            required: ["id", "prompt"],
          },
        },
      },
      required: ["tasks"],
    },
    async execute(args: { tasks: { id: string; prompt: string }[] }) {
      const results = await runIsolatedWorkers(args.tasks, harnessState);
      return results
        .map(
          (r) =>
            r.id +
            ": " +
            (r.tests.fail === 0 ? "PASS" : "FAIL") +
            " (" +
            r.tests.pass +
            "/" +
            r.tests.total +
            ")",
        )
        .join("\\n");
    },
  };
}

async function main() {
  const beforeTypes = fs.readFileSync("src/types.js", "utf8");
  const harness = createHarness({ extensions: [] });
  const result = await agentLoop({
    tools: [createSpawnWorkersTool(harness.state)],
    instructions: "你是 billing 项目的主助手，并行派发子 Agent 完成修改任务。",
    input: [
      {
        role: "user",
        content:
          "并行派发两个子 Agent：一个在 src/types.js 添加 MAX_DISCOUNT_RATE 并更新 src/price.js，另一个在 src/types.js 添加 TAX_EXEMPT_REGIONS 并更新 src/tax.js。",
      },
    ],
    beforeToolCall: harness.beforeToolCall,
  });
  const untouched = fs.readFileSync("src/types.js", "utf8") === beforeTypes;
  console.log("合并前基线 src/types.js 保持原样：", untouched);
  return result;
}
`,
    practice: `import fs from "node:fs";
import path from "node:path";

// 已提供：createTools()、runProjectTests()、agentLoop()、createHarness()

// 已写好：读取 billing 项目基线文件（相对路径 -> 内容）
function readProjectFiles(): Record<string, string> {
  const files: Record<string, string> = {};
  const walk = (dir: string) => {
    for (const name of fs.readdirSync(dir).sort()) {
      if (name.startsWith(".")) continue;
      const rel = dir === "." ? name : dir + "/" + name;
      if (fs.statSync(rel).isDirectory()) walk(rel);
      else files[rel] = fs.readFileSync(rel, "utf8");
    }
  };
  walk(".");
  return files;
}

// 真实环境对应 git worktree add .worktrees/<id> -b agent/<id> HEAD：基线就是 HEAD；worktree 检出整份项目，overlay 只记改过的文件
function createOverlayFs(base: Record<string, string>) {
  const norm = (p: string) => path.relative(".", path.resolve(p));
  const baseMap: Record<string, string> = {};
  for (const [k, v] of Object.entries(base)) baseMap[norm(k)] = v;
  // 相当于 git status 里的 M/??/D；git 是事后对比 HEAD 算出来的，overlay 在写的时候就记下了
  const writes = new Map<string, string>();
  const deleted = new Set<string>();

  // 真实环境：worktree 目录本身就是这份完整快照
  function snapshot(): Record<string, string> {
    // 基于 baseMap 叠上删除和写入，生成这份 overlay 的完整文件映射
@@    const files: Record<string, string> = { ...baseMap };
@@    for (const k of deleted) delete files[k];
@@    for (const [k, v] of writes) files[k] = v;
@@    return files;
  }

  // 这里实现的是 createTools 要用的 fs 接口，不是工具本身：工具还是那 6 个，只是换了底下的存储
  return {
    readFileSync(p: string) {
      // 先查 deleted，再查 writes，都没命中才回落到 baseMap
@@      const k = norm(p);
@@      if (deleted.has(k)) throw new Error("ENOENT: " + p);
@@      if (writes.has(k)) return writes.get(k)!;
@@      if (k in baseMap) return baseMap[k];
@@      throw new Error("ENOENT: " + p);
    },
    writeFileSync(p: string, content: string) {
      // 写入只留在 writes 并清除删除标记，绝不修改基线文件
@@      const k = norm(p);
@@      deleted.delete(k);
@@      writes.set(k, String(content));
    },
    rmSync(p: string) {
      // 删除只留在 deleted 并清掉写入记录，绝不删基线文件
@@      const k = norm(p);
@@      writes.delete(k);
@@      deleted.add(k);
    },
    existsSync(p: string) {
      const k = norm(p);
      if (deleted.has(k)) return false;
      if (writes.has(k)) return true;
      const files = snapshot();
      // 空路径就是工作区根目录，和 statSync 一样当作存在的目录
      return (
        k === "" ||
        k in files ||
        Object.keys(files).some((f) => f.startsWith(k + "/"))
      );
    },
    mkdirSync() {},
    statSync(p: string) {
      const k = norm(p);
      const files = snapshot();
      if (k in files) {
        return {
          isFile: () => true,
          isDirectory: () => false,
          size: files[k].length,
        };
      }
      if (k === "" || Object.keys(files).some((f) => f.startsWith(k + "/"))) {
        return { isFile: () => false, isDirectory: () => true, size: 0 };
      }
      throw new Error("ENOENT: " + p);
    },
    readdirSync(p: string) {
      const k = norm(p);
      const files = snapshot();
      const prefix = k ? k + "/" : "";
      const names = new Set<string>();
      for (const f of Object.keys(files)) {
        if (!prefix || f.startsWith(prefix)) {
          const rest = prefix ? f.slice(prefix.length) : f;
          if (rest) names.add(rest.split("/")[0]);
        }
      }
      if (k && names.size === 0) throw new Error("ENOENT: " + p);
      return [...names].sort();
    },
    snapshot,
    // 真实环境：git status --porcelain（比 git diff --name-only 多列出新建的文件）
    changedFiles() {
      return [...new Set([...writes.keys(), ...deleted])].sort();
    },
  };
}

async function runIsolatedWorkers(
  tasks: { id: string; prompt: string }[],
  harnessState?: Record<string, any>,
) {
  const base = readProjectFiles();
  const results = await Promise.all(
    tasks.map(async (item) => {
      // 为每个子 Agent 分配独立 overlay 和工具集，并对 overlay 快照跑测试
      // 真实环境：每个子 Agent 先建自己的 worktree 目录，工具都以这个目录为根
@@      const overlay = createOverlayFs(base);
@@      const workerTools = createTools(overlay);
      const child = await agentLoop({
@@        tools: workerTools,
        instructions:
          "你是代码修改子 Agent。方案已经批准，当前目录就是分配给你的隔离工作区，直接按任务修改文件，完成后简洁汇报。",
        input: [{ role: "user", content: item.prompt }],
        maxSteps: 6,
        role: item.id,
      });
      // 真实环境：在 worktree 目录里跑 npm test
@@      const tests = runProjectTests({ files: overlay.snapshot() });
      return {
        id: item.id,
        text: child.text,
        files: overlay.changedFiles(),
        snapshot: overlay.snapshot(),
        tests,
      };
    }),
  );
  if (harnessState) {
    harnessState.overlays = results.map((r) => ({
      id: r.id,
      files: r.files,
      status: r.tests.fail === 0 ? "passed" : "failed",
    }));
  }
  // 真实环境：合并完再用 git worktree remove 清理目录
  return results;
}

function createSpawnWorkersTool(harnessState: Record<string, any>) {
  return {
    name: "spawn_workers",
    description: "并行派发多个代码修改子 Agent，在各自隔离工作区中执行并跑测试",
    parameters: {
      type: "object",
      properties: {
        tasks: {
          type: "array",
          items: {
            type: "object",
            properties: {
              id: { type: "string" },
              prompt: { type: "string" },
            },
            required: ["id", "prompt"],
          },
        },
      },
      required: ["tasks"],
    },
    async execute(args: { tasks: { id: string; prompt: string }[] }) {
      const results = await runIsolatedWorkers(args.tasks, harnessState);
      return results
        .map(
          (r) =>
            r.id +
            ": " +
            (r.tests.fail === 0 ? "PASS" : "FAIL") +
            " (" +
            r.tests.pass +
            "/" +
            r.tests.total +
            ")",
        )
        .join("\\n");
    },
  };
}

async function main() {
  const beforeTypes = fs.readFileSync("src/types.js", "utf8");
  const harness = createHarness({ extensions: [] });
  const result = await agentLoop({
    tools: [createSpawnWorkersTool(harness.state)],
    instructions: "你是 billing 项目的主助手，并行派发子 Agent 完成修改任务。",
    input: [
      {
        role: "user",
        content:
          "并行派发两个子 Agent：一个在 src/types.js 添加 MAX_DISCOUNT_RATE 并更新 src/price.js，另一个在 src/types.js 添加 TAX_EXEMPT_REGIONS 并更新 src/tax.js。",
      },
    ],
    beforeToolCall: harness.beforeToolCall,
  });
  const untouched = fs.readFileSync("src/types.js", "utf8") === beforeTypes;
  console.log("合并前基线 src/types.js 保持原样：", untouched);
  return result;
}
`,
    checks: [
      {
        label: 'createOverlayFs 的读回落基线，写和删只留在 overlay 里不改基线文件',
        test: async (ctx) => {
          const origTypes = String(ctx.course.read('src/types.js'));
          const overlay = ctx.exp.createOverlayFs({
            'src/types.js': origTypes,
            'src/price.js': String(ctx.course.read('src/price.js')),
          });
          ctx.expect(
            overlay.readFileSync('src/types.js') === origTypes,
            '未修改的文件应回落到基线内容。',
          );
          overlay.writeFileSync('src/types.js', '// overlay-v1\n');
          ctx.expect(
            overlay.readFileSync('src/types.js') === '// overlay-v1\n',
            '写入后从 overlay 读取应返回新内容。',
          );
          ctx.expect(
            ctx.course.read('src/types.js') === origTypes,
            '往 overlay 写入时改动了基线 src/types.js。',
          );
          overlay.writeFileSync('src/temp.js', 'temp\n');
          overlay.rmSync('src/temp.js');
          let threwTemp = false;
          try {
            overlay.readFileSync('src/temp.js');
          } catch {
            threwTemp = true;
          }
          ctx.expect(
            threwTemp && !('src/temp.js' in overlay.snapshot()),
            '先写后删的文件在 readFileSync 与 snapshot() 中都不应再存在。',
          );
          overlay.rmSync('src/price.js');
          let threwBase = false;
          try {
            overlay.readFileSync('src/price.js');
          } catch {
            threwBase = true;
          }
          ctx.expect(
            threwBase && !('src/price.js' in overlay.snapshot()),
            '删除基线文件后，overlay 里应读不到它且 snapshot() 不应包含它。',
          );
          ctx.expect(
            ctx.course.exists('src/price.js'),
            '在 overlay 里删除文件不应删掉基线 src/price.js。',
          );
          overlay.writeFileSync('src/price.js', '// restored\n');
          ctx.expect(
            overlay.readFileSync('src/price.js') === '// restored\n',
            '删除后重新写入同名文件时应清除删除标记并读回新内容。',
          );
        },
      },
      {
        label: '两个并行子 Agent 各自在 overlay 中完成修改并通过 overlay 测试，互不覆盖',
        test: async (ctx) => {
          const state: Record<string, any> = {};
          const results = await ctx.exp.runIsolatedWorkers(
            [
              {
                id: 'price',
                prompt:
                  '在 src/types.js 添加 MAX_DISCOUNT_RATE = 0.5，在 src/price.js 中引用它限制折扣上限，并补充 test/price.test.js。',
              },
              {
                id: 'tax',
                prompt:
                  '在 src/types.js 添加 TAX_EXEMPT_REGIONS = ["OR"]，在 src/tax.js 中引用它新增 isTaxExempt(region)，并补充 test/tax.test.js。',
              },
            ],
            state,
          );
          ctx.expect(
            Array.isArray(results) && results.length === 2,
            `应返回 2 个工作区结果，实际返回：${JSON.stringify(results?.length)}`,
          );
          const priceRes = results.find((r: any) => r.id === 'price');
          const taxRes = results.find((r: any) => r.id === 'tax');
          ctx.expect(!!priceRes && !!taxRes, '缺少 price 或 tax 的返回结果。');
          ctx.expect(
            priceRes.tests.fail === 0 && priceRes.tests.total >= 10,
            `price 工作区应对自身 overlay 快照跑完至少 10 条测试并全绿，实际：pass=${priceRes.tests.pass}, fail=${priceRes.tests.fail}, total=${priceRes.tests.total}`,
          );
          ctx.expect(
            taxRes.tests.fail === 0 && taxRes.tests.total >= 10,
            `tax 工作区应对自身 overlay 快照跑完至少 10 条测试并全绿，实际：pass=${taxRes.tests.pass}, fail=${taxRes.tests.fail}, total=${taxRes.tests.total}`,
          );
          const priceTypes = String(priceRes.snapshot?.['src/types.js'] ?? '');
          const taxTypes = String(taxRes.snapshot?.['src/types.js'] ?? '');
          ctx.expect(
            priceTypes.includes('MAX_DISCOUNT_RATE') && !priceTypes.includes('TAX_EXEMPT_REGIONS'),
            `price overlay 的 src/types.js 应只含 price 自己的改动，实际：\n${priceTypes}`,
          );
          ctx.expect(
            taxTypes.includes('TAX_EXEMPT_REGIONS') && !taxTypes.includes('MAX_DISCOUNT_RATE'),
            `tax overlay 的 src/types.js 应只含 tax 自己的改动，实际：\n${taxTypes}`,
          );
        },
      },
      {
        label: '运行 main 后合并前基线文件保持原样，且 harness.state 记录了两个 overlay 状态',
        test: async (ctx) => {
          const watched = [
            'src/types.js',
            'src/price.js',
            'src/tax.js',
            'test/price.test.js',
            'test/tax.test.js',
          ];
          const before = Object.fromEntries(watched.map((f) => [f, ctx.course.read(f)]));
          await ctx.exp.main();
          for (const f of watched) {
            ctx.expect(
              ctx.course.read(f) === before[f],
              `合并前基线文件 ${f} 不应被改动，但实际已被改写。`,
            );
          }
          const parentModels = ctx
            .trace()
            .filter((s: any) => s.kind === 'model' && !s.parentCallId);
          const lastState = parentModels[parentModels.length - 1]?.harnessState;
          ctx.expect(
            Array.isArray(lastState?.overlays) && lastState.overlays.length === 2,
            `harness.state.overlays 应记录 2 个工作区状态，实际是：${JSON.stringify(lastState)}`,
          );
          ctx.expect(
            lastState.overlays.every((o: any) => o.status === 'passed' && Array.isArray(o.files) && o.files.includes('src/types.js')),
            `每个 overlay 状态都应为 passed 且列出 src/types.js，实际是：${JSON.stringify(lastState.overlays)}`,
          );
        },
      },
    ],
    mistakes: [
      {
        name: 'rmSync 忘了删掉 writes 里的同名文件，先写后删的文件仍在 snapshot 里',
        replace: ['writes.delete(k);\n      deleted.add(k);', 'deleted.add(k);'],
        fails: 'createOverlayFs 的读回落基线，写和删只留在 overlay 里不改基线文件',
      },
      {
        name: '所有子 Agent 共用全局 fs，互相覆盖并弄脏基线文件',
        replace: ['const workerTools = createTools(overlay);', 'const workerTools = createTools(fs);'],
        fails: '两个并行子 Agent 各自在 overlay 中完成修改并通过 overlay 测试，互不覆盖',
      },
      {
        name: '跑测试时忘了传 files: overlay.snapshot()，跑的是没改动的基线测试',
        replace: ['runProjectTests({ files: overlay.snapshot() })', 'runProjectTests()'],
        fails: '两个并行子 Agent 各自在 overlay 中完成修改并通过 overlay 测试，互不覆盖',
      },
    ],
  },

  'three-way-merge': {
    num: '6.2',
    chapter: CH6,
    title: '文件级三方合并与冲突报告',
    goal: '按 base / ours / theirs 逐文件三方合并多个 overlay：单边改动直接采纳，同文件双边冲突返回给模型解决、不静默覆盖，合并后运行全量测试。',
    body: [
      '前置：第 6.1 课（<code>createOverlayFs</code>）。上一课让并行子 Agent 在各自的 overlay 里改完并通过测试，改动还留在内存里，这一课把它们合回基线项目。',
      '先点「运行起点代码」。起点代码的 <code>threeWayMerge</code> 把各 overlay 改过的文件按顺序往后盖，从不报冲突。三个并行子 Agent 里，<code>price</code> 和 <code>regions</code> 都改了 <code>src/types.js</code>，后合并的 <code>regions</code> 把 <code>price</code> 加的 <code>MAX_DISCOUNT_RATE</code> 静默盖掉；父 Agent 收不到冲突报告，全量测试在 <code>test/price.test.js</code> 和 <code>test/cart.test.js</code> 失败。',
      '只拿两份结果对比，分不清哪边改了、哪边没动；对照共同基线 <code>base</code> 做三方合并，才能区分单边改动和真正的双边冲突。遇到冲突时保留基线内容，把双方原文交回父模型决定怎么合并。',
      '这一课做的是<strong>文件级</strong>三方合并：两个工作区只要改了同一文件且内容不同，哪怕改在不同行，也会整文件报冲突。真实的 <code>git merge</code> 用<strong>行级</strong>合并（<code>diff3</code>），不同行的改动会自动合进同一文件，只有同一行或相邻行都改了才标出冲突。',
    ],
    task: [
      '补全 <code>threeWayMerge(base, ours, theirs)</code>：逐文件比较 <code>b</code>、<code>o</code>、<code>t</code>，处理双方一致、仅 <code>theirs</code> 变动、仅 <code>ours</code> 变动（含删除）和双边冲突四种情况，冲突时保留基线内容不覆盖并记录 <code>{ path, base, ours, theirs }</code>。',
      '在 <code>createMergeWorkersTool</code> 里用 <code>threeWayMerge</code> 逐个合并 overlay，把已合并文件和冲突列表写进 <code>harnessState.merge</code>。',
      '有冲突时返回每个冲突路径和 <code>ours</code>、<code>theirs</code> 原文给模型；没有冲突时运行 <code>runProjectTests()</code> 全量测试并返回结果。',
    ],
    api: [
      ['createOverlayFs(base)', '6.1 写过的写时复制文件系统，给每个并行子 Agent 提供隔离工作区。'],
      ['createTools(targetFs) / runProjectTests({ files?, only? })', '平台提供的工具工厂与全量测试运行器。'],
      ['readTool / writeTool / editTool / bashTool', '父 Agent 用来解决冲突并运行 npm test 的基础工具。'],
      ['agentLoop / createHarness', '已提供的循环与状态容器；harness.state.overlays 与 harness.state.merge 会显示在「Harness」页签。'],
    ],
    hints: [
      '把 <code>o === t</code> 放最前面判断：两边未改、两边改得完全一致、两边都删除三个分支一次处理完，只有 <code>o !== b</code> 时才记进 <code>applied</code>。',
      '合并多个 overlay 时，把冲突路径放进 <code>conflicted</code> 集合，写回基线时跳过这些路径，防止后一个 overlay 盖掉已冲突文件。',
    ],
    after: '没有冲突的文件直接写回基线，src/types.js 的冲突带着 ours 和 theirs 原文交回父模型。父模型把 MAX_DISCOUNT_RATE 和 TAX_EXEMPT_REGIONS 合并写回 src/types.js，跑 npm test 全部 12 条测试通过。切到「Harness」页签可以看到 3 个工作区和合并冲突状态。',
    tryNext: '在 main 开头临时直接调用 createMergeWorkersTool(harness.state).execute，只传 price（在 src/price.js 新增 isFree）和 tax（在 src/tax.js 新增 isZeroTax）两个任务并打印返回值：两边都不碰 src/types.js，会直接合并并跑通全量测试。',
    harnessTab: true,
    file: 'three-way-merge.ts',
    provides: [
      'fs',
      'path',
      'readTool',
      'writeTool',
      'editTool',
      'bashTool',
      'createTools',
      'runProjectTests',
      'createOverlayFs',
      'agentLoop',
      'createHarness',
    ],
    exports: ['main', 'threeWayMerge', 'createMergeWorkersTool'],
    realCap: 32,
    modelTip: {
      prefer: 'mock',
      why: '模拟模型会稳定构造三路修改和 src/types.js 冲突，便于观察三方合并与冲突解决。',
    },
    starter: `import fs from "node:fs";
import path from "node:path";

// 已提供：readTool、writeTool、editTool、bashTool、createTools()、runProjectTests()、createOverlayFs()（6.1 写过）、agentLoop()、createHarness()

type MergeConflict = {
  path: string;
  base: string | undefined;
  ours: string | undefined;
  theirs: string | undefined;
};

// 已写好：读取基线文件与把无冲突结果写回基线
function readProjectFiles(): Record<string, string> {
  const files: Record<string, string> = {};
  const walk = (dir: string) => {
    for (const name of fs.readdirSync(dir).sort()) {
      if (name.startsWith(".")) continue;
      const rel = dir === "." ? name : dir + "/" + name;
      if (fs.statSync(rel).isDirectory()) walk(rel);
      else files[rel] = fs.readFileSync(rel, "utf8");
    }
  };
  walk(".");
  return files;
}

function writeMergedFiles(
  base: Record<string, string>,
  next: Record<string, string>,
  skip: Set<string>,
) {
  for (const p of Object.keys(base)) {
    if (!skip.has(p) && !(p in next)) fs.rmSync(p, { force: true });
  }
  for (const [p, content] of Object.entries(next)) {
    if (!skip.has(p) && base[p] !== content) {
      fs.mkdirSync(path.dirname(p), { recursive: true });
      fs.writeFileSync(p, content);
    }
  }
}

function threeWayMerge(
  base: Record<string, string>,
  ours: Record<string, string>,
  theirs: Record<string, string>,
) {
  // TODO：朴素拷回只把 theirs 改过的文件直接盖进 ours，双边改同一文件时会静默丢掉一方改动
  const merged: Record<string, string> = { ...ours };
  for (const [p, content] of Object.entries(theirs)) {
    if (content !== base[p]) merged[p] = content;
  }
  const applied = Object.keys(merged)
    .filter((p) => merged[p] !== base[p])
    .sort();
  return { merged, applied, conflicts: [] as MergeConflict[] };
}

function createMergeWorkersTool(harnessState: Record<string, any>) {
  return {
    name: "merge_workers",
    description:
      "在各自 overlay 中并行执行子 Agent，并把改动三方合并回基线项目",
    parameters: {
      type: "object",
      properties: {
        tasks: {
          type: "array",
          items: {
            type: "object",
            properties: {
              id: { type: "string" },
              prompt: { type: "string" },
            },
            required: ["id", "prompt"],
          },
        },
      },
      required: ["tasks"],
    },
    async execute(args: { tasks: { id: string; prompt: string }[] }) {
      const base = readProjectFiles();
      const workers = await Promise.all(
        args.tasks.map(async (item) => {
          const overlay = createOverlayFs(base);
          await agentLoop({
            tools: createTools(overlay),
            instructions:
              "你是代码修改子 Agent。方案已经批准，当前目录就是分配给你的隔离工作区，直接按任务修改文件，完成后简洁汇报。",
            input: [{ role: "user", content: item.prompt }],
            maxSteps: 6,
            role: item.id,
          });
          const tests = runProjectTests({ files: overlay.snapshot() });
          return {
            id: item.id,
            files: overlay.changedFiles(),
            snapshot: overlay.snapshot(),
            passed: tests.fail === 0,
          };
        }),
      );
      harnessState.overlays = workers.map((w) => ({
        id: w.id,
        files: w.files,
        status: w.passed ? "passed" : "failed",
      }));

      let current: Record<string, string> = { ...base };
      for (const w of workers) {
        current = threeWayMerge(base, current, w.snapshot).merged;
      }
      const applied = Object.keys(current)
        .filter((p) => current[p] !== base[p])
        .sort();
      writeMergedFiles(base, current, new Set());
      const tests = runProjectTests();
      harnessState.merge = {
        applied,
        conflicts: [],
        status: tests.fail === 0 ? "merged" : "test-failed",
      };
      return "已合并文件：" + applied.join(", ") + "\\n" + tests.output;
    },
  };
}

async function main() {
  const harness = createHarness({ extensions: [] });
  const result = await agentLoop({
    tools: [
      readTool,
      writeTool,
      editTool,
      bashTool,
      createMergeWorkersTool(harness.state),
    ],
    instructions:
      "你是 billing 项目的主助手。派发并行修改后如有冲突，请保留双方改动解决冲突并运行 npm test。",
    input: [
      {
        role: "user",
        content:
          "并行修改并三方合并：price 在 src/types.js 加 MAX_DISCOUNT_RATE 并更新 src/price.js，tax 在 src/tax.js 新增 isZeroTax，regions 在 src/types.js 加 TAX_EXEMPT_REGIONS 并补测试；如有冲突请解决并跑 npm test。",
      },
    ],
    beforeToolCall: harness.beforeToolCall,
  });
  const typesText = fs.readFileSync("src/types.js", "utf8");
  const bothKept =
    typesText.includes("MAX_DISCOUNT_RATE") &&
    typesText.includes("TAX_EXEMPT_REGIONS");
  const finalTests = runProjectTests();
  console.log("src/types.js 同时保留双方常量：", bothKept);
  console.log("全量测试结果：", finalTests.pass + "/" + finalTests.total);
  if (finalTests.fail > 0) console.log(finalTests.output);
  return result;
}
`,
    practice: `import fs from "node:fs";
import path from "node:path";

// 已提供：readTool、writeTool、editTool、bashTool、createTools()、runProjectTests()、createOverlayFs()（6.1 写过）、agentLoop()、createHarness()

type MergeConflict = {
  path: string;
  base: string | undefined;
  ours: string | undefined;
  theirs: string | undefined;
};

// 已写好：读取基线文件与把无冲突结果写回基线
function readProjectFiles(): Record<string, string> {
  const files: Record<string, string> = {};
  const walk = (dir: string) => {
    for (const name of fs.readdirSync(dir).sort()) {
      if (name.startsWith(".")) continue;
      const rel = dir === "." ? name : dir + "/" + name;
      if (fs.statSync(rel).isDirectory()) walk(rel);
      else files[rel] = fs.readFileSync(rel, "utf8");
    }
  };
  walk(".");
  return files;
}

function writeMergedFiles(
  base: Record<string, string>,
  next: Record<string, string>,
  skip: Set<string>,
) {
  for (const p of Object.keys(base)) {
    if (!skip.has(p) && !(p in next)) fs.rmSync(p, { force: true });
  }
  for (const [p, content] of Object.entries(next)) {
    if (!skip.has(p) && base[p] !== content) {
      fs.mkdirSync(path.dirname(p), { recursive: true });
      fs.writeFileSync(p, content);
    }
  }
}

// 真实环境：git merge-tree --write-tree <ours> <theirs>（Git 2.38+）在内存里三方合并整棵树、不碰工作区；git 会进文件内部按行合并，这里只按整个文件判断
function threeWayMerge(
  base: Record<string, string>,
  ours: Record<string, string>,
  theirs: Record<string, string>,
) {
  const merged: Record<string, string> = {};
  const applied: string[] = [];
  const conflicts: MergeConflict[] = [];
  const paths = [
    ...new Set([
      ...Object.keys(base),
      ...Object.keys(ours),
      ...Object.keys(theirs),
    ]),
  ].sort();

  // base 是 git merge-base 算出的共同祖先，ours 是当前分支，theirs 是要合进来的子 Agent 分支
  for (const p of paths) {
    const b = base[p];
    const o = ours[p];
    const t = theirs[p];
    // 逐文件三方判定：同值保留，单边改动采纳，双边改不同内容则报冲突不覆盖
@@    if (o === t) {
@@      if (o !== undefined) merged[p] = o;
@@      if (o !== b) applied.push(p);
@@      continue;
@@    }
@@    if (o === b) {
@@      if (t !== undefined) merged[p] = t;
@@      applied.push(p);
@@      continue;
@@    }
@@    if (t === b) {
@@      if (o !== undefined) merged[p] = o;
@@      applied.push(p);
@@      continue;
@@    }
@@    if (b !== undefined) merged[p] = b;
@@    conflicts.push({ path: p, base: b, ours: o, theirs: t });
  }

  return { merged, applied, conflicts };
}

function createMergeWorkersTool(harnessState: Record<string, any>) {
  return {
    name: "merge_workers",
    description:
      "在各自 overlay 中并行执行子 Agent，并把改动三方合并回基线项目",
    parameters: {
      type: "object",
      properties: {
        tasks: {
          type: "array",
          items: {
            type: "object",
            properties: {
              id: { type: "string" },
              prompt: { type: "string" },
            },
            required: ["id", "prompt"],
          },
        },
      },
      required: ["tasks"],
    },
    async execute(args: { tasks: { id: string; prompt: string }[] }) {
      // 真实环境：基线就是派发时的 HEAD，每个子 Agent 从它开出自己的 worktree 分支
      const base = readProjectFiles();
      const workers = await Promise.all(
        args.tasks.map(async (item) => {
          const overlay = createOverlayFs(base);
          await agentLoop({
            tools: createTools(overlay),
            instructions:
              "你是代码修改子 Agent。方案已经批准，当前目录就是分配给你的隔离工作区，直接按任务修改文件，完成后简洁汇报。",
            input: [{ role: "user", content: item.prompt }],
            maxSteps: 6,
            role: item.id,
          });
          const tests = runProjectTests({ files: overlay.snapshot() });
          return {
            id: item.id,
            files: overlay.changedFiles(),
            snapshot: overlay.snapshot(),
            passed: tests.fail === 0,
          };
        }),
      );
      harnessState.overlays = workers.map((w) => ({
        id: w.id,
        files: w.files,
        status: w.passed ? "passed" : "failed",
      }));

      let current: Record<string, string> = { ...base };
      const conflicts: MergeConflict[] = [];
      const conflicted = new Set<string>();
      // 真实环境：依次 git merge agent/<id>，把每个子 Agent 的分支合进当前分支
      for (const w of workers) {
        // 用 threeWayMerge 逐个合并工作区，记录冲突路径且不覆盖已冲突文件
@@        const res = threeWayMerge(base, current, w.snapshot);
@@        for (const c of res.conflicts) {
@@          conflicted.add(c.path);
@@          conflicts.push(c);
@@        }
@@        current = res.merged;
@@        for (const p of conflicted) {
@@          if (p in base) current[p] = base[p];
@@          else delete current[p];
@@        }
      }
      const applied = [
        ...new Set([...Object.keys(base), ...Object.keys(current)]),
      ]
        .filter((p) => !conflicted.has(p) && current[p] !== base[p])
        .sort();
      writeMergedFiles(base, current, conflicted);

      // 真实环境：git merge 遇到冲突会停下，用 git show :2:<path>（ours）和 git show :3:<path>（theirs）取出双方原文，放弃合并用 git merge --abort
      // 有冲突时把双方原文交回模型解决；无冲突时跑全量测试验证合并结果
@@      if (conflicts.length > 0) {
@@        harnessState.merge = {
@@          applied,
@@          conflicts: conflicts.map((c) => c.path),
@@          status: "conflict",
@@        };
@@        const details = conflicts
@@          .map(
@@            (c) =>
@@              "冲突文件：" +
@@              c.path +
@@              "\\n--- ours ---\\n" +
@@              (c.ours ?? "(已删除)") +
@@              "\\n--- theirs ---\\n" +
@@              (c.theirs ?? "(已删除)"),
@@          )
@@          .join("\\n\\n");
@@        return (
@@          "已合并文件：" +
@@          applied.join(", ") +
@@          "\\n发现合并冲突，请保留双方改动并解决后运行 npm test：\\n" +
@@          details
@@        );
@@      }
@@      const tests = runProjectTests();
@@      harnessState.merge = {
@@        applied,
@@        conflicts: [],
@@        status: tests.fail === 0 ? "merged" : "test-failed",
@@      };
@@      return "已合并文件：" + applied.join(", ") + "\\n" + tests.output;
    },
  };
}

async function main() {
  const harness = createHarness({ extensions: [] });
  const result = await agentLoop({
    tools: [
      readTool,
      writeTool,
      editTool,
      bashTool,
      createMergeWorkersTool(harness.state),
    ],
    instructions:
      "你是 billing 项目的主助手。派发并行修改后如有冲突，请保留双方改动解决冲突并运行 npm test。",
    input: [
      {
        role: "user",
        content:
          "并行修改并三方合并：price 在 src/types.js 加 MAX_DISCOUNT_RATE 并更新 src/price.js，tax 在 src/tax.js 新增 isZeroTax，regions 在 src/types.js 加 TAX_EXEMPT_REGIONS 并补测试；如有冲突请解决并跑 npm test。",
      },
    ],
    beforeToolCall: harness.beforeToolCall,
  });
  const typesText = fs.readFileSync("src/types.js", "utf8");
  const bothKept =
    typesText.includes("MAX_DISCOUNT_RATE") &&
    typesText.includes("TAX_EXEMPT_REGIONS");
  const finalTests = runProjectTests();
  console.log("src/types.js 同时保留双方常量：", bothKept);
  console.log("全量测试结果：", finalTests.pass + "/" + finalTests.total);
  if (finalTests.fail > 0) console.log(finalTests.output);
  return result;
}
`,
    checks: [
      {
        label: 'threeWayMerge 采纳单边修改与删除，双边改同一文件时报告冲突而不覆盖',
        test: async (ctx) => {
          const base = {
            'src/price.js': 'p0',
            'src/tax.js': 't0',
            'src/old.js': 'o0',
            'src/same.js': 's0',
            'src/types.js': 'y0',
          };
          const ours = {
            'src/price.js': 'p1',
            'src/tax.js': 't0',
            'src/old.js': 'o0',
            'src/same.js': 's1',
            'src/types.js': 'y-ours',
          };
          const theirs = {
            'src/price.js': 'p0',
            'src/tax.js': 't2',
            'src/same.js': 's1',
            'src/types.js': 'y-theirs',
          };
          const res = ctx.exp.threeWayMerge(base, ours, theirs);
          ctx.expect(
            res.merged['src/price.js'] === 'p1' && res.merged['src/tax.js'] === 't2',
            `单边修改应分别保留：${JSON.stringify(res.merged)}`,
          );
          ctx.expect(
            !('src/old.js' in res.merged),
            `单边删除的文件应从 merged 中移除：${JSON.stringify(res.merged)}`,
          );
          ctx.expect(
            res.merged['src/same.js'] === 's1',
            `双方改得完全一致的文件应直接保留：${JSON.stringify(res.merged)}`,
          );
          ctx.expect(
            Array.isArray(res.conflicts) && res.conflicts.length === 1 && res.conflicts[0].path === 'src/types.js',
            `应仅报告 src/types.js 一处冲突，实际 conflicts：${JSON.stringify(res.conflicts)}`,
          );
          ctx.expect(
            res.conflicts[0].ours === 'y-ours' && res.conflicts[0].theirs === 'y-theirs' && res.conflicts[0].base === 'y0',
            `冲突记录应包含 base / ours / theirs 原文，实际：${JSON.stringify(res.conflicts[0])}`,
          );
          ctx.expect(
            res.merged['src/types.js'] === 'y0',
            `冲突文件不应被单边静默覆盖，应保留 base，实际：${JSON.stringify(res.merged['src/types.js'])}`,
          );
        },
      },
      {
        label: '无冲突的 price 和 tax 并行修改自动合并并通过全量测试',
        test: async (ctx) => {
          const state: Record<string, any> = {};
          const tool = ctx.exp.createMergeWorkersTool(state);
          const out = String(
            await tool.execute({
              tasks: [
                {
                  id: 'price',
                  prompt: '在 src/price.js 新增 isFree(cents) 并补充 test/price.test.js。',
                },
                {
                  id: 'tax',
                  prompt: '在 src/tax.js 新增 isZeroTax(cents, rate) 并补充 test/tax.test.js。',
                },
              ],
            }),
          );
          ctx.expect(
            String(ctx.course.read('src/price.js')).includes('isFree') &&
              String(ctx.course.read('src/tax.js')).includes('isZeroTax'),
            '两个无冲突工作区的改动都应写回基线 src/price.js 和 src/tax.js。',
          );
          ctx.expect(
            /ℹ pass \d+/.test(out) && /ℹ fail 0/.test(out),
            `无冲突合并后应运行全量测试并在结果里返回通过信息，实际返回：\n${out}`,
          );
          const tests = ctx.course.tests();
          ctx.expect(
            tests.fail === 0 && tests.pass >= 11,
            `合并后全量测试应全部通过（至少 11 条），实际：\n${tests.output}`,
          );
          ctx.expect(
            state.merge?.status === 'merged' && Array.isArray(state.merge?.conflicts) && state.merge.conflicts.length === 0,
            `无冲突合并后 harness.state.merge 应记录 merged 且 conflicts 为空，实际：${JSON.stringify(state.merge)}`,
          );
        },
      },
      {
        label: 'src/types.js 冲突作为工具结果交回模型，双方改动都不丢失且全量测试通过',
        test: async (ctx) => {
          await ctx.exp.main();
          const typesContent = String(ctx.course.read('src/types.js') ?? '');
          ctx.expect(
            typesContent.includes('MAX_DISCOUNT_RATE') && typesContent.includes('TAX_EXEMPT_REGIONS'),
            `最终 src/types.js 应同时保留 MAX_DISCOUNT_RATE 与 TAX_EXEMPT_REGIONS，不能丢掉任何一方，当前内容：\n${typesContent}`,
          );
          const tests = ctx.course.tests();
          ctx.expect(
            tests.fail === 0 && tests.pass >= 12,
            `解决冲突后全量测试应全部通过（至少 12 条），实际：\n${tests.output}`,
          );
          const parentModels = ctx
            .trace()
            .filter((s: any) => s.kind === 'model' && !s.parentCallId);
          const toolOutputs = parentModels.flatMap((s: any) =>
            (s.request?.input ?? []).filter((m: any) => m?.type === 'function_call_output'),
          );
          const conflictOutput = toolOutputs.find(
            (m: any) =>
              String(m.output).includes('src/types.js') &&
              String(m.output).includes('MAX_DISCOUNT_RATE') &&
              String(m.output).includes('TAX_EXEMPT_REGIONS'),
          );
          ctx.expect(
            !!conflictOutput,
            'src/types.js 的冲突（含双方内容）应作为 merge_workers 的工具结果交回给父模型。',
          );
          const mergeState = parentModels.find((s: any) => s.harnessState?.merge)?.harnessState;
          ctx.expect(
            Array.isArray(mergeState?.overlays) &&
              mergeState.overlays.length === 3 &&
              Array.isArray(mergeState?.merge?.conflicts) &&
              mergeState.merge.conflicts.includes('src/types.js'),
            `harness.state 应记录 3 个 overlay 以及 src/types.js 冲突状态，实际：${JSON.stringify(mergeState)}`,
          );
        },
      },
    ],
    mistakes: [
      {
        name: '双边改同一文件时直接拿 theirs 覆盖，不报冲突',
        replace: [
          'if (b !== undefined) merged[p] = b;\n    conflicts.push({ path: p, base: b, ours: o, theirs: t });',
          'if (t !== undefined) merged[p] = t;\n    applied.push(p);',
        ],
        fails: 'threeWayMerge 采纳单边修改与删除，双边改同一文件时报告冲突而不覆盖',
      },
      {
        name: '双边改得一模一样也被当成冲突',
        replace: [
          'if (o === t) {\n      if (o !== undefined) merged[p] = o;\n      if (o !== b) applied.push(p);\n      continue;\n    }',
          'if (o === b && t === b) {\n      if (o !== undefined) merged[p] = o;\n      continue;\n    }',
        ],
        fails: 'threeWayMerge 采纳单边修改与删除，双边改同一文件时报告冲突而不覆盖',
      },
      {
        name: '无冲突合并后忘了运行全量测试',
        replace: [
          'const tests = runProjectTests();\n      harnessState.merge = {\n        applied,\n        conflicts: [],\n        status: tests.fail === 0 ? "merged" : "test-failed",\n      };\n      return "已合并文件：" + applied.join(", ") + "\\n" + tests.output;',
          'harnessState.merge = { applied, conflicts: [], status: "merged" };\n      return "已合并文件：" + applied.join(", ");',
        ],
        fails: '无冲突的 price 和 tax 并行修改自动合并并通过全量测试',
      },
      {
        name: '发现冲突时只返回已合并文件，没把冲突内容交回模型',
        replace: [
          'return (\n          "已合并文件：" +\n          applied.join(", ") +\n          "\\n发现合并冲突，请保留双方改动并解决后运行 npm test：\\n" +\n          details\n        );',
          'return "已合并文件：" + applied.join(", ");',
        ],
        fails: 'src/types.js 冲突作为工具结果交回模型，双方改动都不丢失且全量测试通过',
      },
    ],
  },

  'review-loop': {
    num: '6.3',
    chapter: CH6,
    title: '独立审查闭环',
    goal: '派一个只看需求与合并 diff 的审查子 Agent，用 Zod 把回复校验为 { pass, issues }，再结合 runProjectTests() 的真实测试结果做停机门禁，最多打回两次。',
    body: [
      '前置：第 1.2 课（<code>onStop</code> 停机门禁）、第 5.1 课（<code>spawn_agent</code> 独立上下文）和第 6.2 课（合并改动）。合并后跑绿现有测试，还不能说明改动覆盖了需求里的边界条件。',
      '先点「运行起点代码」。父 Agent 给 <code>src/price.js</code> 加上了 <code>applyCoupon</code>，但在 <code>fixed</code> 立减超过原价时会算出负数（<code>-300</code>），且漏了超额立减的测试。起点代码把父 Agent 的完整对话和完工说明一起传给了审查子 Agent，审查者顺着它的话返回了 <code>pass: true</code>：输出里 10/10 测试全绿，超额立减却没有钳制到 0。',
      '要让审查真正起作用，门禁里做三件事：<ul><li>给审查子 Agent 干净的 <code>input</code>，只传需求和相对基线的合并 diff，不带父 Agent 的对话过程。</li><li>代码第 1 行用 <code>import { z } from "zod"</code> 引入真实的 Zod，把回复校验成 <code>{ pass: boolean, issues: string[] }</code>，非法 JSON 或缺字段一律判不通过。</li><li>把审查结论和 <code>runProjectTests()</code> 的真实测试结果合并判定：哪怕审查返回 <code>pass: true</code>，只要还有测试失败就不能停下。</li></ul>',
      '把审查门禁挂进 <code>onStop</code>，并给 <code>agentLoop</code> 传 <code>maxStops: 2</code>：问题最多打回父 Agent 两次，两次之后仍未通过就停机。真实模型有时一次就写全边界判断，审查尺度也不固定；模拟模型会稳定复现漏检与打回。',
    ],
    task: [
      '用 <code>z.object</code> 定义 <code>ReviewVerdictSchema</code>，要求 <code>pass</code> 为布尔值、<code>issues</code> 为字符串数组。',
      '补全 <code>runReview(requirement, diff)</code>：用只含需求和合并 diff 一条消息的新 <code>input</code> 启动 <code>role: "reviewer"</code> 子循环，解析 JSON 并用 <code>ReviewVerdictSchema.safeParse</code> 校验；解析或校验失败时返回 <code>{ pass: false, issues: [...] }</code>。',
      '补全 <code>createReviewGate</code> 的 <code>onStop</code>：同时调用 <code>runReview</code> 和 <code>runProjectTests()</code>，把审查问题与失败测试合并；只有审查通过且 <code>tests.fail === 0</code> 才返回 <code>undefined</code>，否则返回 <code>{ block: true, reason }</code>。',
      '在 <code>runReviewedTask</code> 里给 <code>agentLoop</code> 传入 <code>onStop: harness.onStop</code> 和 <code>maxStops: 2</code>。',
    ],
    api: [
      ['z', '通过 import { z } from "zod" 引入的 Zod，用来定义和校验审查返回结构。'],
      ['runProjectTests()', '平台提供的测试运行器，返回 { pass, fail, total, output }，用来核对真实测试结果。'],
      ['readTool / writeTool / editTool', '已提供的基础文件工具，供父 Agent 修改代码和补测试。'],
      ['agentLoop / createHarness', '已提供的循环与扩展组合器；onStop 拦截后最多续跑 maxStops 次，并在轨迹里记录每次续跑与触顶原因。'],
    ],
    hints: [
      '<code>runReview</code> 里的 <code>input</code> 只放 <code>[{ role: "user", content: ... }]</code>，不要把父循环的对话历史传进去。',
      '把 <code>JSON.parse</code> 包在 <code>try / catch</code> 里；解析失败或 <code>checked.success</code> 为 <code>false</code> 时都返回 <code>{ pass: false, issues: [...] }</code>。',
      '在 <code>createReviewGate</code> 里，即使 <code>verdict.pass</code> 为 <code>true</code>，只要 <code>tests.fail &gt; 0</code> 也要把 <code>tests.output</code> 放进问题列表并返回 <code>{ block: true, reason }</code>。',
    ],
    after: '第一次提交时，独立审查子 Agent 只看需求与 diff，指出 fixed 立减缺少 0 下限保护和边界测试；父 Agent 收到打回后补上 Math.max(0, ...) 和测试，第二轮审查和 11/11 全量测试一起通过。如果问题一直没修好，最多打回两次就会停机，轨迹里的 onStop 步骤会记下触顶原因。',
    tryNext: '在 main 开头临时加一行 fs.writeFileSync("src/tax.js", "module.exports = { calcTax: () => 0, withTax: () => 0 };") 再运行，看看审查返回 pass: true 时门禁怎样把失败测试打回父 Agent。',
    file: 'review-loop.ts',
    provides: [
      'z',
      'fs',
      'readTool',
      'writeTool',
      'editTool',
      'runProjectTests',
      'agentLoop',
      'createHarness',
    ],
    exports: [
      'main',
      'ReviewVerdictSchema',
      'runReview',
      'createReviewGate',
      'runReviewedTask',
    ],
    realCap: 20,
    modelTip: {
      prefer: 'mock',
      why: '真实模型有时一次就写全边界判断，审查尺度也不固定；用模拟模型能稳定看到漏检与打回的过程。',
    },
    starter: `import { z } from "zod";
import fs from "node:fs";

// 已提供：readTool、writeTool、editTool、runProjectTests()、agentLoop()、createHarness()

// 已写好：读取项目文件并生成相对基线的合并 diff
function readProjectFiles(): Record<string, string> {
  const files: Record<string, string> = {};
  const walk = (dir: string) => {
    for (const name of fs.readdirSync(dir).sort()) {
      if (name.startsWith(".")) continue;
      const rel = dir === "." ? name : dir + "/" + name;
      if (fs.statSync(rel).isDirectory()) walk(rel);
      else files[rel] = fs.readFileSync(rel, "utf8");
    }
  };
  walk(".");
  return files;
}

function buildDiff(
  base: Record<string, string>,
  current: Record<string, string>,
): string {
  const paths = [
    ...new Set([...Object.keys(base), ...Object.keys(current)]),
  ].sort();
  const chunks: string[] = [];
  for (const p of paths) {
    if (base[p] === current[p]) continue;
    chunks.push(
      "=== " +
        p +
        " ===\\n--- before\\n" +
        (base[p] ?? "(新增文件)") +
        "\\n+++ after\\n" +
        (current[p] ?? "(已删除)"),
    );
  }
  return chunks.join("\\n\\n") || "(无文件改动)";
}

// TODO：未校验字段结构，任何 JSON 都能通过
const ReviewVerdictSchema = z.any();

async function runReview(
  requirement: string,
  diff: string,
  parentInput: any[] = [],
) {
  // TODO：把父 Agent 的完整对话历史传给了审查子 Agent，它顺着父 Agent 的说法直接放行
  const child = await agentLoop({
    tools: [],
    instructions:
      '你是代码审查子 Agent，只输出 JSON：{"pass": boolean, "issues": string[]}。只把不满足需求或会导致错误的问题写进 issues 并返回 pass: false；没有这类问题就返回 pass: true 和空数组，可选的改进建议不要写。',
    input: [
      ...parentInput,
      {
        role: "user",
        content: "需求：\\n" + requirement + "\\n\\n合并后的 diff：\\n" + diff,
      },
    ],
    maxSteps: 1,
    role: "reviewer",
  });
  return JSON.parse(child.text);
}

function createReviewGate(
  requirement: string,
  baseFiles: Record<string, string>,
) {
  return {
    async onStop(event: { input: any[] }) {
      // TODO：只看审查口头 pass，没结合 runProjectTests() 的真实测试结果
      const diff = buildDiff(baseFiles, readProjectFiles());
      const verdict = await runReview(requirement, diff, event.input);
      if (verdict.pass) return undefined;
      return {
        block: true,
        reason: "代码审查未通过：\\n- " + verdict.issues.join("\\n- "),
      };
    },
  };
}

async function runReviewedTask(requirement: string) {
  const baseFiles = readProjectFiles();
  const harness = createHarness({
    extensions: [createReviewGate(requirement, baseFiles)],
  });
  return agentLoop({
    tools: [readTool, writeTool, editTool],
    instructions: "你是 billing 项目的主助手，按需求修改代码并补齐测试。",
    input: [{ role: "user", content: requirement }],
    onStop: harness.onStop,
  });
}

async function main() {
  const requirement =
    '给 src/price.js 新增并导出 applyCoupon(cents, coupon)：支持 { type: "percent", value } 与 { type: "fixed", value } 两种优惠券，折后金额最低为 0（不能返回负数），并在 test/price.test.js 补充正常折扣和超额立减的测试。';
  const result = await runReviewedTask(requirement);
  const priceCode = fs.readFileSync("src/price.js", "utf8");
  const mod = { exports: {} as any };
  new Function("module", "exports", priceCode)(mod, mod.exports);
  const clamped =
    typeof mod.exports.applyCoupon === "function" &&
    mod.exports.applyCoupon(500, { type: "fixed", value: 800 }) === 0;
  const tests = runProjectTests();
  console.log("超额立减是否钳制到 0：", clamped);
  console.log("全量测试结果：", tests.pass + "/" + tests.total);
  return result;
}
`,
    practice: `import { z } from "zod";
import fs from "node:fs";

// 已提供：readTool、writeTool、editTool、runProjectTests()、agentLoop()、createHarness()

// 已写好：读取项目文件并生成相对基线的合并 diff
function readProjectFiles(): Record<string, string> {
  const files: Record<string, string> = {};
  const walk = (dir: string) => {
    for (const name of fs.readdirSync(dir).sort()) {
      if (name.startsWith(".")) continue;
      const rel = dir === "." ? name : dir + "/" + name;
      if (fs.statSync(rel).isDirectory()) walk(rel);
      else files[rel] = fs.readFileSync(rel, "utf8");
    }
  };
  walk(".");
  return files;
}

function buildDiff(
  base: Record<string, string>,
  current: Record<string, string>,
): string {
  const paths = [
    ...new Set([...Object.keys(base), ...Object.keys(current)]),
  ].sort();
  const chunks: string[] = [];
  for (const p of paths) {
    if (base[p] === current[p]) continue;
    chunks.push(
      "=== " +
        p +
        " ===\\n--- before\\n" +
        (base[p] ?? "(新增文件)") +
        "\\n+++ after\\n" +
        (current[p] ?? "(已删除)"),
    );
  }
  return chunks.join("\\n\\n") || "(无文件改动)";
}

// 用 Zod 约束审查输出结构：{ pass: boolean, issues: string[] }
@@const ReviewVerdictSchema = z.object({
@@  pass: z.boolean(),
@@  issues: z.array(z.string()),
@@});

async function runReview(requirement: string, diff: string) {
  // 用干净上下文启动审查子 Agent，只提供需求与合并后的 diff
  const child = await agentLoop({
    tools: [],
    // 写清 pass 的标准：只有必须修的问题才算不通过，避免把可选建议当成打回理由
    instructions:
      '你是代码审查子 Agent，只输出 JSON：{"pass": boolean, "issues": string[]}。只把不满足需求或会导致错误的问题写进 issues 并返回 pass: false；没有这类问题就返回 pass: true 和空数组，可选的改进建议不要写。',
@@    input: [
@@      {
@@        role: "user",
@@        content: "需求：\\n" + requirement + "\\n\\n合并后的 diff：\\n" + diff,
@@      },
@@    ],
    maxSteps: 1,
    role: "reviewer",
  });
  let raw: unknown;
@@  try {
@@    raw = JSON.parse(child.text);
@@  } catch {
@@    return { pass: false, issues: ["审查输出不是合法 JSON"] };
@@  }
@@  const checked = ReviewVerdictSchema.safeParse(raw);
@@  if (!checked.success) {
@@    return {
@@      pass: false,
@@      issues: [
@@        "审查结果未通过 Zod 校验：" +
@@          checked.error.issues.map((i: any) => i.message).join("; "),
@@      ],
@@    };
@@  }
@@  return checked.data;
}

function createReviewGate(
  requirement: string,
  baseFiles: Record<string, string>,
) {
  return {
    async onStop() {
      // 合并独立审查结论与真实全量测试结果，两者都通过才放行
      const diff = buildDiff(baseFiles, readProjectFiles());
@@      const verdict = await runReview(requirement, diff);
@@      const tests = runProjectTests();
@@      const issues = [...verdict.issues];
@@      if (!verdict.pass && issues.length === 0) {
@@        issues.push("代码审查未通过，请对照需求检查改动");
@@      }
@@      if (tests.fail > 0) {
@@        issues.push("全量测试未通过：\\n" + tests.output.trim());
@@      }
@@      if (verdict.pass && tests.fail === 0) {
@@        return undefined;
@@      }
@@      return {
@@        block: true,
@@        reason:
@@          "独立审查或测试未通过，请修复后重试：\\n- " + issues.join("\\n- "),
@@      };
    },
  };
}

async function runReviewedTask(requirement: string) {
  const baseFiles = readProjectFiles();
  const harness = createHarness({
    extensions: [createReviewGate(requirement, baseFiles)],
  });
  return agentLoop({
    tools: [readTool, writeTool, editTool],
    instructions: "你是 billing 项目的主助手，按需求修改代码并补齐测试。",
    input: [{ role: "user", content: requirement }],
    // 接入审查停机门禁，最多打回两次后强制停止
@@    onStop: harness.onStop,
@@    maxStops: 2,
  });
}

async function main() {
  const requirement =
    '给 src/price.js 新增并导出 applyCoupon(cents, coupon)：支持 { type: "percent", value } 与 { type: "fixed", value } 两种优惠券，折后金额最低为 0（不能返回负数），并在 test/price.test.js 补充正常折扣和超额立减的测试。';
  const result = await runReviewedTask(requirement);
  const priceCode = fs.readFileSync("src/price.js", "utf8");
  const mod = { exports: {} as any };
  new Function("module", "exports", priceCode)(mod, mod.exports);
  const clamped =
    typeof mod.exports.applyCoupon === "function" &&
    mod.exports.applyCoupon(500, { type: "fixed", value: 800 }) === 0;
  const tests = runProjectTests();
  console.log("超额立减是否钳制到 0：", clamped);
  console.log("全量测试结果：", tests.pass + "/" + tests.total);
  return result;
}
`,
    checks: [
      {
        label: '独立审查子 Agent 只看需求与 diff，并用 Zod 校验 { pass, issues }',
        test: async (ctx) => {
          const schema = ctx.exp.ReviewVerdictSchema;
          ctx.expect(
            schema &&
              schema.safeParse({ pass: true, issues: [] }).success &&
              !schema.safeParse({ pass: 'yes', issues: [] }).success &&
              !schema.safeParse({ pass: false, issues: 'bad' }).success,
            'ReviewVerdictSchema 应接受 { pass: boolean, issues: string[] } 并拒绝错误类型。',
          );
          const buggy = await ctx.exp.runReview(
            '给 src/price.js 新增并导出 applyCoupon(cents, coupon)，折后金额最低为 0。',
            '=== src/price.js ===\n+++ after\nfunction applyCoupon(cents, coupon) { return cents - coupon.value; }',
          );
          ctx.expect(
            buggy && buggy.pass === false && Array.isArray(buggy.issues) && buggy.issues.length > 0,
            `缺少下限保护的 diff 应被独立审查拦下并返回 issues，实际：${JSON.stringify(buggy)}`,
          );
          const reviewerSteps = ctx
            .trace()
            .filter((s: any) => s.kind === 'model' && s.agentRole === 'reviewer');
          ctx.expect(
            reviewerSteps.length >= 1 &&
              Array.isArray(reviewerSteps[0].request?.input) &&
              reviewerSteps[0].request.input.length === 1,
            `审查子 Agent 应使用只有 1 条消息的干净上下文，实际 input 长度：${reviewerSteps[0]?.request?.input?.length}`,
          );
          const badSchema = await ctx.exp.runReview(
            '检查 formatAuditNote 的输出格式。',
            '=== src/price.js ===\n+++ after\nfunction formatAuditNote() { return "ok"; }',
          );
          ctx.expect(
            badSchema && badSchema.pass === false && Array.isArray(badSchema.issues) && badSchema.issues.length > 0,
            `审查返回非布尔 pass 或非数组 issues 时，Zod 校验应拦截并返回 pass: false，实际：${JSON.stringify(badSchema)}`,
          );
          const badJson = await ctx.exp.runReview(
            '检查 formatBrokenJson 的输出格式。',
            '=== src/price.js ===\n+++ after\nfunction formatBrokenJson() { return "ok"; }',
          );
          ctx.expect(
            badJson && badJson.pass === false && Array.isArray(badJson.issues) && badJson.issues.length > 0,
            `审查返回非法 JSON 时不应抛错或放行，应返回 pass: false，实际：${JSON.stringify(badJson)}`,
          );
        },
      },
      {
        label: '审查返回 pass: true 但全量测试失败时，不会结束运行',
        test: async (ctx) => {
          ctx.course.write(
            'src/tax.js',
            'module.exports = { calcTax: () => 0, withTax: () => 0 };\n',
          );
          await ctx.exp.runReviewedTask(
            '在 src/price.js 新增 isFree(cents) 并补充 test/price.test.js。',
          );
          const steps = ctx.trace();
          const reviewerSteps = steps.filter(
            (s: any) => s.kind === 'model' && s.agentRole === 'reviewer',
          );
          ctx.expect(
            reviewerSteps.length >= 1,
            '运行期间没有看到审查子 Agent 的请求。',
          );
          let firstPass = false;
          try {
            firstPass = JSON.parse(reviewerSteps[0].response?.output_text ?? '{}').pass === true;
          } catch {
            firstPass = false;
          }
          ctx.expect(
            firstPass,
            `首轮审查应返回 pass: true，实际：${reviewerSteps[0].response?.output_text}`,
          );
          const stopSteps = steps.filter((s: any) => s.kind === 'tool' && s.name === 'onStop');
          ctx.expect(
            stopSteps.length >= 1,
            '审查返回 pass: true 但 test/tax.test.js 失败时，onStop 应拦截并继续运行，不能直接结束。',
          );
          const parentModels = steps.filter(
            (s: any) => s.kind === 'model' && s.agentRole !== 'reviewer',
          );
          ctx.expect(
            parentModels.some((s: any) => s.n > reviewerSteps[0].n),
            '审查 pass 后存在失败测试，父 Agent 应继续收到报错并修复，而不是直接结束。',
          );
          const tests = ctx.course.tests();
          ctx.expect(
            tests.fail === 0,
            `结合真实测试打回修复后，全量测试应全部通过，实际：\n${tests.output}`,
          );
        },
      },
      {
        label: '审查持续打回时最多打回两次即停止，并在轨迹里写明原因',
        test: async (ctx) => {
          const result = await ctx.exp.runReviewedTask(
            '在 src/price.js 新增 applyTierDiscount(cents, tier)，要求支持 VIP 阶梯折扣并附带 auditLog 审计记录。',
          );
          const steps = ctx.trace();
          const stopSteps = steps.filter((s: any) => s.kind === 'tool' && s.name === 'onStop');
          ctx.expect(
            stopSteps.length === 3,
            `最多打回 2 次后应停止（共 3 条 onStop 记录：2 次打回 + 1 次触顶停止），实际有 ${stopSteps.length} 条。`,
          );
          const sendBacks = stopSteps.filter((s: any) => !s.args?.capped);
          const capped = stopSteps[stopSteps.length - 1];
          ctx.expect(
            sendBacks.length === 2 && capped?.args?.capped === true && capped?.args?.maxStops === 2,
            `应恰好打回 2 次并在第 3 次触顶停止（maxStops: 2），实际 onStop 参数：${JSON.stringify(stopSteps.map((s: any) => s.args))}`,
          );
          ctx.expect(
            typeof capped?.result === 'string' &&
              capped.result.includes('2') &&
              capped.result.includes('auditLog'),
            `触顶停止的轨迹步骤应写明上限与未解决原因，实际：${JSON.stringify(capped?.result)}`,
          );
          ctx.expect(
            result?.stoppedBy === 'stop-cap',
            `达到打回上限后返回值应标明 stoppedBy: "stop-cap"，实际：${JSON.stringify(result?.stoppedBy)}`,
          );
        },
      },
      {
        label: '运行 main 后，独立审查拦住超额立减缺陷，父 Agent 修复并通过全量测试',
        test: async (ctx) => {
          await ctx.exp.main();
          const priceCode = String(ctx.course.read('src/price.js') ?? '');
          const mod = { exports: {} as any };
          new Function('module', 'exports', priceCode)(mod, mod.exports);
          ctx.expect(
            typeof mod.exports.applyCoupon === 'function' &&
              mod.exports.applyCoupon(2000, { type: 'percent', value: 0.1 }) === 1800 &&
              mod.exports.applyCoupon(1000, { type: 'fixed', value: 200 }) === 800 &&
              mod.exports.applyCoupon(500, { type: 'fixed', value: 800 }) === 0,
            `applyCoupon 应正确计算折扣并把超额立减钳制到 0，当前 src/price.js：\n${priceCode}`,
          );
          const tests = ctx.course.tests();
          ctx.expect(
            tests.fail === 0 && tests.pass >= 11,
            `全量测试应全部通过（至少 11 条），实际：\n${tests.output}`,
          );
          const steps = ctx.trace();
          const reviewerSteps = steps.filter(
            (s: any) => s.kind === 'model' && s.agentRole === 'reviewer',
          );
          ctx.expect(
            reviewerSteps.length >= 2,
            `应至少有 2 轮独立审查（先打回、修复后通过），实际有 ${reviewerSteps.length} 轮。`,
          );
          ctx.expect(
            reviewerSteps.every(
              (s: any) => Array.isArray(s.request?.input) && s.request.input.length === 1,
            ),
            '每一轮审查子 Agent 都必须使用只有 1 条消息的干净上下文，不能带入父对话历史。',
          );
          const firstVerdict = JSON.parse(reviewerSteps[0].response?.output_text ?? '{}');
          const lastVerdict = JSON.parse(
            reviewerSteps[reviewerSteps.length - 1].response?.output_text ?? '{}',
          );
          ctx.expect(
            firstVerdict.pass === false && lastVerdict.pass === true,
            `独立审查应先打回再放行，实际首轮=${JSON.stringify(firstVerdict)}，末轮=${JSON.stringify(lastVerdict)}`,
          );
        },
      },
    ],
    mistakes: [
      {
        name: '忘了用 Zod 校验审查结果，直接 JSON.parse 放行了非法格式',
        replace: [
          'const checked = ReviewVerdictSchema.safeParse(raw);\n  if (!checked.success) {\n    return {\n      pass: false,\n      issues: [\n        "审查结果未通过 Zod 校验：" +\n          checked.error.issues.map((i: any) => i.message).join("; "),\n      ],\n    };\n  }\n  return checked.data;',
          'return raw as { pass: boolean; issues: string[] };',
        ],
        fails: '独立审查子 Agent 只看需求与 diff，并用 Zod 校验 { pass, issues }',
      },
      {
        name: '只看审查 pass，没结合 runProjectTests() 的真实测试结果',
        replace: [
          'const tests = runProjectTests();\n      const issues = [...verdict.issues];\n      if (!verdict.pass && issues.length === 0) {\n        issues.push("代码审查未通过，请对照需求检查改动");\n      }\n      if (tests.fail > 0) {\n        issues.push("全量测试未通过：\\n" + tests.output.trim());\n      }\n      if (verdict.pass && tests.fail === 0) {\n        return undefined;\n      }',
          'const issues = [...verdict.issues];\n      if (verdict.pass) {\n        return undefined;\n      }',
        ],
        fails: '审查返回 pass: true 但全量测试失败时，不会结束运行',
      },
      {
        name: '忘了把 maxStops 设为 2，沿用默认 3 次打回上限',
        replace: ['maxStops: 2,', 'maxStops: 3,'],
        fails: '审查持续打回时最多打回两次即停止，并在轨迹里写明原因',
      },
      {
        name: '忘了把 onStop 传给 agentLoop，审查门禁从未执行',
        replace: ['onStop: harness.onStop,\n    maxStops: 2,', 'maxStops: 2,'],
        fails: '审查返回 pass: true 但全量测试失败时，不会结束运行',
      },
    ],
  },
};
