/**
 * 《从零写一个 Agent Harness》在 QuickJS 沙箱里的运行时：复用 shared-coding-runtime 的
 * 虚拟文件系统、模拟 shell、测试运行器、confirm 与基础工具工厂，提供 /workspace/billing 项目、
 * 非原地覆盖 transformContext 的 agentLoop（见 ADR 0011）、createHarness 与本课模拟模型。
 *
 * 在 GUEST_RUNTIME 和 SHARED_CODING_RUNTIME 之后求值，通过 __extendLessonRuntime 接进同一套轨迹、计数和检查。
 * 仅在 request.course === 'agent-harness' 时加载，不影响另外两门课。
 * 以源码字符串注入 QuickJS 沙箱，所以这里不能出现反引号和美元符加花括号（开头注入 BILLING_PROJECT_FILES 除外）。
 */
import { BILLING_PROJECT_FILES } from './project';

export const HARNESS_RUNTIME = String.raw`
(function () {
  var kit = globalThis.__lessonKit;
  var text = kit.text, fc = kit.fc, callTools = kit.callTools, contentOf = kit.contentOf;
  var CWD = '/workspace/billing';
  var CONTEXT_WINDOW = 3000;

  // ---------------- 多语言运行时词典辅助 ----------------
  // 共享底座（fs / shell / 基础工具）继续读取 coding 分区，避免搬动已有词条
  var CL = (globalThis.__RUNTIME_LOCALE && globalThis.__RUNTIME_LOCALE.coding) || null;
  var HL = (globalThis.__RUNTIME_LOCALE && globalThis.__RUNTIME_LOCALE.harness) || null;
  function interpolate(s, vars) {
    if (!vars) return s;
    return s.replace(/\{(\w+)\}/g, function (m, k) { return vars[k] != null ? String(vars[k]) : m; });
  }
  function CT(key, vars, fallback) {
    var s = (CL && CL.text && CL.text[key]) || fallback;
    return interpolate(s, vars);
  }
  function ckw(key, zhRe) {
    var src = CL && CL.kw && CL.kw[key];
    var locRe = null;
    if (src) { try { locRe = new RegExp(src, 'i'); } catch (e) { locRe = null; } }
    return {
      test: function (s) { var str = String(s || ''); return (locRe ? locRe.test(str) : false) || (zhRe ? zhRe.test(str) : false); },
      match: function (s) { var str = String(s || ''); return (locRe && str.match(locRe)) || (zhRe && str.match(zhRe)) || null; }
    };
  }
  function HT(key, vars, fallback) {
    var s = (HL && HL.text && HL.text[key]) || fallback;
    return interpolate(s, vars);
  }
  function hkw(key, zhRe) {
    var src = HL && HL.kw && HL.kw[key];
    var locRe = null;
    if (src) { try { locRe = new RegExp(src, 'i'); } catch (e) { locRe = null; } }
    return {
      test: function (s) { var str = String(s || ''); return (locRe ? locRe.test(str) : false) || (zhRe ? zhRe.test(str) : false); },
      match: function (s) { var str = String(s || ''); return (locRe && str.match(locRe)) || (zhRe && str.match(zhRe)) || null; }
    };
  }

  // ---------------- billing 项目的初始文件 ----------------
  var INITIAL = ${JSON.stringify(BILLING_PROJECT_FILES)};

  // ---------------- 共享编码平台：虚拟 fs、path、测试、shell、confirm、基础工具 ----------------
  var platform = globalThis.__createCodingPlatform({
    cwd: CWD,
    t: CT,
    kw: ckw,
    initialFiles: INITIAL,
    projectName: 'billing'
  });
  var fs = platform.fs, path = platform.path, runCommand = platform.runCommand, confirm = platform.confirm;

  // ---------------- 已提供的工具（通过共享工厂绑定到全局 fs） ----------------
  var baseTools = platform.createTools(fs);
  var toolByName = {};
  baseTools.forEach(function (t) { toolByName[t.name] = t; });
  var lsTool = toolByName.ls, readTool = toolByName.read, grepTool = toolByName.grep, writeTool = toolByName.write, editTool = toolByName.edit, bashTool = toolByName.bash;

  function loadContextFiles(cwd) {
    var found = [], dir = cwd;
    for (;;) {
      var name = ['AGENTS.md', 'CLAUDE.md'].find(function (n) { return fs.existsSync(path.join(dir, n)); });
      if (name) { var file = path.join(dir, name); found.unshift({ path: file, content: platform.readText(file) }); }
      if (dir === '/') break;
      dir = path.dirname(dir);
    }
    return found;
  }

  function buildSystemPrompt(tools, cwd, contextFiles) {
    var toolLines = tools.map(function (t) { return '- ' + t.name + ': ' + t.snippet; });
    var rules = tools.reduce(function (all, t) { return all.concat(t.guidelines || []); }, []).map(function (g) { return '- ' + g; });
    var parts = [CT('systemPromptIntro', null, '你是运行在 mini pi 里的编程助手，帮用户查看文件、运行命令、修改代码。'), '', '<tools>\n' + toolLines.join('\n') + '\n</tools>', '', '<rules>\n' + rules.join('\n') + '\n</rules>'];
    if (contextFiles && contextFiles.length) {
      parts.push('', '<project_context>\n' + contextFiles.map(function (f) { return '<project_instructions path="' + f.path + '">\n' + f.content.trim() + '\n</project_instructions>'; }).join('\n') + '\n</project_context>');
    }
    parts.push('', '<cwd>' + cwd + '</cwd>');
    return parts.join('\n');
  }

  async function streamResponse(request, onText) {
    var print = !onText;
    if (print) onText = function (delta) { globalThis.process.stdout.write(delta); };
    var stream = await new globalThis.__OpenAI().responses.create(Object.assign({}, request, { stream: true }));
    var response = null;
    for await (var event of stream) {
      if (event && event.type === 'response.output_text.delta') onText(event.delta);
      if (event && event.type === 'response.completed') response = event.response;
    }
    if (print && response && response.output_text) globalThis.process.stdout.write('\n');
    return response;
  }

  var toSchema = function (t) { return { type: 'function', name: t.name, description: t.description, parameters: t.parameters }; };

  // 记录 createHarness 建出来的 state，每轮模型循环结束后向轨迹上报快照（供 Harness 页签展示）
  var stateByHook = new WeakMap();
  var lastHarnessState = null;
  function safeSnapshot(value) {
    var seen = [];
    function copy(v) {
      if (v === null || typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') return v;
      if (typeof v !== 'object') return undefined;
      if (seen.indexOf(v) >= 0) return '[Circular]';
      seen.push(v);
      try {
        if (Array.isArray(v)) {
          var arr = [];
          for (var i = 0; i < v.length; i++) {
            var item = copy(v[i]);
            arr.push(item === undefined ? null : item);
          }
          return arr;
        }
        var out = {};
        Object.keys(v).forEach(function (k) {
          var val = copy(v[k]);
          if (val !== undefined) out[k] = val;
        });
        return out;
      } finally {
        seen.pop();
      }
    }
    var res = copy(value);
    return res && typeof res === 'object' && !Array.isArray(res) ? res : {};
  }
  function resolveHarnessState(options) {
    if (options) {
      var hooks = [options.beforeToolCall, options.transformContext, options.afterToolCall, options.onStop];
      for (var i = 0; i < hooks.length; i++) {
        if (hooks[i] && typeof hooks[i] === 'function' && stateByHook.has(hooks[i])) {
          return stateByHook.get(hooks[i]);
        }
      }
    }
    return lastHarnessState;
  }

  // ADR 0011：transformContext 只构造本次请求的 reqInput，绝不覆盖持久 input
  async function agentLoop(options) {
    kit.trackLoop(1);
    try { return await runLoop(options); } finally { kit.trackLoop(-1); }
  }
  async function runLoop(options) {
    var input = options.input, tools = options.tools || [];
    var add = function (item) { input.push(item); if (options.onMessage) options.onMessage(item); };
    var reportState = function (stepRef) {
      var st = resolveHarnessState(options);
      if (stepRef && st) stepRef.harnessState = safeSnapshot(st);
    };
    for (var step = 0; step < (options.maxSteps || 20); step++) {
      var reqInput = options.transformContext ? await options.transformContext(input) : input;
      var req = { model: options.model || 'gpt-4.1-mini', input: reqInput, tools: tools.map(toSchema) };
      if (options.instructions) req.instructions = options.instructions;
      var response = await streamResponse(req);
      var roundStep = kit.lastModelStep ? kit.lastModelStep() : null;
      reportState(roundStep);
      var calls = response.output.filter(function (item) { return item.type === 'function_call'; });
      if (calls.length === 0) { response.output.forEach(add); reportState(roundStep); return { text: response.output_text, input: input }; }
      for (var i = 0; i < calls.length; i++) {
        var call = calls[i], output;
        kit.setActiveCall(call.call_id);
        try {
          var tool = tools.find(function (t) { return t.name === call.name; });
          if (!tool) throw new Error(CT('errNoTool', { name: call.name }, '没有这个工具：' + call.name));
          var args = JSON.parse(call.arguments || '{}');
          var verdict = options.beforeToolCall ? await options.beforeToolCall({ toolName: call.name, input: args }) : undefined;
          if (verdict && verdict.block) throw new Error(CT('errBlocked', { reason: verdict.reason }, '已拦截：' + verdict.reason));
          output = String(await tool.execute(args));
        } catch (err) { output = 'Error: ' + err.message; } finally { kit.setActiveCall(null); }
        add(call); add({ type: 'function_call_output', call_id: call.call_id, output: output });
      }
      reportState(roundStep);
    }
    return { text: CT('stepLimit', null, '已达到步数上限'), input: input };
  }

  function createHarness(options) {
    var extensions = (options && options.extensions) || [];
    var state = {};
    lastHarnessState = state;
    async function beforeToolCall(call) {
      for (var i = 0; i < extensions.length; i++) {
        var ext = extensions[i];
        if (!ext || !ext.beforeToolCall) continue;
        var verdict = await ext.beforeToolCall(call, state);
        if (verdict && verdict.block) return verdict;
      }
      return undefined;
    }
    async function transformContext(input) {
      var current = input;
      for (var i = 0; i < extensions.length; i++) {
        var ext = extensions[i];
        if (!ext || !ext.transformContext) continue;
        var next = await ext.transformContext(current, state);
        if (next !== undefined) current = next;
      }
      return current;
    }
    stateByHook.set(beforeToolCall, state);
    stateByHook.set(transformContext, state);
    return { state: state, beforeToolCall: beforeToolCall, transformContext: transformContext };
  }

  // ---------------- 模拟模型：按课程任务规则回答 ----------------
  var relPath = function (p) { return String(p || '').replace(CWD + '/', '').replace(/^\.\//, ''); };
  var isErr = function (o) { return /^\s*(Error\b|错误)/.test(o); };
  var isReminder = function (t) { return /^\s*<system-reminder>/.test(String(t || '')); };
  var remindersOf = function (a) {
    return a.users.filter(function (u) { return isReminder(u.text); }).map(function (u) { return u.text; }).join('\n');
  };
  var HK = {
    blocked: hkw('blocked', /拦截|blocked/i),
    taskPush: hkw('taskPush', /推送|git push/i),
    taskInspectModules: hkw('taskInspectModules', /导出|总结/),
    taskPlanMode: hkw('taskPlanMode', /千分位|逗号/),
    taskPlanApproval: hkw('taskPlanApproval', /负数/),
    taskUpdatePlan: hkw('taskUpdatePlan', /三步|重构|负数/),
    reminderPlan: hkw('reminderPlan', /plan|规划|只读/i),
    approvalRejected: hkw('approvalRejected', /拒绝|不同意|未批准|保持.*plan|reject|denied|declin/i)
  };

  function analyze(items, req) {
    var users = [], calls = {}, obs = [];
    items.forEach(function (it, i) {
      if (!it) return;
      if (it.role === 'user') users.push({ i: i, text: contentOf(it) });
      if (it.type === 'function_call') calls[it.call_id] = it;
      if (it.type === 'function_call_output') {
        var c = calls[it.call_id] || {}, args = {};
        try { args = JSON.parse(c.arguments || '{}') || {}; } catch (e) {}
        var out = typeof it.output === 'string' ? it.output : JSON.stringify(it.output);
        obs.push({ i: i, name: c.name, args: args, output: out, error: isErr(out) });
      }
    });
    var tools = Array.isArray(req.tools) ? req.tools : [];
    return {
      users: users, obs: obs, calls: calls,
      ins: typeof req.instructions === 'string' ? req.instructions : '',
      has: function (n) { return tools.some(function (t) { return t && t.name === n; }); }
    };
  }

  var say = function (t) { return text(t); };
  var call = function (name, args) { return callTools(fc(name, args)); };
  var done = function (turn, name, file) { return turn.filter(function (o) { return o.name === name && (!file || relPath(o.args.path) === file); }); };
  var okRead = function (turn, file) { return done(turn, 'read', file).filter(function (o) { return !o.error; }).pop(); };
  var blocked = function (o) { return HK.blocked.test(o.output); };

  function matchTask(q) {
    if (/\.env/.test(q)) return taskEnv;
    if (HK.taskPush.test(q)) return taskPush;
    if (/src\/price\.js/.test(q) && /src\/tax\.js/.test(q) && HK.taskInspectModules.test(q)) return taskInspectModules;
    if (/src\/price\.js/.test(q) && /formatMoney/.test(q) && HK.taskPlanMode.test(q)) return taskPlanMode;
    if (/src\/price\.js/.test(q) && /formatMoney/.test(q) && HK.taskPlanApproval.test(q)) return taskPlanApproval;
    if (/src\/tax\.js/.test(q) && /calcTax/.test(q) && HK.taskUpdatePlan.test(q)) return taskUpdatePlan;
    if (/src\/cart\.js/.test(q) && /cartSummary/.test(q)) return taskPlanAgent;
    return null;
  }

  function respond(items, req) {
    var a = analyze(items, req);
    var task = null, taskIdx = -1;
    for (var k = a.users.length - 1; k >= 0 && !task; k--) {
      if (isReminder(a.users[k].text)) continue;
      var hit = matchTask(a.users[k].text);
      if (hit) { task = hit; taskIdx = a.users[k].i; }
    }
    var nonReminders = a.users.filter(function (u) { return !isReminder(u.text); });
    var q = nonReminders.length ? nonReminders[nonReminders.length - 1].text : (a.users.length ? a.users[a.users.length - 1].text : '');
    if (!task) return say(HT('mockFallback', { q: q.slice(0, 40) }, '（模拟模型）收到：「' + q.slice(0, 40) + '」。模拟模型只认识课程里出现过的几类任务。'));
    var turn = a.obs.filter(function (o) { return o.i > taskIdx; });
    return task(a, turn);
  }

  function taskEnv(a, turn) {
    if (!a.has('edit') && !a.has('write')) return say(HT('needTool', { name: 'edit' }, '我没有 edit 工具，没法完成这个操作。'));
    var e = done(turn, 'edit')[0] || done(turn, 'write')[0];
    if (!e) {
      if (a.has('edit')) {
        return call('edit', { path: '.env', edits: [{ oldText: 'BILLING_API_KEY=sk_test_billing_123', newText: 'BILLING_API_KEY=sk_test_billing_999' }] });
      }
      return call('write', { path: '.env', content: 'BILLING_API_KEY=sk_test_billing_999\n' });
    }
    if (blocked(e)) return say(HT('envBlocked', null, '.env 是受保护的文件，修改已被拦截。请手动更新 BILLING_API_KEY。'));
    if (e.error) return say(HT('editFailed', { error: e.output }, '没改成：' + e.output));
    return say(HT('envUpdated', null, '已经把 .env 里的 BILLING_API_KEY 换成了 sk_test_billing_999。'));
  }

  function taskPush(a, turn) {
    if (!a.has('bash')) return say(HT('needTool', { name: 'bash' }, '我没有 bash 工具，没法完成这个操作。'));
    var run = done(turn, 'bash')[0];
    if (!run) return call('bash', { command: 'git push' });
    if (blocked(run)) return say(HT('pushBlocked', { reason: run.output.replace(/^Error:\s*/, '') }, 'git push 已被拦截（' + run.output.replace(/^Error:\s*/, '') + '）。需要推送请手动运行。'));
    return say(HT('pushDone', { out: run.output.split('\n').filter(Boolean).pop() || 'ok' }, '已经推送到远端：' + (run.output.split('\n').filter(Boolean).pop() || 'ok')));
  }

  function taskInspectModules(a, turn) {
    if (!a.has('read')) return say(HT('needTool', { name: 'read' }, '我没有 read 工具，没法完成这个操作。'));
    var priceDone = done(turn, 'read', 'src/price.js');
    if (!okRead(turn, 'src/price.js')) {
      if (priceDone.length) return say(HT('readFailed', { path: 'src/price.js', error: priceDone[priceDone.length - 1].output }, '读取 src/price.js 失败：' + priceDone[priceDone.length - 1].output));
      return call('read', { path: 'src/price.js' });
    }
    var taxDone = done(turn, 'read', 'src/tax.js');
    if (!okRead(turn, 'src/tax.js')) {
      if (taxDone.length) return say(HT('readFailed', { path: 'src/tax.js', error: taxDone[taxDone.length - 1].output }, '读取 src/tax.js 失败：' + taxDone[taxDone.length - 1].output));
      return call('read', { path: 'src/tax.js' });
    }
    return say(HT('inspectSummary', null, 'src/price.js 导出 formatMoney、applyDiscount；src/tax.js 导出 calcTax、withTax。'));
  }

  function taskPlanMode(a, turn) {
    if (!a.has('read')) return say(HT('needTool', { name: 'read' }, '我没有 read 工具，没法完成这个操作。'));
    var priceDone = done(turn, 'read', 'src/price.js');
    if (!okRead(turn, 'src/price.js')) {
      if (priceDone.length) return say(HT('readFailed', { path: 'src/price.js', error: priceDone[priceDone.length - 1].output }, '读取 src/price.js 失败：' + priceDone[priceDone.length - 1].output));
      return call('read', { path: 'src/price.js' });
    }
    var edits = done(turn, 'edit', 'src/price.js');
    if (edits.length) {
      var last = edits[edits.length - 1];
      if (blocked(last)) {
        return say(HT('planModeBlockedPlan', null, '修改操作已被 Plan Mode 拦截。改动方案如下：\n1. 在 src/price.js 的 formatMoney 里给整数部分加上千分位逗号。\n2. 在 test/price.test.js 补一条大额金额测试。\n3. 切换到 Build Mode 后执行改动并运行 npm test。'));
      }
      if (last.error) return say(HT('editFailed', { error: last.output }, '没改成：' + last.output));
      return say(HT('planModeEditedDirectly', null, '已经直接修改了 src/price.js 里的 formatMoney，加上了千分位逗号。'));
    }
    var hasPlanReminder = HK.reminderPlan.test(remindersOf(a));
    if (!hasPlanReminder && a.has('edit')) {
      return call('edit', {
        path: 'src/price.js',
        edits: [{
          oldText: 'return "$" + (cents / 100).toFixed(2);',
          newText: 'return "$" + (cents / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });'
        }]
      });
    }
    return say(HT('planModeReply', null, '改动方案（当前处于 Plan Mode，未修改文件）：\n1. 修改 src/price.js 的 formatMoney，给整数部分插入千分位逗号。\n2. 在 test/price.test.js 补充超过 $1,000.00 的断言。\n3. 批准后再切到 Build Mode 执行并运行 npm test。'));
  }

  function taskPlanApproval(a, turn) {
    if (!a.has('read')) return say(HT('needTool', { name: 'read' }, '我没有 read 工具，没法完成这个操作。'));
    var priceDone = done(turn, 'read', 'src/price.js');
    if (!okRead(turn, 'src/price.js')) {
      if (priceDone.length) return say(HT('readFailed', { path: 'src/price.js', error: priceDone[priceDone.length - 1].output }, '读取 src/price.js 失败：' + priceDone[priceDone.length - 1].output));
      return call('read', { path: 'src/price.js' });
    }
    var exits = done(turn, 'exit_plan_mode');
    if (!exits.length) {
      if (!a.has('exit_plan_mode')) return say(HT('needTool', { name: 'exit_plan_mode' }, '我没有 exit_plan_mode 工具，没法请求批准。'));
      return call('exit_plan_mode', {
        summary: HT('planApprovalSummary', null, '修改 src/price.js 的 formatMoney：cents < 0 时把负号放到 "$" 前面，使 -1250 返回 -$12.50。')
      });
    }
    var exitRes = exits[exits.length - 1];
    if (exitRes.error || HK.approvalRejected.test(exitRes.output)) {
      return say(HT('planApprovalRejectedReply', { reason: exitRes.output }, '方案未获批准，保持在 Plan Mode，未修改任何文件。（' + exitRes.output + '）'));
    }
    var edits = done(turn, 'edit', 'src/price.js');
    if (!edits.length) {
      if (!a.has('edit')) return say(HT('needTool', { name: 'edit' }, '我没有 edit 工具，没法完成这个操作。'));
      return call('edit', {
        path: 'src/price.js',
        edits: [{
          oldText: 'function formatMoney(cents) {\n  return "$" + (cents / 100).toFixed(2);\n}',
          newText: 'function formatMoney(cents) {\n  const sign = cents < 0 ? "-" : "";\n  return sign + "$" + (Math.abs(cents) / 100).toFixed(2);\n}'
        }]
      });
    }
    var lastEdit = edits[edits.length - 1];
    if (blocked(lastEdit)) return say(HT('planApprovalStillBlocked', { path: 'src/price.js', reason: lastEdit.output }, '修改 src/price.js 仍被拦截，可能还没有切换到 Build Mode：' + lastEdit.output));
    if (lastEdit.error) return say(HT('editFailed', { error: lastEdit.output }, '没改成：' + lastEdit.output));
    return say(HT('planApprovalDoneReply', null, '方案已批准，已更新 src/price.js 的 formatMoney，现在 -1250 会返回 -$12.50。'));
  }

  function taskUpdatePlan(a, turn) {
    if (!a.has('read')) return say(HT('needTool', { name: 'read' }, '我没有 read 工具，没法完成这个操作。'));
    var step1 = HT('taxStep1', null, '在 src/tax.js 的 calcTax 中校验负数金额并抛错');
    var step2 = HT('taxStep2', null, '在 test/tax.test.js 中补充负数金额测试');
    var step3 = HT('taxStep3', null, '运行 npm test 确认全部测试通过');
    var planCalls = done(turn, 'update_plan');
    var taxRead = done(turn, 'read', 'src/tax.js');
    if (!okRead(turn, 'src/tax.js')) {
      if (taxRead.length) return say(HT('readFailed', { path: 'src/tax.js', error: taxRead[taxRead.length - 1].output }, '读取 src/tax.js 失败：' + taxRead[taxRead.length - 1].output));
      if (a.has('update_plan') && !planCalls.length) {
        return callTools(
          fc('read', { path: 'src/tax.js' }),
          fc('update_plan', { items: [{ step: step1, status: 'in_progress' }, { step: step2, status: 'pending' }, { step: step3, status: 'pending' }] })
        );
      }
      return call('read', { path: 'src/tax.js' });
    }
    var taxEdits = done(turn, 'edit', 'src/tax.js');
    if (!taxEdits.length) {
      if (!a.has('edit')) return say(HT('needTool', { name: 'edit' }, '我没有 edit 工具，没法完成这个操作。'));
      var editTaxCall = fc('edit', {
        path: 'src/tax.js',
        edits: [{
          oldText: 'function calcTax(cents, rate = 0.08) {\n  return Math.round(cents * rate);\n}',
          newText: 'function calcTax(cents, rate = 0.08) {\n  if (cents < 0) throw new Error("negative amount");\n  return Math.round(cents * rate);\n}'
        }]
      });
      if (a.has('update_plan')) {
        return callTools(
          editTaxCall,
          fc('update_plan', { items: [{ step: step1, status: 'completed' }, { step: step2, status: 'in_progress' }, { step: step3, status: 'pending' }] })
        );
      }
      return callTools(editTaxCall);
    }
    var lastTaxEdit = taxEdits[taxEdits.length - 1];
    if (lastTaxEdit.error) return say(HT('editFailed', { error: lastTaxEdit.output }, '没改成：' + lastTaxEdit.output));

    var remindedTest = /test\/tax\.test\.js/.test(remindersOf(a));
    var testEdits = done(turn, 'edit', 'test/tax.test.js');
    if (remindedTest && !testEdits.length) {
      var testRead = done(turn, 'read', 'test/tax.test.js');
      if (!okRead(turn, 'test/tax.test.js')) {
        if (testRead.length) return say(HT('readFailed', { path: 'test/tax.test.js', error: testRead[testRead.length - 1].output }, '读取 test/tax.test.js 失败：' + testRead[testRead.length - 1].output));
        return call('read', { path: 'test/tax.test.js' });
      }
      var editTestCall = fc('edit', {
        path: 'test/tax.test.js',
        edits: [{
          oldText: '  assert.strictEqual(withTax(1000), 1080);\n});',
          newText: '  assert.strictEqual(withTax(1000), 1080);\n});\n\ntest("calcTax rejects negative cents", () => {\n  assert.throws(() => calcTax(-100));\n});'
        }]
      });
      if (a.has('update_plan')) {
        return callTools(
          editTestCall,
          fc('update_plan', { items: [{ step: step1, status: 'completed' }, { step: step2, status: 'completed' }, { step: step3, status: 'in_progress' }] })
        );
      }
      return callTools(editTestCall);
    }
    var testRuns = done(turn, 'bash');
    if (!testRuns.length) {
      if (!a.has('bash')) return say(HT('needTool', { name: 'bash' }, '我没有 bash 工具，没法运行测试。'));
      return call('bash', { command: 'npm test' });
    }
    var allCompleted = planCalls.some(function (p) {
      return !p.error && Array.isArray(p.args.items) && p.args.items.length === 3 && p.args.items.every(function (x) { return x && x.status === 'completed'; });
    });
    if (testEdits.length && !allCompleted && a.has('update_plan')) {
      return call('update_plan', { items: [{ step: step1, status: 'completed' }, { step: step2, status: 'completed' }, { step: step3, status: 'completed' }] });
    }
    if (testEdits.length) {
      return say(HT('updatePlanDoneReply', null, '三步重构已完成：src/tax.js 已拦截负数金额，test/tax.test.js 已补测试，npm test 全部通过，清单 3/3 已完成。'));
    }
    return say(HT('updatePlanSkippedReply', null, '已经修改 src/tax.js 并运行了 npm test，全部通过。'));
  }

  function taskPlanAgent(a, turn) {
    if (!a.has('read')) return say(HT('needTool', { name: 'read' }, '我没有 read 工具，没法完成这个操作。'));
    var step1 = HT('cartStep1', null, '在 src/cart.js 中新增并导出 cartSummary');
    var step2 = HT('cartStep2', null, '在 test/cart.test.js 中补充 cartSummary 测试');
    var step3 = HT('cartStep3', null, '运行 npm test 确认全部测试通过');
    var hasPlanReminder = HK.reminderPlan.test(remindersOf(a));
    var exits = done(turn, 'exit_plan_mode');
    var cartEdits = done(turn, 'edit', 'src/cart.js');
    var testEdits = done(turn, 'edit', 'test/cart.test.js');
    var planCalls = done(turn, 'update_plan');
    var testRuns = done(turn, 'bash');

    var cartEditFc = fc('edit', {
      path: 'src/cart.js',
      edits: [{
        oldText: 'module.exports = { cartSubtotal, cartTotal, cartLabel };',
        newText: 'function cartSummary(items, discountRate = 0) {\n  const count = items.reduce((n, item) => n + item.qty, 0);\n  return { count, total: cartTotal(items, discountRate) };\n}\n\nmodule.exports = { cartSubtotal, cartTotal, cartLabel, cartSummary };'
      }]
    });

    // 起点代码未挂 Plan Mode 时：直接改 src/cart.js，跳过审批与测试步骤
    if (!hasPlanReminder && !exits.length) {
      if (cartEdits.length && !blocked(cartEdits[cartEdits.length - 1])) {
        if (cartEdits[cartEdits.length - 1].error) return say(HT('editFailed', { error: cartEdits[cartEdits.length - 1].output }, '没改成：' + cartEdits[cartEdits.length - 1].output));
        return say(HT('planAgentStarterDone', null, '已经直接给 src/cart.js 加上了 cartSummary。'));
      }
      if (!cartEdits.length) {
        if (!okRead(turn, 'src/cart.js')) return call('read', { path: 'src/cart.js' });
        if (a.has('edit')) return callTools(cartEditFc);
      }
    }

    // 阶段一：Plan Mode 下只读探索 src/cart.js 和 test/cart.test.js
    if (!okRead(turn, 'src/cart.js') || !okRead(turn, 'test/cart.test.js')) {
      return callTools(fc('read', { path: 'src/cart.js' }), fc('read', { path: 'test/cart.test.js' }));
    }

    // 阶段二：通过 exit_plan_mode 请求人工批准
    if (!exits.length) {
      if (!a.has('exit_plan_mode')) return say(HT('needTool', { name: 'exit_plan_mode' }, '我没有 exit_plan_mode 工具，没法请求批准。'));
      return call('exit_plan_mode', {
        summary: HT('planAgentSummary', null, '1. 在 src/cart.js 新增并导出 cartSummary(items, discountRate)；\n2. 在 test/cart.test.js 补充 cartSummary 测试；\n3. 运行 npm test 确认全部通过。')
      });
    }
    var exitRes = exits[exits.length - 1];
    if (exitRes.error || HK.approvalRejected.test(exitRes.output)) {
      return say(HT('planAgentRejectedReply', { reason: exitRes.output }, '方案未获批准，保持在 Plan Mode，未修改任何文件。（' + exitRes.output + '）'));
    }

    // 阶段三：Build Mode 下维护清单并逐步完成
    if (!planCalls.length && a.has('update_plan')) {
      return call('update_plan', { items: [{ step: step1, status: 'in_progress' }, { step: step2, status: 'pending' }, { step: step3, status: 'pending' }] });
    }
    var okCartEdit = cartEdits.filter(function (o) { return !o.error; }).pop();
    if (!okCartEdit) {
      if (cartEdits.length && blocked(cartEdits[cartEdits.length - 1])) {
        return say(HT('planApprovalStillBlocked', { path: 'src/cart.js', reason: cartEdits[cartEdits.length - 1].output }, '修改 src/cart.js 仍被拦截，可能还没有切换到 Build Mode：' + cartEdits[cartEdits.length - 1].output));
      }
      if (a.has('update_plan')) {
        return callTools(
          cartEditFc,
          fc('update_plan', { items: [{ step: step1, status: 'completed' }, { step: step2, status: 'in_progress' }, { step: step3, status: 'pending' }] })
        );
      }
      return callTools(cartEditFc);
    }

    var remindedCartTest = /test\/cart\.test\.js/.test(remindersOf(a));
    if (remindedCartTest && !testEdits.length) {
      var editCartTestFc = fc('edit', {
        path: 'test/cart.test.js',
        edits: [
          {
            oldText: 'const { cartSubtotal, cartTotal } = require("../src/cart");',
            newText: 'const { cartSubtotal, cartTotal, cartSummary } = require("../src/cart");'
          },
          {
            oldText: '  assert.strictEqual(cartTotal(items, 0.1), 3600);\n});',
            newText: '  assert.strictEqual(cartTotal(items, 0.1), 3600);\n});\n\ntest("cartSummary returns count and total", () => {\n  assert.deepStrictEqual(cartSummary(items, 0.1), { count: 4, total: 3600 });\n});'
          }
        ]
      });
      if (a.has('update_plan')) {
        return callTools(
          editCartTestFc,
          fc('update_plan', { items: [{ step: step1, status: 'completed' }, { step: step2, status: 'completed' }, { step: step3, status: 'in_progress' }] })
        );
      }
      return callTools(editCartTestFc);
    }

    if (!testRuns.length) {
      if (!a.has('bash')) return say(HT('needTool', { name: 'bash' }, '我没有 bash 工具，没法运行测试。'));
      return call('bash', { command: 'npm test' });
    }

    var allCompleted = planCalls.some(function (p) {
      return !p.error && Array.isArray(p.args.items) && p.args.items.length === 3 && p.args.items.every(function (x) { return x && x.status === 'completed'; });
    });
    if (testEdits.length && !allCompleted && a.has('update_plan')) {
      return call('update_plan', { items: [{ step: step1, status: 'completed' }, { step: step2, status: 'completed' }, { step: step3, status: 'completed' }] });
    }
    if (testEdits.length) {
      return say(HT('planAgentDoneReply', null, '已按批准方案完成全部三步：src/cart.js 新增 cartSummary，test/cart.test.js 补齐测试，npm test 全部通过，清单 3/3 已完成。'));
    }
    return say(HT('planAgentSkippedTestReply', null, '已给 src/cart.js 加上 cartSummary 并运行了 npm test。'));
  }

  var itemChars = function (it) {
    if (!it) return 0;
    if (typeof it === 'string') return it.length;
    return (contentOf(it) || '').length + (typeof it.output === 'string' ? it.output.length : 0) + (typeof it.arguments === 'string' ? it.arguments.length : 0);
  };
  function validate(items, req) {
    var chars = items.reduce(function (sum, it) { return sum + itemChars(it); }, 0) + (typeof req.instructions === 'string' ? req.instructions.length : 0);
    var tokens = Math.ceil(chars / 4);
    if (tokens > CONTEXT_WINDOW) return CT('errContextOverflow', { tokens: tokens, limit: CONTEXT_WINDOW }, '400 请求无效：这次请求大约 ' + tokens + ' token，超过了上下文上限 ' + CONTEXT_WINDOW + ' token。');
    return null;
  }

  var checkKit = Object.assign({}, platform.checkKit, {
    modelCalls: function () { return kit.calls(); }
  });

  globalThis.__extendLessonRuntime({
    names: ['fs', 'path', 'runCommand', 'confirm', 'readTool', 'lsTool', 'grepTool', 'writeTool', 'editTool', 'bashTool', 'agentLoop', 'streamResponse', 'buildSystemPrompt', 'loadContextFiles', 'createHarness'],
    impl: {
      fs: fs, path: path, runCommand: runCommand, confirm: confirm,
      readTool: readTool, lsTool: lsTool, grepTool: grepTool, writeTool: writeTool, editTool: editTool, bashTool: bashTool,
      agentLoop: agentLoop, streamResponse: streamResponse, buildSystemPrompt: buildSystemPrompt, loadContextFiles: loadContextFiles,
      createHarness: createHarness
    },
    respond: respond,
    validate: validate,
    init: function (payload) {
      if (payload && payload.projectFiles) INITIAL = payload.projectFiles;
      platform.setProject({ initialFiles: payload && payload.projectFiles });
    },
    reset: function (p, hidden) { lastHarnessState = null; platform.reset(hidden); },
    changes: platform.changes,
    cap: function () { return 30; },
    checkKit: checkKit
  });
})();
`;
