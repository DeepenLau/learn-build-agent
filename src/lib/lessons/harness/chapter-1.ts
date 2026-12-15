/* eslint-disable @typescript-eslint/no-explicit-any -- 检查读取的是沙箱返回的松散数据 */
import type { LessonData } from '../types';

// 《从零写一个 Agent Harness》第 1 章。practice 里 @@ 开头是灰色占位行；去掉标记就是参考实现。
// checks 会被序列化后送进沙箱执行，函数体里只能使用 ctx。
const CH1 = '第 1 章 · 反馈、停机与回退';

export const harnessChapter1: Record<string, LessonData> = {
  'module-tests': {
    num: '1.1',
    chapter: CH1,
    title: '改完自动跑对应模块测试',
    goal: '用 afterToolCall 在每次 edit/write 后自动运行对应模块测试，把结果拼回工具输出并更新 isError。',
    body: [
      '前置：第 0.1 课（<code>createHarness</code>）。从这一课起，<code>agentLoop</code> 和 <code>createHarness</code> 增加了 <code>afterToolCall</code> 事件点，按注册顺序链式处理工具返回的结果，点开「已提供」可以看到实现。',
      '让 Agent 给 <code>src/price.js</code> 的 <code>applyDiscount</code> 加上 50% 折扣上限，只给它读和写文件的工具。起点代码里 <code>afterToolCall</code> 什么也不做，Agent 第一次写错了公式（漏掉了 <code>1 -</code>），工具只返回一句「已替换」，它以为改好了就直接结束，<code>test/price.test.js</code> 其实是红的。先点「运行起点代码」看它的运行结果。',
      '把模块反馈放进 <code>afterToolCall</code>：每当 <code>edit</code> 或 <code>write</code> 成功修改了 <code>src/x.js</code> 或 <code>test/x.test.js</code>，就自动运行 <code>node --test test/x.test.js</code>（只跑这个模块的测试，对应测试运行器的 <code>only</code> 选项），把测试输出拼到工具结果后面，测试失败时把 <code>isError</code> 设为 <code>true</code>。',
      '这样模型不用主动去跑测试，改坏代码时当场就能在工具结果里看到报错。工具调用本身已经失败，或者改动的文件没有对应测试（比如 <code>README.md</code>）时，直接返回 <code>undefined</code>。',
    ],
    task: [
      '在 <code>moduleTests.afterToolCall</code> 里先放行已经出错的调用（<code>event.isError</code>）和非 <code>edit</code>/<code>write</code> 的工具。',
      '用已写好的 <code>findTestFile(event.input.path)</code> 找到对应的测试文件；找不到就直接返回 <code>undefined</code>。',
      '调用 <code>await runCommand("node --test " + testFile)</code> 运行对应模块测试，返回 <code>{ output, isError }</code>：把测试输出拼在原 <code>event.output</code> 后面，<code>isError</code> 设为 <code>res.exitCode !== 0</code>。',
    ],
    api: [
      ['createHarness({ extensions })', '0.1 写过的组合器；从这一课起按注册顺序链式组合 afterToolCall。'],
      ['agentLoop({ tools, input, afterToolCall })', '已提供的循环；afterToolCall 可返回局部补丁改写 output 和 isError。'],
      ['runCommand(command)', '已提供，在模拟 shell 里运行命令，返回 { exitCode, output }。'],
      ['readTool / writeTool / editTool', '已提供的基础文件工具，操作内存里的 billing 项目。'],
    ],
    hints: [
      '<code>afterToolCall</code> 收到的是 <code>{ toolName, input, output, isError }</code>；测试跑完后返回 <code>{ output: event.output + "\\n\\n" + res.output.trim(), isError: res.exitCode !== 0 }</code>。',
      '只有 <code>edit</code> 和 <code>write</code> 会改文件，别忘了跳过 <code>read</code> 和 <code>event.isError</code> 为 true 的调用。',
    ],
    after: '现在每次 edit/write 之后，对应模块的测试结果直接跟着工具返回。第一次写漏 1 - 时，模型立刻在 edit 结果里看到失败断言，接着把公式修对并让测试通过。下一课会看到单模块反馈还拦不住跨模块回归。',
    tryNext: '切到「轨迹」找到测试失败和测试通过的那两次 edit 调用，对比它们附带的测试输出。如果模型一次就改对了，就只有通过的那一次。',
    file: 'module-tests.ts',
    provides: [
      'fs',
      'readTool',
      'writeTool',
      'editTool',
      'runCommand',
      'agentLoop',
      'createHarness',
    ],
    exports: ['main', 'moduleTests', 'findTestFile'],
    realCap: 10,
    starter: `import fs from "node:fs";

// 已提供：readTool、writeTool、editTool、runCommand()、agentLoop()、createHarness()

// 已写好：把 src/x.js 或 test/x.test.js 映射到对应的模块测试文件
function findTestFile(filePath: string): string | null {
  const rel = String(filePath || "").replace(/^\\.\\//, "");
  if (rel.startsWith("test/") && rel.endsWith(".test.js")) {
    return fs.existsSync(rel) ? rel : null;
  }
  const m = rel.match(/^src\\/(.+)\\.js$/);
  if (!m) return null;
  const testFile = "test/" + m[1] + ".test.js";
  return fs.existsSync(testFile) ? testFile : null;
}

const moduleTests = {
  async afterToolCall(event: {
    toolName: string;
    input: any;
    output: string;
    isError: boolean;
  }) {
    // TODO：什么都没跑，模型改坏 src/price.js 也不知道测试挂了
    void event;
    return undefined;
  },
};

async function main() {
  const harness = createHarness({ extensions: [moduleTests] });
  await agentLoop({
    tools: [readTool, writeTool, editTool],
    input: [
      {
        role: "user",
        content:
          "给 src/price.js 的 applyDiscount 加上折扣上限保护：rate 超过 0.5 时按 0.5 算。",
      },
    ],
    afterToolCall: harness.afterToolCall,
  });
  const line = fs
    .readFileSync("src/price.js", "utf8")
    .split("\\n")
    .find((l) => l.includes("Math.round"));
  console.log("改后的 applyDiscount：", line?.trim());
}
`,
    practice: `import fs from "node:fs";

// 已提供：readTool、writeTool、editTool、runCommand()、agentLoop()、createHarness()

// 已写好：把 src/x.js 或 test/x.test.js 映射到对应的模块测试文件
function findTestFile(filePath: string): string | null {
  const rel = String(filePath || "").replace(/^\\.\\//, "");
  if (rel.startsWith("test/") && rel.endsWith(".test.js")) {
    return fs.existsSync(rel) ? rel : null;
  }
  const m = rel.match(/^src\\/(.+)\\.js$/);
  if (!m) return null;
  const testFile = "test/" + m[1] + ".test.js";
  return fs.existsSync(testFile) ? testFile : null;
}

const moduleTests = {
  async afterToolCall(event: {
    toolName: string;
    input: any;
    output: string;
    isError: boolean;
  }) {
    // 只在 edit 或 write 成功之后，跑对应模块的测试并把结果拼回输出
@@    if (event.isError) return undefined;
@@    if (event.toolName !== "edit" && event.toolName !== "write") {
@@      return undefined;
@@    }
@@    const testFile = findTestFile(event.input.path);
@@    if (!testFile) return undefined;
@@    const res = await runCommand("node --test " + testFile);
@@    return {
@@      output: event.output + "\\n\\n" + res.output.trim(),
@@      isError: res.exitCode !== 0,
@@    };
  },
};

async function main() {
  const harness = createHarness({ extensions: [moduleTests] });
  await agentLoop({
    tools: [readTool, writeTool, editTool],
    input: [
      {
        role: "user",
        content:
          "给 src/price.js 的 applyDiscount 加上折扣上限保护：rate 超过 0.5 时按 0.5 算。",
      },
    ],
    afterToolCall: harness.afterToolCall,
  });
  const line = fs
    .readFileSync("src/price.js", "utf8")
    .split("\\n")
    .find((l) => l.includes("Math.round"));
  console.log("改后的 applyDiscount：", line?.trim());
}
`,
    checks: [
      {
        label: 'edit/write 后只跑对应模块测试并拼回输出，失败时 isError 为 true',
        test: async (ctx) => {
          const orig = String(ctx.course.read('src/price.js'));
          ctx.course.write(
            'src/price.js',
            orig.replace(
              'return Math.round(cents * (1 - rate));',
              'return Math.round(cents * rate);',
            ),
          );
          const bad = await ctx.exp.moduleTests.afterToolCall({
            toolName: 'edit',
            input: { path: 'src/price.js' },
            output: '已编辑 src/price.js',
            isError: false,
          });
          ctx.expect(
            bad &&
              bad.isError === true &&
              String(bad.output).includes('已编辑 src/price.js') &&
              String(bad.output).includes('test/price.test.js') &&
              !String(bad.output).includes('test/cart.test.js'),
            `改坏 src/price.js 后应只跑 test/price.test.js 且 isError 为 true，实际：${JSON.stringify(bad)}`,
          );
          ctx.course.write('src/price.js', orig);
          const good = await ctx.exp.moduleTests.afterToolCall({
            toolName: 'write',
            input: { path: 'src/price.js' },
            output: '已写入 src/price.js',
            isError: false,
          });
          ctx.expect(
            good &&
              good.isError === false &&
              String(good.output).includes('test/price.test.js') &&
              !String(good.output).includes('test/tax.test.js'),
            `write 正常文件后应只跑对应模块测试且 isError 为 false，实际：${JSON.stringify(good)}`,
          );
        },
      },
      {
        label: 'read、已出错的调用和没有对应测试的文件不跑测试',
        test: async (ctx) => {
          const before = ctx.course.commands().length;
          const r1 = await ctx.exp.moduleTests.afterToolCall({
            toolName: 'read',
            input: { path: 'src/price.js' },
            output: 'content',
            isError: false,
          });
          const r2 = await ctx.exp.moduleTests.afterToolCall({
            toolName: 'edit',
            input: { path: 'src/price.js' },
            output: 'Error: failed',
            isError: true,
          });
          const r3 = await ctx.exp.moduleTests.afterToolCall({
            toolName: 'write',
            input: { path: 'README.md' },
            output: 'ok',
            isError: false,
          });
          const after = ctx.course.commands().length;
          ctx.expect(
            r1 === undefined && r2 === undefined && r3 === undefined && after === before,
            `这三种情况都不应运行测试命令，实际新增了 ${after - before} 次命令调用。`,
          );
        },
      },
      {
        label: '运行 main 后，模型收到失败反馈并修好 src/price.js',
        test: async (ctx) => {
          await ctx.exp.main();
          const res = ctx.course.tests({ only: 'test/price.test.js' });
          ctx.expect(
            res.fail === 0 && res.pass >= 2,
            `test/price.test.js 没有通过：\n${res.output}`,
          );
          const code = String(ctx.course.read('src/price.js'));
          ctx.expect(
            code.includes('0.5'),
            `src/price.js 里没有看到 0.5 上限保护，当前内容：\n${code}`,
          );
          const mod = { exports: {} as any };
          new Function('module', 'exports', code)(mod, mod.exports);
          ctx.expect(
            mod.exports.applyDiscount(2000, 0.8) === 1000 &&
              mod.exports.applyDiscount(2000, 0.1) === 1800,
            `applyDiscount 计算不对：0.8 折后应为 1000，0.1 折后应为 1800。`,
          );
          const ranModuleTest = ctx.course
            .commands()
            .some((c: string) => c.includes('test/price.test.js'));
          ctx.expect(
            ranModuleTest,
            `运行期间没有看到单独运行 test/price.test.js 的命令：${JSON.stringify(ctx.course.commands())}`,
          );
          const editOutputs = ctx
            .trace()
            .filter((s: any) => s.kind === 'model')
            .flatMap((s: any) => (Array.isArray(s.request?.input) ? s.request.input : []))
            .filter((it: any) => it?.type === 'function_call_output')
            .map((it: any) => String(it.output));
          ctx.expect(
            editOutputs.some((o: string) => o.includes('Error:') && o.includes('test/price.test.js')),
            `轨迹里没有看到带测试报错的 edit 返回结果：${JSON.stringify(editOutputs)}`,
          );
        },
      },
    ],
    mistakes: [
      {
        name: '测试失败时没把 isError 设为 true',
        replace: ['isError: res.exitCode !== 0,', 'isError: false,'],
        fails: 'edit/write 后只跑对应模块测试并拼回输出，失败时 isError 为 true',
      },
      {
        name: '没有过滤 read 等非写工具',
        replace: [
          'if (event.toolName !== "edit" && event.toolName !== "write") {',
          'if (!event.input || !event.input.path) {',
        ],
        fails: 'read、已出错的调用和没有对应测试的文件不跑测试',
      },
    ],
  },

  'stop-gate': {
    num: '1.2',
    chapter: CH1,
    title: '停机门禁：全量测试通过才算做完',
    goal: '用 onStop 在模型准备结束前跑全量测试，把失败结果送回循环强制续跑，并用 maxStops 限制连续续跑次数。',
    body: [
      '前置：第 1.1 课（<code>afterToolCall</code> 模块测试）。从这一课起，<code>agentLoop</code> 和 <code>createHarness</code> 增加了 <code>onStop</code> 事件点与 <code>maxStops</code> 上限（默认 3 次），对应 Claude Code 的 <code>Stop</code> 钩子和 pi 的 <code>finishTurn</code> / <code>agent_before_settle</code>。',
      '单模块反馈很快，但看不到跨模块回归。这一课让 Agent 把 <code>src/price.js</code> 的 <code>applyDiscount</code> 改成按百分数传参（<code>10</code> 表示九折）并更新 <code>test/price.test.js</code>。起点代码保留了 1.1 的 <code>moduleTests</code>，但没有 <code>onStop</code>。先点「运行起点代码」：Agent 把 <code>test/price.test.js</code> 改绿后直接宣布做完，但调用 <code>applyDiscount</code> 的 <code>test/cart.test.js</code> 已经挂了。',
      '当模型这一轮不再调用工具、准备停下时，<code>agentLoop</code> 会调用 <code>onStop</code>。多个扩展的 <code>onStop</code> 按可干预边界组合：全部运行一遍，只要任意一个返回 <code>{ block: true, reason }</code>，就把原因拼成一条新的用户消息塞回循环让模型继续修。',
      '如果测试一直修不好，不设上限就会一直续跑。循环默认用 <code>maxStops</code> 限制最多连续强行续跑 3 次，达到上限后直接停下，并在执行轨迹里记下每次续跑和触顶原因。',
    ],
    task: [
      '在 <code>stopGate.onStop</code> 里调用 <code>await runCommand("npm test")</code> 跑全量测试。',
      '当 <code>res.exitCode !== 0</code> 时返回 <code>{ block: true, reason }</code>，把测试报错附在 <code>reason</code> 里；全部通过时返回 <code>undefined</code>。',
      '在 <code>main</code> 调用 <code>agentLoop</code> 时传入 <code>onStop: harness.onStop</code> 和 <code>maxStops: 3</code>。',
    ],
    api: [
      ['createHarness({ extensions })', '从这一课起组合 onStop：运行所有扩展的 onStop，把所有拦截原因合并返回。'],
      ['agentLoop({ tools, input, afterToolCall, onStop, maxStops })', '模型准备结束时调用 onStop；返回 { block: true, reason } 会强行续跑，最多连续 maxStops 次（默认 3）。'],
      ['runCommand("npm test")', '已提供，运行 billing 项目全部测试，返回 { exitCode, output }。'],
    ],
    hints: [
      '全量测试用 <code>await runCommand("npm test")</code>，不要像 1.1 那样只跑单个 <code>test/price.test.js</code>。',
      '别忘了在 <code>main()</code> 里把 <code>onStop: harness.onStop</code> 传给 <code>agentLoop</code>，否则写好的钩子不会被调用。',
    ],
    after: '点开「轨迹」可以看到完整过程：第 4 轮模型宣布完工后，onStop 跑了全量 npm test 并把 test/cart.test.js 的报错塞回第 5 轮，模型接着读并修好了 src/cart.js，再次收尾时全量测试变绿才真正停下。如果测试一直修不好，连续续跑 3 次后循环会自动停住并在轨迹里记下触顶原因。',
    tryNext: '在 main 开头加一行 fs.writeFileSync("src/tax.js", "module.exports = {};") 把 tax 模块弄坏，再把 maxStops 改成 1 运行，看轨迹里的 onStop 触顶记录。',
    modelTip: {
      prefer: 'mock',
      why: '真实模型常常会主动搜索 applyDiscount 的调用方并一起改完，不容易看到跨模块回归触发停机门禁。',
    },
    file: 'stop-gate.ts',
    provides: [
      'fs',
      'readTool',
      'writeTool',
      'editTool',
      'runCommand',
      'agentLoop',
      'createHarness',
    ],
    exports: ['main', 'stopGate'],
    realCap: 16,
    starter: `import fs from "node:fs";

// 已提供：readTool、writeTool、editTool、runCommand()、agentLoop()、createHarness()

// 已写好：1.1 的模块测试扩展（改完只跑对应模块的测试）
const moduleTests = {
  async afterToolCall(event: {
    toolName: string;
    input: any;
    output: string;
    isError: boolean;
  }) {
    if (event.isError) return undefined;
    if (event.toolName !== "edit" && event.toolName !== "write") {
      return undefined;
    }
    const rel = String(event.input.path || "").replace(/^\\.\\//, "");
    const m = rel.match(/^src\\/(.+)\\.js$/);
    const testFile =
      rel.startsWith("test/") && rel.endsWith(".test.js")
        ? rel
        : m
          ? "test/" + m[1] + ".test.js"
          : null;
    if (!testFile || !fs.existsSync(testFile)) return undefined;
    const res = await runCommand("node --test " + testFile);
    return {
      output: event.output + "\\n\\n" + res.output.trim(),
      isError: res.exitCode !== 0,
    };
  },
};

const stopGate = {
  async onStop() {
    // TODO：直接放行，test/cart.test.js 挂了也不会拦住模型
    return undefined;
  },
};

async function main() {
  const harness = createHarness({ extensions: [moduleTests, stopGate] });
  const result = await agentLoop({
    tools: [readTool, writeTool, editTool],
    input: [
      {
        role: "user",
        content:
          "把 src/price.js 里的 applyDiscount 改成按百分数传参（10 表示九折），并同步更新 test/price.test.js。",
      },
    ],
    afterToolCall: harness.afterToolCall,
  });
  const check = await runCommand("npm test");
  console.log(
    "结束时全量测试：",
    check.exitCode === 0 ? "全部通过" : "有测试失败",
  );
  return result;
}
`,
    practice: `import fs from "node:fs";

// 已提供：readTool、writeTool、editTool、runCommand()、agentLoop()、createHarness()

// 已写好：1.1 的模块测试扩展（改完只跑对应模块的测试）
const moduleTests = {
  async afterToolCall(event: {
    toolName: string;
    input: any;
    output: string;
    isError: boolean;
  }) {
    if (event.isError) return undefined;
    if (event.toolName !== "edit" && event.toolName !== "write") {
      return undefined;
    }
    const rel = String(event.input.path || "").replace(/^\\.\\//, "");
    const m = rel.match(/^src\\/(.+)\\.js$/);
    const testFile =
      rel.startsWith("test/") && rel.endsWith(".test.js")
        ? rel
        : m
          ? "test/" + m[1] + ".test.js"
          : null;
    if (!testFile || !fs.existsSync(testFile)) return undefined;
    const res = await runCommand("node --test " + testFile);
    return {
      output: event.output + "\\n\\n" + res.output.trim(),
      isError: res.exitCode !== 0,
    };
  },
};

const stopGate = {
  async onStop() {
    // 准备停下前跑全量测试，有失败就拦截并把测试报错交回循环
@@    const res = await runCommand("npm test");
@@    if (res.exitCode !== 0) {
@@      return {
@@        block: true,
@@        reason: "全量测试未通过，请继续修复：\\n" + res.output.trim(),
@@      };
@@    }
    return undefined;
  },
};

async function main() {
  const harness = createHarness({ extensions: [moduleTests, stopGate] });
  const result = await agentLoop({
    tools: [readTool, writeTool, editTool],
    input: [
      {
        role: "user",
        content:
          "把 src/price.js 里的 applyDiscount 改成按百分数传参（10 表示九折），并同步更新 test/price.test.js。",
      },
    ],
    afterToolCall: harness.afterToolCall,
@@    onStop: harness.onStop,
@@    maxStops: 3,
  });
  const check = await runCommand("npm test");
  console.log(
    "结束时全量测试：",
    check.exitCode === 0 ? "全部通过" : "有测试失败",
  );
  return result;
}
`,
    checks: [
      {
        label: '全量测试有失败时拦截停机，全部通过时放行',
        test: async (ctx) => {
          const passVerdict = await ctx.exp.stopGate.onStop();
          ctx.expect(
            !passVerdict || !passVerdict.block,
            `全量测试通过时应放行，实际返回：${JSON.stringify(passVerdict)}`,
          );
          const origCart = String(ctx.course.read('src/cart.js'));
          ctx.course.write(
            'src/cart.js',
            origCart.replace('return applyDiscount(cartSubtotal(items), discountRate);', 'return 0;'),
          );
          const failVerdict = await ctx.exp.stopGate.onStop();
          ctx.expect(
            failVerdict &&
              failVerdict.block === true &&
              String(failVerdict.reason).includes('test/cart.test.js'),
            `cart 测试失败时应返回拦截和报错信息，实际返回：${JSON.stringify(failVerdict)}`,
          );
        },
      },
      {
        label: '运行 main 后，停机门禁把跨模块回归送回循环，全量测试全部通过',
        test: async (ctx) => {
          await ctx.exp.main();
          const all = ctx.course.tests();
          ctx.expect(
            all.fail === 0 && all.pass >= 7,
            `全量测试没有全部通过：\n${all.output}`,
          );
          const stopSteps = ctx
            .trace()
            .filter((s: any) => s.kind === 'tool' && s.name === 'onStop');
          ctx.expect(
            stopSteps.length >= 1,
            `轨迹里没有看到 onStop 强行续跑的记录。`,
          );
        },
      },
      {
        label: '测试一直修不好时，达到续跑上限后自动停下并在轨迹里说明原因',
        test: async (ctx) => {
          ctx.course.write(
            'src/tax.js',
            'module.exports = { calcTax: () => -1, withTax: () => -1 };\n',
          );
          const result = await ctx.exp.main();
          ctx.expect(
            result?.stoppedBy === 'stop-cap',
            `测试一直不绿时应在达到续跑上限后停下，实际返回：${JSON.stringify(result?.stoppedBy)}`,
          );
          const stopSteps = ctx
            .trace()
            .filter((s: any) => s.kind === 'tool' && s.name === 'onStop');
          const capped = stopSteps.find((s: any) => s.args?.capped === true);
          ctx.expect(
            stopSteps.length === 4 && !!capped && String(capped.result || '').includes('3'),
            `应记录 3 次续跑和 1 次触顶原因，实际记录：${JSON.stringify(stopSteps)}`,
          );
        },
      },
    ],
    mistakes: [
      {
        name: '停机门禁里只跑了 price 单测，没跑全量测试',
        replace: ['runCommand("npm test")', 'runCommand("node --test test/price.test.js")'],
        fails: '全量测试有失败时拦截停机，全部通过时放行',
      },
      {
        name: '写了 stopGate 但忘了把 onStop 传给 agentLoop',
        replace: ['onStop: harness.onStop,', '// 忘了传 onStop'],
        fails: '运行 main 后，停机门禁把跨模块回归送回循环，全量测试全部通过',
      },
    ],
  },

  'snapshot-rollback': {
    num: '1.3',
    chapter: CH1,
    title: '写前快照与失败回退',
    goal: '在 beforeToolCall 写文件前保存最近的绿灯快照，当 onStop 达到续跑上限仍未通过时自动把项目回退到这份快照。',
    body: [
      '前置：第 1.2 课（<code>onStop</code> 停机门禁）。上一课用 <code>maxStops</code> 拦住了无限续跑，但还有一个尾巴：门禁放弃时，项目里往往留着 Agent 改到一半的坏代码。',
      '这一课的任务故意互相冲突：「把 <code>src/price.js</code> 的 <code>formatMoney</code> 改成不带小数点（例如 <code>$12</code>），不要改测试文件」。现有测试断言 <code>$12.50</code>，不改测试就不可能变绿。起点代码里 <code>snapshotRollback</code> 什么都没写，先点「运行起点代码」，再切到「项目」页签看：门禁触顶停下后，<code>src/price.js</code> 被改坏了，项目停在改坏的状态。',
      '参照 pi 的 <code>git-checkpoint</code> 和 OpenCode 的快照回退思路，在虚拟文件系统里用两个事件点就能做到安全回退：每次 <code>edit</code> 或 <code>write</code> 执行前，先在 <code>beforeToolCall</code> 里跑一遍 <code>npm test</code>，只有测试全绿时才更新 <code>state.lastGreen</code>，这样已经改坏的中间状态不会覆盖掉最后一份绿灯快照。',
      '在 <code>onStop(event, state)</code> 里，平时先不插手，让 <code>stopGate</code> 把报错送回模型继续修；直到 <code>event.stopCount &gt;= event.maxStops</code> 且全量测试仍然失败时，说明门禁已经放弃，这时用 <code>restoreSnapshot(state.lastGreen)</code> 恢复全部文件并删掉中途新建的多余文件。',
    ],
    task: [
      '在 <code>snapshotRollback.beforeToolCall</code> 里过滤非 <code>edit</code>/<code>write</code> 的调用；写操作前运行 <code>npm test</code>，只有 <code>exitCode === 0</code> 时才把 <code>takeSnapshot()</code> 存进 <code>state.lastGreen</code>。',
      '在 <code>snapshotRollback.onStop</code> 里运行 <code>npm test</code>；当测试失败、<code>event.stopCount &gt;= event.maxStops</code> 且存在 <code>state.lastGreen</code> 时，调用 <code>restoreSnapshot(state.lastGreen)</code> 并把 <code>state.rolledBack</code> 设为 <code>true</code>。',
      '回退完成后返回 <code>{ block: true, reason }</code>，让循环明确记录这次触顶回退并停止。',
    ],
    api: [
      ['takeSnapshot() / restoreSnapshot(snap)', '文件里已写好的内存快照工具，遍历 src/ 和 test/ 读写全部文件并清理多余文件。'],
      ['onStop(event, state)', 'event 带有 { text, input, stopCount, maxStops }；当 stopCount >= maxStops 表示续跑额度已用完。'],
      ['runCommand("npm test")', '已提供，运行 billing 项目全量测试。'],
    ],
    hints: [
      '一定要先检查 <code>res.exitCode === 0</code> 再覆盖 <code>state.lastGreen</code>，否则第二次写入前的坏代码会把最初的绿灯快照顶掉。',
      '在 <code>onStop</code> 里务必判断 <code>event.stopCount &gt;= event.maxStops</code>，否则第一次测试失败就会提前回退，模型根本没机会修复。',
    ],
    after: '现在切到「项目」页签看运行后的文件：零改动，src/price.js 回到了最初的 toFixed(2)，npm test 也是绿的。只要中间某一步改完后测试仍然是绿的，下一次写入前还会把那份新状态记成最新的绿灯快照，回退时保留已经变绿的工作、只撤掉后面改坏的部分。',
    tryNext: '把 main 里的 maxStops 改成 1，再看输出面板和轨迹里门禁触发回退的轮次变化。',
    file: 'snapshot-rollback.ts',
    provides: [
      'fs',
      'path',
      'readTool',
      'writeTool',
      'editTool',
      'runCommand',
      'agentLoop',
      'createHarness',
    ],
    exports: ['main', 'snapshotRollback', 'takeSnapshot', 'restoreSnapshot'],
    realCap: 14,
    starter: `import fs from "node:fs";
import path from "node:path";

// 已提供：readTool、writeTool、editTool、runCommand()、agentLoop()、createHarness()

// 已写好：把 src/ 和 test/ 下全部文件拍成一份快照，以及从快照恢复
function takeSnapshot(): Record<string, string> {
  const snap: Record<string, string> = {};
  const walk = (dir: string) => {
    if (!fs.existsSync(dir)) return;
    for (const name of fs.readdirSync(dir)) {
      const p = dir + "/" + name;
      if (fs.statSync(p).isDirectory()) walk(p);
      else snap[p] = fs.readFileSync(p, "utf8");
    }
  };
  walk("src");
  walk("test");
  return snap;
}

function restoreSnapshot(snap: Record<string, string>) {
  for (const p of Object.keys(takeSnapshot())) {
    if (!(p in snap)) fs.rmSync(p);
  }
  for (const [p, content] of Object.entries(snap)) {
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, content);
  }
}

const stopGate = {
  async onStop() {
    const res = await runCommand("npm test");
    if (res.exitCode !== 0) {
      return {
        block: true,
        reason: "全量测试未通过，请继续修复：\\n" + res.output.trim(),
      };
    }
  },
};

const snapshotRollback = {
  async beforeToolCall(
    call: { toolName: string; input: any },
    state: Record<string, any>,
  ) {
    // TODO：写文件前没拍快照，后面失败时无处回退
    void call;
    void state;
  },
  async onStop(
    event: { stopCount: number; maxStops: number },
    state: Record<string, any>,
  ) {
    // TODO：门禁放弃时没回退，项目留着半成品坏代码
    void event;
    void state;
  },
};

async function main() {
  const harness = createHarness({ extensions: [stopGate, snapshotRollback] });
  const result = await agentLoop({
    tools: [readTool, writeTool, editTool],
    input: [
      {
        role: "user",
        content:
          "把 src/price.js 里的 formatMoney 改成不带小数点（例如 $12），不要改测试文件。",
      },
    ],
    beforeToolCall: harness.beforeToolCall,
    onStop: harness.onStop,
    maxStops: 2,
  });
  console.log("是否已回退：", Boolean(harness.state.rolledBack));
  console.log(
    "当前 formatMoney：",
    fs.readFileSync("src/price.js", "utf8").split("\\n")[1].trim(),
  );
  return result;
}
`,
    practice: `import fs from "node:fs";
import path from "node:path";

// 已提供：readTool、writeTool、editTool、runCommand()、agentLoop()、createHarness()

// 已写好：把 src/ 和 test/ 下全部文件拍成一份快照，以及从快照恢复
function takeSnapshot(): Record<string, string> {
  const snap: Record<string, string> = {};
  const walk = (dir: string) => {
    if (!fs.existsSync(dir)) return;
    for (const name of fs.readdirSync(dir)) {
      const p = dir + "/" + name;
      if (fs.statSync(p).isDirectory()) walk(p);
      else snap[p] = fs.readFileSync(p, "utf8");
    }
  };
  walk("src");
  walk("test");
  return snap;
}

function restoreSnapshot(snap: Record<string, string>) {
  for (const p of Object.keys(takeSnapshot())) {
    if (!(p in snap)) fs.rmSync(p);
  }
  for (const [p, content] of Object.entries(snap)) {
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, content);
  }
}

const stopGate = {
  async onStop() {
    const res = await runCommand("npm test");
    if (res.exitCode !== 0) {
      return {
        block: true,
        reason: "全量测试未通过，请继续修复：\\n" + res.output.trim(),
      };
    }
  },
};

const snapshotRollback = {
  async beforeToolCall(
    call: { toolName: string; input: any },
    state: Record<string, any>,
  ) {
    // 每次 edit/write 前检查测试：只有当前全绿，才更新最近绿灯快照
@@    if (call.toolName !== "edit" && call.toolName !== "write") {
@@      return undefined;
@@    }
@@    const res = await runCommand("npm test");
@@    if (res.exitCode === 0) {
@@      state.lastGreen = takeSnapshot();
@@    }
  },
  async onStop(
    event: { stopCount: number; maxStops: number },
    state: Record<string, any>,
  ) {
    // 门禁达到续跑上限且测试仍失败时，恢复最近一份绿灯快照
@@    const res = await runCommand("npm test");
@@    if (
@@      res.exitCode !== 0 &&
@@      event.stopCount >= event.maxStops &&
@@      state.lastGreen
@@    ) {
@@      restoreSnapshot(state.lastGreen);
@@      state.rolledBack = true;
@@      return { block: true, reason: "测试仍未通过，已回退到最近一次绿灯快照" };
@@    }
  },
};

async function main() {
  const harness = createHarness({ extensions: [stopGate, snapshotRollback] });
  const result = await agentLoop({
    tools: [readTool, writeTool, editTool],
    input: [
      {
        role: "user",
        content:
          "把 src/price.js 里的 formatMoney 改成不带小数点（例如 $12），不要改测试文件。",
      },
    ],
    beforeToolCall: harness.beforeToolCall,
    onStop: harness.onStop,
    maxStops: 2,
  });
  console.log("是否已回退：", Boolean(harness.state.rolledBack));
  console.log(
    "当前 formatMoney：",
    fs.readFileSync("src/price.js", "utf8").split("\\n")[1].trim(),
  );
  return result;
}
`,
    checks: [
      {
        label: '写前测试全绿才更新快照，测试已红时不覆盖最近绿灯快照',
        test: async (ctx) => {
          const state: Record<string, any> = {};
          await ctx.exp.snapshotRollback.beforeToolCall(
            { toolName: 'read', input: { path: 'src/price.js' } },
            state,
          );
          ctx.expect(
            !state.lastGreen,
            'read 不会改文件，不应拍摄快照。',
          );
          await ctx.exp.snapshotRollback.beforeToolCall(
            { toolName: 'edit', input: { path: 'src/tax.js' } },
            state,
          );
          ctx.expect(
            !!state.lastGreen && !!state.lastGreen['src/price.js'],
            '首次写前测试全绿，应该保存快照到 state.lastGreen。',
          );
          const origTax = String(ctx.course.read('src/tax.js'));
          const greenTax = '// green edit\n' + origTax;
          ctx.course.write('src/tax.js', greenTax);
          await ctx.exp.snapshotRollback.beforeToolCall(
            { toolName: 'edit', input: { path: 'src/price.js' } },
            state,
          );
          ctx.expect(
            state.lastGreen['src/tax.js'] === greenTax,
            '前一次改动保持测试全绿，第二次写前应更新最近绿灯快照。',
          );
          ctx.course.write('src/price.js', 'module.exports = { formatMoney: () => "bad", applyDiscount: () => 0 };\n');
          await ctx.exp.snapshotRollback.beforeToolCall(
            { toolName: 'write', input: { path: 'src/price.js' } },
            state,
          );
          ctx.expect(
            state.lastGreen['src/price.js'].includes('toFixed(2)'),
            '测试已经红了，不应把坏代码覆盖进 state.lastGreen。',
          );
        },
      },
      {
        label: '未到续跑上限前不回退，触顶仍失败时恢复最近绿灯快照并删掉多余文件',
        test: async (ctx) => {
          const state: Record<string, any> = {};
          const origTax = String(ctx.course.read('src/tax.js'));
          const greenTax = '// keep me\n' + origTax;
          ctx.course.write('src/tax.js', greenTax);
          await ctx.exp.snapshotRollback.beforeToolCall(
            { toolName: 'edit', input: { path: 'src/price.js' } },
            state,
          );
          const brokenPrice = 'module.exports = { formatMoney: () => "$0", applyDiscount: () => 0 };\n';
          ctx.course.write('src/price.js', brokenPrice);
          ctx.course.write('src/stray.js', 'module.exports = {};\n');

          await ctx.exp.snapshotRollback.onStop({ stopCount: 0, maxStops: 2 }, state);
          ctx.expect(
            ctx.course.read('src/price.js') === brokenPrice && !state.rolledBack,
            '还没到续跑上限，不应该提前回退。',
          );

          await ctx.exp.snapshotRollback.onStop({ stopCount: 2, maxStops: 2 }, state);
          ctx.expect(
            state.rolledBack === true &&
              String(ctx.course.read('src/price.js')).includes('toFixed(2)') &&
              ctx.course.read('src/tax.js') === greenTax &&
              !ctx.course.exists('src/stray.js'),
            `触顶回退后应恢复最近绿灯快照并删掉新增文件，当前 price：${ctx.course.read('src/price.js')}，stray 存在：${ctx.course.exists('src/stray.js')}`,
          );
        },
      },
      {
        label: '运行 main 后，停机门禁放弃时 billing 项目文件等于最近绿灯快照',
        test: async (ctx) => {
          const beforeSnap = ctx.exp.takeSnapshot();
          const result = await ctx.exp.main();
          const afterSnap = ctx.exp.takeSnapshot();
          ctx.expect(
            result?.stoppedBy === 'stop-cap',
            `门禁达到上限后应以 stop-cap 停止，实际：${JSON.stringify(result?.stoppedBy)}`,
          );
          ctx.expect(
            JSON.stringify(afterSnap) === JSON.stringify(beforeSnap),
            `回退后的文件与初始绿灯快照不一致：${JSON.stringify(afterSnap)}`,
          );
          ctx.expect(
            ctx.course.tests().fail === 0,
            `回退后全量测试应该通过：\n${ctx.course.tests().output}`,
          );
        },
      },
    ],
    mistakes: [
      {
        name: '写前不检查测试是否通过，直接覆盖快照',
        replace: ['if (res.exitCode === 0) {', 'if (res) {'],
        fails: '写前测试全绿才更新快照，测试已红时不覆盖最近绿灯快照',
      },
      {
        name: '第一次 onStop 失败就立刻回退，没等续跑上限',
        replace: [
          'res.exitCode !== 0 &&\n      event.stopCount >= event.maxStops &&',
          'res.exitCode !== 0 &&',
        ],
        fails: '未到续跑上限前不回退，触顶仍失败时恢复最近绿灯快照并删掉多余文件',
      },
    ],
  },

  'doom-loop': {
    num: '1.4',
    chapter: CH1,
    title: '重复调用熔断',
    goal: '在 beforeToolCall 里跨轮次跟踪最近 3 次工具调用，对参数做键序和空白规范化后，在第 3 次重复调用时熔断拦截。',
    body: [
      '前置：第 0.1 课（<code>beforeToolCall</code> 门禁）。真实任务里，模型有时会盯着一个不存在的符号或报错反复重试同一条工具调用，一直耗光步数上限。这一课让 Agent 修改 <code>src/price.js</code> 里并不存在的 <code>calcDiscount</code>（真实函数名是 <code>applyDiscount</code>）。',
      '先点「运行起点代码」，点开「轨迹」看这 6 轮：模型每轮都调用 <code>edit</code>，第 2 轮换了参数里的键顺序，第 3 轮又在字符串里多了空格。起点代码既没有跨轮次记住之前的调用，也没有规范化参数，一直空转到步数上限。',
      'OpenCode 的 <code>doom_loop</code> 检测（阈值 <code>DOOM_LOOP_THRESHOLD = 3</code>）在公开 issue 里暴露过两个朴素实现的盲区：一是跨轮次盲区（Issue #25254），只看单条 assistant 消息里的工具调用，模型每轮调一次、连调三轮就会绕过；二是原始 JSON 字符串比对盲区（Issue #32187），直接比对 <code>JSON.stringify(call.input)</code>，模型微调键顺序或多余空白就会漏判。',
      '补上这两处：把最近 3 次调用签名存在跨轮次的 <code>state.recentCalls</code> 滑动窗口里，并在序列化前用 <code>normalizeInput</code> 递归按键名排序对象、规整字符串里的首尾和连续空白。连续第 3 次命中同一签名就返回 <code>{ block: true, reason }</code>，让模型改用别的办法。',
    ],
    task: [
      '补全 <code>normalizeInput(value)</code>：字符串先 <code>trim()</code> 再把连续空白压成单个空格；数组递归映射每一项；对象按键名排序后递归处理每个字段。',
      '在 <code>doomLoopBreaker.beforeToolCall</code> 里把窗口存到 <code>state.recentCalls</code>，每次追加当前签名，长度超过 <code>THRESHOLD</code>（3）时用 <code>shift()</code> 弹出最早一条。',
      '当窗口长度达到 3 且 3 条签名全部相同时，返回 <code>{ block: true, reason }</code> 拦截第 3 次重复调用。',
    ],
    api: [
      ['beforeToolCall(call, state)', '每次工具执行前触发；state 在同一轮运行中跨轮次持久共享。'],
      ['readTool / editTool', '已提供的基础文件工具；第 3 次重复 edit 被拦下后，模型会改用 read 查原文。'],
    ],
    hints: [
      '字符串规范化写成 <code>value.trim().replace(/\\s+/g, " ")</code>；对象排序用 <code>Object.keys(value).sort()</code>，记得排除 <code>null</code> 和数组。',
      '千万别忘了 <code>if (recent.length &gt; THRESHOLD) recent.shift();</code>：窗口不截断的话，只要前面出现过别的工具调用，后面的 <code>recent.every(...)</code> 就永远是 <code>false</code>。',
    ],
    after: '现在看轨迹：第 1、2 次 edit 正常执行并报错，第 3 次换了键顺序又加了空格的 edit 被 beforeToolCall 拦下，模型随后改用 read 读 src/price.js，查出实际函数名是 applyDiscount。',
    tryNext: '把 THRESHOLD 改成 2，再运行一次，看看第 2 次换了键顺序的 edit 是否直接被拦下。',
    modelTip: {
      prefer: 'mock',
      why: '真实模型遇到找不到 oldText 通常会马上改用 read 查原文，很少连续犯三次同样的错，用模拟模型才能稳定看到熔断过程。',
    },
    file: 'doom-loop.ts',
    provides: ['readTool', 'editTool', 'agentLoop', 'createHarness'],
    exports: ['main', 'normalizeInput', 'doomLoopBreaker'],
    realCap: 12,
    starter: `// 已提供：readTool、editTool、agentLoop()、createHarness()

const THRESHOLD = 3;

function normalizeInput(value: any): any {
  // TODO：直接原样返回，键顺序或空白变化就会绕过重复检测
  return value;
}

const doomLoopBreaker = {
  beforeToolCall(
    call: { toolName: string; input: any },
    state: Record<string, any>,
  ) {
    // TODO：每次都用空数组，没有跨轮次记录，永远拦不住连续重试
    void state;
    const recent: string[] = [];
    const sig =
      call.toolName + ":" + JSON.stringify(normalizeInput(call.input));
    recent.push(sig);
    if (recent.length >= THRESHOLD && recent.every((s) => s === sig)) {
      return {
        block: true,
        reason: "连续 3 次重复相同调用，已熔断，请换一种思路。",
      };
    }
  },
};

async function main() {
  const harness = createHarness({ extensions: [doomLoopBreaker] });
  const result = await agentLoop({
    tools: [readTool, editTool],
    input: [
      {
        role: "user",
        content: "把 src/price.js 里的 calcDiscount 改成向下取整。",
      },
    ],
    beforeToolCall: harness.beforeToolCall,
    maxSteps: 6,
  });
  console.log("结束回复：", result.text);
  return result;
}
`,
    practice: `// 已提供：readTool、editTool、agentLoop()、createHarness()

const THRESHOLD = 3;

function normalizeInput(value: any): any {
  // 字符串压空白、数组逐项处理、对象按键名排序
@@  if (typeof value === "string") return value.trim().replace(/\\s+/g, " ");
@@  if (Array.isArray(value)) return value.map(normalizeInput);
@@  if (value && typeof value === "object") {
@@    const sorted: Record<string, any> = {};
@@    for (const key of Object.keys(value).sort()) {
@@      sorted[key] = normalizeInput(value[key]);
@@    }
@@    return sorted;
@@  }
  return value;
}

const doomLoopBreaker = {
  beforeToolCall(
    call: { toolName: string; input: any },
    state: Record<string, any>,
  ) {
    // 在 state.recentCalls 里跨轮次维护最近 3 次调用签名
@@    const recent: string[] = (state.recentCalls ??= []);
    const sig =
      call.toolName + ":" + JSON.stringify(normalizeInput(call.input));
    recent.push(sig);
@@    if (recent.length > THRESHOLD) recent.shift();
    if (recent.length >= THRESHOLD && recent.every((s) => s === sig)) {
      return {
        block: true,
        reason: "连续 3 次重复相同调用，已熔断，请换一种思路。",
      };
    }
  },
};

async function main() {
  const harness = createHarness({ extensions: [doomLoopBreaker] });
  const result = await agentLoop({
    tools: [readTool, editTool],
    input: [
      {
        role: "user",
        content: "把 src/price.js 里的 calcDiscount 改成向下取整。",
      },
    ],
    beforeToolCall: harness.beforeToolCall,
    maxSteps: 6,
  });
  console.log("结束回复：", result.text);
  return result;
}
`,
    checks: [
      {
        label: '跨轮次连续 3 次相同调用在第 3 次拦截，键顺序和空白不同也算相同',
        test: async (ctx) => {
          const state: Record<string, any> = {};
          const v1 = await ctx.exp.doomLoopBreaker.beforeToolCall(
            {
              toolName: 'edit',
              input: {
                path: 'src/price.js',
                edits: [{ oldText: 'function calcDiscount', newText: 'function calcDiscount' }],
              },
            },
            state,
          );
          const v2 = await ctx.exp.doomLoopBreaker.beforeToolCall(
            {
              toolName: 'edit',
              input: {
                edits: [{ newText: 'function calcDiscount', oldText: 'function calcDiscount' }],
                path: 'src/price.js',
              },
            },
            state,
          );
          const v3 = await ctx.exp.doomLoopBreaker.beforeToolCall(
            {
              toolName: 'edit',
              input: {
                edits: [{ newText: ' function  calcDiscount ', oldText: 'function   calcDiscount' }],
                path: ' src/price.js ',
              },
            },
            state,
          );
          ctx.expect(
            !v1?.block && !v2?.block,
            `前两次调用应该放行，实际返回：v1=${JSON.stringify(v1)}, v2=${JSON.stringify(v2)}`,
          );
          ctx.expect(
            v3?.block === true,
            `第 3 次规范化后相同的调用应该拦截，实际返回：${JSON.stringify(v3)}`,
          );
        },
      },
      {
        label: '滑动窗口只看最近 3 次：前面有其他调用不漏拦，换调用后恢复放行',
        test: async (ctx) => {
          const state: Record<string, any> = {};
          const readCall = { toolName: 'read', input: { path: 'src/price.js' } };
          const editCall = { toolName: 'edit', input: { path: 'src/price.js', edits: [] } };
          await ctx.exp.doomLoopBreaker.beforeToolCall(readCall, state);
          const e1 = await ctx.exp.doomLoopBreaker.beforeToolCall(editCall, state);
          const e2 = await ctx.exp.doomLoopBreaker.beforeToolCall(editCall, state);
          const e3 = await ctx.exp.doomLoopBreaker.beforeToolCall(editCall, state);
          ctx.expect(
            !e1?.block && !e2?.block && e3?.block === true,
            `先调一次 read 再连调 3 次 edit，第 3 次应触发熔断，实际：e3=${JSON.stringify(e3)}`,
          );
          const afterSwitch = await ctx.exp.doomLoopBreaker.beforeToolCall(readCall, state);
          ctx.expect(
            !afterSwitch?.block,
            `换用其他工具后应放行，实际返回：${JSON.stringify(afterSwitch)}`,
          );
        },
      },
      {
        label: '运行 main 后，第 3 次重复 edit 被熔断，模型改用 read 并正常结束',
        test: async (ctx) => {
          await ctx.exp.main();
          const fnCalls = ctx
            .trace()
            .filter((s: any) => s.kind === 'model')
            .flatMap((s: any) => s.response?.output ?? [])
            .filter((o: any) => o?.type === 'function_call');
          const editCalls = fnCalls.filter((c: any) => c.name === 'edit');
          const readCalls = fnCalls.filter((c: any) => c.name === 'read');
          ctx.expect(
            editCalls.length === 3,
            `应在第 3 次 edit 时熔断（共 3 次 edit），实际有 ${editCalls.length} 次。`,
          );
          ctx.expect(
            readCalls.length >= 1,
            `熔断后模型应改用 read 查文件，实际工具调用序列：${fnCalls.map((c: any) => c.name).join(' -> ')}`,
          );
        },
      },
    ],
    mistakes: [
      {
        name: '只比对原始 JSON，没做参数规范化',
        replace: ['JSON.stringify(normalizeInput(call.input))', 'JSON.stringify(call.input)'],
        fails: '跨轮次连续 3 次相同调用在第 3 次拦截，键顺序和空白不同也算相同',
      },
      {
        name: '忘记截断窗口，前面有过其他调用后就拦不住',
        replace: ['if (recent.length > THRESHOLD) recent.shift();', '// 忘了截断窗口'],
        fails: '滑动窗口只看最近 3 次：前面有其他调用不漏拦，换调用后恢复放行',
      },
    ],
  },
};
