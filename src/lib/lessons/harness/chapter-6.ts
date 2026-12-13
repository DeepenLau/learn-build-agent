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
      'Claude Code 的子 Agent 用 <code>isolation: worktree</code> 隔离并发修改。在内存文件系统里，可以写一个写时复制（copy-on-write）的 <code>createOverlayFs(base)</code>：读文件先查 <code>deleted</code> 和 <code>writes</code>，没命中再回落到基线 <code>baseMap</code>；写和删只记在 overlay 内部，不碰基线 <code>fs</code>。',
      '给每个子 Agent 用 <code>createTools(overlay)</code> 生成绑定到自身 overlay 的工具集，跑完后用 <code>runProjectTests({ files: overlay.snapshot() })</code> 对该 overlay 的快照跑测试，再把改动文件和状态写进 <code>harness.state.overlays</code>。运行后切到「Harness」页签能看到两个隔离工作区，切到「项目」页签能看到基线文件没有被改动。',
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
    starter: `// 已提供：fs、path、createTools()、runProjectTests()、agentLoop()、createHarness()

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
        instructions: "你是代码修改子 Agent，按任务修改文件后简洁汇报。",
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
    practice: `// 已提供：fs、path、createTools()、runProjectTests()、agentLoop()、createHarness()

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

function createOverlayFs(base: Record<string, string>) {
  const norm = (p: string) => path.relative(".", path.resolve(p));
  const baseMap: Record<string, string> = {};
  for (const [k, v] of Object.entries(base)) baseMap[norm(k)] = v;
  const writes = new Map<string, string>();
  const deleted = new Set<string>();

  function snapshot(): Record<string, string> {
    // 基于 baseMap 叠上删除和写入，生成这份 overlay 的完整文件映射
@@    const files: Record<string, string> = { ...baseMap };
@@    for (const k of deleted) delete files[k];
@@    for (const [k, v] of writes) files[k] = v;
@@    return files;
  }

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
      return (
        k in files || Object.keys(files).some((f) => f.startsWith(k + "/"))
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
@@      const overlay = createOverlayFs(base);
@@      const workerTools = createTools(overlay);
      const child = await agentLoop({
@@        tools: workerTools,
        instructions: "你是代码修改子 Agent，按任务修改文件后简洁汇报。",
        input: [{ role: "user", content: item.prompt }],
        maxSteps: 6,
        role: item.id,
      });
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
      '前置：第 6.1 课（<code>createOverlayFs</code>）。上一课让每个并行子 Agent 在各自的 overlay 里改完代码并通过测试，改动还留在内存里，最终要合回基线项目。',
      '起点代码在 <code>threeWayMerge</code> 里用了朴素拷回：把每个 overlay 改过的文件直接往后盖，永远返回空冲突列表。先点「运行起点代码」：三个子 Agent 并行修改 <code>price</code>、<code>tax</code> 和 <code>regions</code>，其中 <code>price</code> 和 <code>regions</code> 都改了 <code>src/types.js</code>。朴素拷回把 <code>price</code> 写进 <code>src/types.js</code> 的 <code>MAX_DISCOUNT_RATE</code> 静默盖掉，父 Agent 没收到冲突报告，全量测试在 <code>test/price.test.js</code> 和 <code>test/cart.test.js</code> 失败。',
      '补上文件级三方合并 <code>threeWayMerge(base, ours, theirs)</code>，对所有出现过的路径逐文件比较三份内容：双方相同（未改、改得一样或都删了）直接保留；只有一边偏离 <code>base</code>（修改或删除）就采纳改了的那一边；两边都偏离 <code>base</code> 且内容不同时，保留基线内容不覆盖任何一方，把 <code>{ path, base, ours, theirs }</code> 记进 <code>conflicts</code>。',
      '在 <code>merge_workers</code> 里把无冲突改动写回基线后，分两条路走：没有冲突就直接运行 <code>runProjectTests()</code> 全量测试；有冲突就把各冲突文件的 <code>ours</code> 与 <code>theirs</code> 原文作为工具结果交回父模型，由模型合并双方意图并跑 <code>npm test</code>。同时把合并结果记进 <code>harness.state.merge</code>，方便在「Harness」页签查看。',
      '这一课做的是<strong>文件级</strong>三方合并，和 Git 的<strong>行级</strong>三方合并（<code>diff3</code>）不同：只要两个工作区改了同一个文件且内容不同，哪怕一处改在文件开头、一处加在文件末尾，也会标成整文件冲突交回模型。真实的 <code>git merge</code> 按行对照共同祖先，改动落在不同行区域时自动合进同一文件，只有同一行或相邻行都改了才生成冲突标记。真实仓库里并行子 Agent 通常跑在各自的 <code>git worktree</code> 中，行级合并交给 Git 处理。',
    ],
    task: [
      '补全 <code>threeWayMerge(base, ours, theirs)</code>：逐文件比较 <code>b</code>、<code>o</code>、<code>t</code>，处理双方一致、仅 <code>theirs</code> 变动、仅 <code>ours</code> 变动和双边冲突四种情况，冲突时不静默覆盖并记录 <code>{ path, base, ours, theirs }</code>。',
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
    after: '无冲突的 price 和 tax 改动直接写回基线，src/types.js 的冲突带着 ours 和 theirs 原文交回父模型。父模型把 MAX_DISCOUNT_RATE 和 TAX_EXEMPT_REGIONS 合并写回 src/types.js，跑 npm test 全部 12 条测试通过。切到「Harness」页签可以看到 3 个工作区和合并冲突状态。',
    tryNext: '试着只派 price（新增 isFree）和 tax（新增 isZeroTax）两个不碰 src/types.js 的任务，观察无冲突路径直接合并并通过全量测试。',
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
    starter: `// 已提供：fs、path、readTool、writeTool、editTool、bashTool、createTools()、runProjectTests()、createOverlayFs()（6.1 写过）、agentLoop()、createHarness()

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
            instructions: "你是代码修改子 Agent，按任务修改文件后简洁汇报。",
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
    practice: `// 已提供：fs、path、readTool、writeTool、editTool、bashTool、createTools()、runProjectTests()、createOverlayFs()（6.1 写过）、agentLoop()、createHarness()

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
      const base = readProjectFiles();
      const workers = await Promise.all(
        args.tasks.map(async (item) => {
          const overlay = createOverlayFs(base);
          await agentLoop({
            tools: createTools(overlay),
            instructions: "你是代码修改子 Agent，按任务修改文件后简洁汇报。",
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
};
