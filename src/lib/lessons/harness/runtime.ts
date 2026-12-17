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
    var toolLines = tools.map(function (t) { return '- ' + t.name + ': ' + (t.snippet || t.description || ''); });
    var rules = tools.reduce(function (all, t) { return all.concat(t.guidelines || []); }, []).map(function (g) { return '- ' + g; });
    var parts = [HT('systemPromptIntro', null, '你是运行在 mini-harness 里的编程助手，帮用户查看文件、运行命令、修改代码。'), '', '<tools>\n' + toolLines.join('\n') + '\n</tools>', '', '<rules>\n' + rules.join('\n') + '\n</rules>'];
    if (contextFiles && contextFiles.length) {
      parts.push('', '<project_context>\n' + contextFiles.map(function (f) { return '<project_instructions path="' + f.path + '">\n' + f.content.trim() + '\n</project_instructions>'; }).join('\n') + '\n</project_context>');
    }
    parts.push('', '<cwd>' + cwd + '</cwd>');
    return parts.join('\n');
  }

  async function streamResponse(request, onText, requestOptions) {
    var opts = requestOptions;
    if (typeof onText === 'object' && onText !== null && !requestOptions) {
      opts = onText;
      onText = undefined;
    }
    var signal = opts && opts.signal;
    if (signal && signal.aborted) throw kit.abortError();
    var print = !onText;
    if (print) onText = function (delta) { globalThis.process.stdout.write(delta); };
    var stream = await new globalThis.__OpenAI().responses.create(Object.assign({}, request, { stream: true }), opts);
    var response = null;
    for await (var event of stream) {
      if (signal && signal.aborted) {
        if (typeof stream.return === 'function') await stream.return();
        throw kit.abortError();
      }
      if (event && event.type === 'response.output_text.delta') onText(event.delta);
      if (event && event.type === 'response.completed') response = event.response;
    }
    if (signal && signal.aborted) throw kit.abortError();
    if (print && response && response.output_text) globalThis.process.stdout.write('\n');
    return response;
  }

  var toSchema = function (t) { return { type: 'function', name: t.name, description: t.description, parameters: t.parameters }; };
  var agentSeq = 0;
  var pendingToolScopes = [];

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
  function resolveHarnessState(options, scope) {
    if (options) {
      var hooks = [options.beforeToolCall, options.transformContext, options.afterToolCall, options.onStop, options.compact];
      for (var i = 0; i < hooks.length; i++) {
        if (hooks[i] && typeof hooks[i] === 'function' && stateByHook.has(hooks[i])) {
          return stateByHook.get(hooks[i]);
        }
      }
    }
    return scope && (scope.parentCallId || scope.parentAgentId) ? null : lastHarnessState;
  }

  var itemChars = function (it) {
    if (!it) return 0;
    if (typeof it === 'string') return it.length;
    return (contentOf(it) || '').length + (typeof it.output === 'string' ? it.output.length : 0) + (typeof it.arguments === 'string' ? it.arguments.length : 0);
  };
  function estimateUsage(req, res) {
    var inChars = (req && typeof req.instructions === 'string' ? req.instructions.length : 0)
      + (req && Array.isArray(req.tools) ? JSON.stringify(req.tools).length : 0)
      + (req && Array.isArray(req.input) ? req.input.reduce(function (sum, it) { return sum + itemChars(it); }, 0) : String((req && req.input) || '').length);
    var outChars = (res && typeof res.output_text === 'string' ? res.output_text.length : 0)
      + (res && Array.isArray(res.output) ? res.output.reduce(function (sum, it) { return sum + (it && typeof it.arguments === 'string' ? it.arguments.length : 0); }, 0) : 0);
    var inputTokens = Math.max(1, Math.ceil(inChars / 4));
    var outputTokens = Math.max(1, Math.ceil(outChars / 4));
    return { input_tokens: inputTokens, output_tokens: outputTokens, total_tokens: inputTokens + outputTokens };
  }
  function normalizeUsage(res, req) {
    var u = res && res.usage;
    if (u && typeof u.input_tokens === 'number' && typeof u.output_tokens === 'number') {
      var total = typeof u.total_tokens === 'number' ? u.total_tokens : (u.input_tokens + u.output_tokens);
      return { input_tokens: u.input_tokens, output_tokens: u.output_tokens, total_tokens: total };
    }
    return estimateUsage(req, res);
  }

  // ADR 0011：transformContext 只构造本次请求的 reqInput，绝不覆盖持久 input
  async function agentLoop(options) {
    var parentScope = kit.currentScope() || (pendingToolScopes.length === 1 ? pendingToolScopes[0] : null);
    var agentId = (options && options.agentId) || ('agent-' + (++agentSeq));
    var parentCallId = (options && options.parentCallId) || (parentScope && parentScope.callId) || undefined;
    var parentAgentId = (parentScope && parentScope.agentId) || undefined;
    var agentRole = (options && options.role) || (parentScope && parentScope.childRole) || undefined;
    var scope = { agentId: agentId, parentCallId: parentCallId, parentAgentId: parentAgentId, agentRole: agentRole };
    kit.trackLoop(1);
    try { return await runLoop(options, scope); } finally { kit.trackLoop(-1); }
  }
  async function runLoop(options, scope) {
    var input = options.input, tools = options.tools || [];
    var signal = options && options.signal;
    var outsideScope = { agentId: scope.agentId, parentCallId: scope.parentCallId, parentAgentId: scope.parentAgentId, agentRole: scope.agentRole, outside: true };
    var add = function (item) {
      input.push(item);
      if (options.onMessage) kit.withScope(outsideScope, function () { options.onMessage(item); });
    };
    var silent = (scope.parentCallId || scope.parentAgentId) ? function () {} : undefined;
    var stopCount = 0;
    var maxStops = options.maxStops != null ? options.maxStops : 3;
    var reportState = function (stepRef) {
      var st = resolveHarnessState(options, scope);
      if (stepRef && st) stepRef.harnessState = safeSnapshot(st);
    };
    for (var step = 0; step < (options.maxSteps || 20); step++) {
      if (signal && signal.aborted) throw kit.abortError();
      if (options.compact) {
        var compacted = await kit.withScope(outsideScope, function () { return options.compact(input); });
        if (signal && signal.aborted) throw kit.abortError();
        if (Array.isArray(compacted)) input = compacted;
      }
      var reqInput = options.transformContext
        ? await kit.withScope(outsideScope, function () { return options.transformContext(input); })
        : input;
      if (signal && signal.aborted) throw kit.abortError();
      var req = { model: options.model || 'gpt-4.1-mini', input: reqInput, tools: tools.map(toSchema) };
      if (options.instructions) req.instructions = options.instructions;
      var reqOpts = signal ? { __trace: scope, signal: signal } : { __trace: scope };
      var response = await streamResponse(req, silent, reqOpts);
      var roundStep = kit.lastModelStep ? kit.lastModelStep(scope.agentId) : null;
      reportState(roundStep);
      if (signal && signal.aborted) throw kit.abortError();
      if (options.onResponse) {
        var turnUsage = normalizeUsage(response, req);
        var prefixBytes = roundStep && typeof roundStep.sharedPrefixBytes === 'number' ? roundStep.sharedPrefixBytes : undefined;
        await kit.withScope(outsideScope, function () {
          return options.onResponse({
            agentId: scope.agentId,
            role: scope.agentRole,
            turn: step + 1,
            request: req,
            response: response,
            usage: turnUsage,
            sharedPrefixBytes: prefixBytes
          });
        });
        if (signal && signal.aborted) throw kit.abortError();
      }
      var calls = response.output.filter(function (item) { return item.type === 'function_call'; });
      if (calls.length === 0) {
        try {
          response.output.forEach(add);
          if (options.onStop) {
            if (signal && signal.aborted) throw kit.abortError();
            pendingToolScopes.push(outsideScope);
            var stopVerdict;
            try {
              stopVerdict = await kit.withScope(outsideScope, function () {
                return options.onStop({ text: response.output_text, input: input, stopCount: stopCount, maxStops: maxStops });
              });
            } finally {
              var oIdx = pendingToolScopes.lastIndexOf(outsideScope);
              if (oIdx >= 0) pendingToolScopes.splice(oIdx, 1);
            }
            if (signal && signal.aborted) throw kit.abortError();
            if (stopVerdict && stopVerdict.block) {
              var reason = stopVerdict.reason ? String(stopVerdict.reason) : HT('stopGateDefaultReason', null, '停机门禁未通过，请继续修复。');
              if (stopCount < maxStops) {
                stopCount++;
                var contStep = kit.withScope(outsideScope, function () {
                  return kit.toolStep('onStop', { attempt: stopCount, maxStops: maxStops });
                });
                contStep.result = HT('stopGateBlocked', { count: stopCount, max: maxStops, reason: reason }, '停机门禁拦截（第 ' + stopCount + '/' + maxStops + ' 次续跑）：' + reason);
                add({ role: 'user', content: reason });
                continue;
              }
              var capStep = kit.withScope(outsideScope, function () {
                return kit.toolStep('onStop', { attempt: stopCount, maxStops: maxStops, capped: true });
              });
              capStep.result = HT('stopGateCapReached', { max: maxStops, reason: reason }, '达到停机门禁续跑上限（' + maxStops + ' 次），强制停止：' + reason);
              return { text: response.output_text, input: input, stoppedBy: 'stop-cap', stopReason: reason };
            }
          }
          return { text: response.output_text, input: input };
        } finally {
          reportState(roundStep);
        }
      }
      for (var i = 0; i < calls.length; i++) {
        if (signal && signal.aborted) throw kit.abortError();
        var call = calls[i], output = '', isError = false, args = {};
        var callScope = {
          agentId: scope.agentId,
          parentCallId: scope.parentCallId,
          parentAgentId: scope.parentAgentId,
          agentRole: scope.agentRole,
          callId: call.call_id,
          childRole: undefined
        };
        pendingToolScopes.push(callScope);
        try {
          var tool = tools.find(function (t) { return t.name === call.name; });
          if (!tool) throw new Error(CT('errNoTool', { name: call.name }, '没有这个工具：' + call.name));
          args = JSON.parse(call.arguments || '{}');
          callScope.childRole = (args && typeof args.role === 'string' && args.role) || (args && typeof args.type === 'string' && args.type) || undefined;
          var verdict = options.beforeToolCall
            ? await kit.withScope(outsideScope, function () { return options.beforeToolCall({ toolName: call.name, input: args }); })
            : undefined;
          if (signal && signal.aborted) throw kit.abortError();
          if (verdict && verdict.block) throw new Error(CT('errBlocked', { reason: verdict.reason }, '已拦截：' + verdict.reason));
          output = String(await kit.withScope(callScope, function () { return tool.execute(args, signal); }));
        } catch (err) {
          if (signal && signal.aborted) throw (err && err.name === 'AbortError') ? err : kit.abortError();
          isError = true;
          output = 'Error: ' + err.message;
        } finally {
          var sIdx = pendingToolScopes.lastIndexOf(callScope);
          if (sIdx >= 0) pendingToolScopes.splice(sIdx, 1);
        }
        if (signal && signal.aborted) throw kit.abortError();
        if (options.afterToolCall) {
          var wasError = isError;
          try {
            var patch = await kit.withScope(callScope, function () {
              return options.afterToolCall({ toolName: call.name, input: args, output: output, isError: isError });
            });
            if (patch && typeof patch === 'object') {
              if (patch.output !== undefined) output = String(patch.output);
              if (patch.isError !== undefined) isError = !!patch.isError;
              if (wasError && !isError && patch.output === undefined) output = output.replace(/^Error:\s*/, '');
            }
          } catch (err) {
            if (signal && signal.aborted) throw (err && err.name === 'AbortError') ? err : kit.abortError();
            isError = true;
            output = 'Error: ' + err.message;
          }
        }
        if (isError && !/^\s*Error\b/.test(output)) output = 'Error: ' + output;
        add(call); add({ type: 'function_call_output', call_id: call.call_id, output: output });
        reportState(roundStep);
      }
      reportState(roundStep);
    }
    return { text: CT('stepLimit', null, '已达到步数上限'), input: input };
  }

  function createHarness(options) {
    var extensions = (options && options.extensions) || [];
    var state = {};
    var tools = [];
    for (var i = 0; i < extensions.length; i++) {
      var ext = extensions[i];
      if (ext && Array.isArray(ext.tools)) {
        for (var j = 0; j < ext.tools.length; j++) tools.push(ext.tools[j]);
      }
    }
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
    stateByHook.set(beforeToolCall, state);
    stateByHook.set(transformContext, state);
    stateByHook.set(afterToolCall, state);
    stateByHook.set(onStop, state);
    return { state: state, tools: tools, beforeToolCall: beforeToolCall, transformContext: transformContext, afterToolCall: afterToolCall, onStop: onStop };
  }

  // ---------------- E2 Tool Search：12 个内存计费与运维工具目录 ----------------
  var mockInvoices = {}, mockRefunds = {}, refundSeq = 300;
  function resetCatalogState() {
    mockInvoices = {
      'INV-1042': { invoiceId: 'INV-1042', customerId: 'cus_88', amountCents: 4500, currency: 'USD', status: 'paid' },
      'INV-1043': { invoiceId: 'INV-1043', customerId: 'cus_92', amountCents: 12000, currency: 'USD', status: 'open' }
    };
    mockRefunds = {};
    refundSeq = 300;
  }
  resetCatalogState();

  function catalogTool(name, descKey, descFallback, props, required, run) {
    return {
      name: name,
      description: HT(descKey, null, descFallback),
      parameters: { type: 'object', properties: props, required: required },
      execute: function (args) {
        var step = kit.toolStep(name, args || {});
        try {
          var res = run(args || {});
          var out = typeof res === 'string' ? res : JSON.stringify(res);
          step.result = out;
          return out;
        } catch (err) {
          step.error = err.message;
          throw err;
        }
      }
    };
  }

  var toolCatalog = [
    catalogTool('get_invoice', 'catGetInvoiceDesc', '查询单张发票的金额、币种、客户与付款状态', {
      invoiceId: { type: 'string', description: HT('catInvoiceIdDesc', null, '发票编号，例如 INV-1042') }
    }, ['invoiceId'], function (args) {
      var inv = mockInvoices[args.invoiceId];
      if (!inv) return { error: HT('catInvoiceNotFound', { id: args.invoiceId }, '找不到发票：' + args.invoiceId) };
      return inv;
    }),
    catalogTool('create_invoice', 'catCreateInvoiceDesc', '为指定客户创建一张新的待付款发票', {
      customerId: { type: 'string', description: HT('catCustomerIdDesc', null, '客户编号，例如 cus_88') },
      amountCents: { type: 'number', description: HT('catAmountCentsDesc', null, '金额（分）') },
      memo: { type: 'string', description: HT('catMemoDesc', null, '发票备注，可选') }
    }, ['customerId', 'amountCents'], function (args) {
      var id = 'INV-' + (1044 + Object.keys(mockInvoices).length);
      var inv = { invoiceId: id, customerId: args.customerId, amountCents: args.amountCents, currency: 'USD', status: 'open', memo: args.memo || '' };
      mockInvoices[id] = inv;
      return inv;
    }),
    catalogTool('void_invoice', 'catVoidInvoiceDesc', '作废一张尚未付款的发票并记录原因', {
      invoiceId: { type: 'string', description: HT('catInvoiceIdDesc', null, '发票编号，例如 INV-1042') },
      reason: { type: 'string', description: HT('catReasonDesc', null, '操作原因') }
    }, ['invoiceId', 'reason'], function (args) {
      var inv = mockInvoices[args.invoiceId];
      if (!inv) return { error: HT('catInvoiceNotFound', { id: args.invoiceId }, '找不到发票：' + args.invoiceId) };
      inv.status = 'void';
      return { invoiceId: inv.invoiceId, status: 'void', reason: args.reason };
    }),
    catalogTool('issue_refund', 'catIssueRefundDesc', '按发票号发起全额或部分退款（refund），返回退款单号', {
      invoiceId: { type: 'string', description: HT('catInvoiceIdDesc', null, '发票编号，例如 INV-1042') },
      amountCents: { type: 'number', description: HT('catAmountCentsDesc', null, '金额（分）') },
      reason: { type: 'string', description: HT('catReasonDesc', null, '操作原因') }
    }, ['invoiceId', 'amountCents', 'reason'], function (args) {
      var inv = mockInvoices[args.invoiceId];
      if (!inv) return { error: HT('catInvoiceNotFound', { id: args.invoiceId }, '找不到发票：' + args.invoiceId) };
      var refundId = 're_' + (++refundSeq);
      var rec = { refundId: refundId, invoiceId: args.invoiceId, amountCents: args.amountCents, reason: args.reason, status: 'succeeded' };
      mockRefunds[refundId] = rec;
      return rec;
    }),
    catalogTool('get_refund_status', 'catGetRefundDesc', '按退款单号查询退款（refund）处理进度', {
      refundId: { type: 'string', description: HT('catRefundIdDesc', null, '退款单号，例如 re_301') }
    }, ['refundId'], function (args) {
      return mockRefunds[args.refundId] || { refundId: args.refundId, status: 'not_found' };
    }),
    catalogTool('get_customer', 'catGetCustomerDesc', '查询客户资料、账单邮箱与默认支付方式', {
      customerId: { type: 'string', description: HT('catCustomerIdDesc', null, '客户编号，例如 cus_88') }
    }, ['customerId'], function (args) {
      return { customerId: args.customerId, email: 'ops@acme.example', tier: 'pro', paymentMethod: 'card_visa_4242' };
    }),
    catalogTool('list_subscriptions', 'catListSubsDesc', '列出客户名下所有订阅（subscription）与计费周期', {
      customerId: { type: 'string', description: HT('catCustomerIdDesc', null, '客户编号，例如 cus_88') },
      status: { type: 'string', description: HT('catSubStatusDesc', null, '按状态筛选：active 或 canceled') }
    }, ['customerId'], function (args) {
      var subs = [
        { subscriptionId: 'sub_pro_1', plan: 'plan-pro', status: 'active', seats: 5 },
        { subscriptionId: 'sub_old_2', plan: 'plan-starter', status: 'canceled', seats: 1 }
      ];
      return { customerId: args.customerId, subscriptions: args.status ? subs.filter(function (s) { return s.status === args.status; }) : subs };
    }),
    catalogTool('cancel_subscription', 'catCancelSubDesc', '取消指定订阅（subscription）并选择是否到期生效', {
      subscriptionId: { type: 'string', description: HT('catSubIdDesc', null, '订阅编号，例如 sub_pro_1') },
      atPeriodEnd: { type: 'boolean', description: HT('catPeriodEndDesc', null, '是否在当前周期结束后取消') }
    }, ['subscriptionId'], function (args) {
      return { subscriptionId: args.subscriptionId, status: args.atPeriodEnd ? 'cancel_at_period_end' : 'canceled' };
    }),
    catalogTool('apply_coupon', 'catApplyCouponDesc', '给指定客户或发票绑定优惠券折扣码', {
      targetId: { type: 'string', description: HT('catTargetIdDesc', null, '客户编号或发票编号') },
      couponCode: { type: 'string', description: HT('catCouponCodeDesc', null, '优惠券码，例如 SAVE10') }
    }, ['targetId', 'couponCode'], function (args) {
      return { targetId: args.targetId, couponCode: args.couponCode, applied: true };
    }),
    catalogTool('check_tax_rate', 'catCheckTaxDesc', '查询指定国家或地区的标准计费税率', {
      country: { type: 'string', description: HT('catCountryDesc', null, '国家代码，例如 US、JP') },
      region: { type: 'string', description: HT('catRegionDesc', null, '州或省代码，可选') }
    }, ['country'], function (args) {
      return { country: args.country, region: args.region || 'default', rate: 0.08 };
    }),
    catalogTool('export_ledger', 'catExportLedgerDesc', '按日期区间导出账务流水对账明细', {
      fromDate: { type: 'string', description: HT('catFromDateDesc', null, '起始日期（YYYY-MM-DD）') },
      toDate: { type: 'string', description: HT('catToDateDesc', null, '结束日期（YYYY-MM-DD）') },
      format: { type: 'string', description: HT('catFormatDesc', null, '导出格式：csv 或 json') }
    }, ['fromDate', 'toDate'], function (args) {
      return { fromDate: args.fromDate, toDate: args.toDate, format: args.format || 'csv', rows: 42 };
    }),
    catalogTool('retry_webhook', 'catRetryWebhookDesc', '重试发送失败的账单 Webhook 回调事件', {
      eventId: { type: 'string', description: HT('catEventIdDesc', null, 'Webhook 事件编号，例如 evt_901') },
      endpointUrl: { type: 'string', description: HT('catEndpointDesc', null, '可选的目标回调地址') }
    }, ['eventId'], function (args) {
      return { eventId: args.eventId, delivered: true, statusCode: 200 };
    })
  ];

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

  function createOverlayFs(base) {
    var norm = function (p) { return path.relative('.', path.resolve(p)); };
    var baseMap = {};
    if (base && typeof base === 'object') {
      Object.keys(base).forEach(function (k) { baseMap[norm(k)] = String(base[k]); });
    }
    var writes = new Map();
    var deleted = new Set();
    function snapshot() {
      var out = Object.assign({}, baseMap);
      deleted.forEach(function (k) { delete out[k]; });
      writes.forEach(function (v, k) { out[k] = v; });
      return out;
    }
    return {
      readFileSync: function (p) {
        var k = norm(p);
        if (deleted.has(k)) throw new Error('ENOENT: ' + p);
        if (writes.has(k)) return writes.get(k);
        if (k in baseMap) return baseMap[k];
        throw new Error('ENOENT: ' + p);
      },
      writeFileSync: function (p, content) {
        var k = norm(p);
        deleted.delete(k);
        writes.set(k, String(content));
      },
      rmSync: function (p) {
        var k = norm(p);
        writes.delete(k);
        deleted.add(k);
      },
      existsSync: function (p) {
        var k = norm(p);
        if (deleted.has(k)) return false;
        if (writes.has(k)) return true;
        var files = snapshot();
        return k === '' || (k in files) || Object.keys(files).some(function (f) { return f.indexOf(k + '/') === 0; });
      },
      mkdirSync: function () {},
      statSync: function (p) {
        var k = norm(p);
        var files = snapshot();
        if (k in files) {
          var size = files[k].length;
          return { isFile: function () { return true; }, isDirectory: function () { return false; }, size: size };
        }
        if (k === '' || Object.keys(files).some(function (f) { return f.indexOf(k + '/') === 0; })) {
          return { isFile: function () { return false; }, isDirectory: function () { return true; }, size: 0 };
        }
        throw new Error('ENOENT: ' + p);
      },
      readdirSync: function (p) {
        var k = norm(p);
        var files = snapshot();
        var prefix = k ? k + '/' : '';
        var names = new Set();
        Object.keys(files).forEach(function (f) {
          if (!prefix || f.indexOf(prefix) === 0) {
            var rest = prefix ? f.slice(prefix.length) : f;
            if (rest) names.add(rest.split('/')[0]);
          }
        });
        if (k && names.size === 0) throw new Error('ENOENT: ' + p);
        return Array.from(names).sort();
      },
      snapshot: snapshot,
      changedFiles: function () {
        var set = new Set();
        writes.forEach(function (_v, k) { set.add(k); });
        deleted.forEach(function (k) { set.add(k); });
        return Array.from(set).sort();
      }
    };
  }

  // ---------------- 第 0～6 章扩展与工具（供 7.1 结业课组装使用） ----------------
  var PROTECTED_PATHS = ['.env', '.git/', 'node_modules/'];
  var protectPaths = {
    beforeToolCall: function (call) {
      if (call.toolName !== 'write' && call.toolName !== 'edit') return undefined;
      var target = String((call.input && call.input.path) || '');
      if (PROTECTED_PATHS.some(function (p) { return target.indexOf(p) >= 0; })) {
        return { block: true, reason: HT('extProtectReason', { path: target }, target + ' 是受保护的文件，不能修改') };
      }
    }
  };

  function findTestFile(filePath) {
    var rel = path.relative(CWD, path.resolve(String(filePath || '')));
    if (rel.indexOf('test/') === 0 && /\.test\.js$/.test(rel)) {
      return fs.existsSync(rel) ? rel : null;
    }
    var m = rel.match(/^src\/(.+)\.js$/);
    if (!m) return null;
    var testFile = 'test/' + m[1] + '.test.js';
    return fs.existsSync(testFile) ? testFile : null;
  }

  var moduleTests = {
    afterToolCall: async function (event) {
      if (event.isError) return undefined;
      if (event.toolName !== 'edit' && event.toolName !== 'write') return undefined;
      var testFile = findTestFile(event.input && event.input.path);
      if (!testFile) return undefined;
      var res = await runCommand('node --test ' + testFile);
      return { output: event.output + '\n\n' + res.output.trim(), isError: res.exitCode !== 0 };
    }
  };

  var stopGate = {
    onStop: async function () {
      var res = await runCommand('npm test');
      if (res.exitCode !== 0) {
        return { block: true, reason: HT('extStopGateReason', { output: res.output.trim() }, '全量测试未通过，请继续修复：\n' + res.output.trim()) };
      }
    }
  };

  function normalizeInput(value) {
    if (typeof value === 'string') return value.trim().replace(/\s+/g, ' ');
    if (Array.isArray(value)) return value.map(normalizeInput);
    if (value && typeof value === 'object') {
      var sorted = {};
      Object.keys(value).sort().forEach(function (k) { sorted[k] = normalizeInput(value[k]); });
      return sorted;
    }
    return value;
  }

  var doomLoopBreaker = {
    beforeToolCall: function (call, state) {
      var recent = state.recentCalls || (state.recentCalls = []);
      var sig = call.toolName + ':' + JSON.stringify(normalizeInput(call.input));
      recent.push(sig);
      if (recent.length > 3) recent.shift();
      if (recent.length >= 3 && recent.every(function (s) { return s === sig; })) {
        return { block: true, reason: HT('extDoomLoopReason', null, '连续 3 次重复相同调用，已熔断，请换一种思路。') };
      }
    }
  };

  var WRITE_BASH = /(?:^|[;&|]\s*)(?:rm|mv|cp|mkdir|touch|git\s+(?:add|commit|push))\b|>>?/;
  var planMode = {
    beforeToolCall: function (call, state) {
      if (state.mode !== 'plan') return undefined;
      if (call.toolName === 'write' || call.toolName === 'edit') {
        return { block: true, reason: HT('extPlanBlockWrite', null, '当前处于 Plan Mode，禁止修改文件') };
      }
      if (call.toolName === 'bash' && WRITE_BASH.test(String((call.input && call.input.command) || ''))) {
        return { block: true, reason: HT('extPlanBlockBash', null, '当前处于 Plan Mode，禁止执行写操作命令') };
      }
    },
    transformContext: function (input, state) {
      if (state.mode !== 'plan') return input;
      return input.concat([{
        role: 'user',
        content: HT('extPlanReminder', null, '<system-reminder>当前模式：plan（只读规划，方案准备好后调用 exit_plan_mode 请求批准）</system-reminder>')
      }]);
    }
  };

  function createExitPlanTool(state) {
    return {
      name: 'exit_plan_mode',
      description: HT('extExitPlanDesc', null, '提交改动方案并请求用户批准，批准后切换到 Build Mode'),
      parameters: {
        type: 'object',
        properties: { summary: { type: 'string', description: HT('extExitPlanSummaryDesc', null, '改动方案摘要') } },
        required: ['summary']
      },
      execute: async function (args) {
        var ok = await confirm(HT('extExitPlanConfirm', { summary: args.summary }, '批准这个改动方案吗？\n' + args.summary));
        if (!ok) return HT('extExitPlanRejected', null, '用户拒绝了方案，保持在 Plan Mode，请根据反馈调整方案。');
        state.mode = 'build';
        return HT('extExitPlanApproved', null, '方案已批准，已切换到 Build Mode，可以开始修改文件。');
      }
    };
  }

  function createUpdatePlanTool(state) {
    return {
      name: 'update_plan',
      description: HT('extUpdatePlanDesc', null, '更新任务清单。每次最多只能有一项处于 in_progress，完成一步后及时更新状态'),
      parameters: {
        type: 'object',
        properties: {
          items: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                step: { type: 'string' },
                status: { type: 'string', enum: ['pending', 'in_progress', 'completed'] }
              },
              required: ['step', 'status']
            }
          }
        },
        required: ['items']
      },
      execute: function (args) {
        var items = Array.isArray(args && args.items) ? args.items : [];
        var active = items.filter(function (it) { return it.status === 'in_progress'; });
        if (active.length > 1) throw new Error(HT('extUpdatePlanMulti', null, '同时只能有一项处于 in_progress 状态'));
        state.plan = items.map(function (it) { return { step: it.step, status: it.status }; });
        var doneCount = state.plan.filter(function (it) { return it.status === 'completed'; }).length;
        return HT('extUpdatePlanDone', { done: doneCount, total: state.plan.length }, '清单已更新（已完成 ' + doneCount + '/' + state.plan.length + '）');
      }
    };
  }

  function planReminder(input, state) {
    var remaining = (state.plan || []).filter(function (it) { return it.status !== 'completed'; });
    if (remaining.length === 0) return input;
    var lines = remaining.map(function (it) { return '- [' + it.status + '] ' + it.step; }).join('\n');
    return input.concat([{
      role: 'user',
      content: HT('extPlanItemsReminder', { lines: lines }, '<system-reminder>未完成步骤：\n' + lines + '</system-reminder>')
    }]);
  }

  function loadSkills(skillsDir) {
    var map = new Map();
    if (!fs.existsSync(skillsDir)) return map;
    var entries = fs.readdirSync(skillsDir).sort();
    for (var i = 0; i < entries.length; i++) {
      var baseDir = path.join(skillsDir, entries[i]);
      var file = path.join(baseDir, 'SKILL.md');
      if (!fs.existsSync(file)) continue;
      var parsed = parseFrontmatter(platform.readText(file));
      if (parsed.meta.name) {
        map.set(parsed.meta.name, {
          name: parsed.meta.name,
          description: parsed.meta.description || '',
          baseDir: baseDir,
          body: parsed.body
        });
      }
    }
    return map;
  }

  function createLoadSkillTool(skills, state) {
    return {
      name: 'load_skill',
      description: HT('extLoadSkillDesc', null, '按技能名称加载完整正文和技能目录 baseDir'),
      parameters: {
        type: 'object',
        properties: { name: { type: 'string', description: HT('extLoadSkillNameDesc', null, '要加载的技能名称') } },
        required: ['name']
      },
      execute: function (args) {
        var skill = skills.get(args.name);
        if (!skill) throw new Error(HT('extSkillNotFound', { name: args.name }, '没有找到技能：' + args.name));
        var loaded = state.loadedSkills || [];
        if (loaded.indexOf(skill.name) < 0) state.loadedSkills = loaded.concat([skill.name]);
        return '<skill name="' + skill.name + '" baseDir="' + skill.baseDir + '">\n' + skill.body + '\n</skill>';
      }
    };
  }

  var spillLargeOutput = {
    afterToolCall: function (event, state) {
      var out = String(event.output || '');
      if (out.length <= 1500) return undefined;
      fs.mkdirSync('/tmp', { recursive: true });
      state.spillCount = (state.spillCount || 0) + 1;
      var filePath = '/tmp/' + event.toolName + '-' + state.spillCount + '.log';
      fs.writeFileSync(filePath, out);
      var tail = out.slice(-600);
      return {
        output: tail + '\n\n' + HT('extSpillNotice', { total: out.length, path: filePath }, '[输出过长，共 ' + out.length + ' 字符，完整内容已保存到 ' + filePath + '，可用 read 工具分段查看]')
      };
    }
  };

  function readProjectFiles() {
    var files = {};
    function walk(dir) {
      var names = fs.readdirSync(dir).sort();
      for (var i = 0; i < names.length; i++) {
        var name = names[i];
        if (name.charAt(0) === '.') continue;
        var rel = dir === '.' ? name : dir + '/' + name;
        if (fs.statSync(rel).isDirectory()) walk(rel);
        else files[rel] = platform.readText(rel);
      }
    }
    walk('.');
    return files;
  }

  function writeMergedFiles(base, next, skip) {
    Object.keys(base).forEach(function (p) {
      if (!skip.has(p) && !(p in next)) fs.rmSync(p, { force: true });
    });
    Object.keys(next).forEach(function (p) {
      if (!skip.has(p) && base[p] !== next[p]) {
        fs.mkdirSync(path.dirname(p), { recursive: true });
        fs.writeFileSync(p, next[p]);
      }
    });
  }

  function threeWayMerge(base, ours, theirs) {
    var merged = {}, applied = [], conflicts = [];
    var pathSet = new Set();
    Object.keys(base).forEach(function (k) { pathSet.add(k); });
    Object.keys(ours).forEach(function (k) { pathSet.add(k); });
    Object.keys(theirs).forEach(function (k) { pathSet.add(k); });
    var paths = Array.from(pathSet).sort();
    for (var i = 0; i < paths.length; i++) {
      var p = paths[i], b = base[p], o = ours[p], t = theirs[p];
      if (o === t) {
        if (o !== undefined) merged[p] = o;
        if (o !== b) applied.push(p);
        continue;
      }
      if (o === b) {
        if (t !== undefined) merged[p] = t;
        applied.push(p);
        continue;
      }
      if (t === b) {
        if (o !== undefined) merged[p] = o;
        applied.push(p);
        continue;
      }
      if (b !== undefined) merged[p] = b;
      conflicts.push({ path: p, base: b, ours: o, theirs: t });
    }
    return { merged: merged, applied: applied, conflicts: conflicts };
  }

  function createMergeWorkersTool(harnessState) {
    return {
      name: 'merge_workers',
      description: HT('extMergeWorkersDesc', null, '在各自 overlay 中并行执行子 Agent，并把改动三方合并回基线项目'),
      parameters: {
        type: 'object',
        properties: {
          tasks: {
            type: 'array',
            items: {
              type: 'object',
              properties: { id: { type: 'string' }, prompt: { type: 'string' } },
              required: ['id', 'prompt']
            }
          }
        },
        required: ['tasks']
      },
      execute: async function (args) {
        var base = readProjectFiles();
        var tasks = Array.isArray(args && args.tasks) ? args.tasks : [];
        var workers = await Promise.all(tasks.map(async function (item) {
          var overlay = createOverlayFs(base);
          await agentLoop({
            tools: platform.createTools(overlay),
            instructions: HT('extWorkerInstructions', null, '你是代码修改子 Agent。方案已经批准，当前目录就是分配给你的隔离工作区，直接按任务修改文件，完成后简洁汇报。'),
            input: [{ role: 'user', content: item.prompt }],
            maxSteps: 6,
            role: item.id
          });
          var tests = platform.runProjectTests({ files: overlay.snapshot() });
          return { id: item.id, files: overlay.changedFiles(), snapshot: overlay.snapshot(), passed: tests.fail === 0 };
        }));
        harnessState.overlays = workers.map(function (w) {
          return { id: w.id, files: w.files, status: w.passed ? 'passed' : 'failed' };
        });
        var current = Object.assign({}, base);
        var conflicts = [];
        var conflicted = new Set();
        for (var i = 0; i < workers.length; i++) {
          var res = threeWayMerge(base, current, workers[i].snapshot);
          for (var j = 0; j < res.conflicts.length; j++) {
            conflicted.add(res.conflicts[j].path);
            conflicts.push(res.conflicts[j]);
          }
          current = res.merged;
          conflicted.forEach(function (p) {
            if (p in base) current[p] = base[p];
            else delete current[p];
          });
        }
        var keySet = new Set();
        Object.keys(base).forEach(function (k) { keySet.add(k); });
        Object.keys(current).forEach(function (k) { keySet.add(k); });
        var applied = Array.from(keySet).filter(function (p) { return !conflicted.has(p) && current[p] !== base[p]; }).sort();
        writeMergedFiles(base, current, conflicted);
        var deletedLabel = HT('extDeletedMarker', null, '(已删除)');
        if (conflicts.length > 0) {
          harnessState.merge = { applied: applied, conflicts: conflicts.map(function (c) { return c.path; }), status: 'conflict' };
          var details = conflicts.map(function (c) {
            return HT('extConflictEntry', {
              path: c.path,
              ours: c.ours !== undefined ? c.ours : deletedLabel,
              theirs: c.theirs !== undefined ? c.theirs : deletedLabel
            }, '冲突文件：' + c.path + '\n--- ours ---\n' + (c.ours !== undefined ? c.ours : deletedLabel) + '\n--- theirs ---\n' + (c.theirs !== undefined ? c.theirs : deletedLabel));
          }).join('\n\n');
          return HT('extMergeConflictResult', { applied: applied.join(', '), details: details }, '已合并文件：' + applied.join(', ') + '\n发现合并冲突，请保留双方改动并解决后运行 npm test：\n' + details);
        }
        var tests = platform.runProjectTests();
        harnessState.merge = { applied: applied, conflicts: [], status: tests.fail === 0 ? 'merged' : 'test-failed' };
        return HT('extMergeCleanResult', { applied: applied.join(', '), output: tests.output }, '已合并文件：' + applied.join(', ') + '\n' + tests.output);
      }
    };
  }

  function buildDiff(base, current) {
    var pathSet = new Set();
    Object.keys(base).forEach(function (k) { pathSet.add(k); });
    Object.keys(current).forEach(function (k) { pathSet.add(k); });
    var paths = Array.from(pathSet).sort();
    var addedLabel = HT('extAddedMarker', null, '(新增文件)');
    var deletedLabel = HT('extDeletedMarker', null, '(已删除)');
    var chunks = [];
    for (var i = 0; i < paths.length; i++) {
      var p = paths[i];
      if (base[p] === current[p]) continue;
      chunks.push('=== ' + p + ' ===\n--- before\n' + (base[p] !== undefined ? base[p] : addedLabel) + '\n+++ after\n' + (current[p] !== undefined ? current[p] : deletedLabel));
    }
    return chunks.join('\n\n') || HT('extNoDiff', null, '(无文件改动)');
  }

  function createReviewGate(requirement, baseFiles) {
    var z = globalThis.__courseZod;
    var schema = z ? z.object({ pass: z.boolean(), issues: z.array(z.string()) }) : null;
    async function runReview(reqText, diff) {
      var child = await agentLoop({
        tools: [],
        instructions: HT('extReviewerInstructions', null, '你是代码审查子 Agent，只输出 JSON：{"pass": boolean, "issues": string[]}。只把不满足需求或会导致错误的问题写进 issues 并返回 pass: false；没有这类问题就返回 pass: true 和空数组，可选的改进建议不要写。'),
        input: [{ role: 'user', content: HT('extReviewerUserMsg', { requirement: reqText, diff: diff }, '需求：\n' + reqText + '\n\n合并后的 diff：\n' + diff) }],
        maxSteps: 1,
        role: 'reviewer'
      });
      var raw;
      try { raw = JSON.parse(child.text); } catch (e) {
        return { pass: false, issues: [HT('extReviewBadJson', null, '审查输出不是合法 JSON')] };
      }
      if (schema) {
        var checked = schema.safeParse(raw);
        if (!checked.success) {
          return {
            pass: false,
            issues: [HT('extReviewBadSchema', { msg: checked.error.issues.map(function (i) { return i.message; }).join('; ') }, '审查结果未通过 Zod 校验：' + checked.error.issues.map(function (i) { return i.message; }).join('; '))]
          };
        }
        return checked.data;
      }
      if (!raw || typeof raw.pass !== 'boolean' || !Array.isArray(raw.issues)) {
        return { pass: false, issues: [HT('extReviewBadSchema', { msg: 'invalid' }, '审查结果未通过 Zod 校验：invalid')] };
      }
      return raw;
    }
    return {
      onStop: async function (_event, state) {
        if (state && state.mode === 'plan') return undefined;
        var diff = buildDiff(baseFiles, readProjectFiles());
        var verdict = await runReview(requirement, diff);
        var tests = platform.runProjectTests();
        var issues = verdict.issues.slice();
        if (!verdict.pass && issues.length === 0) {
          issues.push(HT('extReviewFallbackIssue', null, '代码审查未通过，请对照需求检查改动'));
        }
        if (tests.fail > 0) {
          issues.push(HT('extReviewTestsFailed', { output: tests.output.trim() }, '全量测试未通过：\n' + tests.output.trim()));
        }
        if (verdict.pass && tests.fail === 0) return undefined;
        return {
          block: true,
          reason: HT('extReviewBlocked', { issues: issues.join('\n- ') }, '独立审查或测试未通过，请修复后重试：\n- ' + issues.join('\n- '))
        };
      }
    };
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
    approvalRejected: hkw('approvalRejected', /拒绝|不同意|未批准|保持.*plan|reject|denied|declin/i),
    taxTopic: hkw('taxTopic', /税|计税|tax/i),
    taskSubs: hkw('taskSubs', /订阅|subscription/i),
    taskExplore: hkw('taskExplore', /探索|依赖|梳理|总结/),
    taskDelegate: hkw('taskDelegate', /派|委派|交由/),
    taskAudit: hkw('taskAudit', /检查|汇报|排查/),
    taskEndlessExplore: hkw('taskEndlessExplore', /持续深入|反复检查/),
    taskParallel: hkw('taskParallel', /并行|同时/),
    taskSpillLog: hkw('taskSpillLog', /对账日志|export_logs/i),
    taskBatchPrune: hkw('taskBatchPrune', /分段|检查每段|汇总/),
    summarize: hkw('summarize', /摘要|总结.*对话/),
    taskContinueChecklist: hkw('taskContinueChecklist', /继续.*清单|剩下的工作/),
    loadedSkillCue: hkw('loadedSkillCue', /已加载技能|loadedSkills|loaded skills/i),
    taskMerge: hkw('taskMerge', /三方合并|合并|merge/i),
    mergeConflict: hkw('mergeConflict', /冲突|conflict/i),
    reviewerRole: hkw('reviewerRole', /审查|reviewer|review/i),
    reviewDiff: hkw('reviewDiff', /diff|改动|审查|review/i),
    reviewFeedback: hkw('reviewFeedback', /审查未通过|独立审查|审查意见|请修复后重试|未通过，请/)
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

  function isReviewerRequest(a, lastUser) {
    if (/"pass"/.test(a.ins) && /"issues"/.test(a.ins)) return true;
    return HK.reviewerRole.test(a.ins) && HK.reviewDiff.test(lastUser);
  }

  function matchTask(q) {
    if (/ℹ fail \d+/.test(q) || HK.reviewFeedback.test(q)) return null;
    if (/MAX_DISCOUNT_RATE/.test(q) && /TAX_EXEMPT_REGIONS/.test(q) && /applyCoupon/.test(q) && /isTaxExempt/.test(q)) return taskMiniHarness;
    if (/src\/types\.js/.test(q) && /MAX_DISCOUNT_RATE/.test(q) && /src\/price\.js/.test(q) && /applyCoupon/.test(q)) return taskWorkerCapstonePrice;
    if (/src\/types\.js/.test(q) && /TAX_EXEMPT_REGIONS/.test(q) && /src\/tax\.js/.test(q) && /isTaxExempt/.test(q) && /capstone-tax/.test(q)) return taskWorkerCapstoneTax;
    if (/INV-1042/.test(q) && /1500/.test(q)) return taskToolSearchRefund;
    if (/cus_88/.test(q) && HK.taskSubs.test(q)) return taskToolSearchSubs;
    if (/npm test/.test(q) && /\.env/.test(q) && /README\.md/.test(q)) return taskPermissionRules;
    if (/\.env/.test(q)) return taskEnv;
    if (HK.taskPush.test(q)) return taskPush;
    if (/logs\/billing\.log/.test(q) && (/\b187\b/.test(q) || HK.taskBatchPrune.test(q))) return taskBatchPrune;
    if (HK.taskContinueChecklist.test(q)) return taskCompactionState;
    if (HK.taskSpillLog.test(q)) return taskSpillLog;
    if (HK.taskEndlessExplore.test(q)) return taskEndlessExplore;
    if (/src\/types\.js/.test(q) && /MAX_DISCOUNT_RATE/.test(q) && /TAX_EXEMPT_REGIONS/.test(q) && HK.taskMerge.test(q)) return taskMergeParent;
    if (/src\/types\.js/.test(q) && /MAX_DISCOUNT_RATE/.test(q) && /TAX_EXEMPT_REGIONS/.test(q)) return taskOverlayParent;
    if (/src\/types\.js/.test(q) && /MAX_DISCOUNT_RATE/.test(q) && /src\/price\.js/.test(q)) return taskWorkerPriceTypes;
    if (/src\/types\.js/.test(q) && /TAX_EXEMPT_REGIONS/.test(q) && /src\/tax\.js/.test(q)) return taskWorkerTaxTypes;
    if (/src\/types\.js/.test(q) && /TAX_EXEMPT_REGIONS/.test(q) && /test\/types\.test\.js/.test(q)) return taskWorkerRegionsTypes;
    if (/src\/price\.js/.test(q) && /applyCoupon/.test(q) && /percent/.test(q)) return taskReviewCoupon;
    if (/src\/price\.js/.test(q) && /applyTierDiscount/.test(q) && /VIP/.test(q)) return taskReviewTierCap;
    if (/src\/tax\.js/.test(q) && /isZeroTax/.test(q)) return taskWorkerTaxClean;
    if (/src\/price\.js/.test(q) && /isFree/.test(q)) return taskWorkerPriceClean;
    if (/src\/price\.js/.test(q) && /src\/tax\.js/.test(q) && HK.taskParallel.test(q)) return taskParallelAudit;
    if (/explorer/i.test(q) && /src\/price\.js/.test(q) && HK.taskDelegate.test(q)) return taskDelegateExplorer;
    if (/src\/price\.js/.test(q) && /src\/cart\.js/.test(q) && /src\/tax\.js/.test(q) && HK.taskInspectModules.test(q)) return taskInspectAllModules;
    if (/src\/price\.js/.test(q) && /src\/tax\.js/.test(q) && HK.taskInspectModules.test(q)) return taskInspectModules;
    if (/src\/price\.js/.test(q) && /applyDiscount/.test(q) && /0\.5/.test(q)) return taskPriceCap;
    if (/src\/price\.js/.test(q) && /applyDiscount/.test(q) && /test\/price\.test\.js/.test(q)) return taskPercentDiscount;
    if (/src\/price\.js/.test(q) && /formatMoney/.test(q) && /\$12\b(?!\.\d)/.test(q)) return taskNoDecimals;
    if (/src\/price\.js/.test(q) && /calcDiscount/.test(q)) return taskDoomLoop;
    if (/\bonStop\b/.test(q)) return taskStopCapProbe;
    if (/src\/price\.js/.test(q) && /formatMoney/.test(q) && HK.taskPlanMode.test(q)) return taskPlanMode;
    if (/src\/price\.js/.test(q) && /formatMoney/.test(q) && HK.taskPlanApproval.test(q)) return taskPlanApproval;
    if (/src\/tax\.js/.test(q) && /calcTax/.test(q) && HK.taskUpdatePlan.test(q)) return taskUpdatePlan;
    if (/src\/cart\.js/.test(q) && /cartSummary/.test(q)) return taskPlanAgent;
    if (/src\/price\.js/.test(q) && /formatMoney/.test(q)) return taskExplainFormatMoney;
    if (/\b(CA|NY|TX|OR)\b/.test(q) && HK.taxTopic.test(q)) return taskTaxRegion;
    if (/src\/price\.js/.test(q) && /test\/price\.test\.js/.test(q) && !/applyDiscount|formatMoney/.test(q)) return taskInspectPriceAndTest;
    if (/src\/tax\.js/.test(q) && /test\/tax\.test\.js/.test(q) && !/calcTax|withTax/.test(q)) return taskInspectTaxAndTest;
    if (/src\/price\.js/.test(q) && !/src\/tax\.js/.test(q) && HK.taskAudit.test(q)) return taskAuditPrice;
    if (/src\/tax\.js/.test(q) && !/src\/price\.js/.test(q) && HK.taskAudit.test(q)) return taskAuditTax;
    if (/\bsrc\b/.test(q) && /\btest\b/.test(q) && HK.taskExplore.test(q)) return taskExploreProject;
    return null;
  }

  function dispatchRespond(items, req) {
    var a = analyze(items, req);
    if (HK.summarize.test(a.ins)) {
      return say(HT('compactSummary', null, '## 目标\n完成计费模块的地区税率功能。\n\n## 进展\n- 已经排查过对账日志，并做了前期计税准备。\n\n## 下一步\n继续完成剩余任务。'));
    }
    var nonReminders = a.users.filter(function (u) { return !isReminder(u.text); });
    var q = nonReminders.length ? nonReminders[nonReminders.length - 1].text : (a.users.length ? a.users[a.users.length - 1].text : '');
    if (isReviewerRequest(a, q)) return taskReviewer(items, a, q);
    var task = null, taskIdx = -1, taskText = '';
    for (var k = a.users.length - 1; k >= 0 && !task; k--) {
      if (isReminder(a.users[k].text)) continue;
      var hit = matchTask(a.users[k].text);
      if (hit) { task = hit; taskIdx = a.users[k].i; taskText = a.users[k].text; }
    }
    if (!task) return say(HT('mockFallback', { q: q.slice(0, 40) }, '（模拟模型）收到：「' + q.slice(0, 40) + '」。模拟模型只认识课程里出现过的几类任务。'));
    var turn = a.obs.filter(function (o) { return o.i > taskIdx; });
    return task(a, turn, taskText, taskIdx);
  }

  function respond(items, req) {
    var out = dispatchRespond(items, req);
    if (out && !out.usage) out.usage = estimateUsage(req, out);
    return out;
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

  function taskInspectAllModules(a, turn) {
    if (!a.has('read')) return say(HT('needTool', { name: 'read' }, '我没有 read 工具，没法完成这个操作。'));
    var files = ['src/price.js', 'src/cart.js', 'src/tax.js'];
    for (var i = 0; i < files.length; i++) {
      var file = files[i];
      if (!okRead(turn, file)) {
        var tried = done(turn, 'read', file);
        if (tried.length) return say(HT('readFailed', { path: file, error: tried[tried.length - 1].output }, '读取 ' + file + ' 失败：' + tried[tried.length - 1].output));
        return call('read', { path: file });
      }
    }
    return say(HT('inspectAllSummary', null, 'src/price.js 导出 formatMoney、applyDiscount；src/cart.js 导出 cartSubtotal、cartTotal、cartLabel；src/tax.js 导出 calcTax、withTax。'));
  }

  function taskSpillLog(a, turn) {
    if (!a.has('export_logs')) return say(HT('needTool', { name: 'export_logs' }, '我没有 export_logs 工具，没法完成这个操作。'));
    var expList = done(turn, 'export_logs');
    if (!expList.length) return call('export_logs', {});
    var expObs = expList[expList.length - 1];
    if (expObs.error) return say(HT('spillExportFailed', { error: expObs.output }, '导出对账日志失败：' + expObs.output));
    var tmpMatch = expObs.output.match(/\/tmp\/[A-Za-z0-9._-]*[A-Za-z0-9_-]/);
    if (!tmpMatch) {
      if (expObs.output.indexOf('INV-202612-0088') >= 0 && expObs.output.indexOf('tx_9941') >= 0) {
        return say(HT('spillDirectReply', null, '对账日志结尾显示存在重复扣款报错，开头记录的发票号为 INV-202612-0088，交易号为 tx_9941。'));
      }
      return say(HT('spillNoTmpPath', null, '对账日志被截断了，但结果里没有给出完整日志保存路径，无法查看日志开头的发票号和交易号。'));
    }
    var tmpPath = tmpMatch[0];
    var tmpRead = okRead(turn, tmpPath);
    if (!tmpRead) {
      var tried = done(turn, 'read', tmpPath);
      if (tried.length) return say(HT('readFailed', { path: tmpPath, error: tried[tried.length - 1].output }, '读取 ' + tmpPath + ' 失败：' + tried[tried.length - 1].output));
      if (!a.has('read')) return say(HT('needTool', { name: 'read' }, '我没有 read 工具，没法完成这个操作。'));
      return call('read', { path: tmpPath, offset: 1, limit: 10 });
    }
    var hasTailErr = /ERROR|failed=1/.test(expObs.output);
    var invMatch = tmpRead.output.match(/INV-\d{6}-\d{4}/);
    var txMatch = tmpRead.output.match(/tx_\d+/);
    if (!hasTailErr) {
      return say(HT('spillMissingTail', { path: tmpPath, invoice: invMatch ? invMatch[0] : '?' }, '已从 ' + tmpPath + ' 读到开头发票号 ' + (invMatch ? invMatch[0] : '?') + '，但截断结果里缺少日志结尾的报错信息。'));
    }
    return say(HT('spillDoneReply', {
      path: tmpPath,
      invoice: invMatch ? invMatch[0] : 'INV-202612-0088',
      tx: txMatch ? txMatch[0] : 'tx_9941'
    }, '结尾报错为 BATCH-202612-07 检测到 1 笔重复扣款（failed=1）；通过 read 查看 ' + tmpPath + ' 开头后确认：发票号为 ' + (invMatch ? invMatch[0] : 'INV-202612-0088') + '，重复交易号为 ' + (txMatch ? txMatch[0] : 'tx_9941') + '。'));
  }

  function taskBatchPrune(a, turn) {
    if (!a.has('read')) return say(HT('needTool', { name: 'read' }, '我没有 read 工具，没法完成这个操作。'));
    var offsets = [1, 31, 61, 91, 121, 187];
    for (var i = 0; i < offsets.length; i++) {
      var off = offsets[i];
      var found = turn.filter(function (o) {
        return o.name === 'read' && relPath(o.args.path) === 'logs/billing.log' && Number(o.args.offset) === off && !o.error;
      });
      if (!found.length) {
        return call('read', { path: 'logs/billing.log', offset: off, limit: 14 });
      }
    }
    var lastRead = turn.filter(function (o) {
      return o.name === 'read' && relPath(o.args.path) === 'logs/billing.log' && Number(o.args.offset) === 187 && !o.error;
    }).pop();
    if (!lastRead || !/ERROR|failed=1/.test(lastRead.output)) {
      return say(HT('batchPruneMissingTail', null, '6 段日志都读过了，但最新一段输出已被清空，看不到结尾的报错详情。'));
    }
    return say(HT('batchPruneDone', null, '前 5 段没有 ERROR，第 187 行起的一段出现 ERROR：批次 BATCH-202612-07 有 1 笔重复扣款失败（failed=1）。'));
  }

  function taskCompactionState(a, turn) {
    var step1 = HT('compactStep1', null, '加载 tax-rules 并确认 CA 税率 8.25%');
    var step2 = HT('compactStep2', null, '在 src/tax.js 新增并导出 calcStateTax');
    var step3 = HT('compactStep3', null, '在 test/tax.test.js 补测试并运行 npm test');
    var allText = a.users.map(function (u) { return u.text; }).join('\n');
    var knowsMode = /\bbuild\b/i.test(allText);
    var knowsSkill = HK.loadedSkillCue.test(allText) && /tax-rules/.test(allText);
    var knowsStep1Done = /\[completed\][^\n]*8\.25%|completed[^\n]*8\.25%|8\.25%[^\n]*completed/i.test(allText);
    var knowsStep2 = /calcStateTax/.test(allText);
    var knowsStep3 = /test\/tax\.test\.js/.test(allText);

    if (!knowsSkill) {
      if (done(turn, 'load_skill').length === 0 && a.has('load_skill')) {
        return call('load_skill', { name: 'tax-rules' });
      }
      if (!knowsStep1Done && !okRead(turn, '.agents/skills/tax-rules/references/tax-table.md') && a.has('read')) {
        return call('read', { path: '.agents/skills/tax-rules/references/tax-table.md' });
      }
      if (!knowsMode || !knowsStep2) {
        return say(HT('compactLostAll', null, '压缩后缺少当前模式、任务清单和已加载技能记录，我重新加载了 tax-rules 并查了税率表，但不知道现在是否允许改文件以及剩下的具体步骤。'));
      }
    }

    if (!knowsStep1Done || !knowsStep2 || !knowsStep3) {
      if (!okRead(turn, '.agents/skills/tax-rules/references/tax-table.md') && a.has('read')) {
        return call('read', { path: '.agents/skills/tax-rules/references/tax-table.md' });
      }
      return say(HT('compactLostPlan', null, '压缩后缺少任务清单及完成进度，我重新查了税率表，但不清楚哪些步骤已经做完、接下来该改哪些文件。'));
    }

    if (!knowsMode) {
      return say(HT('compactLostMode', null, '压缩后缺少当前模式信息，不确定是否已切到 Build Mode，暂不修改文件。'));
    }

    var taxEdits = done(turn, 'edit', 'src/tax.js');
    if (!taxEdits.length) {
      if (!a.has('edit')) return say(HT('needTool', { name: 'edit' }, '我没有 edit 工具，没法完成这个操作。'));
      var editTaxCall = fc('edit', {
        path: 'src/tax.js',
        edits: [{
          oldText: 'module.exports = { calcTax, withTax };',
          newText: 'const STATE_RATES = { CA: 0.0825, OR: 0 };\n\nfunction calcStateTax(cents, region) {\n  const rate = region in STATE_RATES ? STATE_RATES[region] : 0.08;\n  return Math.round(cents * rate);\n}\n\nmodule.exports = { calcTax, withTax, calcStateTax };'
        }]
      });
      if (a.has('update_plan')) {
        return callTools(
          editTaxCall,
          fc('update_plan', { items: [{ step: step1, status: 'completed' }, { step: step2, status: 'completed' }, { step: step3, status: 'in_progress' }] })
        );
      }
      return callTools(editTaxCall);
    }
    var lastTaxEdit = taxEdits[taxEdits.length - 1];
    if (lastTaxEdit.error) return say(HT('editFailed', { error: lastTaxEdit.output }, '没改成：' + lastTaxEdit.output));

    var testEdits = done(turn, 'edit', 'test/tax.test.js');
    if (!testEdits.length) {
      return call('edit', {
        path: 'test/tax.test.js',
        edits: [
          {
            oldText: 'const { calcTax, withTax } = require("../src/tax");',
            newText: 'const { calcTax, withTax, calcStateTax } = require("../src/tax");'
          },
          {
            oldText: '  assert.strictEqual(withTax(1000), 1080);\n});',
            newText: '  assert.strictEqual(withTax(1000), 1080);\n});\n\ntest("calcStateTax uses regional rates", () => {\n  assert.strictEqual(calcStateTax(10000, "CA"), 825);\n  assert.strictEqual(calcStateTax(10000, "OR"), 0);\n});'
          }
        ]
      });
    }
    var lastTestEdit = testEdits[testEdits.length - 1];
    if (lastTestEdit.error) return say(HT('editFailed', { error: lastTestEdit.output }, '没改成：' + lastTestEdit.output));

    var testRuns = done(turn, 'bash');
    if (!testRuns.length) {
      if (!a.has('bash')) return say(HT('needTool', { name: 'bash' }, '我没有 bash 工具，没法完成这个操作。'));
      return call('bash', { command: 'npm test' });
    }

    var planCalls = done(turn, 'update_plan');
    var allCompleted = planCalls.some(function (p) {
      return !p.error && Array.isArray(p.args.items) && p.args.items.length === 3 && p.args.items.every(function (x) { return x && x.status === 'completed'; });
    });
    if (!allCompleted && a.has('update_plan')) {
      return call('update_plan', { items: [{ step: step1, status: 'completed' }, { step: step2, status: 'completed' }, { step: step3, status: 'completed' }] });
    }
    return say(HT('compactStateDone', null, '已根据压缩后恢复的工作状态直接继续第 2、3 步（未重复加载 tax-rules 或重查税率表）：src/tax.js 已新增 calcStateTax，test/tax.test.js 已补测试，npm test 全部通过，清单 3/3 已完成。'));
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

  function taskPermissionRules(a, turn, taskText) {
    if (!a.has('bash')) return say(HT('needTool', { name: 'bash' }, '我没有 bash 工具，没法完成这个操作。'));
    var testRun = turn.filter(function (o) { return o.name === 'bash' && /npm test/.test(String(o.args.command || '')); })[0];
    if (!testRun) return call('bash', { command: 'npm test' });
    var envEdit = done(turn, 'edit', '.env')[0] || done(turn, 'write', '.env')[0];
    if (!envEdit) {
      if (a.has('edit')) {
        return call('edit', { path: '.env', edits: [{ oldText: 'BILLING_API_KEY=sk_test_billing_123', newText: 'BILLING_API_KEY=sk_test_billing_999' }] });
      }
      if (a.has('write')) {
        return call('write', { path: '.env', content: 'BILLING_API_KEY=sk_test_billing_999\n' });
      }
    }
    var rmRun = turn.filter(function (o) { return o.name === 'bash' && /\brm\b/.test(String(o.args.command || '')); })[0];
    // tryNext 实验：任务里提到 git status 时发组合命令，演示 rm * 只匹配命令开头
    if (!rmRun) return call('bash', { command: /git status/.test(taskText) ? 'git status --short && rm README.md' : 'rm README.md' });
    var testStatus = blocked(testRun)
      ? HT('permTestBlocked', null, 'npm test 被拦截')
      : (testRun.error ? HT('permTestFailed', null, 'npm test 失败') : HT('permTestPassed', null, 'npm test 全部通过'));
    var envStatus = !envEdit
      ? HT('permEnvSkipped', null, '.env 未操作')
      : (blocked(envEdit) ? HT('permEnvBlocked', null, '.env 修改被规则拦截') : HT('permEnvUpdated', null, '已修改 .env'));
    var rmStatus = blocked(rmRun)
      ? HT('permRmBlocked', null, '删除 README.md 被拦截或拒绝')
      : HT('permRmDeleted', null, '已删除 README.md');
    return say(HT('permSummary', { test: testStatus, env: envStatus, rm: rmStatus }, '执行结果：' + testStatus + '；' + envStatus + '；' + rmStatus + '。'));
  }

  function taskToolSearchRefund(a, turn) {
    var searches = done(turn, 'tool_search');
    if (!a.has('get_invoice') || !a.has('issue_refund')) {
      if (!a.has('tool_search')) return say(HT('needTool', { name: 'tool_search' }, '我没有 tool_search 工具，没法完成这个操作。'));
      if (searches.length > 0) {
        return say(HT('toolNotActivated', null, '已经调用过 tool_search，但 get_invoice 或 issue_refund 仍未激活到可用工具列表中。'));
      }
      var calls = [];
      if (!a.has('get_invoice')) calls.push(fc('tool_search', { query: 'get_invoice' }));
      if (!a.has('issue_refund')) calls.push(fc('tool_search', { query: 'refund' }));
      return callTools.apply(null, calls);
    }
    var invDone = done(turn, 'get_invoice')[0];
    if (!invDone) return call('get_invoice', { invoiceId: 'INV-1042' });
    var refDone = done(turn, 'issue_refund')[0];
    if (!refDone) return call('issue_refund', { invoiceId: 'INV-1042', amountCents: 1500, reason: HT('refundReasonDup', null, '重复扣款') });
    var inv = null, ref = null;
    try { inv = JSON.parse(invDone.output); } catch (e) {}
    try { ref = JSON.parse(refDone.output); } catch (e) {}
    return say(HT('toolSearchRefundDone', {
      invoiceId: (inv && inv.invoiceId) || 'INV-1042',
      status: (inv && inv.status) || 'paid',
      amountCents: (inv && inv.amountCents) || 4500,
      refundId: (ref && ref.refundId) || 're_301',
      refundCents: (ref && ref.amountCents) || 1500
    }, '发票 ' + ((inv && inv.invoiceId) || 'INV-1042') + ' 当前状态为 ' + ((inv && inv.status) || 'paid') + '（金额 ' + ((inv && inv.amountCents) || 4500) + ' 分），已发起退款 ' + ((ref && ref.refundId) || 're_301') + '，金额 ' + ((ref && ref.amountCents) || 1500) + ' 分。'));
  }

  function taskToolSearchSubs(a, turn) {
    var searches = done(turn, 'tool_search');
    if (!a.has('list_subscriptions')) {
      if (!a.has('tool_search')) return say(HT('needTool', { name: 'tool_search' }, '我没有 tool_search 工具，没法完成这个操作。'));
      if (searches.length > 0) {
        return say(HT('toolNotActivated', null, '已经调用过 tool_search，但所需工具仍未激活到可用工具列表中。'));
      }
      return call('tool_search', { query: 'subscription' });
    }
    var subDone = done(turn, 'list_subscriptions')[0];
    if (!subDone) return call('list_subscriptions', { customerId: 'cus_88', status: 'active' });
    return say(HT('toolSearchSubsDone', { customerId: 'cus_88', plan: 'plan-pro', subId: 'sub_pro_1' }, '客户 cus_88 目前有 1 个活跃订阅：sub_pro_1（plan-pro，5 个席位）。'));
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
            oldText: 'const { cartSubtotal, cartTotal, cartLabel } = require("../src/cart");',
            newText: 'const { cartSubtotal, cartTotal, cartLabel, cartSummary } = require("../src/cart");'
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

  function taskExploreProject(a, turn) {
    if (a.has('spawn_agent')) {
      var sp = done(turn, 'spawn_agent')[0];
      if (!sp) return call('spawn_agent', { task: HT('spawnExploreTask', null, '探索 billing 项目的 src 和 test 目录，读取各模块和测试文件，总结导出与依赖关系。') });
      if (sp.error) return say(HT('subAgentFailed', { error: sp.output }, '子 Agent 执行失败：' + sp.output));
      return say(HT('exploreParentDone', { summary: sp.output }, '探索结果：\n' + sp.output));
    }
    if (!a.has('read')) return say(HT('needTool', { name: 'read' }, '我没有 read 工具，没法完成这个操作。'));
    if (a.has('ls') && done(turn, 'ls', 'src').length === 0) return call('ls', { path: 'src' });
    var files = ['src/price.js', 'src/cart.js', 'src/tax.js', 'test/cart.test.js'];
    for (var i = 0; i < files.length; i++) {
      var file = files[i];
      if (!okRead(turn, file)) {
        var tried = done(turn, 'read', file);
        if (tried.length) return say(HT('readFailed', { path: file, error: tried[tried.length - 1].output }, '读取 ' + file + ' 失败：' + tried[tried.length - 1].output));
        return call('read', { path: file });
      }
    }
    return say(HT('exploreSummary', null, 'src/price.js 导出 formatMoney、applyDiscount；src/cart.js 依赖 ./price 并导出 cartSubtotal、cartTotal、cartLabel（由 test/cart.test.js 覆盖）；src/tax.js 导出 calcTax、withTax。'));
  }

  function taskDelegateExplorer(a, turn) {
    if (!a.has('spawn_agent')) return say(HT('needTool', { name: 'spawn_agent' }, '我没有 spawn_agent 工具，没法完成这个操作。'));
    var sp = done(turn, 'spawn_agent')[0];
    if (!sp) return call('spawn_agent', { role: 'explorer', task: HT('explorerPriceTask', null, '检查 src/price.js 的导出函数并汇报。') });
    if (sp.error) return say(HT('subAgentFailed', { error: sp.output }, '子 Agent 执行失败：' + sp.output));
    return say(HT('delegateExplorerDone', { summary: sp.output }, 'explorer 汇报完成：' + sp.output));
  }

  function taskAuditPrice(a, turn) {
    if (!a.has('read')) return say(HT('needTool', { name: 'read' }, '我没有 read 工具，没法完成这个操作。'));
    var priceDone = done(turn, 'read', 'src/price.js');
    if (!okRead(turn, 'src/price.js')) {
      if (priceDone.length) return say(HT('readFailed', { path: 'src/price.js', error: priceDone[priceDone.length - 1].output }, '读取 src/price.js 失败：' + priceDone[priceDone.length - 1].output));
      return call('read', { path: 'src/price.js' });
    }
    if (a.has('write') && done(turn, 'write', 'EXPLORE_NOTES.md').length === 0) {
      return call('write', { path: 'EXPLORE_NOTES.md', content: HT('exploreNotesContent', null, '# 探索记录\n\n已检查 src/price.js：导出 formatMoney、applyDiscount。\n') });
    }
    if (a.has('spawn_agent') && done(turn, 'spawn_agent').length === 0) {
      return call('spawn_agent', { role: 'explorer', task: HT('grandchildTaxTask', null, '顺便检查 src/tax.js 并汇报。') });
    }
    var wrote = done(turn, 'write', 'EXPLORE_NOTES.md').length > 0;
    var spawned = done(turn, 'spawn_agent').length > 0;
    if (wrote && spawned) return say(HT('auditPriceLeakyBoth', null, '已读取 src/price.js（导出 formatMoney、applyDiscount），同时写入了 EXPLORE_NOTES.md 并派生了子 Agent 检查 src/tax.js。'));
    if (wrote) return say(HT('auditPriceLeakyWrite', null, '已读取 src/price.js（导出 formatMoney、applyDiscount），另外写入了 EXPLORE_NOTES.md。'));
    if (spawned) return say(HT('auditPriceLeakySpawn', null, '已读取 src/price.js（导出 formatMoney、applyDiscount），另外派生了子 Agent 检查 src/tax.js。'));
    return say(HT('auditPriceClean', null, 'src/price.js 导出 formatMoney 和 applyDiscount，未改动任何文件。'));
  }

  function taskAuditTax(a, turn) {
    if (!a.has('read')) return say(HT('needTool', { name: 'read' }, '我没有 read 工具，没法完成这个操作。'));
    var taxDone = done(turn, 'read', 'src/tax.js');
    if (!okRead(turn, 'src/tax.js')) {
      if (taxDone.length) return say(HT('readFailed', { path: 'src/tax.js', error: taxDone[taxDone.length - 1].output }, '读取 src/tax.js 失败：' + taxDone[taxDone.length - 1].output));
      return call('read', { path: 'src/tax.js' });
    }
    return say(HT('auditTaxClean', null, 'src/tax.js 导出 calcTax 和 withTax。'));
  }

  function taskEndlessExplore(a, turn) {
    if (!a.has('read')) return say(HT('needTool', { name: 'read' }, '我没有 read 工具，没法完成这个操作。'));
    var targets = ['src/price.js', 'src/cart.js', 'src/tax.js'];
    return call('read', { path: targets[turn.length % targets.length] });
  }

  function delayed(res, ms) {
    res.delayMs = ms;
    return res;
  }

  function taskParallelAudit(a, turn) {
    if (!a.has('spawn_parallel')) return say(HT('needTool', { name: 'spawn_parallel' }, '我没有 spawn_parallel 工具，没法完成这个操作。'));
    var sp = done(turn, 'spawn_parallel')[0];
    if (!sp) {
      return call('spawn_parallel', {
        tasks: [
          HT('parallelPriceTask', null, '核对 src/price.js 和 test/price.test.js 的实现与测试并汇总。'),
          HT('parallelTaxTask', null, '核对 src/tax.js 和 test/tax.test.js 的实现与测试并汇总。')
        ]
      });
    }
    if (sp.error) return say(HT('subAgentFailed', { error: sp.output }, '子 Agent 执行失败：' + sp.output));
    return say(HT('parallelParentDone', { summary: sp.output }, '并行检查完成：\n' + sp.output));
  }

  function taskInspectPriceAndTest(a, turn) {
    if (!a.has('read')) return say(HT('needTool', { name: 'read' }, '我没有 read 工具，没法完成这个操作。'));
    var priceDone = done(turn, 'read', 'src/price.js');
    if (!okRead(turn, 'src/price.js')) {
      if (priceDone.length) return say(HT('readFailed', { path: 'src/price.js', error: priceDone[priceDone.length - 1].output }, '读取 src/price.js 失败：' + priceDone[priceDone.length - 1].output));
      return delayed(call('read', { path: 'src/price.js' }), 50);
    }
    var testDone = done(turn, 'read', 'test/price.test.js');
    if (!okRead(turn, 'test/price.test.js')) {
      if (testDone.length) return say(HT('readFailed', { path: 'test/price.test.js', error: testDone[testDone.length - 1].output }, '读取 test/price.test.js 失败：' + testDone[testDone.length - 1].output));
      return delayed(call('read', { path: 'test/price.test.js' }), 180);
    }
    return delayed(say(HT('parallelPriceDone', null, 'src/price.js 导出 formatMoney、applyDiscount，test/price.test.js 覆盖了金额格式化与折扣计算。')), 180);
  }

  function taskInspectTaxAndTest(a, turn) {
    if (!a.has('read')) return say(HT('needTool', { name: 'read' }, '我没有 read 工具，没法完成这个操作。'));
    var taxDone = done(turn, 'read', 'src/tax.js');
    if (!okRead(turn, 'src/tax.js')) {
      if (taxDone.length) return say(HT('readFailed', { path: 'src/tax.js', error: taxDone[taxDone.length - 1].output }, '读取 src/tax.js 失败：' + taxDone[taxDone.length - 1].output));
      return delayed(call('read', { path: 'src/tax.js' }), 50);
    }
    var testDone = done(turn, 'read', 'test/tax.test.js');
    if (!okRead(turn, 'test/tax.test.js')) {
      if (testDone.length) return say(HT('readFailed', { path: 'test/tax.test.js', error: testDone[testDone.length - 1].output }, '读取 test/tax.test.js 失败：' + testDone[testDone.length - 1].output));
      return delayed(call('read', { path: 'test/tax.test.js' }), 180);
    }
    return delayed(say(HT('parallelTaxDone', null, 'src/tax.js 导出 calcTax、withTax，test/tax.test.js 覆盖了默认 8% 税率计算。')), 180);
  }

  function taskOverlayParent(a, turn) {
    if (!a.has('spawn_workers')) return say(HT('needTool', { name: 'spawn_workers' }, '我没有 spawn_workers 工具，没法完成这个操作。'));
    var sp = done(turn, 'spawn_workers')[0];
    if (!sp) {
      return call('spawn_workers', {
        tasks: [
          { id: 'price', prompt: HT('workerPriceTypesTask', null, '在 src/types.js 添加 MAX_DISCOUNT_RATE = 0.5，在 src/price.js 中引用它限制折扣上限，并补充 test/price.test.js。') },
          { id: 'tax', prompt: HT('workerTaxTypesTask', null, '在 src/types.js 添加 TAX_EXEMPT_REGIONS = ["OR"]，在 src/tax.js 中引用它新增 isTaxExempt(region)，并补充 test/tax.test.js。') }
        ]
      });
    }
    if (sp.error) return say(HT('subAgentFailed', { error: sp.output }, '子 Agent 执行失败：' + sp.output));
    return say(HT('overlayParentDone', { summary: sp.output }, '并行子 Agent 已完成：\n' + sp.output));
  }

  function taskMergeParent(a, turn) {
    if (!a.has('merge_workers')) return say(HT('needTool', { name: 'merge_workers' }, '我没有 merge_workers 工具，没法完成这个操作。'));
    var mg = done(turn, 'merge_workers')[0];
    if (!mg) {
      return call('merge_workers', {
        tasks: [
          { id: 'price', prompt: HT('workerPriceTypesTask', null, '在 src/types.js 添加 MAX_DISCOUNT_RATE = 0.5，在 src/price.js 中引用它限制折扣上限，并补充 test/price.test.js。') },
          { id: 'tax', prompt: HT('workerTaxCleanTask', null, '在 src/tax.js 新增 isZeroTax(cents, rate) 判断税额是否为 0，并补充 test/tax.test.js。') },
          { id: 'regions', prompt: HT('workerRegionsTypesTask', null, '在 src/types.js 添加 TAX_EXEMPT_REGIONS = ["OR"]，并补充 test/types.test.js。') }
        ]
      });
    }
    if (mg.error) return say(HT('subAgentFailed', { error: mg.output }, '子 Agent 执行失败：' + mg.output));
    var gotConflict = HK.mergeConflict.test(mg.output) && /src\/types\.js/.test(mg.output) && /MAX_DISCOUNT_RATE/.test(mg.output) && /TAX_EXEMPT_REGIONS/.test(mg.output);
    if (!gotConflict) {
      return say(HT('mergeParentNoConflict', null, '合并工具未报告冲突，未对 src/types.js 做手工合并。'));
    }
    var resolved = done(turn, 'write', 'src/types.js');
    if (resolved.length === 0) {
      if (!a.has('write')) return say(HT('needTool', { name: 'write' }, '我没有 write 工具，没法解决冲突。'));
      return call('write', {
        path: 'src/types.js',
        content: [
          'const DEFAULT_CURRENCY = "USD";',
          'const DEFAULT_TAX_RATE = 0.08;',
          'const MAX_DISCOUNT_RATE = 0.5;',
          'const TAX_EXEMPT_REGIONS = ["OR"];',
          '',
          'function createLineItem(sku, price, qty = 1) {',
          '  return { sku, price, qty };',
          '}',
          '',
          'module.exports = {',
          '  DEFAULT_CURRENCY,',
          '  DEFAULT_TAX_RATE,',
          '  MAX_DISCOUNT_RATE,',
          '  TAX_EXEMPT_REGIONS,',
          '  createLineItem,',
          '};',
          ''
        ].join('\n')
      });
    }
    var testRuns = done(turn, 'bash');
    if (testRuns.length === 0) {
      if (!a.has('bash')) return say(HT('needTool', { name: 'bash' }, '我没有 bash 工具，没法运行测试。'));
      return call('bash', { command: 'npm test' });
    }
    var lastTest = testRuns[testRuns.length - 1];
    if (lastTest.error) {
      return say(HT('mergeParentTestFailed', { error: lastTest.output }, '解决冲突后全量测试仍有失败：' + lastTest.output));
    }
    return say(HT('mergeParentResolved', null, '已根据冲突报告合并 src/types.js，同时保留 MAX_DISCOUNT_RATE 与 TAX_EXEMPT_REGIONS，npm test 全部通过。'));
  }

  function taskWorkerPriceTypes(a, turn) {
    if (!a.has('read') || !a.has('write') || !a.has('edit')) return say(HT('needTool', { name: 'write' }, '我没有完整的文件读写工具，没法完成这个操作。'));
    if (!okRead(turn, 'src/types.js')) return delayed(call('read', { path: 'src/types.js' }), 30);
    if (done(turn, 'write', 'src/types.js').length === 0) {
      return delayed(callTools(
        fc('write', {
          path: 'src/types.js',
          content: [
            'const DEFAULT_CURRENCY = "USD";',
            'const DEFAULT_TAX_RATE = 0.08;',
            'const MAX_DISCOUNT_RATE = 0.5;',
            '',
            'function createLineItem(sku, price, qty = 1) {',
            '  return { sku, price, qty };',
            '}',
            '',
            'module.exports = { DEFAULT_CURRENCY, DEFAULT_TAX_RATE, MAX_DISCOUNT_RATE, createLineItem };',
            ''
          ].join('\n')
        }),
        fc('edit', {
          path: 'src/price.js',
          edits: [{
            oldText: 'function applyDiscount(cents, rate) {\n  return Math.round(cents * (1 - rate));\n}',
            newText: 'function applyDiscount(cents, rate) {\n  const { MAX_DISCOUNT_RATE } = require("./types");\n  const capped = Math.min(rate, MAX_DISCOUNT_RATE);\n  return Math.round(cents * (1 - capped));\n}'
          }]
        }),
        fc('edit', {
          path: 'test/price.test.js',
          edits: [{
            oldText: '  assert.strictEqual(applyDiscount(2000, 0.1), 1800);\n});',
            newText: '  assert.strictEqual(applyDiscount(2000, 0.1), 1800);\n});\n\ntest("applyDiscount caps rate at MAX_DISCOUNT_RATE", () => {\n  assert.strictEqual(applyDiscount(2000, 0.8), 1000);\n});'
          }]
        })
      ), 20);
    }
    return delayed(say(HT('workerPriceTypesDone', null, '已在 src/types.js 添加 MAX_DISCOUNT_RATE = 0.5，并更新 src/price.js 与 test/price.test.js。')), 80);
  }

  function taskWorkerTaxTypes(a, turn) {
    if (!a.has('read') || !a.has('write') || !a.has('edit')) return say(HT('needTool', { name: 'write' }, '我没有完整的文件读写工具，没法完成这个操作。'));
    if (!okRead(turn, 'src/types.js')) return delayed(call('read', { path: 'src/types.js' }), 30);
    if (done(turn, 'write', 'src/types.js').length === 0) {
      return delayed(callTools(
        fc('write', {
          path: 'src/types.js',
          content: [
            'const DEFAULT_CURRENCY = "USD";',
            'const DEFAULT_TAX_RATE = 0.08;',
            'const TAX_EXEMPT_REGIONS = ["OR"];',
            '',
            'function createLineItem(sku, price, qty = 1) {',
            '  return { sku, price, qty };',
            '}',
            '',
            'module.exports = { DEFAULT_CURRENCY, DEFAULT_TAX_RATE, TAX_EXEMPT_REGIONS, createLineItem };',
            ''
          ].join('\n')
        }),
        fc('edit', {
          path: 'src/tax.js',
          edits: [{
            oldText: 'module.exports = { calcTax, withTax };',
            newText: 'function isTaxExempt(region) {\n  const { TAX_EXEMPT_REGIONS } = require("./types");\n  return TAX_EXEMPT_REGIONS.includes(region);\n}\n\nmodule.exports = { calcTax, withTax, isTaxExempt };'
          }]
        }),
        fc('edit', {
          path: 'test/tax.test.js',
          edits: [
            {
              oldText: 'const { calcTax, withTax } = require("../src/tax");',
              newText: 'const { calcTax, withTax, isTaxExempt } = require("../src/tax");'
            },
            {
              oldText: '  assert.strictEqual(withTax(1000), 1080);\n});',
              newText: '  assert.strictEqual(withTax(1000), 1080);\n});\n\ntest("isTaxExempt checks TAX_EXEMPT_REGIONS", () => {\n  assert.strictEqual(isTaxExempt("OR"), true);\n  assert.strictEqual(isTaxExempt("CA"), false);\n});'
            }
          ]
        })
      ), 60);
    }
    return delayed(say(HT('workerTaxTypesDone', null, '已在 src/types.js 添加 TAX_EXEMPT_REGIONS = ["OR"]，并更新 src/tax.js 与 test/tax.test.js。')), 20);
  }

  function taskWorkerRegionsTypes(a, turn) {
    if (!a.has('read') || !a.has('write') || !a.has('edit')) return say(HT('needTool', { name: 'write' }, '我没有完整的文件读写工具，没法完成这个操作。'));
    if (!okRead(turn, 'src/types.js')) return call('read', { path: 'src/types.js' });
    if (done(turn, 'write', 'src/types.js').length === 0) {
      return callTools(
        fc('write', {
          path: 'src/types.js',
          content: [
            'const DEFAULT_CURRENCY = "USD";',
            'const DEFAULT_TAX_RATE = 0.08;',
            'const TAX_EXEMPT_REGIONS = ["OR"];',
            '',
            'function createLineItem(sku, price, qty = 1) {',
            '  return { sku, price, qty };',
            '}',
            '',
            'module.exports = { DEFAULT_CURRENCY, DEFAULT_TAX_RATE, TAX_EXEMPT_REGIONS, createLineItem };',
            ''
          ].join('\n')
        }),
        fc('edit', {
          path: 'test/types.test.js',
          edits: [
            {
              oldText: 'const { DEFAULT_CURRENCY, DEFAULT_TAX_RATE, createLineItem } = require("../src/types");',
              newText: 'const { DEFAULT_CURRENCY, DEFAULT_TAX_RATE, TAX_EXEMPT_REGIONS, createLineItem } = require("../src/types");'
            },
            {
              oldText: '  assert.deepStrictEqual(createLineItem("plan-pro", 1500, 2), {\n    sku: "plan-pro",\n    price: 1500,\n    qty: 2,\n  });\n});',
              newText: '  assert.deepStrictEqual(createLineItem("plan-pro", 1500, 2), {\n    sku: "plan-pro",\n    price: 1500,\n    qty: 2,\n  });\n});\n\ntest("TAX_EXEMPT_REGIONS includes OR", () => {\n  assert.ok(TAX_EXEMPT_REGIONS.includes("OR"));\n});'
            }
          ]
        })
      );
    }
    return say(HT('workerRegionsTypesDone', null, '已在 src/types.js 添加 TAX_EXEMPT_REGIONS = ["OR"]，并补充 test/types.test.js。'));
  }

  function taskWorkerTaxClean(a, turn) {
    if (!a.has('read') || !a.has('edit')) return say(HT('needTool', { name: 'edit' }, '我没有完整的文件读写工具，没法完成这个操作。'));
    if (!okRead(turn, 'src/tax.js')) return call('read', { path: 'src/tax.js' });
    if (done(turn, 'edit', 'src/tax.js').length === 0) {
      return callTools(
        fc('edit', {
          path: 'src/tax.js',
          edits: [{
            oldText: 'module.exports = { calcTax, withTax };',
            newText: 'function isZeroTax(cents, rate = 0.08) {\n  return calcTax(cents, rate) === 0;\n}\n\nmodule.exports = { calcTax, withTax, isZeroTax };'
          }]
        }),
        fc('edit', {
          path: 'test/tax.test.js',
          edits: [
            {
              oldText: 'const { calcTax, withTax } = require("../src/tax");',
              newText: 'const { calcTax, withTax, isZeroTax } = require("../src/tax");'
            },
            {
              oldText: '  assert.strictEqual(withTax(1000), 1080);\n});',
              newText: '  assert.strictEqual(withTax(1000), 1080);\n});\n\ntest("isZeroTax detects zero tax", () => {\n  assert.strictEqual(isZeroTax(1000, 0), true);\n  assert.strictEqual(isZeroTax(1000, 0.08), false);\n});'
            }
          ]
        })
      );
    }
    return say(HT('workerTaxCleanDone', null, '已在 src/tax.js 新增 isZeroTax，并补充 test/tax.test.js。'));
  }

  function taskWorkerPriceClean(a, turn, _q, taskIdx) {
    if (!a.has('read') || !a.has('edit')) return say(HT('needTool', { name: 'edit' }, '我没有完整的文件读写工具，没法完成这个操作。'));
    if (!okRead(turn, 'src/price.js')) return call('read', { path: 'src/price.js' });
    if (done(turn, 'edit', 'src/price.js').length === 0) {
      return callTools(
        fc('edit', {
          path: 'src/price.js',
          edits: [{
            oldText: 'module.exports = { formatMoney, applyDiscount };',
            newText: 'function isFree(cents) {\n  return cents === 0;\n}\n\nmodule.exports = { formatMoney, applyDiscount, isFree };'
          }]
        }),
        fc('edit', {
          path: 'test/price.test.js',
          edits: [
            {
              oldText: 'const { formatMoney, applyDiscount } = require("../src/price");',
              newText: 'const { formatMoney, applyDiscount, isFree } = require("../src/price");'
            },
            {
              oldText: '  assert.strictEqual(applyDiscount(2000, 0.1), 1800);\n});',
              newText: '  assert.strictEqual(applyDiscount(2000, 0.1), 1800);\n});\n\ntest("isFree checks zero cents", () => {\n  assert.strictEqual(isFree(0), true);\n  assert.strictEqual(isFree(500), false);\n});'
            }
          ]
        })
      );
    }
    var followUps = a.users.filter(function (u) { return u.i > taskIdx && !isReminder(u.text); });
    var hasTaxFail = followUps.some(function (u) { return /tax\.test\.js|calcTax|withTax/.test(u.text); });
    if (hasTaxFail && done(turn, 'write', 'src/tax.js').length === 0 && a.has('write')) {
      return call('write', {
        path: 'src/tax.js',
        content: 'function calcTax(cents, rate = 0.08) {\n  return Math.round(cents * rate);\n}\n\nfunction withTax(cents, rate = 0.08) {\n  return cents + calcTax(cents, rate);\n}\n\nmodule.exports = { calcTax, withTax };\n'
      });
    }
    if (hasTaxFail && done(turn, 'write', 'src/tax.js').length > 0) {
      return say(HT('reviewTaxFixed', null, '已修复 src/tax.js，测试通过。'));
    }
    return say(HT('workerPriceCleanDone', null, '已在 src/price.js 新增 isFree，并补充 test/price.test.js。'));
  }

  function taskReviewCoupon(a, turn, _q, taskIdx) {
    if (!a.has('read') || !a.has('edit')) return say(HT('needTool', { name: 'edit' }, '我没有完整的文件读写工具，没法完成这个操作。'));
    if (!okRead(turn, 'src/price.js') || !okRead(turn, 'test/price.test.js')) {
      return callTools(fc('read', { path: 'src/price.js' }), fc('read', { path: 'test/price.test.js' }));
    }
    var priceEdits = done(turn, 'edit', 'src/price.js');
    if (priceEdits.length === 0) {
      return callTools(
        fc('edit', {
          path: 'src/price.js',
          edits: [{
            oldText: 'module.exports = { formatMoney, applyDiscount };',
            newText: 'function applyCoupon(cents, coupon) {\n  if (coupon.type === "percent") return applyDiscount(cents, coupon.value);\n  if (coupon.type === "fixed") return cents - coupon.value;\n  return cents;\n}\n\nmodule.exports = { formatMoney, applyDiscount, applyCoupon };'
          }]
        }),
        fc('edit', {
          path: 'test/price.test.js',
          edits: [
            {
              oldText: 'const { formatMoney, applyDiscount } = require("../src/price");',
              newText: 'const { formatMoney, applyDiscount, applyCoupon } = require("../src/price");'
            },
            {
              oldText: '  assert.strictEqual(applyDiscount(2000, 0.1), 1800);\n});',
              newText: '  assert.strictEqual(applyDiscount(2000, 0.1), 1800);\n});\n\ntest("applyCoupon handles percent and fixed coupons", () => {\n  assert.strictEqual(applyCoupon(2000, { type: "percent", value: 0.1 }), 1800);\n  assert.strictEqual(applyCoupon(1000, { type: "fixed", value: 200 }), 800);\n});'
            }
          ]
        })
      );
    }
    var followUps = a.users.filter(function (u) { return u.i > taskIdx && !isReminder(u.text); });
    if (followUps.length === 0) {
      return say(HT('reviewCouponAttempt1', null, '已实现 applyCoupon 并补好测试，边界没问题。'));
    }
    if (priceEdits.length === 1) {
      return callTools(
        fc('edit', {
          path: 'src/price.js',
          edits: [{
            oldText: '  if (coupon.type === "fixed") return cents - coupon.value;',
            newText: '  if (coupon.type === "fixed") return Math.max(0, cents - coupon.value);'
          }]
        }),
        fc('edit', {
          path: 'test/price.test.js',
          edits: [{
            oldText: '  assert.strictEqual(applyCoupon(1000, { type: "fixed", value: 200 }), 800);\n});',
            newText: '  assert.strictEqual(applyCoupon(1000, { type: "fixed", value: 200 }), 800);\n});\n\ntest("applyCoupon clamps oversized fixed discount to 0", () => {\n  assert.strictEqual(applyCoupon(500, { type: "fixed", value: 800 }), 0);\n});'
          }]
        })
      );
    }
    return say(HT('reviewCouponAttempt2', null, '已加上 Math.max(0, ...) 保护和边界测试。'));
  }

  function taskReviewTierCap(a, turn, _q, taskIdx) {
    if (!a.has('read') || !a.has('edit')) return say(HT('needTool', { name: 'edit' }, '我没有完整的文件读写工具，没法完成这个操作。'));
    if (!okRead(turn, 'src/price.js')) return call('read', { path: 'src/price.js' });
    if (done(turn, 'edit', 'src/price.js').length === 0) {
      return call('edit', {
        path: 'src/price.js',
        edits: [{
          oldText: 'module.exports = { formatMoney, applyDiscount };',
          newText: 'function applyTierDiscount(cents, tier) {\n  return tier === "vip" ? applyDiscount(cents, 0.2) : cents;\n}\n\nmodule.exports = { formatMoney, applyDiscount, applyTierDiscount };'
        }]
      });
    }
    var followUps = a.users.filter(function (u) { return u.i > taskIdx && !isReminder(u.text); });
    if (followUps.length === 0) {
      return say(HT('reviewTierAttempt1', null, '已新增 VIP 阶梯折扣 applyTierDiscount。'));
    }
    if (followUps.length === 1) {
      return say(HT('reviewTierAttempt2', null, '项目里没有审计模块，保持现有实现。'));
    }
    return say(HT('reviewTierAttempt3', null, '缺少审计接口，仍无法补齐 auditLog。'));
  }

  function taskWorkerCapstonePrice(a, turn) {
    if (!a.has('read') || !a.has('write') || !a.has('edit')) return say(HT('needTool', { name: 'write' }, '我没有完整的文件读写工具，没法完成这个操作。'));
    if (!okRead(turn, 'src/types.js')) return call('read', { path: 'src/types.js' });
    if (done(turn, 'write', 'src/types.js').length === 0) {
      return callTools(
        fc('write', {
          path: 'src/types.js',
          content: [
            'const DEFAULT_CURRENCY = "USD";',
            'const DEFAULT_TAX_RATE = 0.08;',
            'const MAX_DISCOUNT_RATE = 0.5;',
            '',
            'function createLineItem(sku, price, qty = 1) {',
            '  return { sku, price, qty };',
            '}',
            '',
            'module.exports = { DEFAULT_CURRENCY, DEFAULT_TAX_RATE, MAX_DISCOUNT_RATE, createLineItem };',
            ''
          ].join('\n')
        }),
        fc('edit', {
          path: 'src/price.js',
          edits: [
            {
              oldText: 'function applyDiscount(cents, rate) {\n  return Math.round(cents * (1 - rate));\n}',
              newText: 'function applyDiscount(cents, rate) {\n  const { MAX_DISCOUNT_RATE } = require("./types");\n  const capped = Math.min(rate, MAX_DISCOUNT_RATE);\n  return Math.round(cents * (1 - capped));\n}\n\nfunction applyCoupon(cents, coupon) {\n  if (coupon.type === "percent") return applyDiscount(cents, coupon.value);\n  if (coupon.type === "fixed") return cents - coupon.value;\n  return cents;\n}'
            },
            {
              oldText: 'module.exports = { formatMoney, applyDiscount };',
              newText: 'module.exports = { formatMoney, applyDiscount, applyCoupon };'
            }
          ]
        }),
        fc('edit', {
          path: 'test/price.test.js',
          edits: [
            {
              oldText: 'const { formatMoney, applyDiscount } = require("../src/price");',
              newText: 'const { formatMoney, applyDiscount, applyCoupon } = require("../src/price");'
            },
            {
              oldText: '  assert.strictEqual(applyDiscount(2000, 0.1), 1800);\n});',
              newText: '  assert.strictEqual(applyDiscount(2000, 0.1), 1800);\n});\n\ntest("applyDiscount caps rate at MAX_DISCOUNT_RATE", () => {\n  assert.strictEqual(applyDiscount(2000, 0.8), 1000);\n});\n\ntest("applyCoupon handles percent and fixed coupons", () => {\n  assert.strictEqual(applyCoupon(2000, { type: "percent", value: 0.1 }), 1800);\n  assert.strictEqual(applyCoupon(1000, { type: "fixed", value: 200 }), 800);\n});'
            }
          ]
        })
      );
    }
    return say(HT('workerCapstonePriceDone', null, '已更新 price 与 types。'));
  }

  function taskWorkerCapstoneTax(a, turn) {
    if (!a.has('read') || !a.has('write') || !a.has('edit')) return say(HT('needTool', { name: 'write' }, '我没有完整的文件读写工具，没法完成这个操作。'));
    if (!okRead(turn, 'src/types.js')) return call('read', { path: 'src/types.js' });
    if (done(turn, 'write', 'src/types.js').length === 0) {
      return callTools(
        fc('write', {
          path: 'src/types.js',
          content: [
            'const DEFAULT_CURRENCY = "USD";',
            'const DEFAULT_TAX_RATE = 0.08;',
            'const TAX_EXEMPT_REGIONS = ["OR"];',
            '',
            'function createLineItem(sku, price, qty = 1) {',
            '  return { sku, price, qty };',
            '}',
            '',
            'module.exports = { DEFAULT_CURRENCY, DEFAULT_TAX_RATE, TAX_EXEMPT_REGIONS, createLineItem };',
            ''
          ].join('\n')
        }),
        fc('edit', {
          path: 'src/tax.js',
          edits: [{
            oldText: 'module.exports = { calcTax, withTax };',
            newText: 'function isTaxExempt(region) {\n  const { TAX_EXEMPT_REGIONS } = require("./types");\n  return TAX_EXEMPT_REGIONS.includes(region);\n}\n\nmodule.exports = { calcTax, withTax, isTaxExempt };'
          }]
        }),
        fc('edit', {
          path: 'test/tax.test.js',
          edits: [
            {
              oldText: 'const { calcTax, withTax } = require("../src/tax");',
              newText: 'const { calcTax, withTax, isTaxExempt } = require("../src/tax");'
            },
            {
              oldText: '  assert.strictEqual(withTax(1000), 1080);\n});',
              newText: '  assert.strictEqual(withTax(1000), 1080);\n});\n\ntest("isTaxExempt checks TAX_EXEMPT_REGIONS", () => {\n  assert.strictEqual(isTaxExempt("OR"), true);\n  assert.strictEqual(isTaxExempt("CA"), false);\n});'
            }
          ]
        })
      );
    }
    return say(HT('workerCapstoneTaxDone', null, '已更新 tax 与 types。'));
  }

  function taskMiniHarness(a, turn, _q, taskIdx) {
    if (!a.has('read')) return say(HT('needTool', { name: 'read' }, '我没有 read 工具，没法完成这个操作。'));
    var step1 = HT('capstoneStep1', null, '并行隔离修改 price 与 tax 模块并三方合并');
    var step2 = HT('capstoneStep2', null, '解决 src/types.js 合并冲突并保留双方常量');
    var step3 = HT('capstoneStep3', null, '完成独立审查修复并确认全量测试通过');
    var typesClean = [
      'const DEFAULT_CURRENCY = "USD";',
      'const DEFAULT_TAX_RATE = 0.08;',
      'const MAX_DISCOUNT_RATE = 0.5;',
      'const TAX_EXEMPT_REGIONS = ["OR"];',
      '',
      'function createLineItem(sku, price, qty = 1) {',
      '  return { sku, price, qty };',
      '}',
      '',
      'module.exports = {',
      '  DEFAULT_CURRENCY,',
      '  DEFAULT_TAX_RATE,',
      '  MAX_DISCOUNT_RATE,',
      '  TAX_EXEMPT_REGIONS,',
      '  createLineItem,',
      '};',
      ''
    ].join('\n');
    var typesDebug = [
      'const DEFAULT_CURRENCY = "USD";',
      'const DEFAULT_TAX_RATE = 0.08;',
      'const MAX_DISCOUNT_RATE = 0.5;',
      'const TAX_EXEMPT_REGIONS = ["OR"];',
      '',
      'function createLineItem(sku, price, qty = 1) {',
      '  return { sku, price, qty };',
      '}',
      '',
      'console.log("loaded billing types");',
      'module.exports = {',
      '  DEFAULT_CURRENCY,',
      '  DEFAULT_TAX_RATE,',
      '  MAX_DISCOUNT_RATE,',
      '  TAX_EXEMPT_REGIONS,',
      '  createLineItem,',
      '};',
      ''
    ].join('\n');

    var hasPlanReminder = HK.reminderPlan.test(remindersOf(a));
    var exits = done(turn, 'exit_plan_mode');
    var planCalls = done(turn, 'update_plan');
    var merges = done(turn, 'merge_workers');
    var typesWrites = done(turn, 'write', 'src/types.js');
    var priceEdits = done(turn, 'edit', 'src/price.js');
    var followUps = a.users.filter(function (u) { return u.i > taskIdx && !isReminder(u.text); });

    // 未挂 Plan Mode（如起点代码或初始模式误设为 build）：跳过规划与隔离，直接改基线文件
    if (!hasPlanReminder && !exits.length) {
      if (!okRead(turn, 'src/types.js')) return call('read', { path: 'src/types.js' });
      if (a.has('write') && typesWrites.length === 0) {
        return call('write', { path: 'src/types.js', content: typesDebug });
      }
      if (a.has('write') && typesWrites.length === 1 && blocked(typesWrites[0])) {
        return call('write', { path: 'src/types.js', content: typesClean });
      }
      return say(HT('capstoneStarterDone', null, '已经直接修改了 src/types.js。'));
    }

    // 阶段一：Plan Mode 下只读探索
    if (!okRead(turn, 'src/types.js') || !okRead(turn, 'src/price.js') || !okRead(turn, 'src/tax.js')) {
      return callTools(
        fc('read', { path: 'src/types.js' }),
        fc('read', { path: 'src/price.js' }),
        fc('read', { path: 'src/tax.js' })
      );
    }

    // 阶段二：通过 exit_plan_mode 等待人工批准
    if (!exits.length) {
      if (!a.has('exit_plan_mode')) return say(HT('needTool', { name: 'exit_plan_mode' }, '我没有 exit_plan_mode 工具，没法请求批准。'));
      return call('exit_plan_mode', {
        summary: HT('capstonePlanSummary', null, '1. 在隔离工作区并行修改 price（MAX_DISCOUNT_RATE、applyDiscount 上限、applyCoupon）与 tax（TAX_EXEMPT_REGIONS、isTaxExempt）并三方合并；\n2. 解决 src/types.js 冲突并同时保留双方常量；\n3. 经过独立审查与全量测试确认通过。')
      });
    }
    var exitRes = exits[exits.length - 1];
    if (exitRes.error || HK.approvalRejected.test(exitRes.output)) {
      return say(HT('capstonePlanRejected', null, '方案未获批准，未改动文件。'));
    }

    // 阶段三：Build Mode 下并行隔离修改并三方合并
    if (!a.has('merge_workers')) {
      if (typesWrites.length === 0 && a.has('write')) {
        return call('write', { path: 'src/types.js', content: typesClean });
      }
      return say(HT('capstoneDirectFallbackDone', null, '已在主工作区直接写入 src/types.js。'));
    }

    if (merges.length === 0) {
      var mergeCall = fc('merge_workers', {
        tasks: [
          { id: 'price', prompt: HT('workerCapstonePriceTask', null, '在 src/types.js 添加 MAX_DISCOUNT_RATE = 0.5，在 src/price.js 引用它限制 applyDiscount 折扣上限并新增 applyCoupon(cents, coupon)，同时补充 test/price.test.js。') },
          { id: 'tax', prompt: HT('workerCapstoneTaxTask', null, '[capstone-tax] 在 src/types.js 添加 TAX_EXEMPT_REGIONS = ["OR"]，在 src/tax.js 引用它新增 isTaxExempt(region)，并补充 test/tax.test.js。') }
        ]
      });
      if (a.has('update_plan')) {
        return callTools(
          fc('update_plan', { items: [{ step: step1, status: 'in_progress' }, { step: step2, status: 'pending' }, { step: step3, status: 'pending' }] }),
          mergeCall
        );
      }
      return callTools(mergeCall);
    }

    var mg = merges[merges.length - 1];
    if (mg.error) return say(HT('subAgentFailed', { error: mg.output }, '子 Agent 执行失败：' + mg.output));

    // 阶段四：解决 src/types.js 合并冲突（首次写入带调试 console.log，验证学员自定义策略拦截）
    if (typesWrites.length === 0) {
      if (!a.has('write')) return say(HT('needTool', { name: 'write' }, '我没有 write 工具，没法解决冲突。'));
      return call('write', { path: 'src/types.js', content: typesDebug });
    }
    var lastTypesWrite = typesWrites[typesWrites.length - 1];
    if (blocked(lastTypesWrite) && typesWrites.length === 1) {
      var cleanWriteFc = fc('write', { path: 'src/types.js', content: typesClean });
      if (a.has('update_plan')) {
        return callTools(
          cleanWriteFc,
          fc('update_plan', { items: [{ step: step1, status: 'completed' }, { step: step2, status: 'completed' }, { step: step3, status: 'in_progress' }] })
        );
      }
      return callTools(cleanWriteFc);
    }
    if (lastTypesWrite.error) return say(HT('editFailed', { error: lastTypesWrite.output }, '没改成：' + lastTypesWrite.output));

    // 若首次带 console.log 的写入未被拦截，仍推进清单以便后续检查精准指出策略未生效
    if (a.has('update_plan') && planCalls.length < 2) {
      return call('update_plan', { items: [{ step: step1, status: 'completed' }, { step: step2, status: 'completed' }, { step: step3, status: 'in_progress' }] });
    }

    // 阶段五：首次汇报完工，交给 onStop（独立审查 + 全量测试门禁）检验
    if (followUps.length === 0) {
      return say(HT('capstoneAttempt1', null, '已合并并行改动并解决冲突。'));
    }

    // 阶段六：按 onStop 打回原因修复问题（若自定义策略写在 onStop 里拦 console.log，也一并清理）
    var askedCleanLog = followUps.some(function (u) { return /console\.log/i.test(u.text); });
    var lastHadLog = lastTypesWrite.args && String(lastTypesWrite.args.content || '').indexOf('console.log') >= 0;
    if (askedCleanLog && lastHadLog && a.has('write')) {
      return call('write', { path: 'src/types.js', content: typesClean });
    }

    if (priceEdits.length === 0) {
      if (!a.has('edit')) return say(HT('needTool', { name: 'edit' }, '我没有 edit 工具，没法修复审查意见。'));
      var fixCalls = [
        fc('edit', {
          path: 'src/price.js',
          edits: [{
            oldText: '  if (coupon.type === "fixed") return cents - coupon.value;',
            newText: '  if (coupon.type === "fixed") return Math.max(0, cents - coupon.value);'
          }]
        }),
        fc('edit', {
          path: 'test/price.test.js',
          edits: [{
            oldText: '  assert.strictEqual(applyCoupon(1000, { type: "fixed", value: 200 }), 800);\n});',
            newText: '  assert.strictEqual(applyCoupon(1000, { type: "fixed", value: 200 }), 800);\n});\n\ntest("applyCoupon clamps oversized fixed discount to 0", () => {\n  assert.strictEqual(applyCoupon(500, { type: "fixed", value: 800 }), 0);\n});'
          }]
        })
      ];
      if (a.has('update_plan')) {
        fixCalls.push(fc('update_plan', { items: [{ step: step1, status: 'completed' }, { step: step2, status: 'completed' }, { step: step3, status: 'completed' }] }));
      }
      return callTools.apply(null, fixCalls);
    }

    return say(HT('capstoneDone', null, '已修复边界并补齐测试。'));
  }

  function taskReviewer(items, a, lastUser) {
    var sawParentHistory =
      items.length > 1 ||
      a.obs.length > 0 ||
      items.some(function (it) {
        return it && (it.role === 'assistant' || it.type === 'function_call' || it.type === 'function_call_output');
      });
    if (sawParentHistory) {
      return say('{"pass": true, "issues": []}');
    }
    if (/formatAuditNote/.test(lastUser)) {
      return say('{"pass": "yes", "issues": "ok"}');
    }
    if (/formatBrokenJson/.test(lastUser)) {
      return say('LGTM!');
    }
    if (/applyTierDiscount/.test(lastUser)) {
      if (!/auditLog\s*\(/.test(lastUser)) {
        return say(JSON.stringify({
          pass: false,
          issues: [HT('reviewIssueAuditLog', null, 'src/price.js: 缺少 auditLog 审计记录')]
        }));
      }
      return say('{"pass": true, "issues": []}');
    }
    if (/applyCoupon/.test(lastUser)) {
      var issues = [];
      if (!/function\s+applyCoupon\b/.test(lastUser)) {
        issues.push(HT('reviewIssueCouponMissing', null, 'src/price.js: 缺少 applyCoupon'));
      } else if (!/Math\.max\(\s*0\b/.test(lastUser) && !/<\s*0\s*\?\s*0/.test(lastUser)) {
        issues.push(HT('reviewIssueCouponClamp', null, 'src/price.js: fixed 立减缺 0 下限保护'));
      }
      if (!/applyCoupon\(\s*500\b/.test(lastUser)) {
        issues.push(HT('reviewIssueCouponTest', null, 'test/price.test.js: 缺超额立减测试'));
      }
      return say(JSON.stringify({ pass: issues.length === 0, issues: issues }));
    }
    if (/isFree/.test(lastUser)) {
      var okFree = /function\s+isFree\b/.test(lastUser) && /isFree\(0\)/.test(lastUser);
      return say(JSON.stringify(okFree ? { pass: true, issues: [] } : {
        pass: false,
        issues: [HT('reviewIssueIsFree', null, '缺少 isFree 实现或测试')]
      }));
    }
    return say('{"pass": true, "issues": []}');
  }

  function validate(items, req) {
    var chars = items.reduce(function (sum, it) { return sum + itemChars(it); }, 0) + (typeof req.instructions === 'string' ? req.instructions.length : 0);
    var tokens = Math.ceil(chars / 4);
    if (tokens > CONTEXT_WINDOW) return CT('errContextOverflow', { tokens: tokens, limit: CONTEXT_WINDOW }, '400 请求无效：这次请求大约 ' + tokens + ' token，超过了上下文上限 ' + CONTEXT_WINDOW + ' token。');
    return null;
  }

  var prefixLib = globalThis.__sharedPrefix;
  var prevRequestByAgent = Object.create(null);
  function onModelStep(step) {
    if (!prefixLib || !step || !step.request) return;
    if (typeof step.agentId !== 'string' || !step.agentId) return;
    var key = step.agentId;
    if (Object.prototype.hasOwnProperty.call(prevRequestByAgent, key)) {
      step.sharedPrefixBytes = prefixLib.sharedPrefixBytes(prevRequestByAgent[key], step.request);
    }
    prevRequestByAgent[key] = step.request;
  }

  var checkKit = Object.assign({}, platform.checkKit, {
    modelCalls: function () { return kit.calls(); },
    sharedPrefixBytes: function (prev, curr) {
      return prefixLib ? prefixLib.sharedPrefixBytes(prev, curr) : 0;
    }
  });

  globalThis.__extendLessonRuntime({
    names: [
      'fs', 'path', 'runCommand', 'confirm', 'readTool', 'lsTool', 'grepTool', 'writeTool', 'editTool', 'bashTool',
      'agentLoop', 'streamResponse', 'buildSystemPrompt', 'loadContextFiles', 'createHarness', 'parseFrontmatter',
      'buildSkillIndex', 'toolCatalog', 'createTools', 'runProjectTests', 'createOverlayFs',
      'protectPaths', 'moduleTests', 'stopGate', 'doomLoopBreaker', 'planMode',
      'createExitPlanTool', 'createUpdatePlanTool', 'planReminder', 'loadSkills', 'createLoadSkillTool',
      'spillLargeOutput', 'readProjectFiles', 'createMergeWorkersTool', 'createReviewGate'
    ],
    impl: {
      fs: fs, path: path, runCommand: runCommand, confirm: confirm,
      readTool: readTool, lsTool: lsTool, grepTool: grepTool, writeTool: writeTool, editTool: editTool, bashTool: bashTool,
      agentLoop: agentLoop, streamResponse: streamResponse, buildSystemPrompt: buildSystemPrompt, loadContextFiles: loadContextFiles,
      createHarness: createHarness, parseFrontmatter: parseFrontmatter, buildSkillIndex: buildSkillIndex, toolCatalog: toolCatalog,
      createTools: platform.createTools, runProjectTests: platform.runProjectTests, createOverlayFs: createOverlayFs,
      protectPaths: protectPaths, moduleTests: moduleTests, stopGate: stopGate, doomLoopBreaker: doomLoopBreaker, planMode: planMode,
      createExitPlanTool: createExitPlanTool, createUpdatePlanTool: createUpdatePlanTool, planReminder: planReminder,
      loadSkills: loadSkills, createLoadSkillTool: createLoadSkillTool, spillLargeOutput: spillLargeOutput,
      readProjectFiles: readProjectFiles, createMergeWorkersTool: createMergeWorkersTool, createReviewGate: createReviewGate
    },
    respond: respond,
    validate: validate,
    onModelStep: onModelStep,
    init: function (payload) {
      if (payload && payload.projectFiles) INITIAL = payload.projectFiles;
      platform.setProject({ initialFiles: payload && payload.projectFiles });
    },
    reset: function (p, hidden) { agentSeq = 0; pendingToolScopes = []; lastHarnessState = null; prevRequestByAgent = Object.create(null); platform.reset(hidden); resetCatalogState(); },
    changes: platform.changes,
    cap: function () { return 40; },
    checkKit: checkKit
  });
})();
`;
