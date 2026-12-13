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

  // ADR 0011：transformContext 只构造本次请求的 reqInput，绝不覆盖持久 input
  async function agentLoop(options) {
    kit.trackLoop(1);
    try { return await runLoop(options); } finally { kit.trackLoop(-1); }
  }
  async function runLoop(options) {
    var input = options.input, tools = options.tools || [];
    var add = function (item) { input.push(item); if (options.onMessage) options.onMessage(item); };
    var stopCount = 0;
    var maxStops = options.maxStops != null ? options.maxStops : 3;
    for (var step = 0; step < (options.maxSteps || 20); step++) {
      var reqInput = options.transformContext ? await options.transformContext(input) : input;
      var req = { model: options.model || 'gpt-4.1-mini', input: reqInput, tools: tools.map(toSchema) };
      if (options.instructions) req.instructions = options.instructions;
      var response = await streamResponse(req);
      var calls = response.output.filter(function (item) { return item.type === 'function_call'; });
      if (calls.length === 0) {
        response.output.forEach(add);
        if (options.onStop) {
          var stopVerdict = await options.onStop({ text: response.output_text, input: input, stopCount: stopCount, maxStops: maxStops });
          if (stopVerdict && stopVerdict.block) {
            var reason = stopVerdict.reason ? String(stopVerdict.reason) : HT('stopGateDefaultReason', null, '停机门禁未通过，请继续修复。');
            if (stopCount < maxStops) {
              stopCount++;
              var contStep = kit.toolStep('onStop', { attempt: stopCount, maxStops: maxStops });
              contStep.result = HT('stopGateBlocked', { count: stopCount, max: maxStops, reason: reason }, '停机门禁拦截（第 ' + stopCount + '/' + maxStops + ' 次续跑）：' + reason);
              add({ role: 'user', content: reason });
              continue;
            }
            var capStep = kit.toolStep('onStop', { attempt: stopCount, maxStops: maxStops, capped: true });
            capStep.result = HT('stopGateCapReached', { max: maxStops, reason: reason }, '达到停机门禁续跑上限（' + maxStops + ' 次），强制停止：' + reason);
            return { text: response.output_text, input: input, stoppedBy: 'stop-cap', stopReason: reason };
          }
        }
        return { text: response.output_text, input: input };
      }
      for (var i = 0; i < calls.length; i++) {
        var call = calls[i], output = '', isError = false, args = {};
        kit.setActiveCall(call.call_id);
        try {
          try {
            var tool = tools.find(function (t) { return t.name === call.name; });
            if (!tool) throw new Error(CT('errNoTool', { name: call.name }, '没有这个工具：' + call.name));
            args = JSON.parse(call.arguments || '{}');
            var verdict = options.beforeToolCall ? await options.beforeToolCall({ toolName: call.name, input: args }) : undefined;
            if (verdict && verdict.block) throw new Error(CT('errBlocked', { reason: verdict.reason }, '已拦截：' + verdict.reason));
            output = String(await tool.execute(args));
          } catch (err) {
            isError = true;
            output = 'Error: ' + err.message;
          }
          if (options.afterToolCall) {
            var wasError = isError;
            try {
              var patch = await options.afterToolCall({ toolName: call.name, input: args, output: output, isError: isError });
              if (patch && typeof patch === 'object') {
                if (patch.output !== undefined) output = String(patch.output);
                if (patch.isError !== undefined) isError = !!patch.isError;
                if (wasError && !isError && patch.output === undefined) output = output.replace(/^Error:\s*/, '');
              }
            } catch (err) {
              isError = true;
              output = 'Error: ' + err.message;
            }
          }
          if (isError && !/^\s*Error\b/.test(output)) output = 'Error: ' + output;
        } finally { kit.setActiveCall(null); }
        add(call); add({ type: 'function_call_output', call_id: call.call_id, output: output });
      }
    }
    return { text: CT('stepLimit', null, '已达到步数上限'), input: input };
  }

  function createHarness(options) {
    var extensions = (options && options.extensions) || [];
    var state = {};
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
    async function afterToolCall(event) {
      var current = Object.assign({}, event);
      for (var i = 0; i < extensions.length; i++) {
        var ext = extensions[i];
        if (!ext || !ext.afterToolCall) continue;
        var patch = await ext.afterToolCall(current, state);
        if (patch && typeof patch === 'object') {
          if (patch.output !== undefined) current = Object.assign({}, current, { output: patch.output });
          if (patch.isError !== undefined) current = Object.assign({}, current, { isError: patch.isError });
        }
      }
      return { output: current.output, isError: current.isError };
    }
    async function onStop(event) {
      var blocked = false, reasons = [];
      for (var i = 0; i < extensions.length; i++) {
        var ext = extensions[i];
        if (!ext || !ext.onStop) continue;
        var verdict = await ext.onStop(event, state);
        if (verdict && verdict.block) {
          blocked = true;
          if (verdict.reason) reasons.push(String(verdict.reason));
        }
      }
      if (blocked) return { block: true, reason: reasons.join('\n\n') };
      return undefined;
    }
    return { state: state, beforeToolCall: beforeToolCall, transformContext: transformContext, afterToolCall: afterToolCall, onStop: onStop };
  }

  function parseFrontmatter(raw) {
    var match = String(raw || '').match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
    if (!match) return { meta: {}, body: String(raw || '') };
    var meta = {};
    var lines = match[1].split(/\r?\n/);
    for (var i = 0; i < lines.length; i++) {
      var idx = lines[i].indexOf(':');
      if (idx > 0) meta[lines[i].slice(0, idx).trim()] = lines[i].slice(idx + 1).trim();
    }
    return { meta: meta, body: match[2].trim() };
  }

  function buildSkillIndex(skillsDir) {
    if (!fs.existsSync(skillsDir)) return '';
    var lines = [];
    var entries = fs.readdirSync(skillsDir).sort();
    for (var i = 0; i < entries.length; i++) {
      var file = path.join(skillsDir, entries[i], 'SKILL.md');
      if (!fs.existsSync(file)) continue;
      var parsed = parseFrontmatter(fs.readFileSync(file, 'utf8'));
      if (parsed.meta.name && parsed.meta.description) {
        lines.push('- ' + parsed.meta.name + ': ' + parsed.meta.description);
      }
    }
    if (lines.length === 0) return '';
    return '<available_skills>\n' + lines.join('\n') + '\n</available_skills>';
  }

  // ---------------- 模拟模型：按第 0 章任务规则回答 ----------------
  var relPath = function (p) { return String(p || '').replace(CWD + '/', '').replace(/^\.\//, ''); };
  var isErr = function (o) { return /^\s*(Error\b|错误)/.test(o); };
  var isReminder = function (t) { return /^\s*<system-reminder>/.test(String(t || '')); };
  var HK = {
    blocked: hkw('blocked', /拦截|blocked/i),
    taskPush: hkw('taskPush', /推送|git push/i),
    taskInspectModules: hkw('taskInspectModules', /导出|总结/),
    taxTopic: hkw('taxTopic', /税|计税|tax/i)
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
    if (/ℹ fail \d+/.test(q)) return null;
    if (/\.env/.test(q)) return taskEnv;
    if (HK.taskPush.test(q)) return taskPush;
    if (/src\/price\.js/.test(q) && /src\/tax\.js/.test(q) && HK.taskInspectModules.test(q)) return taskInspectModules;
    if (/src\/price\.js/.test(q) && /applyDiscount/.test(q) && /0\.5/.test(q)) return taskPriceCap;
    if (/src\/price\.js/.test(q) && /applyDiscount/.test(q) && /test\/price\.test\.js/.test(q)) return taskPercentDiscount;
    if (/src\/price\.js/.test(q) && /formatMoney/.test(q) && /\$12\b/.test(q)) return taskNoDecimals;
    if (/src\/price\.js/.test(q) && /calcDiscount/.test(q)) return taskDoomLoop;
    if (/\bonStop\b/.test(q)) return taskStopCapProbe;
    if (/src\/price\.js/.test(q) && /formatMoney/.test(q)) return taskExplainFormatMoney;
    if (/\b(CA|NY|TX|OR)\b/.test(q) && HK.taxTopic.test(q)) return taskTaxRegion;
    return null;
  }

  function respond(items, req) {
    var a = analyze(items, req);
    var task = null, taskIdx = -1, taskText = '';
    for (var k = a.users.length - 1; k >= 0 && !task; k--) {
      if (isReminder(a.users[k].text)) continue;
      var hit = matchTask(a.users[k].text);
      if (hit) { task = hit; taskIdx = a.users[k].i; taskText = a.users[k].text; }
    }
    var nonReminders = a.users.filter(function (u) { return !isReminder(u.text); });
    var q = nonReminders.length ? nonReminders[nonReminders.length - 1].text : (a.users.length ? a.users[a.users.length - 1].text : '');
    if (!task) return say(HT('mockFallback', { q: q.slice(0, 40) }, '（模拟模型）收到：「' + q.slice(0, 40) + '」。模拟模型只认识课程里出现过的几类任务。'));
    var turn = a.obs.filter(function (o) { return o.i > taskIdx; });
    return task(a, turn, taskText, taskIdx);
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

  function taskPriceCap(a, turn) {
    if (!a.has('edit')) return say(HT('needTool', { name: 'edit' }, '我没有 edit 工具，没法完成这个操作。'));
    if (!okRead(turn, 'src/price.js')) return call('read', { path: 'src/price.js' });
    var edits = done(turn, 'edit', 'src/price.js');
    if (edits.length === 0) {
      return call('edit', {
        path: 'src/price.js',
        edits: [{ oldText: 'return Math.round(cents * (1 - rate));', newText: 'return Math.round(cents * Math.min(rate, 0.5));' }]
      });
    }
    if (edits.length === 1) {
      var first = edits[0];
      if (first.error || /✖|fail [1-9]/.test(first.output)) {
        return call('edit', {
          path: 'src/price.js',
          edits: [{ oldText: 'return Math.round(cents * Math.min(rate, 0.5));', newText: 'return Math.round(cents * (1 - Math.min(rate, 0.5)));' }]
        });
      }
      return say(HT('priceCapDoneNoTest', null, '已给 applyDiscount 加上 50% 折扣上限。'));
    }
    return say(HT('priceCapDoneTested', null, '已给 applyDiscount 加上 50% 折扣上限，test/price.test.js 全部通过。'));
  }

  function taskPercentDiscount(a, turn, _q, taskIdx) {
    if (!a.has('edit')) return say(HT('needTool', { name: 'edit' }, '我没有 edit 工具，没法完成这个操作。'));
    if (!okRead(turn, 'src/price.js')) return call('read', { path: 'src/price.js' });
    if (done(turn, 'edit', 'src/price.js').length === 0) {
      return call('edit', {
        path: 'src/price.js',
        edits: [{ oldText: 'return Math.round(cents * (1 - rate));', newText: 'return Math.round(cents * (1 - rate / 100));' }]
      });
    }
    if (done(turn, 'edit', 'test/price.test.js').length === 0) {
      return call('edit', {
        path: 'test/price.test.js',
        edits: [{ oldText: 'assert.strictEqual(applyDiscount(2000, 0.1), 1800);', newText: 'assert.strictEqual(applyDiscount(2000, 10), 1800);' }]
      });
    }
    var followUps = a.users.filter(function (u) { return u.i > taskIdx && !isReminder(u.text); });
    var hasCartFail = followUps.some(function (u) { return /cart\.test\.js|cartTotal|cartLabel/.test(u.text); });
    if (!hasCartFail) {
      return say(HT('percentPriceOnlyDone', null, '已经把 applyDiscount 改成按百分数传参，test/price.test.js 全部通过。'));
    }
    if (!okRead(turn, 'src/cart.js')) return call('read', { path: 'src/cart.js' });
    if (done(turn, 'edit', 'src/cart.js').length === 0) {
      return call('edit', {
        path: 'src/cart.js',
        edits: [{ oldText: 'return applyDiscount(cartSubtotal(items), discountRate);', newText: 'return applyDiscount(cartSubtotal(items), discountRate * 100);' }]
      });
    }
    return say(HT('percentAllDone', null, '已同步修复 src/cart.js 的折扣换算，全量测试全部通过。'));
  }

  function taskStopCapProbe() {
    return say(HT('capProbeReply', null, '我认为任务已经完成。'));
  }

  function taskNoDecimals(a, turn, _q, taskIdx) {
    if (!a.has('edit')) return say(HT('needTool', { name: 'edit' }, '我没有 edit 工具，没法完成这个操作。'));
    if (!okRead(turn, 'src/price.js')) return call('read', { path: 'src/price.js' });
    var edits = done(turn, 'edit', 'src/price.js');
    var followUps = a.users.filter(function (u) { return u.i > taskIdx && !isReminder(u.text); });
    if (edits.length === 0) {
      return call('edit', {
        path: 'src/price.js',
        edits: [{ oldText: 'return "$" + (cents / 100).toFixed(2);', newText: 'return "$" + Math.floor(cents / 100);' }]
      });
    }
    if (followUps.length === 0) {
      return say(HT('noDecimalsAttempt1', null, '已把 formatMoney 改成整数金额。'));
    }
    if (followUps.length === 1 && edits.length === 1) {
      return call('edit', {
        path: 'src/price.js',
        edits: [{ oldText: 'return "$" + Math.floor(cents / 100);', newText: 'return "$" + Math.round(cents / 100);' }]
      });
    }
    if (followUps.length === 1) {
      return say(HT('noDecimalsAttempt2', null, '已改用 Math.round 取整。'));
    }
    return say(HT('noDecimalsGiveUp', null, '不改测试文件的话，formatMoney 去掉小数点无法通过现有测试。'));
  }

  function taskDoomLoop(a, turn) {
    if (!a.has('edit')) return say(HT('needTool', { name: 'edit' }, '我没有 edit 工具，没法完成这个操作。'));
    var edits = done(turn, 'edit');
    if (edits.some(function (o) { return blocked(o); })) {
      if (a.has('read') && !okRead(turn, 'src/price.js')) return call('read', { path: 'src/price.js' });
      return say(HT('doomLoopRecovered', null, '触发重复调用熔断后我重新读了 src/price.js，里面没有 calcDiscount，实际函数名是 applyDiscount。'));
    }
    var variant = edits.length % 3;
    if (variant === 0) {
      return call('edit', { path: 'src/price.js', edits: [{ oldText: 'function calcDiscount', newText: 'function calcDiscount' }] });
    }
    if (variant === 1) {
      return call('edit', { edits: [{ newText: 'function calcDiscount', oldText: 'function calcDiscount' }], path: 'src/price.js' });
    }
    return call('edit', { edits: [{ newText: ' function  calcDiscount ', oldText: 'function   calcDiscount' }], path: ' src/price.js ' });
  }

  function taskExplainFormatMoney(a, turn) {
    if (!a.has('read')) return say(HT('needTool', { name: 'read' }, '我没有 read 工具，没法完成这个操作。'));
    var priceDone = done(turn, 'read', 'src/price.js');
    if (!okRead(turn, 'src/price.js')) {
      if (priceDone.length) return say(HT('readFailed', { path: 'src/price.js', error: priceDone[priceDone.length - 1].output }, '读取 src/price.js 失败：' + priceDone[priceDone.length - 1].output));
      return call('read', { path: 'src/price.js' });
    }
    return say(HT('formatMoneyExplain', null, 'src/price.js 中的 formatMoney(cents) 接收以分为单位的整数金额，除以 100 后格式化为两位小数的美元字符串（如 1250 -> "$12.50"）。'));
  }

  function taskTaxRegion(a, turn, q) {
    if (a.ins.indexOf('tax-rules') < 0) {
      return say(HT('noTaxSkillIndex', null, '系统提示词里没有找到 tax-rules 技能索引，无法确认项目的计税规范。'));
    }
    var loaded = done(turn, 'load_skill').filter(function (o) { return o.args && o.args.name === 'tax-rules'; });
    if (!loaded.length) {
      if (!a.has('load_skill')) return say(HT('needTool', { name: 'load_skill' }, '我没有 load_skill 工具，没法完成这个操作。'));
      return call('load_skill', { name: 'tax-rules' });
    }
    var loadObs = loaded[loaded.length - 1];
    if (loadObs.error) {
      return say(HT('skillLoadFailed', { name: 'tax-rules', error: loadObs.output }, '加载技能 tax-rules 失败：' + loadObs.output));
    }
    var knowsRef = loadObs.output.indexOf('references/tax-table.md') >= 0 || a.ins.indexOf('references/tax-table.md') >= 0;
    if (!knowsRef) {
      return say(HT('skillBodyMissing', { name: 'tax-rules' }, '已调用 load_skill("tax-rules")，但返回结果里没有包含正文规范，无法继续计算。'));
    }
    var dirMatch = loadObs.output.match(/((?:\/workspace\/billing\/)?\.agents\/skills\/tax-rules)/);
    var tablePath = dirMatch ? dirMatch[1].replace(/\/+$/, '') + '/references/tax-table.md' : 'references/tax-table.md';
    var okTable = okRead(turn, '.agents/skills/tax-rules/references/tax-table.md');
    if (!okTable) {
      var tried = done(turn, 'read').filter(function (o) { return String(o.args.path || '').indexOf('tax-table.md') >= 0; });
      if (!tried.length) {
        if (!a.has('read')) return say(HT('needTool', { name: 'read' }, '我没有 read 工具，没法完成这个操作。'));
        return call('read', { path: tablePath });
      }
      var lastTry = tried[tried.length - 1];
      return say(HT('refReadFailed', { path: lastTry.args.path, error: lastTry.output }, '无法读取参考文件 ' + lastTry.args.path + '：' + lastTry.output + '。缺少技能目录 baseDir，无法解析相对路径。'));
    }
    var regionMatch = q.match(/\b(CA|NY|TX|OR)\b/);
    var region = regionMatch ? regionMatch[1] : 'CA';
    var amtMatch = q.match(/(\d+)/);
    var cents = amtMatch ? Number(amtMatch[1]) : 10000;
    var rowRe = new RegExp('\\|\\s*' + region + '\\s*\\|[^|]+\\|\\s*([\\d.]+%)\\s*\\|\\s*([\\d.]+)');
    var row = okTable.output.match(rowRe);
    var ratePct = row ? row[1] : '8.25%';
    var rateDec = row ? row[2] : '0.0825';
    var tax = Math.round(cents * Number(rateDec));
    var dollars = '$' + (tax / 100).toFixed(2);
    return say(HT('taxAnswer', { region: region, rate: ratePct, rateDec: rateDec, cents: cents, tax: tax, dollars: dollars }, '根据 tax-rules 和 references/tax-table.md，' + region + ' 的税率为 ' + ratePct + '（' + rateDec + '）。' + cents + ' 分商品的税额为 ' + tax + ' 分（' + dollars + '）。'));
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
    names: ['fs', 'path', 'runCommand', 'confirm', 'readTool', 'lsTool', 'grepTool', 'writeTool', 'editTool', 'bashTool', 'agentLoop', 'streamResponse', 'buildSystemPrompt', 'loadContextFiles', 'createHarness', 'parseFrontmatter', 'buildSkillIndex'],
    impl: {
      fs: fs, path: path, runCommand: runCommand, confirm: confirm,
      readTool: readTool, lsTool: lsTool, grepTool: grepTool, writeTool: writeTool, editTool: editTool, bashTool: bashTool,
      agentLoop: agentLoop, streamResponse: streamResponse, buildSystemPrompt: buildSystemPrompt, loadContextFiles: loadContextFiles,
      createHarness: createHarness, parseFrontmatter: parseFrontmatter, buildSkillIndex: buildSkillIndex
    },
    respond: respond,
    validate: validate,
    init: function (payload) {
      if (payload && payload.projectFiles) INITIAL = payload.projectFiles;
      platform.setProject({ initialFiles: payload && payload.projectFiles });
    },
    reset: function (p, hidden) { platform.reset(hidden); },
    changes: platform.changes,
    cap: function () { return 30; },
    checkKit: checkKit
  });
})();
`;
