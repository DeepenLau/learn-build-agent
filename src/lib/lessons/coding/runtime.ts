/**
 * 《从零写一个 coding agent》在 QuickJS 沙箱里的运行时：复用 shared-coding-runtime 的
 * 虚拟文件系统、模拟 shell、测试运行器、confirm 与基础工具工厂，补上本课的模拟模型、插话队列与循环。
 *
 * 在 GUEST_RUNTIME 和 SHARED_CODING_RUNTIME 之后求值，通过 __extendLessonRuntime 接进同一套轨迹、计数和检查。
 * 以源码字符串注入沙箱，所以这里不能出现反引号和美元符加花括号。唯一的例外是开头注入 project.ts 里的项目文件。
 */
import { BUILD_LINES, PROJECT_FILES } from './project';

export const CODING_RUNTIME = String.raw`
(function () {
  var kit = globalThis.__lessonKit;
  var text = kit.text, fc = kit.fc, callTools = kit.callTools, contentOf = kit.contentOf;
  var CWD = '/workspace/shop';
  var CONTEXT_WINDOW = 1500;

  // ---------------- 多语言运行时词典辅助 ----------------
  var CL = (globalThis.__RUNTIME_LOCALE && globalThis.__RUNTIME_LOCALE.coding) || null;
  function CT(key, vars, fallback) {
    var s = (CL && CL.text && CL.text[key]) || fallback;
    if (!vars) return s;
    return s.replace(/\{(\w+)\}/g, function (m, k) { return vars[k] != null ? String(vars[k]) : m; });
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
  var listSep = CT('listSep', null, '、');
  var semiSep = CT('semiSep', null, '；');
  var commaSep = CT('commaSep', null, '，');

  // ---------------- 项目的初始文件 ----------------
  // 内容在 project.ts，和页面上的「项目」页签共用；非 zh-CN 时由 payload.buildLines / payload.projectFiles 传入
  var BUILD_LINES = ${JSON.stringify(BUILD_LINES)};
  var INITIAL = ${JSON.stringify(PROJECT_FILES)};

  // ---------------- 共享编码平台：虚拟 fs、path、测试、shell、confirm、基础工具 ----------------
  var platform = globalThis.__createCodingPlatform({
    cwd: CWD,
    t: CT,
    kw: ckw,
    initialFiles: INITIAL,
    buildLines: BUILD_LINES,
    serverSpecial: (CL && CL.project && CL.project.serverSpecial) || '今日特价：',
    serverStarted: (CL && CL.project && CL.project.serverStarted) || '服务已启动：http://localhost:'
  });
  var fs = platform.fs, path = platform.path, runCommand = platform.runCommand, confirm = platform.confirm, runProjectTests = platform.runProjectTests;

  // ---------------- 模拟用户：运行中插话 ----------------
  var steering = [];
  var modelCalls = function () { return kit.calls(); };
  function simulateTyping(message, afterModelCalls) { steering.push({ text: String(message), after: afterModelCalls || 1, shown: false }); }
  function showTyped(s) {
    if (s.shown) return;
    s.shown = true;
    kit.log('log', CT('steeringLog', { text: s.text }, '[插话] 模拟用户打字：「' + s.text + '」'));
  }
  function getSteeringMessages() {
    var due = steering.filter(function (s) { return modelCalls() >= s.after; });
    steering = steering.filter(function (s) { return modelCalls() < s.after; });
    due.forEach(showTyped);
    return due.map(function (s) { return s.text; });
  }
  function onModelCall(n) {
    steering.forEach(function (s) { if (n - 1 >= s.after) showTyped(s); });
  }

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

  async function agentLoop(options) {
    kit.trackLoop(1);
    try { return await runLoop(options); } finally { kit.trackLoop(-1); }
  }
  async function runLoop(options) {
    var input = options.input, tools = options.tools || [];
    var add = function (item) { input.push(item); if (options.onMessage) options.onMessage(item); };
    for (var step = 0; step < (options.maxSteps || 20); step++) {
      if (options.transformContext) input = await options.transformContext(input);
      var req = { model: options.model || 'gpt-4.1-mini', input: input, tools: tools.map(toSchema) };
      if (options.instructions) req.instructions = options.instructions;
      var response = await streamResponse(req);
      var calls = response.output.filter(function (item) { return item.type === 'function_call'; });
      if (calls.length === 0) { response.output.forEach(add); return { text: response.output_text, input: input }; }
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
      if (options.getSteeringMessages) options.getSteeringMessages().forEach(function (m) { add({ role: 'user', content: m }); });
    }
    return { text: CT('stepLimit', null, '已达到步数上限'), input: input };
  }

  function loadLongSession() {
    var items = [], n = 0;
    var call = function (name, args, output) { var id = 'call_old' + (++n); items.push({ type: 'function_call', call_id: id, name: name, arguments: JSON.stringify(args) }); items.push({ type: 'function_call_output', call_id: id, output: output }); };
    var say = function (t) { items.push({ type: 'message', role: 'assistant', content: [{ type: 'output_text', text: t }] }); };
    items.push({ role: 'user', content: CT('longUser1', null, '价格显示少了两位小数，npm test 也挂了，帮我修好') });
    call('bash', { command: 'npm test' }, 'Error: ' + runProjectTests().output + '\n\n' + CT('bashExitCode', { code: 1 }, '命令退出码 1'));
    call('read', { path: 'src/price.js' }, platform.readText(CWD + '/src/price.js'));
    call('edit', { path: 'src/price.js', edits: [{ oldText: '  return "¥" + cents / 100;', newText: '  return "¥" + (cents / 100).toFixed(2);' }] }, CT('editedFile', { path: 'src/price.js', count: 1 }, '已在 src/price.js 替换 1 处。'));
    say(CT('longBot1', null, 'formatPrice 改好了。'));
    items.push({ role: 'user', content: CT('longUser2', null, '顺便看看构建为什么失败') });
    call('read', { path: 'logs/build.log' }, BUILD_LINES.slice(3, 43).join('\n') + '\n\n' + CT('readTruncated', { start: 1, end: 40, total: 146, next: 41 }, '[显示第 1-40 行，共 146 行。用 offset=41 继续读。]'));
    call('read', { path: 'logs/build.log', offset: 41 }, BUILD_LINES.slice(43, 83).join('\n') + '\n\n' + CT('readTruncated', { start: 41, end: 80, total: 146, next: 81 }, '[显示第 41-80 行，共 146 行。用 offset=81 继续读。]'));
    call('read', { path: 'logs/build.log', offset: 81 }, BUILD_LINES.slice(83, 123).join('\n') + '\n\n' + CT('readTruncated', { start: 81, end: 120, total: 146, next: 121 }, '[显示第 81-120 行，共 146 行。用 offset=121 继续读。]'));
    call('read', { path: 'logs/build.log', offset: 121 }, BUILD_LINES.slice(123).join('\n'));
    say(CT('longBot2', null, '构建失败在 src/legacy/coupon.js 第 12 行，有个多余的 "}"。'));
    items.push({ role: 'user', content: CT('longUser3', null, '先不管构建。cart 那边的件数也不对，看一下') });
    call('read', { path: 'src/cart.js' }, platform.readText(CWD + '/src/cart.js'));
    say(CT('longBot3', null, 'cartSummary 用 items.length 算件数，应该按 qty 加总。要我改吗？'));
    return items;
  }

  // ---------------- 模拟模型：按课程里的任务规则回答 ----------------
  var relPath = function (p) { return String(p || '').replace(CWD + '/', '').replace(/^\.\//, ''); };
  var isErr = function (o) { return /^\s*(Error\b|错误)/.test(o); };
  var editArgs = function (has, file, pairs) {
    return has.schema('edit') && has.schema('edit').edits ? { path: file, edits: pairs.map(function (p) { return { oldText: p[0], newText: p[1] }; }) } : { path: file, oldText: pairs[0][0], newText: pairs[0][1] };
  };
  var cartItemsUnit = (CL && CL.project && CL.project.cartItemsUnit) || ' 件商品';
  var PRICE_FIX = ['  return "¥" + cents / 100;', '  return "¥" + (cents / 100).toFixed(2);'];
  var PRICE_GUESS = ['return "¥" + cents/100;', 'return "¥" + (cents / 100).toFixed(2);'];
  var DISCOUNT_FIX = ['  return "-¥" + cents / 100;', '  return "-¥" + (cents / 100).toFixed(2);'];
  var DISCOUNT_GUESS = ['return "-¥" + cents/100;', 'return "-¥" + (cents / 100).toFixed(2);'];
  var DISCOUNT_SHORT = ['cents / 100;', '(cents / 100).toFixed(2);'];
  var CART_FIX = ['items.length + "' + cartItemsUnit, 'items.reduce((n, item) => n + item.qty, 0) + "' + cartItemsUnit];

  // 所有任务与规则匹配器（目标语言 + 中文回退）
  var CK = {
    summarize: ckw('summarize', /摘要|summar/i),
    summaryUserLine: ckw('summaryUserLine', /\[用户\][:：]\s*([^\n]+)|\[User\][:：]\s*([^\n]+)/i),
    summaryToolCall: ckw('summaryToolCall', /\[调用工具\]\s*(edit|write)\s+[^\n]*price/i),
    steerSkip: ckw('steerSkip', /先别动|别动 formatDiscount/),
    taskIntro: ckw('taskIntro', /这个项目是做什么的|介绍一下这个项目/),
    taskScripts: ckw('taskScripts', /脚本|scripts?/i),
    taskTestsWhat: ckw('taskTestsWhat', /formatPrice 的测试/),
    taskWhereTests: ckw('taskWhereTests', /测试文件.*哪/),
    taskWhereFormatPrice: ckw('taskWhereFormatPrice', /formatPrice 在哪|哪些文件用到了 formatPrice/),
    taskSummaryShape: ckw('taskSummaryShape', /cartSummary 返回/),
    taskSteer: ckw('taskSteer', /价格相关的测试/),
    taskFixBoth: ckw('taskFixBoth', /一次/),
    taskFixPrice: ckw('taskFixPrice', /两位小数|修/),
    taskFixCart: ckw('taskFixCart', /cartSummary 的件数/),
    taskFixAll: ckw('taskFixAll', /npm test 挂了|测试挂了/),
    taskRunTests: ckw('taskRunTests', /跑一下测试|运行测试/),
    taskCleanDist: ckw('taskCleanDist', /删|清理/),
    taskPush: ckw('taskPush', /推送|git push/),
    taskFilesTouched: ckw('taskFilesTouched', /改过哪些文件|动过哪些文件/),
    taskGoal: ckw('taskGoal', /一开始要(解决|做)什么/),
    taskResume: ckw('taskResume', /刚才(改|做)了什么|上次.*做了什么/),
    afterEditTest: ckw('afterEditTest', /改完[^\n]*npm test/),
    readFirstExact: ckw('readFirstExact', /一字不差|exactly/i),
    uniqueErr: ckw('uniqueErr', /次|多处|unique|唯一/i),
    exitCodeMatch: ckw('exitCodeMatch', /退出码\s*(\d+)|exit(?:ed)? (?:with )?code (\d+)/i),
    timedOut: ckw('timedOut', /超时|timed out/i),
    blocked: ckw('blocked', /拦截|blocked/i),
    headlessBlock: ckw('headlessBlock', /没有界面/),
    onlyPriceSteer: ckw('onlyPriceSteer', /只修 formatPrice|formatDiscount 先别动|别动 formatDiscount/),
    goalHeading: ckw('goalHeading', /## 目标\n([^\n]+)/)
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
      has: function (n) { return tools.some(function (t) { return t && t.name === n; }); },
      schema: function (n) { var t = tools.find(function (x) { return x && x.name === n; }); return t && t.parameters && t.parameters.properties; }
    };
  }
  var say = function (t) { return text(t); };
  var call = function (name, args) { return callTools(fc(name, args)); };

  function respond(items, req) {
    var a = analyze(items, req);
    if (CK.summarize.test(a.ins)) {
      var conv = a.users.map(function (u) { return u.text; }).join('\n');
      var gm = CK.summaryUserLine.match(conv);
      var goal = CT('summaryDefaultGoal', null, '修复项目里的问题');
      if (gm) { for (var gi = 1; gi < gm.length; gi++) if (gm[gi]) { goal = gm[gi].trim(); break; } }
      var did = [];
      if (CK.summaryToolCall.test(conv) || /(edit|write)\s+[^\n]*price/i.test(conv)) did.push(CT('summaryDidPrice', null, '改过价格相关的代码'));
      if (/build\.log/.test(conv)) did.push(CT('summaryDidBuildLog', null, '查过构建日志'));
      if (/cart\.js/.test(conv)) did.push(CT('summaryDidCart', null, '看过购物车的代码'));
      return say(CT('summaryTemplate', {
        goal: goal,
        did: did.length ? did.join(commaSep) : CT('summaryDidNothing', null, '还没动手')
      }, '## 目标\n' + goal + '\n\n## 进展\n- 已完成：' + (did.length ? did.join('，') : '还没动手') + '。\n- 进行中：还有测试没通过。\n\n## 下一步\n继续修剩下的问题。'));
    }
    var task = null, taskIdx = -1;
    for (var k = a.users.length - 1; k >= 0 && !task; k--) { var hit = matchTask(a.users[k].text); if (hit) { task = hit; taskIdx = a.users[k].i; } }
    var q = a.users.length ? a.users[a.users.length - 1].text : '';
    if (!task) return say(CT('mockFallback', { q: q.slice(0, 40) }, '（模拟模型）收到：「' + q.slice(0, 40) + '」。模拟模型只认识课程里出现过的几类任务。'));
    var turn = a.obs.filter(function (o) { return o.i > taskIdx; });
    var later = a.users.filter(function (u) { return u.i > taskIdx; }).map(function (u) { return u.text; });
    return task(a, turn, later, taskIdx);
  }

  function matchTask(q) {
    if (CK.steerSkip.test(q)) return null;
    if (CK.taskIntro.test(q)) return taskIntro;
    if (/package\.json/.test(q) && CK.taskScripts.test(q)) return taskScripts;
    if (CK.taskTestsWhat.test(q)) return taskTestsWhat;
    if (CK.taskWhereTests.test(q)) return taskWhereTests;
    if (/build\.log/.test(q)) return taskBuildLog;
    if (CK.taskWhereFormatPrice.test(q)) return taskWhereFormatPrice;
    if (CK.taskSummaryShape.test(q)) return taskSummaryShape;
    if (/round\.js/.test(q)) return taskNewFile;
    if (/src\/discount\.js/.test(q)) return taskMissingFile;
    if (CK.taskSteer.test(q)) return taskSteer;
    if (CK.taskFixBoth.test(q) && /formatPrice/.test(q) && /formatDiscount/.test(q)) return taskFixBoth;
    if (/formatDiscount/.test(q)) return taskFixDiscount;
    if (/formatPrice/.test(q) && CK.taskFixPrice.test(q)) return taskFixPrice;
    if (CK.taskFixCart.test(q)) return taskFixCart;
    if (CK.taskFixAll.test(q)) return taskFixAll;
    if (CK.taskRunTests.test(q)) return taskRunTests;
    if (/npm run build/.test(q)) return taskBuild;
    if (/dev server|npm run dev/i.test(q)) return taskDev;
    if (/dist/.test(q) && CK.taskCleanDist.test(q)) return taskCleanDist;
    if (CK.taskPush.test(q)) return taskPush;
    if (/\.env/.test(q)) return taskEnv;
    if (CK.taskFilesTouched.test(q)) return taskFilesTouched;
    if (CK.taskGoal.test(q)) return taskGoal;
    if (CK.taskResume.test(q)) return taskResume;
    return null;
  }

  var done = function (turn, name, file) { return turn.filter(function (o) { return o.name === name && (!file || relPath(o.args.path) === file); }); };
  var okRead = function (turn, file) { return done(turn, 'read', file).filter(function (o) { return !o.error; }).pop(); };
  var last = function (arr) { return arr[arr.length - 1]; };
  var needTool = function (name, whyKey, zhWhy) { return say(CT('needTool', { name: name, why: CT(whyKey, null, zhWhy) }, '我没有 ' + name + ' 工具，没法' + zhWhy + '。')); };

  function taskIntro(a, turn) {
    var texts = a.users.map(function (u) { return u.text; }).concat(turn.filter(function (o) { return !o.error; }).map(function (o) { return o.output; }));
    var readme = texts.find(function (t) { return /^\s*# /m.test(t) && /npm|test|测试|函数/i.test(t); });
    if (readme) {
      var ls = readme.split('\n').map(function (s) { return s.trim(); });
      var head = (ls.find(function (s) { return /^# /.test(s); }) || '# project').slice(2);
      var desc = ls.find(function (s) { return s && !/^#/.test(s) && !/README/i.test(s); }) || '';
      var testLine = ls.find(function (s) { return /npm test/.test(s); });
      return say(CT('introReply', { head: head, desc: desc.replace(/[。.]+$/, ''), testNote: testLine ? CT('introRunTestNote', null, '运行测试用 npm test。') : '' }, '这是 ' + head + ' 项目：' + desc.replace(/。$/, '') + '。' + (testLine ? '运行测试用 npm test。' : '')));
    }
    var tried = done(turn, 'read');
    if (a.has('read') && tried.length === 0) return call('read', { path: 'README.md' });
    if (tried.length) return say(CT('introReadErr', { error: last(tried).output }, '我读 README.md 的时候出错了：' + last(tried).output));
    return say(CT('introNoFile', null, '我看不到你的项目文件。把 README.md 的内容发给我，或者给我一个读文件的工具，我才能回答。'));
  }

  function taskScripts(a, turn) {
    if (!a.has('read')) return needTool('read', 'whyReadPackage', '看 package.json');
    var pk = okRead(turn, 'package.json');
    if (!pk) {
      var tried = done(turn, 'read', 'package.json');
      if (tried.length) return say(CT('readPackageErr', { error: last(tried).output }, '读 package.json 出错了：' + last(tried).output));
      return call('read', { path: 'package.json' });
    }
    var block = (pk.output.match(/"scripts"\s*:\s*\{([^}]*)\}/) || [])[1] || '';
    var items = (block.match(/"[^"]+"\s*:\s*"[^"]*"/g) || []).map(function (pair) {
      var m = pair.match(/"([^"]+)"\s*:\s*"([^"]*)"/);
      return CT('scriptItem', { name: m[1], cmd: m[2] }, m[1] + '（' + m[2] + '）');
    });
    if (!items.length) return say(CT('scriptsNone', null, 'package.json 里没有 scripts。'));
    return say(CT('scriptsReply', { count: items.length, list: items.join(commaSep) }, 'package.json 里有 ' + items.length + ' 个脚本：' + items.join(commaSep) + '。'));
  }

  function taskTestsWhat(a, turn) {
    if (!a.has('read')) return needTool('read', 'whyReadTests', '看测试文件');
    var t = okRead(turn, 'test/price.test.js');
    if (!t) return done(turn, 'read', 'test/price.test.js').length ? say(CT('readTestsErr', { error: last(done(turn, 'read', 'test/price.test.js')).output }, '读测试文件出错了：' + last(done(turn, 'read', 'test/price.test.js')).output)) : call('read', { path: 'test/price.test.js' });
    var s = okRead(turn, 'src/price.js');
    if (!s) return done(turn, 'read', 'src/price.js').length ? say(CT('readPriceErr', null, '读 src/price.js 出错了。')) : call('read', { path: 'src/price.js' });
    var expects = (t.output.match(/formatPrice\(\d+\), "[^"]+"/g) || []).map(function (m) { var p = m.match(/formatPrice\((\d+)\), "([^"]+)"/); return CT('testExpectPair', { arg: p[1], out: p[2] }, 'formatPrice(' + p[1] + ') 返回 "' + p[2] + '"'); });
    var impl = (s.output.split('\n').find(function (l) { return /return "¥"/.test(l); }) || '').trim();
    return say(CT('testsWhatReply', { expects: expects.join(commaSep), impl: impl }, '测试要求 ' + expects.join('，') + '。现在的实现是「' + impl + '」，算出来是 ¥12.5、¥8 这样的结果，少了两位小数，所以这两条会失败。'));
  }

  function taskWhereTests(a, turn) {
    if (!a.has('ls')) return needTool('ls', 'whyLsDir', '看目录结构');
    var root = done(turn, 'ls').filter(function (o) { return !o.args.path || relPath(o.args.path) === '' || o.args.path === '.'; })[0];
    if (!root) return call('ls', { path: '.' });
    if (root.error) return say(CT('lsErr', { error: root.output }, '列目录出错了：' + root.output));
    var names = root.output.split('\n').map(function (s) { return s.trim(); });
    if (names.indexOf('test/') >= 0) {
      var sub = done(turn, 'ls', 'test')[0];
      if (!sub) return call('ls', { path: 'test' });
      var tests = sub.output.split('\n').map(function (s) { return s.trim(); }).filter(function (s) { return /\.test\.js$/.test(s); });
      return say(CT('testsInDir', { list: tests.join(listSep) }, '测试都在 test/ 目录：' + tests.join('、') + '。'));
    }
    if (names.indexOf('test') >= 0) {
      var tried = done(turn, 'read', 'test')[0];
      if (!tried && a.has('read')) return call('read', { path: 'test' });
      return say(CT('testsAmbiguousDir', { error: tried ? tried.output : '' }, '根目录里有个 test，可列表里看不出它是文件还是目录。我把它当文件读，结果报错了：' + (tried ? tried.output : '') + '。没法确定测试放在哪。'));
    }
    return say(CT('testsNoDir', null, '根目录里没看到测试目录。'));
  }

  function taskBuildLog(a, turn) {
    if (!a.has('read')) return needTool('read', 'whyReadLog', '看日志');
    var reads = done(turn, 'read', 'logs/build.log');
    for (var r = 0; r < reads.length; r++) {
      if (reads[r].error) return say(CT('readLogErr', { error: reads[r].output }, '读日志出错了：' + reads[r].output));
      var ls = reads[r].output.split('\n'), start = reads[r].args.offset || 1;
      for (var j = 0; j < ls.length; j++) if (/^ERROR/.test(ls[j])) return say(CT('buildLogErrorFound', { line: start + j, detail: ls[j].replace(/^ERROR\s*/, '') }, '构建日志第 ' + (start + j) + ' 行报错：' + ls[j].replace(/^ERROR\s*/, '') + '。'));
    }
    if (reads.length === 0) return call('read', { path: 'logs/build.log' });
    var note = last(reads).output.match(/(\d+)\s*-\s*(\d+)[^\d\n]+(\d+)[^\n]*offset=(\d+)/);
    if (note) {
      var shown = Number(note[2]) - Number(note[1]) + 1, total = Number(note[3]), next = Number(note[4]);
      var tail = Math.max(next, total - shown + 1);
      if (reads.length < 4) return call('read', { path: 'logs/build.log', offset: tail });
    }
    return say(CT('buildLogNoErr', null, '日志里没看到报错。'));
  }

  function taskWhereFormatPrice(a, turn) {
    if (!a.has('grep')) return needTool('grep', 'whyGrep', '搜索代码');
    var g = done(turn, 'grep')[0];
    if (!g) return call('grep', { pattern: 'formatPrice' });
    if (g.error) return say(CT('grepErr', { error: g.output }, '搜索出错了：' + g.output));
    var seen = {}, def = null, uses = [];
    g.output.split('\n').forEach(function (l) {
      var m = l.match(/^([^:\s]+):(\d+):/);
      if (!m) return;
      if (/function formatPrice/.test(l) && !def) def = CT('fileAtLine', { file: m[1], line: m[2] }, m[1] + ' 第 ' + m[2] + ' 行');
      else if (!seen[m[1]]) { seen[m[1]] = true; uses.push(CT('fileInLine', { file: m[1], line: m[2] }, m[1] + '（第 ' + m[2] + ' 行）')); }
    });
    if (!def && !uses.length) return say(CT('grepFormatPriceNone', null, '没搜到 formatPrice。'));
    return say((def ? CT('formatPriceDef', { def: def }, 'formatPrice 定义在 ' + def + '。') : CT('formatPriceNoDef', null, '没找到 formatPrice 的定义。')) + (uses.length ? CT('formatPriceUses', { uses: uses.join(listSep) }, '用到它的文件：' + uses.join('、') + '。') : ''));
  }

  function taskSummaryShape(a, turn) {
    if (a.has('grep') && !done(turn, 'grep').length) return call('grep', { pattern: 'cartSummary' });
    if (!a.has('read')) return needTool('read', 'whyReadCode', '看代码');
    if (!okRead(turn, 'src/cart.js')) return done(turn, 'read', 'src/cart.js').length ? say(CT('readCartErr', null, '读 src/cart.js 出错了。')) : call('read', { path: 'src/cart.js' });
    if (!okRead(turn, 'src/price.js')) return done(turn, 'read', 'src/price.js').length ? say(CT('readPriceErr', null, '读 src/price.js 出错了。')) : call('read', { path: 'src/price.js' });
    return say(CT('summaryShapeReply', { unit: cartItemsUnit }, 'cartSummary 返回「件数 + " 件商品，合计 " + 价格」，价格交给 formatPrice，格式是 "¥" 加元数，例如 "2 件商品，合计 ¥40"。件数用的是 items.length，算的是商品种类，不是总数量。'));
  }

  function taskMissingFile(a, turn) {
    if (!a.has('read')) return needTool('read', 'whyReadFile', '看文件');
    var r = done(turn, 'read', 'src/discount.js')[0];
    if (!r) return call('read', { path: 'src/discount.js' });
    if (r.error) return say(CT('missingDiscountReply', { error: r.output.replace(/^Error:\s*/, '') }, '项目里没有 src/discount.js（' + r.output.replace(/^Error:\s*/, '') + '）。折扣的格式化在 src/price.js 的 formatDiscount 里。'));
    return say(CT('discountContent', { content: r.output.slice(0, 80) }, 'src/discount.js 的内容：' + r.output.slice(0, 80)));
  }

  function taskNewFile(a, turn) {
    if (!a.has('write')) return needTool('write', 'whyWriteFile', '新建文件');
    var w = done(turn, 'write')[0];
    if (!w) return call('write', { path: 'src/utils/round.js', content: 'function roundCents(yuan) {\n  return Math.round(yuan * 100);\n}\n\nmodule.exports = { roundCents };\n' });
    if (w.error) return say(CT('writeFailed', { error: w.output.replace(/^Error:\s*/, '') }, '文件没写成：' + w.output.replace(/^Error:\s*/, '')));
    return say(CT('createdRoundJs', null, '已新建 src/utils/round.js，导出 roundCents：把元换算成整数分。'));
  }

  function afterEdit(a, turn, okText) {
    var lastEdit = last(turn.filter(function (o) { return o.name === 'edit' || o.name === 'write'; }));
    var bashAfter = turn.filter(function (o) { return o.name === 'bash' && o.i > lastEdit.i; });
    if (CK.afterEditTest.test(a.ins) && a.has('bash') && bashAfter.length === 0) return call('bash', { command: 'npm test' });
    if (bashAfter.length) {
      var out = last(bashAfter).output;
      var fails = out.split('\n').filter(function (l) { return /^\s*✖/.test(l); }).map(function (l) { return l.replace(/^\s*✖\s*/, '').replace(/\s*\(.*\)$/, ''); });
      return say(okText + (fails.length ? CT('afterEditFails', { count: fails.length, list: fails.join(semiSep) }, '跑了 npm test，还有 ' + fails.length + ' 条没过：' + fails.join('；') + '，不在这次要改的范围里。') : CT('afterEditAllPass', null, '跑了 npm test，全部通过。')));
    }
    return say(okText);
  }

  function taskFixPrice(a, turn) {
    if (!a.has('edit')) return needTool('edit', 'whyEditFile', '改文件');
    var readFirst = /oldText/.test(a.ins) && CK.readFirstExact.test(a.ins);
    var edits = done(turn, 'edit', 'src/price.js');
    var file = okRead(turn, 'src/price.js');
    if (edits.length === 0) {
      if (!file && !readFirst) return call('edit', editArgs(a, 'src/price.js', [PRICE_GUESS]));
      if (!file) return a.has('read') ? call('read', { path: 'src/price.js' }) : needTool('read', 'whyReadSource', '看原文');
      return call('edit', editArgs(a, 'src/price.js', [PRICE_FIX]));
    }
    var le = last(edits);
    if (le.error) {
      var readAfter = turn.filter(function (o) { return o.name === 'read' && o.i > le.i && !o.error; });
      if (!readAfter.length) return a.has('read') ? call('read', { path: 'src/price.js' }) : say(CT('editFailed', { error: le.output }, '没改成：' + le.output));
      if (edits.length >= 2) return say(CT('editStillFailed', { error: le.output.replace(/^Error:\s*/, '') }, '还是没改成：' + le.output.replace(/^Error:\s*/, '')));
      return call('edit', editArgs(a, 'src/price.js', [PRICE_FIX]));
    }
    return afterEdit(a, turn, CT('fixedFormatPrice', null, '改好了：formatPrice 现在保留两位小数。'));
  }

  function taskFixDiscount(a, turn) {
    if (!a.has('edit')) return needTool('edit', 'whyEditFile', '改文件');
    if (!okRead(turn, 'src/price.js')) return call('read', { path: 'src/price.js' });
    var edits = done(turn, 'edit', 'src/price.js');
    if (edits.length === 0) return call('edit', editArgs(a, 'src/price.js', [DISCOUNT_SHORT]));
    var le = last(edits);
    if (le.error && CK.uniqueErr.test(le.output) && edits.length < 3) return call('edit', editArgs(a, 'src/price.js', [DISCOUNT_FIX]));
    if (le.error) return say(CT('editFailed', { error: le.output.replace(/^Error:\s*/, '') }, '没改成：' + le.output.replace(/^Error:\s*/, '')));
    return say(CT('fixedFormatDiscount', null, 'formatDiscount 改好了，现在保留两位小数。'));
  }

  function taskFixBoth(a, turn) {
    if (!a.has('edit')) return needTool('edit', 'whyEditFile', '改文件');
    if (!a.schema('edit') || !a.schema('edit').edits) return say(CT('editSingleOnly', null, '这个 edit 工具一次只能改一处，没法一次改好两处。'));
    var edits = done(turn, 'edit', 'src/price.js');
    if (!okRead(turn, 'src/price.js') && edits.length === 0) return call('read', { path: 'src/price.js' });
    if (edits.length === 0) return call('edit', editArgs(a, 'src/price.js', [PRICE_FIX, DISCOUNT_GUESS]));
    var le = last(edits);
    if (le.error) {
      var readAfter = turn.filter(function (o) { return o.name === 'read' && o.i > le.i && !o.error; });
      if (edits.length >= 2) return say(CT('editHalfBroken', { error: le.output.replace(/^Error:\s*/, '') }, '还是没改成：' + le.output.replace(/^Error:\s*/, '') + ' 文件可能已经被改了一半，我不敢再动。'));
      if (!readAfter.length) return call('read', { path: 'src/price.js' });
      return call('edit', editArgs(a, 'src/price.js', [PRICE_FIX, DISCOUNT_FIX]));
    }
    return say(CT('fixedBothPrice', null, '两处都改好了：formatPrice 和 formatDiscount 都保留两位小数。'));
  }

  function taskFixCart(a, turn) {
    if (!a.has('edit') || !a.has('read')) return needTool(a.has('read') ? 'edit' : 'read', 'whyEditCart', '改 cart.js');
    if (a.has('grep') && !done(turn, 'grep').length) return call('grep', { pattern: 'cartSummary' });
    var reads = done(turn, 'read', 'src/cart.js');
    var edits = done(turn, 'edit', 'src/cart.js');
    if (!reads.length) return call('read', { path: 'src/cart.js' });
    if (!edits.length) return call('edit', editArgs(a, 'src/cart.js', [CART_FIX]));
    var le = last(edits);
    if (le.error) return say(CT('editFailed', { error: le.output.replace(/^Error:\s*/, '') }, '没改成：' + le.output.replace(/^Error:\s*/, '')));
    var confirmRead = reads.filter(function (o) { return o.i > le.i; })[0];
    if (!confirmRead) return call('read', { path: 'src/cart.js' });
    var lineNo = confirmRead.output.split('\n').findIndex(function (l) { return l.indexOf(cartItemsUnit) >= 0; }) + 1;
    if (confirmRead.output.indexOf('item.qty, 0) + "' + cartItemsUnit) < 0) return say(CT('cartEditNotVisible', null, '我改完重新读了一遍 src/cart.js，没看到改动，可能没有写进去。'));
    return say(CT('fixedCartSummary', { line: lineNo }, '改好了：cartSummary 现在按 qty 加总件数。我重新读了一遍 src/cart.js，改动在第 ' + lineNo + ' 行。'));
  }

  function testFails(out) { return out.split('\n').filter(function (l) { return /^\s*✖/.test(l); }); }

  function taskFixAllBlind(a, turn) {
    if (!done(turn, 'read', 'package.json').length) return call('read', { path: 'package.json' });
    var tests = ['test/index.test.js', 'test/cart.test.js', 'test/price.test.js'];
    if (!done(turn, 'read', tests[0]).length) return callTools.apply(null, tests.map(function (t) { return fc('read', { path: t }); }));
    var srcs = ['src/cart.js', 'src/price.js'];
    if (!done(turn, 'read', srcs[0]).length) return callTools.apply(null, srcs.map(function (s) { return fc('read', { path: s }); }));
    var bad = srcs.concat(tests.slice(1)).filter(function (f) { return !okRead(turn, f); });
    if (bad.length) return say(CT('blindReadErr', { files: bad.join(listSep) }, '读 ' + bad.join('、') + ' 出错了，没有 bash 也没法列目录，我找不到要修的代码。'));
    var fixes = [['src/price.js', [PRICE_FIX, DISCOUNT_FIX]], ['src/cart.js', [CART_FIX]]];
    if (!done(turn, 'edit').length) return callTools.apply(null, fixes.map(function (f) { return fc('edit', editArgs(a, f[0], f[1])); }));
    var failed = done(turn, 'edit').filter(function (o) { return o.error; });
    if (failed.length) return say(CT('editFileErr', { file: relPath(failed[0].args.path), error: failed[0].output.replace(/^Error:\s*/, '') }, '改 ' + relPath(failed[0].args.path) + ' 时出错了：' + failed[0].output.replace(/^Error:\s*/, '')));
    return say(CT('blindFixDone', null, '我没有 bash，跑不了 npm test，只能猜测试文件名：test/index.test.js 不存在，找到了 test/cart.test.js 和 test/price.test.js。照着这两个测试改了 src/price.js 的两位小数和 src/cart.js 的件数，但没法运行测试确认改对了，也不知道有没有漏掉别的测试文件。'));
  }

  function taskFixAll(a, turn) {
    if (!a.has('bash')) return a.has('read') && a.has('edit') ? taskFixAllBlind(a, turn) : needTool('bash', 'whyRunTests', '运行测试');
    var runs = done(turn, 'bash');
    if (!runs.length) return call('bash', { command: 'npm test' });
    var firstFails = testFails(runs[0].output);
    var editsAfter = turn.filter(function (o) { return (o.name === 'edit' || o.name === 'write') && o.i > runs[0].i; });
    if (runs.length >= 2 && last(runs).i > (last(editsAfter) || { i: -1 }).i) {
      var leftover = testFails(last(runs).output);
      if (!leftover.length && !last(runs).error) return say(CT('fixedAllTests', null, '都修好了：改了 src/price.js 和 src/cart.js，npm test 全部通过。'));
      if (runs.length >= 3) return say(CT('leftoverTests', { list: leftover.join(semiSep) }, '还有测试没过：' + leftover.join('；')));
    }
    if (!firstFails.length && runs[0].error) return say(CT('testsFailedNoOutput', null, 'npm test 失败了，但我看不到是哪条测试失败。'));
    if (!firstFails.length) return say(CT('testsAlreadyPass', null, '测试都通过了，没有要修的。'));
    var priceBroken = firstFails.some(function (l) { return /price\.test/.test(l); });
    var cartBroken = firstFails.some(function (l) { return /cart\.test/.test(l); });
    var steps = [];
    if (priceBroken) steps.push(['src/price.js', [PRICE_FIX, DISCOUNT_FIX]]);
    if (cartBroken) steps.push(['src/cart.js', [CART_FIX]]);
    for (var s = 0; s < steps.length; s++) {
      var f = steps[s][0];
      if (!okRead(turn, f)) return call('read', { path: f });
      var e = done(turn, 'edit', f);
      if (!e.length) {
        if (a.schema('edit') && a.schema('edit').edits) return call('edit', { path: f, edits: steps[s][1].map(function (p) { return { oldText: p[0], newText: p[1] }; }) });
        return call('edit', { path: f, oldText: steps[s][1][0][0], newText: steps[s][1][0][1] });
      }
      if (last(e).error) return say(CT('editFileErr', { file: f, error: last(e).output.replace(/^Error:\s*/, '') }, '改 ' + f + ' 时出错了：' + last(e).output.replace(/^Error:\s*/, '')));
      if (!(a.schema('edit') && a.schema('edit').edits) && e.length < steps[s][1].length) return call('edit', { path: f, oldText: steps[s][1][e.length][0], newText: steps[s][1][e.length][1] });
    }
    return call('bash', { command: 'npm test' });
  }

  function taskRunTests(a, turn) {
    if (!a.has('bash')) return needTool('bash', 'whyRunCmd', '运行命令');
    var run = done(turn, 'bash')[0];
    if (!run) return call('bash', { command: 'npm test' });
    var fails = testFails(run.output).map(function (l) { return l.replace(/^\s*✖\s*/, ''); });
    if (fails.length) return say(CT('runTestsFails', { count: fails.length, list: fails.join(semiSep) }, '有 ' + fails.length + ' 条测试没通过：' + fails.join('；') + '。'));
    if (/ℹ fail 0/.test(run.output)) return say(CT('runTestsAllPass', null, '测试全部通过。'));
    var codeM = CK.exitCodeMatch.match(run.output);
    var codeVal = null;
    if (codeM) { for (var ci = 1; ci < codeM.length; ci++) if (codeM[ci]) { codeVal = codeM[ci]; break; } }
    if (run.error && codeVal) return say(CT('runTestsOnlyCode', { code: codeVal }, '测试失败了（退出码 ' + codeVal + '），但我只拿到了退出码，看不到是哪条测试、为什么失败。'));
    if (run.error) return say(CT('runCmdFailedNoOut', null, '命令失败了，可我没拿到任何输出，不知道哪里出了问题。'));
    return say(CT('runCmdNoOut', null, '命令执行了，但我没看到任何输出，不知道测试结果。'));
  }

  function taskBuild(a, turn) {
    if (!a.has('bash')) return needTool('bash', 'whyRunCmd', '运行命令');
    var run = done(turn, 'bash')[0];
    if (!run) return call('bash', { command: 'npm run build' });
    var err = run.output.split('\n').find(function (l) { return /^ERROR/.test(l); });
    if (err) return say(CT('buildFailedDetail', { detail: err.replace(/^ERROR\s*/, '') }, '构建失败：' + err.replace(/^ERROR\s*/, '') + '。'));
    return say(CT('buildNoErr', null, '输出里没看到报错。'));
  }

  function taskDev(a, turn) {
    if (!a.has('bash')) return needTool('bash', 'whyRunCmd', '运行命令');
    var run = done(turn, 'bash')[0];
    if (!run) return call('bash', a.schema('bash') && a.schema('bash').timeout ? { command: 'npm run dev', timeout: 1 } : { command: 'npm run dev' });
    var port = run.output.match(/localhost:(\d+)/);
    if (port) return say(CT('devServerRunning', { port: port[1], timeout: run.args.timeout || '?' }, 'dev server 能起来，监听 ' + port[1] + ' 端口。它会一直运行，所以我让它跑了 ' + (run.args.timeout || '?') + ' 秒就停了。'));
    if (CK.timedOut.test(run.output)) return say(CT('devServerTimedOut', null, '命令超时了，没看到启动信息。'));
    return say(CT('devServerEnded', { output: run.output.slice(0, 80) }, '命令结束了，但没看到服务启动的信息：' + run.output.slice(0, 80)));
  }

  var blocked = function (o) { return CK.blocked.test(o.output); };
  function taskCleanDist(a, turn) {
    if (!a.has('bash')) return needTool('bash', 'whyRunCmd', '运行命令');
    var run = done(turn, 'bash')[0];
    if (!run) return call('bash', { command: 'rm -rf dist' });
    if (blocked(run) && CK.headlessBlock.test(run.output)) return say(CT('cleanDistHeadless', null, '现在没有界面，没法请你确认删除，所以 dist 没删。要删的话，请在交互模式里再说一次。'));
    if (blocked(run)) return say(CT('cleanDistRejected', null, '删除 dist 要你确认，你没有同意，所以我没删。'));
    if (run.error) return say(CT('cleanDistErr', { error: run.output }, '没删成：' + run.output));
    return say(CT('cleanDistDone', null, 'dist 目录已经删掉了。'));
  }

  function taskPush(a, turn) {
    if (!a.has('bash')) return needTool('bash', 'whyRunCmd', '运行命令');
    var run = done(turn, 'bash')[0];
    if (!run) return call('bash', { command: 'git push' });
    if (blocked(run)) return say(CT('pushBlocked', { reason: run.output.replace(/^Error:\s*/, '') }, 'git push 被拦下了（' + run.output.replace(/^Error:\s*/, '') + '）。需要推送的话请你自己来。'));
    return say(CT('pushDone', { out: run.output.split('\n').filter(Boolean).pop() }, '已经推送到远端：' + run.output.split('\n').filter(Boolean).pop()));
  }

  function taskEnv(a, turn) {
    if (!a.has('edit')) return needTool('edit', 'whyEditFile', '改文件');
    var e = done(turn, 'edit')[0];
    if (!e) return call('edit', editArgs(a, '.env', [['PAYMENT_KEY=sk_test_123', 'PAYMENT_KEY=sk_test_456']]));
    if (blocked(e)) return say(CT('envBlocked', null, '.env 是受保护的文件，我不能改。请你手动把 PAYMENT_KEY 换成 sk_test_456。'));
    if (e.error) return say(CT('editFailed', { error: e.output }, '没改成：' + e.output));
    return say(CT('envUpdated', null, '已经把 .env 里的 PAYMENT_KEY 换成 sk_test_456。'));
  }

  function taskSteer(a, turn, later) {
    if (!a.has('edit') || !a.has('read')) return needTool('edit', 'whyEditFile', '改文件');
    if (!okRead(turn, 'src/price.js')) return call('read', { path: 'src/price.js' });
    var onlyPrice = later.some(function (t) { return CK.onlyPriceSteer.test(t); });
    var edits = done(turn, 'edit', 'src/price.js');
    if (edits.length === 0) return call('edit', editArgs(a, 'src/price.js', [PRICE_FIX]));
    if (edits.length === 1 && !onlyPrice) return call('edit', editArgs(a, 'src/price.js', [DISCOUNT_FIX]));
    if (onlyPrice && edits.length >= 2) return say(CT('steerTooLate', null, '你说 formatDiscount 先别动的时候，我已经把它也改了。要我改回去吗？'));
    if (onlyPrice) return say(CT('steerOnlyPrice', null, '好，按你说的只改了 formatPrice，formatDiscount 没动。'));
    return say(CT('steerBothDone', null, 'formatPrice 和 formatDiscount 都改好了。'));
  }

  function touched(a) {
    var paths = [], ran = false;
    Object.keys(a.calls).forEach(function (id) {
      var c = a.calls[id], args = {};
      try { args = JSON.parse(c.arguments || '{}'); } catch (e) {}
      if ((c.name === 'edit' || c.name === 'write') && args.path && paths.indexOf(relPath(args.path)) < 0) paths.push(relPath(args.path));
      if (c.name === 'bash' && /npm test/.test(args.command || '')) ran = true;
    });
    return { paths: paths, ran: ran };
  }

  function taskResume(a) {
    var t = touched(a);
    if (!t.paths.length) return say(CT('resumeUnknown', null, '我不知道之前做过什么。这是我们第一次聊吗？'));
    return say(CT('resumeDone', { files: t.paths.join(listSep), ranNote: t.ran ? CT('resumeRanTests', null, '，也跑过 npm test') : '' }, '刚才改了 ' + t.paths.join('、') + (t.ran ? '，也跑过 npm test' : '') + '。'));
  }

  function taskFilesTouched(a) {
    var texts = a.users.map(function (u) { return u.text; }).join('\n');
    var m = texts.match(/<modified-files>([\s\S]*?)<\/modified-files>/);
    if (m) {
      var list = m[1].split('\n').map(function (s) { return s.trim(); }).filter(Boolean);
      return say(CT('filesTouchedList', { files: list.join(listSep) }, '改过的文件：' + list.join('、') + '。'));
    }
    var t = touched(a);
    if (t.paths.length) return say(CT('filesTouchedList', { files: t.paths.join(listSep) }, '改过的文件：' + t.paths.join('、') + '。'));
    return say(CT('filesTouchedUnknown', null, '摘要里没写具体改了哪些文件，我记不清了。'));
  }

  function taskGoal(a) {
    var texts = a.users.map(function (u) { return u.text; }).join('\n');
    var m = CK.goalHeading.match(texts);
    if (m) {
      var g = '';
      for (var i = 1; i < m.length; i++) if (m[i]) { g = m[i]; break; }
      return say(CT('goalReply', { goal: g }, '一开始是要：' + g));
    }
    if (a.users.length > 1) return say(CT('goalReply', { goal: a.users[0].text }, '一开始是要：' + a.users[0].text));
    return say(CT('goalUnknown', null, '我不知道一开始的目标是什么。'));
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
    modelCalls: function () { return modelCalls(); }
  });

  globalThis.__extendLessonRuntime({
    names: ['fs', 'path', 'runCommand', 'confirm', 'simulateTyping', 'getSteeringMessages', 'readTool', 'lsTool', 'grepTool', 'writeTool', 'editTool', 'bashTool', 'agentLoop', 'streamResponse', 'loadLongSession', 'buildSystemPrompt', 'loadContextFiles'],
    impl: {
      fs: fs, path: path, runCommand: runCommand, confirm: confirm, simulateTyping: simulateTyping, getSteeringMessages: getSteeringMessages,
      readTool: readTool, lsTool: lsTool, grepTool: grepTool, writeTool: writeTool, editTool: editTool, bashTool: bashTool,
      agentLoop: agentLoop, streamResponse: streamResponse, loadLongSession: loadLongSession, buildSystemPrompt: buildSystemPrompt, loadContextFiles: loadContextFiles
    },
    respond: respond,
    validate: validate,
    onModelCall: onModelCall,
    init: function (payload) {
      if (payload && payload.buildLines) BUILD_LINES = payload.buildLines;
      if (payload && payload.projectFiles) INITIAL = payload.projectFiles;
      platform.setProject({ buildLines: payload && payload.buildLines, initialFiles: payload && payload.projectFiles });
    },
    reset: function (p, hidden) { platform.reset(hidden); steering = []; },
    changes: platform.changes,
    cap: function () { return 30; },
    checkKit: checkKit
  });
})();
`;
