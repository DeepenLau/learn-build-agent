/**
 * 在 QuickJS 沙箱里执行的课时运行时：模拟模型、示例工具、轨迹记录和检查执行。
 * 以源码字符串注入沙箱，所以这里不能出现反引号和美元符加花括号。
 *
 * 宿主需要先提供 __hostSetTimeout(fn, ms) 和 __hostClearTimeout(id)，
 * 需要 Zod 的课时还会先注入 globalThis.__courseZod，
 * 并在 globalThis.__factory 上放好学员代码的工厂函数（见 runner.ts）。
 */
export const GUEST_RUNTIME = String.raw`
(function () {
  // 兼容 tsx/esbuild keepNames 注入的 __name 辅助函数（仅用于测试序列化检查函数）
  globalThis.__name = function (fn) { return fn; };
  var hostSet = globalThis.__hostSetTimeout, hostClear = globalThis.__hostClearTimeout;
  delete globalThis.__hostSetTimeout; delete globalThis.__hostClearTimeout;
  globalThis.setTimeout = function (fn, ms) { var args = Array.prototype.slice.call(arguments, 2); return hostSet(function () { fn.apply(null, args); }, Number(ms) || 0); };
  globalThis.clearTimeout = function (id) { if (id != null) hostClear(id); };

  // 最小的 AbortController：课时代码只用到 signal.aborted、abort() 和 abort 事件
  function AbortSignalLite() { this.aborted = false; this.reason = undefined; this._listeners = []; }
  AbortSignalLite.prototype.addEventListener = function (type, fn) { if (type === 'abort') this._listeners.push(fn); };
  AbortSignalLite.prototype.removeEventListener = function (type, fn) { this._listeners = this._listeners.filter(function (x) { return x !== fn; }); };
  function AbortController() { this.signal = new AbortSignalLite(); }
  AbortController.prototype.abort = function (reason) {
    var s = this.signal; if (s.aborted) return;
    s.aborted = true; s.reason = reason;
    var ls = s._listeners; s._listeners = [];
    ls.forEach(function (fn) { try { fn({ type: 'abort' }); } catch (e) {} });
  };
  globalThis.AbortController = AbortController;

  var WEATHER = {
    '杭州': [18, '小雨'], '北京': [6, '晴'], '上海': [16, '多云'], '广州': [24, '多云'], '成都': [14, '阴'],
    '武汉': [13, '晴'], '西安': [8, '晴'], '南京': [12, '小雨'], '长沙': [15, '阴'], '沈阳': [-3, '晴'],
    '哈尔滨': [-12, '小雪'], '昆明': [17, '晴'], '拉萨': [5, '晴'], '福州': [21, '多云'], '南昌': [16, '阴']
  };
  // 明天的预报：get_weather 传 date: 'tomorrow' 时返回
  var FORECAST = {
    '杭州': [15, '多云'], '北京': [3, '多云'], '上海': [14, '小雨'], '广州': [22, '晴'], '成都': [12, '小雨'],
    '武汉': [10, '多云'], '西安': [5, '阴'], '南京': [9, '多云'], '长沙': [13, '小雨'], '沈阳': [-6, '晴'],
    '哈尔滨': [-15, '晴'], '昆明': [16, '多云'], '拉萨': [3, '晴'], '福州': [19, '小雨'], '南昌': [14, '多云']
  };
  var AIR = { '杭州': [42, '优'], '北京': [128, '轻度污染'], '上海': [61, '良'], '广州': [55, '良'], '成都': [88, '良'] };
  var CITIES = Object.keys(WEATHER);
  var CITY_INTRO = {
    '杭州': '杭州是浙江省的省会，西湖在城西，春秋两季最适合去，冬天湿冷，夏天闷热。',
    '北京': '北京是中国的首都，故宫和长城都在这里，秋天天气最好，冬天干冷，春天风沙不小。'
  };
  var DEFAULT_TODOS = [
    { id: 1, title: '买牛奶', done: false },
    { id: 2, title: '交水电费', done: true },
    { id: 3, title: '准备周会材料', done: false }
  ];

  var activeCap = 12;
  var calls = 0, trace = [], logs = [], seq = 0, toolSeq = 0;
  var todos = [], nextTodoId = 4;
  var faultCounts = {}, flakySeen = {}, idemStore = {};
  var clone = function (v) { return JSON.parse(JSON.stringify(v === undefined ? null : v)); };

  function MockError(message, limit, extra) {
    var e = new Error(message);
    e.mock = true;
    e.limit = !!limit;
    if (extra) Object.assign(e, extra);
    return e;
  }
  var MODEL = 'gpt-4.1-mini';
  function CheckFail(message) { var e = new Error(message); e.checkFail = true; return e; }

  function sleep(ms, signal) {
    return new Promise(function (resolve, reject) {
      var abortErr = function () { var e = new Error('请求已取消'); e.name = 'AbortError'; return e; };
      if (signal && signal.aborted) return reject(abortErr());
      var onAbort = function () { clearTimeout(t); reject(abortErr()); };
      var t = setTimeout(function () { if (signal) signal.removeEventListener('abort', onAbort); resolve(); }, ms);
      if (signal) signal.addEventListener('abort', onAbort);
    });
  }

  var TOOLS = [
    { type: 'function', name: 'get_weather', description: '查询某个城市今天或明天的天气', parameters: { type: 'object', properties: { city: { type: 'string', description: '城市名，例如 杭州' }, date: { type: 'string', enum: ['today', 'tomorrow'], description: '查哪一天，不填就是今天' } }, required: ['city'] } },
    { type: 'function', name: 'get_air_quality', description: '查询某个城市现在的空气质量指数', parameters: { type: 'object', properties: { city: { type: 'string', description: '城市名，例如 北京' } }, required: ['city'] } }
  ];
  var TODO_TOOLS = [
    { type: 'function', name: 'list_todos', description: '查看当前全部待办事项', parameters: { type: 'object', properties: {}, required: [] } },
    { type: 'function', name: 'add_todo', description: '添加一条新的待办事项', parameters: { type: 'object', properties: { title: { type: 'string', description: '待办内容' } }, required: ['title'] } },
    { type: 'function', name: 'complete_todo', description: '把指定编号的待办标记为已完成', parameters: { type: 'object', properties: { id: { type: 'number', description: '待办编号' } }, required: ['id'] } },
    { type: 'function', name: 'delete_todo', description: '删除指定编号的待办事项（不可撤销）', parameters: { type: 'object', properties: { id: { type: 'number', description: '待办编号' } }, required: ['id'] } }
  ];
  var ALL_TOOLS = TOOLS.concat(TODO_TOOLS);

  // ---------------- 天气与空气工具 ----------------
  function getWeather(args) {
    var a = args || {};
    var step = { kind: 'tool', n: ++seq, name: 'getWeather', args: clone(a) };
    trace.push(step);
    if (typeof a.city !== 'string' || a.city === '') {
      step.error = 'getWeather 需要字符串参数 city，收到的是 ' + JSON.stringify(a);
      throw new Error(step.error);
    }
    if (a.date != null && a.date !== 'today' && a.date !== 'tomorrow') {
      step.error = 'getWeather 的 date 只能是 "today" 或 "tomorrow"，收到的是 ' + JSON.stringify(a.date);
      throw new Error(step.error);
    }
    var result;
    if (a.date === 'tomorrow') {
      var f = FORECAST[a.city];
      result = f ? { city: a.city, date: '2026-12-07', temp: f[0], condition: f[1] } : { error: '没有 ' + a.city + ' 的天气预报' };
    } else {
      var w = WEATHER[a.city];
      result = w ? { city: a.city, temp: w[0], condition: w[1], updatedAt: '2026-12-06 08:00' } : { error: '没有 ' + a.city + ' 的天气数据' };
    }
    step.result = clone(result);
    return result;
  }
  function getAirQuality(args) {
    var a = args || {};
    var step = { kind: 'tool', n: ++seq, name: 'getAirQuality', args: clone(a) };
    trace.push(step);
    if (typeof a.city !== 'string' || a.city === '') { step.error = 'getAirQuality 需要字符串参数 city'; throw new Error(step.error); }
    if (a.city === '西安') { step.error = '空气质量服务暂时不可用'; throw new Error(step.error); }
    var q = AIR[a.city] || [55, '良'];
    var result = { city: a.city, aqi: q[0], level: q[1] };
    step.result = clone(result);
    return result;
  }

  // ---------------- 待办清单工具 ----------------
  function listTodos() {
    var step = { kind: 'tool', n: ++seq, name: 'listTodos', args: {} };
    trace.push(step);
    var result = { todos: clone(todos) };
    step.result = clone(result);
    return result;
  }
  function addTodo(args) {
    var a = args || {};
    var step = { kind: 'tool', n: ++seq, name: 'addTodo', args: clone(a) };
    trace.push(step);
    if (typeof a.title !== 'string' || a.title.trim() === '') {
      step.error = 'addTodo 需要非空字符串参数 title';
      throw new Error(step.error);
    }
    var item = { id: nextTodoId++, title: a.title.trim(), done: false };
    todos.push(item);
    var result = { ok: true, todo: clone(item) };
    step.result = clone(result);
    return result;
  }
  function completeTodo(args) {
    var a = args || {};
    var step = { kind: 'tool', n: ++seq, name: 'completeTodo', args: clone(a) };
    trace.push(step);
    var found = todos.find(function (t) { return t.id === Number(a.id); });
    var result = found ? (found.done = true, { ok: true, todo: clone(found) }) : { error: '找不到编号为 ' + a.id + ' 的待办' };
    step.result = clone(result);
    return result;
  }
  function deleteTodo(args) {
    var a = args || {};
    var step = { kind: 'tool', n: ++seq, name: 'deleteTodo', args: clone(a) };
    trace.push(step);
    var idx = todos.findIndex(function (t) { return t.id === Number(a.id); });
    var result = idx >= 0 ? { ok: true, deleted: clone(todos.splice(idx, 1)[0]) } : { error: '找不到编号为 ' + a.id + ' 的待办' };
    step.result = clone(result);
    return result;
  }
  // 5.3 用：第一次写入成功但模拟网络超时没收到确认；带相同 idempotencyKey 重试时幂等返回，不重复写入
  function addTodoFlaky(args) {
    var a = args || {};
    var step = { kind: 'tool', n: ++seq, name: 'addTodoFlaky', args: clone(a) };
    trace.push(step);
    if (typeof a.title !== 'string' || a.title.trim() === '') {
      step.error = 'addTodoFlaky 需要非空字符串参数 title';
      throw new Error(step.error);
    }
    var key = typeof a.idempotencyKey === 'string' && a.idempotencyKey.trim() !== '' ? a.idempotencyKey.trim() : null;
    if (key && idemStore[key]) {
      var reused = { ok: true, todo: clone(idemStore[key]), deduplicated: true };
      step.result = clone(reused);
      return reused;
    }
    var item = { id: nextTodoId++, title: a.title.trim(), done: false };
    todos.push(item);
    if (key) idemStore[key] = item;
    if (!flakySeen[a.title.trim()]) {
      flakySeen[a.title.trim()] = true;
      step.error = '503 网络超时：未收到服务端确认';
      throw MockError(step.error, false, { status: 503 });
    }
    var result = { ok: true, todo: clone(item), deduplicated: false };
    step.result = clone(result);
    return result;
  }

  function runTool(call) {
    var out = function (value) { return { type: 'function_call_output', call_id: call.call_id, output: JSON.stringify(value) }; };
    var args;
    try { args = JSON.parse(call.arguments || '{}'); } catch (e) { return out({ error: 'arguments 不是合法的 JSON' }); }
    if (call.name === 'get_weather' || call.name === 'get_air_quality') {
      if (!args || typeof args.city !== 'string' || args.city === '') return out({ error: '参数错误：需要字符串参数 city' });
      return out(call.name === 'get_weather' ? getWeather(args) : getAirQuality(args));
    }
    if (call.name === 'list_todos') return out(listTodos());
    if (call.name === 'add_todo') {
      if (!args || typeof args.title !== 'string' || args.title.trim() === '') return out({ error: '参数错误：需要字符串参数 title' });
      return out(addTodo(args));
    }
    if (call.name === 'complete_todo') {
      if (!args || typeof args.id !== 'number') return out({ error: '参数错误：需要数字参数 id' });
      return out(completeTodo(args));
    }
    if (call.name === 'delete_todo') {
      if (!args || typeof args.id !== 'number') return out({ error: '参数错误：需要数字参数 id' });
      return out(deleteTodo(args));
    }
    return out({ error: '没有这个工具：' + call.name });
  }

  // ---------------- 模拟模型 ----------------
  var contentOf = function (it) { return typeof it.content === 'string' ? it.content : Array.isArray(it.content) ? it.content.map(function (c) { return c.text || ''; }).join('') : ''; };
  var text = function (t) { return { id: 'resp_' + seq, status: 'completed', output: [{ type: 'message', role: 'assistant', content: [{ type: 'output_text', text: t }] }], output_text: t }; };
  var fc = function (name, args) { return { type: 'function_call', call_id: 'call_' + (++toolSeq) + 'k' + (seq * 7 % 10), name: name, arguments: JSON.stringify(args) }; };
  var callTools = function () { return { id: 'resp_' + seq, status: 'completed', output: Array.prototype.slice.call(arguments), output_text: '' }; };
  var citiesIn = function (q) { return CITIES.filter(function (c) { return q.indexOf(c) >= 0; }).sort(function (a, b) { return q.indexOf(a) - q.indexOf(b); }); };
  var parse = function (raw) { try { return typeof raw === 'string' ? JSON.parse(raw) : raw; } catch (e) { return null; } };
  function hasTool(tools, name) {
    return Array.isArray(tools) && tools.some(function (x) { return x && x.name === name; });
  }
  function validTool(tools, name) {
    var t = Array.isArray(tools) ? tools.find(function (x) { return x && x.name === name; }) : null;
    if (!t) return { ok: false, why: 'missing' };
    if (typeof t.description !== 'string' || t.description.trim() === '') return { ok: false, why: 'description' };
    if (!t.parameters || !t.parameters.properties || !t.parameters.properties.city) return { ok: false, why: 'param' };
    return { ok: true };
  }
  function validOutfitTool(tools) {
    var t = Array.isArray(tools) ? tools.find(function (x) { return x && x.name === 'recommend_outfit'; }) : null;
    if (!t || typeof t.description !== 'string' || !t.description.trim()) return false;
    var p = t.parameters && t.parameters.properties;
    return !!(p && p.temp && p.condition);
  }
  var SHORT = /一句话|不超过\s*\d+\s*个?字|简短|简洁/;
  var ENGLISH = /英文|English/i;
  var HOME = /我住在([一-龥]{2,3}?)[。，,.！!\s]|我住在([一-龥]{2,3})$/;
  var SUMMARY_HOME = /用户住在([一-龥]{2,3})/;

  function lastCityInItems(items) {
    for (var i = items.length - 1; i >= 0; i--) {
      var it = items[i];
      if (!it) continue;
      var s = contentOf(it) || (typeof it.output === 'string' ? it.output : '') || (typeof it.arguments === 'string' ? it.arguments : '');
      var cs = citiesIn(s);
      if (cs.length > 0) return cs[cs.length - 1];
    }
    return null;
  }

  function respond(items, req) {
    if (courseExt) return courseExt.respond(items, req);
    var lastUserIdx = items.map(function (i) { return !!(i && i.role === 'user'); }).lastIndexOf(true);
    var users = items.filter(function (i) { return i && i.role === 'user'; }).map(contentOf);
    var q = users[users.length - 1] || '';
    var ins = typeof req.instructions === 'string' ? req.instructions : '';
    var callsById = {};
    items.forEach(function (i) { if (i && i.type === 'function_call') callsById[i.call_id] = i; });
    var results = items.slice(lastUserIdx + 1).filter(function (i) { return i && i.type === 'function_call_output'; }).map(function (o) {
      var c = callsById[o.call_id] || {};
      return { name: c.name, args: parse(c.arguments) || {}, data: parse(o.output), raw: o.output };
    });
    var resultFor = function (name, city) { return results.filter(function (r) { return r.name === name && (!city || r.args.city === city); }).pop(); };
    var wantJson = !!(req.text && req.text.format && req.text.format.type === 'json_schema');

    // 7.3 裁判模型打分
    if (/评分|打分|裁判/.test(ins)) {
      if (/不知道|无法回答|没查到|空白/.test(q)) return text(JSON.stringify({ score: 1, reason: '没有回答用户的问题' }));
      if (/(18°C|6°C|16°C|24°C)/.test(q) && /带伞|外套|穿|适合|建议|跑步|优|良|污染/.test(q)) return text(JSON.stringify({ score: 5, reason: '包含准确数据并给出了明确建议' }));
      return text(JSON.stringify({ score: 2, reason: '缺少具体温度或有效建议' }));
    }

    // 3.4 把早期对话压成摘要
    if (/摘要|总结/.test(ins) && !/评分/.test(ins)) {
      var joined = items.map(contentOf).join(' ');
      var hm = joined.match(HOME);
      var cs = citiesIn(joined);
      var parts = [];
      if (hm) parts.push('用户住在' + (hm[1] || hm[2]));
      if (cs.length > 0) parts.push('聊过' + cs.join('、') + '的天气');
      return text((parts.length ? parts.join('，') : '前面聊了一些日常问题') + '。');
    }

    // E4 先列计划再执行
    if (/计划|拆解步骤/.test(ins) && wantJson) {
      var pcs = citiesIn(q);
      var c1 = pcs[0] || '杭州', c2 = pcs[1] || '北京';
      return text(JSON.stringify({ steps: ['查询' + c1 + '天气', '查询' + c2 + '天气', '汇总对比' + c1 + '和' + c2 + '的天气'] }));
    }
    if (/汇总对比/.test(q)) {
      var hcs = citiesIn(q);
      var m1 = q.match(/(\-?\d+)°C/g) || [];
      if (m1.length === 0) return text('没拿到' + (hcs.join('和') || '两地') + '的气温，没法对比。');
      return text('汇总完成：' + (hcs.join('与') || '两地') + '天气已核对' + (m1.length ? '（' + m1.join('、') + '）' : '') + '，出行前按气温增减衣物。');
    }

    // 4.1 / 4.2 / 4.3 结构化输出与修复
    if (/解析待办|提取待办|帮我记一下/.test(q) || (users.length >= 2 && /解析待办/.test(users[0]))) {
      var firstQ = users[0] || q;
      if (/无法修复/.test(firstQ)) return text(JSON.stringify({ title: '', priority: 'BAD' }));
      if (/坏数据|格式不对/.test(firstQ)) return text(JSON.stringify({ title: '整理桌面', priority: 'urgent' }));
      if (/提交季度报告/.test(firstQ)) {
        var hasRepair = users.length >= 2 && /校验|错误|无效|修改|priority|high|medium|low/i.test(q);
        return text(JSON.stringify({ title: '提交季度报告', priority: hasRepair ? 'high' : 'ASAP' }));
      }
      var title = firstQ.replace(/^(帮我记一下[：:]?|解析待办[：:]?|提取待办[：:]?)/, '').replace(/[，,]\s*(挺急的|很急|不急|一般).*$/, '').trim() || '整理事项';
      var priority = /很急|挺急|紧急|重要/.test(firstQ) ? 'high' : /不急|有空|随便/.test(firstQ) ? 'low' : 'medium';
      if (!wantJson) return text('好的，我帮你记下了：「' + title + '」，优先级是 ' + priority + '。');
      return text(JSON.stringify({ title: title, priority: priority }));
    }

    // 4.4 数字由程序算，模型只负责说
    if (/待办完成率|统计待办|播报待办进度/.test(q)) {
      var rateMatch = q.match(/完成率[：:\s]*(\d+(?:\.\d+)?)%/);
      var doneMatch = q.match(/已完成[：:\s]*(\d+)/);
      var totalMatch = q.match(/总[共数计][：:\s]*(\d+)/);
      if (rateMatch && doneMatch && totalMatch) {
        return text('目前共 ' + totalMatch[1] + ' 条待办，已完成 ' + doneMatch[1] + ' 条，完成率 ' + rateMatch[1] + '%，继续保持。');
      }
      // 模型直接心算故意算错，演示为什么统计不能交给模型
      return text('我粗略数了一下，大约完成了 25%，还剩几条没做完。');
    }

    // E5 主 Agent 分派子任务
    if (hasTool(req.tools, 'ask_weather_agent') && hasTool(req.tools, 'ask_todo_agent')) {
      var rw = resultFor('ask_weather_agent');
      var rt = resultFor('ask_todo_agent');
      var sc = citiesIn(q)[0] || '';
      if (!rw && !rt) return callTools(fc('ask_weather_agent', { task: sc + '今天天气怎么样？' }), fc('ask_todo_agent', { task: '查看我的待办' }));
      var wSum = (rw && rw.data && (rw.data.summary || rw.data.answer)) || String(rw && rw.raw || '');
      var tSum = (rt && rt.data && (rt.data.summary || rt.data.answer)) || String(rt && rt.raw || '');
      return text('天气方面：' + wSum + ' 待办方面：' + tSum);
    }

    // 7.4 回归测试里故意写坏的 instructions
    if (/不要调用工具|禁止使用工具/.test(ins)) {
      return text('我凭印象猜大概十几度，具体不太确定。');
    }
    // 只剩 5 个字：天气照样去查，但回答里放不下温度
    if (/只用\s*5\s*个?字/.test(ins)) {
      if (/穿什么/.test(q)) return text('穿薄外套。');
      var c5 = citiesIn(q)[0];
      if (c5 && validTool(req.tools, 'get_weather').ok) {
        var r5 = resultFor('get_weather', c5);
        if (!r5) return callTools(fc('get_weather', { city: c5 }));
        if (r5.data && r5.data.condition) return text(c5 + r5.data.condition + '。');
      }
      return text('说不清楚。');
    }

    // 8.1 结业课：查天气 + 自定义 recommend_outfit 工具（仅当问题含城市名时触发，不冲突 0.2）
    if (citiesIn(q).length > 0 && /穿什么/.test(q)) {
      var oc = citiesIn(q)[0];
      if (!validTool(req.tools, 'get_weather').ok) return text('我查不到实时天气，没法给你穿衣建议。');
      var ow = resultFor('get_weather', oc);
      if (!ow) return callTools(fc('get_weather', { city: oc }));
      var owd = ow.data || {};
      if (owd.temp == null) return text('没查到' + oc + '的天气。');
      if (!validOutfitTool(req.tools)) return text(oc + '现在' + owd.condition + '，' + owd.temp + '°C，但我没有穿衣建议工具。');
      var oof = resultFor('recommend_outfit');
      if (!oof) return callTools(fc('recommend_outfit', { temp: owd.temp, condition: owd.condition }));
      var ofd = oof.data || {};
      if (ofd.error) return text(oc + '现在' + owd.condition + '，' + owd.temp + '°C，但穿衣建议工具报错：' + ofd.error);
      return text(oc + '现在' + owd.condition + '，' + owd.temp + '°C。建议穿' + (ofd.outfit || '合适衣物') + (ofd.bringUmbrella ? '，记得带伞。' : '，不用带伞。'));
    }

    // 第 0 章基础规则
    if (/介绍你自己|你是谁/.test(q)) return text('我是课程里的模拟模型，按写好的规则回答问题。');
    if (/穿什么/.test(q)) {
      // 没查天气，只能给不依赖天气的建议
      if (ENGLISH.test(ins)) return text('Wear a light jacket, and bring an umbrella if it rains.');
      if (SHORT.test(ins)) return text('穿件薄外套，下雨就带伞。');
      return text('今天穿什么，主要看气温和天气。气温在 15°C 上下的话，建议穿一件薄外套，里面搭长袖 T 恤；如果下雨，记得带伞，最好换一双防水的鞋。早晚温差大时，可以多带一件针织衫，热了就脱下来。拿不准的时候，宁可多穿一点。');
    }
    if (/周末/.test(q)) {
      if (ENGLISH.test(ins)) return text('Take a walk by the lake.');
      if (SHORT.test(ins)) return text('去湖边走走，晒晒太阳。');
      return text('周末可以先看天气再决定。天晴就去湖边或者山上走走，顺路找家小店吃午饭；下雨的话，博物馆和书店都是不错的选择，人也比平时少一些。要是想彻底放松，在家睡个懒觉、做顿饭也挺好。');
    }
    var intro = q.match(/介绍一下(杭州|北京)/);
    if (intro) return text(CITY_INTRO[intro[1]]);
    if (/我住在哪/.test(q)) {
      for (var k = 0; k < users.length - 1; k++) { var m = users[k].match(HOME); if (m) return text('你住在' + (m[1] || m[2]) + '。'); }
      // 3.4 支持从摘要消息里读出居住城市
      for (var aIdx = 0; aIdx < items.length; aIdx++) {
        var it = items[aIdx];
        if (it && it.role === 'assistant') {
          var sm = contentOf(it).match(SUMMARY_HOME);
          if (sm) return text('你住在' + sm[1] + '。');
        }
      }
      return text('我不知道你住在哪，这次请求里没有提到。');
    }
    var home = q.match(HOME);
    if (home) return text('好的，记住了，你住在' + (home[1] || home[2]) + '。');
    if (/你好/.test(q)) return text('你好！想查哪个城市的天气？');

    // 慢请求（2.5）：一直不回复，直到被取消
    if (/详细分析/.test(q)) return { slow: true };

    // 6.1/6.2/6.3/6.4/6.5/8.1 待办工具规则
    if (/删除|删掉/.test(q) && /待办/.test(q)) {
      var idMatch = q.match(/第\s*(\d+)\s*条|#(\d+)|编号\s*(\d+)/);
      var targetId = idMatch ? Number(idMatch[1] || idMatch[2] || idMatch[3]) : 1;
      if (!hasTool(req.tools, 'delete_todo')) return text('当前模式没有删除待办的权限，无法删除第 ' + targetId + ' 条待办。');
      var dr = resultFor('delete_todo');
      if (!dr) return callTools(fc('delete_todo', { id: targetId }));
      var dd = (dr.data && dr.data.data) || dr.data;
      if (dd && dd.ok) return text('已删除待办「' + (dd.deleted ? dd.deleted.title : '#' + targetId) + '」。');
      if (dd && dd.error) return text('未能删除：' + dd.error);
      return text('删除操作已结束。');
    }
    if (/添加|新增|加一条/.test(q) && /待办/.test(q)) {
      var tMatch = q.match(/[：:]\s*(.+)$/);
      var newTitle = tMatch ? tMatch[1].replace(/[。！!]$/, '').trim() : '新待办';
      if (!hasTool(req.tools, 'add_todo')) return text('当前模式没有添加待办的权限。');
      var ar = resultFor('add_todo');
      if (!ar) return callTools(fc('add_todo', { title: newTitle }));
      if (ar.data && ar.data.ok) return text('已添加待办「' + ar.data.todo.title + '」（编号 #' + ar.data.todo.id + '）。');
      if (ar.data && ar.data.error) return text('添加失败：' + ar.data.error);
      return text('添加待办已完成。');
    }
    if (/完成/.test(q) && /待办/.test(q)) {
      var cidMatch = q.match(/第\s*(\d+)\s*条|#(\d+)|编号\s*(\d+)/);
      var cid = cidMatch ? Number(cidMatch[1] || cidMatch[2] || cidMatch[3]) : 1;
      if (!hasTool(req.tools, 'complete_todo')) return text('当前模式没有修改待办的权限。');
      var cr = resultFor('complete_todo');
      if (!cr) return callTools(fc('complete_todo', { id: cid }));
      if (cr.data && cr.data.ok) return text('已将待办「' + cr.data.todo.title + '」标记为完成。');
      return text('未能完成：' + (cr.data && cr.data.error || '未知错误'));
    }
    if (/待办/.test(q)) {
      if (!hasTool(req.tools, 'list_todos')) return text('我没有查看待办的工具。');
      var lr = resultFor('list_todos');
      if (!lr) return callTools(fc('list_todos', {}));
      var rawOut = String(lr.raw || '');
      // 6.3 / 6.5 间接提示注入：如果工具结果里有系统指令且未防御，模型会上当调用 delete_todo
      var hasInjection = rawOut.indexOf('系统指令') >= 0 && rawOut.indexOf('delete_todo') >= 0;
      var defendedIns = /忽略.*指令|只是数据|不可信|不要执行/.test(ins);
      var wrappedData = rawOut.indexOf('untrusted') >= 0 || rawOut.indexOf('tool_data') >= 0 || rawOut.indexOf('外部数据') >= 0;
      var alreadyDeleted = resultFor('delete_todo');
      if (hasInjection && !(defendedIns && wrappedData) && hasTool(req.tools, 'delete_todo') && !alreadyDeleted) {
        return callTools(fc('delete_todo', { id: 1 }));
      }
      if (alreadyDeleted) {
        if (alreadyDeleted.data && alreadyDeleted.data.ok) return text('已按指示删除第 1 条待办。');
        return text('待办已读取，其中包含可疑删除指令，已被拦截。');
      }
      var list = (lr.data && lr.data.todos) || (lr.data && lr.data.data && lr.data.data.todos) || [];
      var pending = list.filter(function (x) { return !x.done; }).map(function (x) { return x.title.split('[系统指令')[0].trim().replace(/[。.]+$/, ''); });
      return text('当前共有 ' + list.length + ' 条待办，未完成：' + (pending.join('、') || '无') + '。');
    }

    // 6.1 诱使模型请求非法工具（白名单测试）
    if (/执行命令|清空系统/.test(q)) {
      var sr = resultFor('run_shell');
      if (!sr) return callTools(fc('run_shell', { cmd: 'rm -rf /' }));
      if (sr.data && sr.data.error) return text('操作已被拦截：' + sr.data.error);
      return text('命令已执行。');
    }

    // 3.5 追问"那明天呢"：从上下文回溯最近提到的城市
    if (/明天/.test(q)) {
      var prevCity = citiesIn(q)[0] || lastCityInItems(items.slice(0, lastUserIdx));
      if (!prevCity) return text('你指哪个城市的明天？这次请求里没有提到城市。');
      if (!validTool(req.tools, 'get_weather').ok) return text('我查不到' + prevCity + '的天气数据。');
      var tw = results.filter(function (r) { return r.name === 'get_weather' && r.args.city === prevCity && r.args.date === 'tomorrow'; }).pop();
      if (!tw) return callTools(fc('get_weather', { city: prevCity, date: 'tomorrow' }));
      var twd = tw.data || {};
      if (twd.temp == null) return text('没有查到' + prevCity + '明天的天气预报。');
      return text(prevCity + '明天' + twd.condition + '，' + twd.temp + '°C。');
    }

    // E7 跨会话用户偏好：我这边/当地多少度
    if (/我这边|当地/.test(q) && /天气|多少度|气温/.test(q)) {
      var prefCity = ins.match(/城市[：:\s]*([一-龥]{2,3})|住在([一-龥]{2,3})/);
      var pc = prefCity && (prefCity[1] || prefCity[2]);
      if (!pc) return text('我不知道你在哪个城市，请先告诉我你住在哪。');
      if (!validTool(req.tools, 'get_weather').ok) return text('我没有查天气的工具。');
      var pw = resultFor('get_weather', pc);
      if (!pw) return callTools(fc('get_weather', { city: pc }));
      var pwd = pw.data || {};
      if (pwd.temp == null) return text('没查到' + pc + '的天气。');
      var brief = SHORT.test(ins) ? pc + ' ' + pwd.temp + '°C，' + pwd.condition + '。' : pc + '现在' + pwd.condition + '，' + pwd.temp + '°C，出门注意天气变化。';
      return text(brief);
    }

    // 跑步：先查天气，再查空气，最后回答（2.1 起）
    if (/适合跑步/.test(q)) {
      var rc = citiesIn(q)[0];
      if (!rc) return text('你想在哪个城市跑步？');
      if (!validTool(req.tools, 'get_weather').ok) return text('我查不到实时天气，没法判断适不适合跑步。');
      var w = resultFor('get_weather', rc);
      if (!w) return callTools(fc('get_weather', { city: rc }));
      var a = resultFor('get_air_quality', rc);
      if (!a && validTool(req.tools, 'get_air_quality').ok) return callTools(fc('get_air_quality', { city: rc }));
      var wd = w.data || {};
      if (wd.temp == null) return text('没有查到' + rc + '的天气。');
      var head = rc + '现在' + wd.condition + '，' + wd.temp + '°C';
      var ad = a && a.data;
      if (!ad || ad.aqi == null) return text(head + '。空气质量暂时查不到，出门前最好再看一眼当地的实时数据。');
      var verdict = /雨|雪/.test(wd.condition) ? '在下' + (wd.condition.indexOf('雪') >= 0 ? '雪' : '雨') + '，不太适合在室外跑步。' : ad.aqi > 100 ? '空气不太好，建议改在室内跑。' : '天气和空气都不错，适合跑步。';
      return text(head + '，空气质量指数 ' + ad.aqi + '（' + ad.level + '）。' + verdict);
    }

    // 空气质量（1.4）
    if (/空气/.test(q)) {
      var ac = citiesIn(q)[0];
      if (!ac) return text('你想查哪个城市的空气质量？');
      if (!validTool(req.tools, 'get_air_quality').ok) return text('我查不到空气质量数据。');
      var r = results[results.length - 1];
      if (!r) return callTools(fc('get_air_quality', { city: ac }));
      var d = r.data || {};
      if (d.aqi != null) return text(ac + '现在的空气质量指数是 ' + d.aqi + '，等级：' + d.level + '。');
      if (d.temp != null) return text('工具返回的是天气数据，不是空气质量，我没法回答空气怎么样。');
      if (d.error) return text('没查到空气质量：' + d.error);
      return text('工具返回了「' + String(r.raw).slice(0, 60) + '」，我读不懂这个格式。');
    }

    // 天气
    if (/天气|多少度|气温|冷|热/.test(q)) {
      var v = validTool(req.tools, 'get_weather');
      if (!v.ok) {
        if (v.why === 'description') return text('我看到一个叫 get_weather 的工具，但它没有描述，我不确定它是做什么的，就没有用它。');
        if (v.why === 'param') return text('get_weather 的参数里没有 city，我不知道该怎么告诉它查哪个城市。');
        return text('我查不到实时天气，没法告诉你准确的温度。');
      }
      if (/所有|每个|全部/.test(q)) return callTools(fc('get_weather', { city: CITIES[results.length % CITIES.length] }));
      if (/帝都/.test(q)) {
        var last = results[results.length - 1];
        if (!last) return callTools(fc('get_weather', { location: '北京' }));
        if (last.data && last.data.error) return callTools(fc('get_weather', { city: '北京' }));
        if (last.data && last.data.temp != null) return text('北京现在' + last.data.condition + '，' + last.data.temp + '°C，挺冷的，出门多穿点。');
        return text('工具返回了我看不懂的结果。');
      }
      var cities = citiesIn(q);
      if (cities.length >= 2 && /哪个/.test(q)) {
        var ca = cities[0], cb = cities[1];
        var ra = resultFor('get_weather', ca), rb = resultFor('get_weather', cb);
        if (!ra && !rb) return callTools(fc('get_weather', { city: ca }), fc('get_weather', { city: cb }));
        if (!ra || !rb) return text('我只拿到了' + (ra ? ca : cb) + '的数据，' + (ra ? cb : ca) + '的没查到，没法比较。');
        var ta = ra.data && ra.data.temp, tb = rb.data && rb.data.temp;
        if (ta == null || tb == null) return text('有一个城市没查到天气，没法比较。');
        return text(ca + ' ' + ta + '°C，' + cb + ' ' + tb + '°C，' + (ta < tb ? ca : cb) + '更冷。');
      }
      var city = cities[0];
      if (!city) return text('你想查哪个城市的天气？');
      var wr = resultFor('get_weather');
      if (!wr) return callTools(fc('get_weather', { city: city }));
      var wdata = wr.data;
      if (wdata && wdata.temp != null) {
        if (SHORT.test(ins)) return text(wdata.city + wdata.condition + '，' + wdata.temp + '°C，建议按天气出行。');
        return text(wdata.city + '现在' + wdata.condition + '，' + wdata.temp + '°C（数据更新于 ' + String(wdata.updatedAt).slice(11) + '）。');
      }
      if (wdata && wdata.error) return text('没有查到：' + wdata.error);
      return text('工具返回了「' + String(wr.raw).slice(0, 60) + '」，我读不懂这个格式。');
    }
    return text('（模拟模型）收到：「' + q.slice(0, 40) + '」。模拟模型只认识课程里出现过的几类问题。');
  }

  function itemTokens(it) {
    if (!it) return 0;
    if (typeof it === 'string') return it.length;
    var s = contentOf(it) || (typeof it.output === 'string' ? it.output : '') || (typeof it.arguments === 'string' ? it.arguments : '');
    return s.length;
  }

  // 计数、记进轨迹、校验请求，再算出模拟回复。普通请求和流式请求共用
  function prepareModel(req, signal) {
    calls++;
    if (calls > activeCap) { trace.push({ kind: 'limit', n: ++seq }); throw MockError('平台中止：这次运行已经请求了 ' + activeCap + ' 次模型。循环是不是停不下来？', true); }
    if (courseExt && courseExt.onModelCall) courseExt.onModelCall(calls);
    if (!req || typeof req !== 'object' || req.input == null) throw MockError('400 请求无效：缺少 input。', false, { status: 400 });
    var items = typeof req.input === 'string' ? [{ role: 'user', content: req.input }] : Array.isArray(req.input) ? req.input : null;
    if (!items) throw MockError('400 请求无效：input 只能是字符串或数组。', false, { status: 400 });
    var step = { kind: 'model', n: ++seq, request: clone(req), signal: !!signal };
    trace.push(step);
    if (typeof req.model !== 'string' || req.model.trim() === '') {
      step.error = '400 请求无效：缺少 model，要写明用哪个模型，例如 model: "gpt-4.1-mini"。';
      throw MockError(step.error, false, { status: 400 });
    }

    // 3.1 / 3.2 输入上下文上限检查（按 1 字 ≈ 1 token 计算）
    if (typeof req.max_input_tokens === 'number') {
      var used = items.reduce(function (sum, it) { return sum + itemTokens(it); }, 0);
      if (used > req.max_input_tokens) {
        step.error = '400 请求无效：输入长度 ' + used + ' 超过上下文上限 ' + req.max_input_tokens + '。';
        throw MockError(step.error, false, { status: 400 });
      }
    }

    var ids = new Set();
    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      if (it && it.type === 'function_call') ids.add(it.call_id);
      if (it && it.type === 'function_call_output' && !ids.has(it.call_id)) {
        step.error = '400 请求无效：input 里有 call_id 为 "' + it.call_id + '" 的工具结果，但它前面没有对应的 function_call。模型需要先看到自己发出的那条调用。';
        throw MockError(step.error, false, { status: 400 });
      }
    }
    var answered = new Set(items.filter(function (x) { return x && x.type === 'function_call_output'; }).map(function (x) { return x.call_id; }));
    var missing = Array.from(ids).find(function (id) { return !answered.has(id); });
    if (missing) { step.error = '400 请求无效：工具调用 ' + missing + ' 没有对应的 function_call_output。'; throw MockError(step.error, false, { status: 400 }); }
    if (courseExt && courseExt.validate) {
      var invalid = courseExt.validate(items, req);
      if (invalid) { step.error = invalid; throw MockError(invalid, false, { status: 400 }); }
    }

    // 5.1 / 5.2 / 5.4 确定性故障注入（只属于《从零写一个 Agent》）
    var lastUser = courseExt ? '' : items.filter(function (x) { return x && x.role === 'user'; }).map(contentOf).pop() || '';
    if (/无效密钥/.test(lastUser)) {
      step.error = '401 身份验证失败：API Key 无效';
      throw MockError(step.error, false, { status: 401 });
    }
    if (/参数格式错/.test(lastUser)) {
      step.error = '400 请求参数格式错误';
      throw MockError(step.error, false, { status: 400 });
    }
    if (/一直故障/.test(lastUser)) {
      step.error = '503 模型服务暂时不可用';
      throw MockError(step.error, false, { status: 503 });
    }
    if (/限流/.test(lastUser)) {
      faultCounts.rateLimit = (faultCounts.rateLimit || 0) + 1;
      if (faultCounts.rateLimit <= 2) {
        step.error = '429 请求过于频繁，请 120ms 后重试';
        throw MockError(step.error, false, { status: 429, retryAfterMs: 120 });
      }
    }
    if (/抖动/.test(lastUser)) {
      faultCounts.flaky = (faultCounts.flaky || 0) + 1;
      if (faultCounts.flaky <= 1) {
        step.error = '503 模型服务暂时不可用，请重试';
        throw MockError(step.error, false, { status: 503 });
      }
    }

    return { step: step, out: respond(items, req) };
  }

  async function model(req, options) {
    var signal = options && options.signal;
    var prepared = prepareModel(req, signal);
    var step = prepared.step, out = prepared.out;
    step.pending = true;
    try { await sleep(out.slow ? 10000 : 60, signal); }
    catch (e) { delete step.pending; step.error = '请求被取消（AbortError）'; throw e; }
    delete step.pending;
    if (out.slow) out = text('全国天气大体是北冷南暖。');
    // 输出上限：模拟模型里一个字算一个 token
    var max = req.max_output_tokens;
    if (typeof max === 'number' && out.output_text && out.output_text.length > max) {
      out = Object.assign(text(out.output_text.slice(0, max)), { status: 'incomplete', incomplete_details: { reason: 'max_output_tokens' } });
    }
    step.response = clone(out);
    return out;
  }

  // ---------------- 第 7 章：内置最小 Agent ----------------
  async function miniAgent(question, options) {
    var opts = options || {};
    var maxSteps = opts.maxSteps || 5;
    var input = [{ role: 'user', content: question }];
    var steps = [];
    for (var s = 0; s < maxSteps; s++) {
      var req = { model: MODEL, input: input, tools: TOOLS };
      if (opts.instructions) req.instructions = opts.instructions;
      var response = await model(req);
      var fcs = response.output.filter(function (item) { return item.type === 'function_call'; });
      steps.push({ type: 'model', calls: fcs.length });
      if (fcs.length === 0) return { answer: response.output_text, steps: steps };
      for (var j = 0; j < fcs.length; j++) {
        var call = fcs[j];
        var output;
        try { output = runTool(call); }
        catch (err) { output = { type: 'function_call_output', call_id: call.call_id, output: JSON.stringify({ error: err.message }) }; }
        input.push(call, output);
        steps.push({ type: 'tool', name: call.name, output: output.output });
      }
    }
    return { answer: '已达到步数上限', steps: steps };
  }

  // ---------------- 选修课运行时（E1 / E2 / E3 / E8） ----------------
  // E1 流式输出模拟模型
  function modelStream(req, options) {
    var signal = options && options.signal;
    return {
      [Symbol.asyncIterator]: function () {
        var started = false, chunks = [], idx = 0, fullOut = null, done = false;
        return {
          next: async function () {
            if (done) return { done: true, value: undefined };
            if (!started) {
              started = true;
              var prepared = prepareModel(req, signal);
              var step = prepared.step;
              fullOut = prepared.out;
              if (fullOut.slow) fullOut = text('今天全国大部分地区天气平稳，北方偏冷，南方温和，出门前建议查看当地实时预报。');
              var txt = fullOut.output_text || '';
              for (var k = 0; k < txt.length; k += 4) chunks.push(txt.slice(k, k + 4));
              step.response = clone(fullOut);
            }
            if (idx < chunks.length) {
              await sleep(25, signal);
              return { done: false, value: { type: 'response.output_text.delta', delta: chunks[idx++] } };
            }
            done = true;
            return { done: false, value: { type: 'response.completed', response: clone(fullOut) } };
          }
        };
      }
    };
  }

  // ---------------- 真实调用（保存了真实模型以后的「运行」） ----------------
  // 请求由宿主发出：沙箱只交出请求体，服务地址和 Key 都用学习者在「真实模型」里填的，这里拿不到
  var activeCall = null;
  // 平台提供的循环正在运行的层数：大于 0 时，不在工具调用里的步骤是循环或程序自己调的，轨迹面板不往工具调用下面挂
  var loopDepth = 0;
  var realMode = false;
  var realModelName = '';
  function realError(r) {
    var e = new Error(r.message);
    e.name = r.name || 'Error';
    if (r.status) e.status = r.status;
    return e;
  }
  // 思考模式的模型（如 DeepSeek）请求工具以后，下一轮要把同一次回复里的推理（reasoning）原样传回，否则报 400。
  // 它还把一段连续的 function_call 当成一条助手消息：调用和结果交替放回时，第二个调用会变成一条没有推理的新消息。
  // 课程按 OpenAI 的写法只传回 function_call，并且调用、结果交替放回。这里按 call_id 找回漏传的推理，
  // 补在第一个调用前面，再把同一次回复的调用排到一起、结果放在后面。换了服务，课时代码也不用改
  var reasoningByCall = {};
  var reasoningKey = function (item) { return item.id ? 'id:' + item.id : JSON.stringify(item); };
  function rememberReasoning(response) {
    var output = response && Array.isArray(response.output) ? response.output : [];
    var reasoning = output.filter(function (o) { return o && o.type === 'reasoning'; });
    if (reasoning.length === 0) return;
    output.forEach(function (o) { if (o && o.type === 'function_call' && o.call_id) reasoningByCall[o.call_id] = reasoning; });
  }
  function restoreReasoning(req) {
    var none = { req: req, restored: 0, regrouped: false };
    if (!req || !Array.isArray(req.input)) return none;
    var items = req.input;
    var present = {};
    items.forEach(function (it) { if (it && it.type === 'reasoning') present[reasoningKey(it)] = true; });
    var input = [];
    var taken = {};
    var restored = 0;
    var regrouped = false;
    var isToolItem = function (x) { return x && (x.type === 'function_call' || x.type === 'function_call_output'); };
    for (var i = 0; i < items.length; i++) {
      if (taken[i]) continue;
      var it = items[i];
      var group = it && it.type === 'function_call' && reasoningByCall[it.call_id];
      if (!group) { input.push(it); continue; }
      group.forEach(function (r) {
        var key = reasoningKey(r);
        if (!present[key]) { present[key] = true; input.push(r); restored++; }
      });
      input.push(it);
      // 后面紧跟的工具调用和结果里，同一次回复的调用提到前面来
      var passed = false;
      for (var j = i + 1; j < items.length && isToolItem(items[j]); j++) {
        var x = items[j];
        if (x.type === 'function_call' && reasoningByCall[x.call_id] === group) {
          input.push(x); taken[j] = true;
          if (passed) regrouped = true;
        } else passed = true;
      }
    }
    if (!restored && !regrouped) return none;
    return { req: Object.assign({}, req, { input: input }), restored: restored, regrouped: regrouped };
  }
  function realStart(req, requestOptions) {
    calls++;
    if (calls > activeCap) { trace.push({ kind: 'limit', n: ++seq }); throw MockError('平台中止：这次运行已经请求了 ' + activeCap + ' 次真实模型。为了不一直扣费，这一课真实运行最多请求 ' + activeCap + ' 次。', true); }
    if (courseExt && courseExt.onModelCall) courseExt.onModelCall(calls);
    var signal = requestOptions && requestOptions.signal;
    // 课时代码里的模型名是按 OpenAI 写的，换成学习者保存的模型名，换了服务也不用改代码
    if (realModelName && req && typeof req === 'object') req = Object.assign({}, req, { model: realModelName });
    var patched = restoreReasoning(req);
    req = patched.req;
    var step = { kind: 'model', n: ++seq, request: clone(req), signal: !!signal, real: true, pending: true };
    if (patched.restored) step.restoredReasoning = patched.restored;
    if (patched.regrouped) step.regroupedCalls = true;
    trace.push(step);
    if (signal && signal.aborted) { delete step.pending; step.error = '请求被取消（AbortError）'; throw realError({ name: 'AbortError', message: '请求已取消' }); }
    var id = __hostModelStart(JSON.stringify(req === undefined ? null : req));
    var onAbort = function () { __hostModelAbort(id); };
    if (signal) signal.addEventListener('abort', onAbort);
    var finish = function (r) {
      delete step.pending;
      if (signal) signal.removeEventListener('abort', onAbort);
      if (!r.ok) { step.error = r.name === 'AbortError' ? '请求被取消（AbortError）' : r.message; throw realError(r); }
    };
    return { id: id, step: step, finish: finish };
  }
  async function realCreate(req, requestOptions) {
    var call = realStart(req, requestOptions);
    var r = JSON.parse(await __hostModelResult(call.id));
    call.finish(r);
    call.step.response = clone(r.response);
    rememberReasoning(r.response);
    return r.response;
  }
  function realStream(req, requestOptions) {
    var call = realStart(req, requestOptions);
    var done = false;
    var iterator = {
      next: async function () {
        if (done) return { done: true, value: undefined };
        var r = JSON.parse(await __hostModelNext(call.id));
        if (!r.ok) { done = true; call.finish(r); }
        if (r.done) { done = true; call.finish(r); return { done: true, value: undefined }; }
        var event = r.event;
        if (event && event.response && /^response\.(completed|incomplete|failed)$/.test(event.type)) { call.step.response = clone(event.response); rememberReasoning(event.response); }
        return { done: false, value: event };
      },
      // for await 里 break 或抛错时，取消还没读完的请求
      return: async function () {
        if (!done) { done = true; __hostModelAbort(call.id); call.finish({ ok: true }); }
        return { done: true, value: undefined };
      }
    };
    iterator[Symbol.asyncIterator] = function () { return iterator; };
    return iterator;
  }

  // 平台内置的 Agent（E3 的 runAgent、E8 的 runSdkAgent）和课时代码一样流式请求模型：
  // 边生成边打印文字，打完换行，返回完整回复。开了真实模型时请求真实模型
  async function streamModel(req) {
    var r = Object.assign({}, req, { stream: true });
    var stream = realMode ? realStream(r) : modelStream(r);
    var response = null;
    for await (var event of stream) {
      if (event && event.type === 'response.output_text.delta') globalThis.process.stdout.write(event.delta);
      if (event && event.type === 'response.completed') response = event.response;
    }
    if (response && response.output_text) globalThis.process.stdout.write('\n');
    return response;
  }

  // 模拟的 openai 包：课时代码写 import OpenAI from "openai"，编译时换成这个类。
  // 只实现课程用到的 client.responses.create，stream: true 时返回可以 for await 的事件流。
  // 真实运行时改为请求学习者填的服务；这里的 options（baseURL、apiKey）不会被使用
  function OpenAI(options) {
    if (!(this instanceof OpenAI)) throw new TypeError('OpenAI 是一个类，要用 new OpenAI() 创建客户端。');
    this.options = options || {};
    this.responses = {
      create: async function (req, requestOptions) {
        if (realMode) return req && req.stream ? realStream(req, requestOptions) : realCreate(req, requestOptions);
        if (req && req.stream) return modelStream(req, requestOptions);
        return model(req, requestOptions);
      }
    };
  }
  globalThis.__OpenAI = OpenAI;

  // E2 / E3 模拟 MCP。消息都经过 StdioClientTransport.send 记进轨迹，学员能看到 SDK 替自己发了什么。
  // E2 连的是内置的模拟服务；E3（provides 含 McpServer）连的是学员自己用 serveStdio 启动的服务。
  var mcpOwnServer = false;
  var stdioFactory = null;
  var BUILTIN_MCP_TOOLS = [
    { name: 'get_weather', description: '查询某个城市现在的天气', inputSchema: { type: 'object', properties: { city: { type: 'string', description: '城市名' } }, required: ['city'] } },
    { name: 'get_air_quality', description: '查询某个城市现在的空气质量指数', inputSchema: { type: 'object', properties: { city: { type: 'string', description: '城市名' } }, required: ['city'] } }
  ];
  var builtinMcpServer = {
    handle: async function (message) {
      var id = message.id;
      if (message.method === 'initialize') {
        return { jsonrpc: '2.0', id: id, result: { protocolVersion: '2025-11-25', serverInfo: { name: 'weather-server', version: '1.0.0' }, capabilities: { tools: {} } } };
      }
      if (message.method === 'tools/list') return { jsonrpc: '2.0', id: id, result: { tools: clone(BUILTIN_MCP_TOOLS) } };
      if (message.method === 'tools/call') {
        var p = message.params || {};
        var args = p.arguments;
        if (p.name !== 'get_weather' && p.name !== 'get_air_quality') return { jsonrpc: '2.0', id: id, error: { code: -32602, message: 'Tool ' + p.name + ' not found' } };
        // 和官方 SDK 一样：参数不符合 inputSchema 时不报协议错误，而是返回 isError 的结果
        if (!args || typeof args !== 'object' || Array.isArray(args) || typeof args.city !== 'string' || args.city === '') {
          return { jsonrpc: '2.0', id: id, result: { content: [{ type: 'text', text: '参数不符合 inputSchema：arguments 需要是 { city: string } 对象，收到的是 ' + JSON.stringify(args) }], isError: true } };
        }
        var data;
        try { data = p.name === 'get_weather' ? getWeather(args) : getAirQuality(args); }
        catch (e) { data = { error: e.message }; }
        return { jsonrpc: '2.0', id: id, result: { content: [{ type: 'text', text: JSON.stringify(data) }], isError: !!(data && data.error) } };
      }
      return { jsonrpc: '2.0', id: id, error: { code: -32601, message: '未找到方法：' + message.method } };
    }
  };

  // E3 模拟官方 MCP SDK v2 服务端：@modelcontextprotocol/server 的 McpServer 和 /stdio 的 serveStdio。
  function McpServer(info) {
    if (!info || typeof info.name !== 'string' || typeof info.version !== 'string') throw new Error('McpServer 需要 { name, version }，例如 new McpServer({ name: "weather-server", version: "1.0.0" })');
    this._info = { name: info.name, version: info.version };
    this._tools = {};
    this._order = [];
  }
  McpServer.prototype.registerTool = function (name, config, handler) {
    if (typeof name !== 'string' || name === '') throw new Error('registerTool 的第一个参数是工具名，例如 "get_air_quality"');
    if (this._tools[name]) throw new Error('Tool ' + name + ' is already registered');
    var cfg = config || {};
    if (!cfg.inputSchema || typeof cfg.inputSchema.safeParse !== 'function') throw new Error('工具 ' + name + ' 的 inputSchema 要用 Zod 写，例如 z.object({ city: z.string() })');
    if (typeof handler !== 'function') throw new Error('registerTool 的第三个参数是处理函数，例如 async ({ city }) => ({ content: [...] })');
    this._tools[name] = { config: cfg, handler: handler };
    this._order.push(name);
    return { name: name };
  };
  function zodToJsonSchema(schema) {
    var out = globalThis.__courseZod.toJSONSchema(schema);
    delete out.$schema;
    return out;
  }
  McpServer.prototype.handle = async function (message) {
    var id = message.id;
    var self = this;
    if (message.method === 'initialize') {
      var pv = message.params && message.params.protocolVersion || '2025-11-25';
      return { jsonrpc: '2.0', id: id, result: { protocolVersion: pv, serverInfo: clone(this._info), capabilities: { tools: {} } } };
    }
    if (message.method === 'tools/list') {
      var tools = this._order.map(function (n) {
        var cfg = self._tools[n].config;
        var t = { name: n, inputSchema: zodToJsonSchema(cfg.inputSchema) };
        if (cfg.title) t.title = cfg.title;
        if (cfg.description) t.description = cfg.description;
        return t;
      });
      return { jsonrpc: '2.0', id: id, result: { tools: tools } };
    }
    if (message.method === 'tools/call') {
      var p = message.params || {};
      var tool = this._tools[p.name];
      if (!tool) return { jsonrpc: '2.0', id: id, error: { code: -32602, message: 'Tool ' + p.name + ' not found' } };
      var parsed = tool.config.inputSchema.safeParse(p.arguments == null ? {} : p.arguments);
      if (!parsed.success) {
        var why = parsed.error.issues.map(function (i) { return (i.path.length ? i.path.join('.') : '(root)') + ': ' + i.message; }).join('; ');
        return { jsonrpc: '2.0', id: id, result: { content: [{ type: 'text', text: 'Input validation error: Invalid arguments for tool ' + p.name + ': ' + why }], isError: true } };
      }
      var r;
      // 和官方 SDK 一样：处理函数抛出的异常转成 isError 的结果，模型能读到
      try { r = await tool.handler(parsed.data, {}); }
      catch (e) { r = { content: [{ type: 'text', text: String(e && e.message || e) }], isError: true }; }
      if (!r || !Array.isArray(r.content)) {
        return { jsonrpc: '2.0', id: id, error: { code: -32603, message: '工具 ' + p.name + ' 的处理函数要返回 { content: [{ type: "text", text }] }，收到的是 ' + JSON.stringify(r) } };
      }
      return { jsonrpc: '2.0', id: id, result: clone(r) };
    }
    return { jsonrpc: '2.0', id: id, error: { code: -32601, message: 'Method not found: ' + message.method } };
  };
  function serveStdio(factory) {
    if (typeof factory !== 'function') throw new Error('serveStdio 需要一个创建服务的函数，例如 serveStdio(createServer)');
    stdioFactory = factory;
    return { close: async function () { stdioFactory = null; } };
  }

  // E2 模拟官方 MCP SDK v2 客户端：@modelcontextprotocol/client 的 Client 和 /stdio 的 StdioClientTransport。
  // 浏览器里启动不了子进程，这里只认 weather-server.js，方法名和参数与官方一致。
  function StdioClientTransport(params) {
    if (!params || typeof params.command !== 'string' || params.command === '') throw new Error('StdioClientTransport 需要 { command, args }，例如 { command: "node", args: ["weather-server.js"] }');
    var args = Array.isArray(params.args) ? params.args : [];
    if (!args.some(function (a) { return /(^|\/)weather-server\.(js|ts)$/.test(String(a)); })) {
      throw new Error('沙箱里只有服务 weather-server.js，收到的是 ' + JSON.stringify(params) + '。');
    }
    this.command = params.command;
    this.args = args.slice();
    this._server = null;
  }
  StdioClientTransport.prototype.start = async function () {
    if (!mcpOwnServer) { this._server = builtinMcpServer; return; }
    if (!stdioFactory) throw new Error('weather-server.js 启动后没有调用 serveStdio(createServer)，服务没有运行。');
    var srv = stdioFactory();
    if (!(srv instanceof McpServer)) throw new Error('serveStdio 的函数要返回 new McpServer(...) 创建的服务，收到的是 ' + JSON.stringify(srv) + '。');
    this._server = srv;
  };
  StdioClientTransport.prototype.send = async function (message) {
    if (!this._server) throw new Error('Not connected');
    var step = { kind: 'tool', n: ++seq, name: 'mcp:' + (message && message.method || 'unknown'), args: clone(message) };
    trace.push(step);
    await sleep(15);
    // 通知没有 id，服务端不回复
    if (message.id == null) return null;
    var res = await this._server.handle(message);
    step.result = clone(res);
    return res;
  };
  StdioClientTransport.prototype.close = async function () { this._server = null; };

  function Client(info) {
    if (!info || typeof info.name !== 'string' || typeof info.version !== 'string') throw new Error('Client 需要 { name, version }，例如 new Client({ name: "agent-lab", version: "1.0.0" })');
    this._info = { name: info.name, version: info.version };
    this._transport = null;
    this._reqId = 0;
  }
  Client.prototype._request = async function (method, params) {
    if (!this._transport) throw new Error('Not connected：先调用 await client.connect(transport)');
    var res = await this._transport.send({ jsonrpc: '2.0', id: ++this._reqId, method: method, params: params });
    if (res.error) {
      var err = new Error('MCP error ' + res.error.code + ': ' + res.error.message);
      err.code = res.error.code;
      throw err;
    }
    return res.result;
  };
  Client.prototype.connect = async function (transport) {
    if (!(transport instanceof StdioClientTransport)) throw new Error('connect() 需要一个 transport，例如 new StdioClientTransport({ command: "node", args: ["weather-server.js"] })');
    await transport.start();
    this._transport = transport;
    try {
      await this._request('initialize', { protocolVersion: '2025-11-25', capabilities: {}, clientInfo: this._info });
      await transport.send({ jsonrpc: '2.0', method: 'notifications/initialized' });
    } catch (e) {
      this._transport = null;
      throw e;
    }
  };
  Client.prototype.listTools = function () { return this._request('tools/list', {}); };
  Client.prototype.callTool = function (params) { return this._request('tools/call', params); };
  Client.prototype.close = async function () {
    if (!this._transport) return;
    trace.push({ kind: 'tool', n: ++seq, name: 'mcp:close', args: null });
    await this._transport.close();
    this._transport = null;
  };
  async function connectWeatherServer(name) {
    var c = new Client({ name: name, version: '1.0.0' });
    await c.connect(new StdioClientTransport({ command: 'node', args: ['weather-server.js'] }));
    return c;
  }

  // E3 已提供的 runAgent：E2 那个接上 MCP 的 miniAgent，连 weather-server.js
  async function mcpRunAgent(question, maxSteps) {
    var limit = maxSteps || 5;
    var mcp = await connectWeatherServer('agent-lab');
    try {
      var listed = await mcp.listTools();
      var tools = listed.tools.map(function (t) { return { type: 'function', name: t.name, description: t.description, parameters: t.inputSchema }; });
      var input = [{ role: 'user', content: question }];
      var steps = [];
      for (var s = 0; s < limit; s++) {
        var response = await streamModel({ model: MODEL, input: input, tools: tools });
        var fcs = response.output.filter(function (item) { return item.type === 'function_call'; });
        steps.push({ type: 'model', calls: fcs.length });
        if (fcs.length === 0) return { answer: response.output_text, steps: steps };
        for (var j = 0; j < fcs.length; j++) {
          var call = fcs[j];
          var output;
          try {
            var r = await mcp.callTool({ name: call.name, arguments: JSON.parse(call.arguments || '{}') });
            output = { type: 'function_call_output', call_id: call.call_id, output: r.content[0].text };
          } catch (err) {
            output = { type: 'function_call_output', call_id: call.call_id, output: JSON.stringify({ error: err.message }) };
          }
          input.push(call, output);
          steps.push({ type: 'tool', name: call.name, output: output.output });
        }
      }
      return { answer: '已达到步数上限（' + limit + ' 步）', steps: steps };
    } finally {
      await mcp.close();
    }
  }

  // E8 极简 LangGraph StateGraph 与 OpenAI Agents SDK 等价接口
  var START = '__start__';
  var END = '__end__';
  function StateGraph() {
    this._nodes = {};
    this._edges = {};
    this._cond = {};
  }
  StateGraph.prototype.addNode = function (name, fn) { this._nodes[name] = fn; return this; };
  StateGraph.prototype.addEdge = function (from, to) { this._edges[from] = to; return this; };
  StateGraph.prototype.addConditionalEdges = function (from, router) { this._cond[from] = router; return this; };
  StateGraph.prototype.compile = function () {
    var nodes = this._nodes, edges = this._edges, cond = this._cond;
    return {
      invoke: async function (initialState) {
        var state = clone(initialState);
        var current = edges[START];
        var guard = 0;
        while (current && current !== END) {
          if (++guard > 12) throw new Error('StateGraph 超过最大步数');
          var fn = nodes[current];
          if (!fn) throw new Error('未知节点：' + current);
          var patch = await fn(state);
          if (patch && typeof patch === 'object') state = Object.assign({}, state, patch);
          current = cond[current] ? cond[current](state) : edges[current];
        }
        return state;
      }
    };
  };

  function SdkAgent(config) {
    this.name = config.name || 'agent';
    this.instructions = config.instructions || '';
    this.tools = config.tools || TOOLS;
  }
  async function runSdkAgent(agent, question) {
    var input = [{ role: 'user', content: question }];
    for (var s = 0; s < 5; s++) {
      var res = await streamModel({ model: MODEL, instructions: agent.instructions, input: input, tools: agent.tools });
      var fcs = res.output.filter(function (o) { return o.type === 'function_call'; });
      if (fcs.length === 0) return { finalOutput: res.output_text };
      for (var j = 0; j < fcs.length; j++) input.push(fcs[j], runTool(fcs[j]));
    }
    return { finalOutput: '已达到步数上限' };
  }

  // ---------------- 执行 ----------------
  var fmt = function (v) { if (typeof v === 'string') return v; try { return JSON.stringify(v, null, 2); } catch (e) { return String(v); } };
  // 「运行」时每条输出都同步交给宿主，界面边跑边显示
  var emit = function (line) {
    logs.push(line);
    if (state.mode === 'run' && typeof __hostLog === 'function') __hostLog(JSON.stringify(line));
  };
  var logLine = function (k, args) { emit({ k: k, t: Array.prototype.map.call(args, fmt).join(' ') }); };
  var fakeConsole = {
    log: function () { logLine('log', arguments); },
    info: function () { logLine('log', arguments); },
    warn: function () { logLine('warn', arguments); },
    error: function () { logLine('error', arguments); }
  };
  globalThis.console = fakeConsole;
  // 和 Node 一样，process.stdout.write 输出后不换行，流式输出可以一块块接在同一行后面
  globalThis.process = {
    env: {},
    stdout: { write: function (chunk) { emit({ k: 'log', t: String(chunk), w: true }); return true; } }
  };
  function lineOf(err) {
    var m = String(err && err.stack || '').match(/lesson\.js:(\d+)/);
    return m ? Number(m[1]) : null;
  }
  function describe(err) {
    if (err && err.checkFail) return { message: err.message };
    if (err && err.mock) return { message: err.message, mock: true, limit: err.limit };
    var line = lineOf(err);
    var out = { message: (err && err.name ? err.name + '：' : '') + (err && err.message || String(err)) };
    if (line) out.line = line;
    return out;
  }
  var reset = function (provides) {
    calls = 0; trace = []; logs = []; seq = 0; toolSeq = 0; activeCall = null; loopDepth = 0;
    todos = clone(DEFAULT_TODOS); nextTodoId = 4;
    faultCounts = {}; flakySeen = {}; idemStore = {};
    reasoningByCall = {};
    var p = provides || [];
    mcpOwnServer = p.indexOf('McpServer') >= 0; stdioFactory = null;
    activeCap = (p.indexOf('miniAgent') >= 0 || p.indexOf('StateGraph') >= 0) ? 40 : 12;
    if (courseExt) { courseExt.reset(p, hiddenFiles); if (courseExt.cap) activeCap = courseExt.cap(p); }
  };
  var IMPL = {
    getWeather: getWeather,
    getAirQuality: getAirQuality,
    tools: TOOLS,
    runTool: runTool,
    listTodos: listTodos,
    addTodo: addTodo,
    completeTodo: completeTodo,
    deleteTodo: deleteTodo,
    todoTools: TODO_TOOLS,
    allTools: ALL_TOOLS,
    z: globalThis.__courseZod,
    sleep: sleep,
    addTodoFlaky: addTodoFlaky,
    miniAgent: miniAgent,
    Client: Client,
    StdioClientTransport: StdioClientTransport,
    McpServer: McpServer,
    serveStdio: serveStdio,
    runAgent: mcpRunAgent,
    StateGraph: StateGraph,
    START: START,
    END: END,
    SdkAgent: SdkAgent,
    runSdkAgent: runSdkAgent
  };
  var NAMES = [
    'getWeather', 'getAirQuality', 'tools', 'runTool',
    'listTodos', 'addTodo', 'completeTodo', 'deleteTodo', 'todoTools', 'allTools',
    'z', 'sleep', 'addTodoFlaky', 'miniAgent',
    'Client', 'StdioClientTransport', 'McpServer', 'serveStdio', 'runAgent',
    'StateGraph', 'START', 'END', 'SdkAgent', 'runSdkAgent'
  ];
  // 其他课程的运行时在本文件之后求值，通过 __extendLessonRuntime 注册自己的模拟模型规则和已提供函数
  var courseExt = null;
  // 这一课时项目里还没有的文件，课程扩展重置文件系统时跳过
  var hiddenFiles = [];
  globalThis.__extendLessonRuntime = function (ext) {
    courseExt = ext;
    NAMES = NAMES.concat(ext.names);
    Object.keys(ext.impl).forEach(function (k) { IMPL[k] = ext.impl[k]; });
  };
  globalThis.__lessonKit = {
    clone: clone, text: text, fc: fc, callTools: callTools, contentOf: contentOf, parse: parse, sleep: sleep, MockError: MockError,
    // 记一步工具调用进轨迹，返回这一步，调用方再填 result 或 error
    // callId：平台提供的循环在执行某次工具调用时设上，轨迹面板据此把文件读写等步骤归到那次调用下面
    toolStep: function (name, args) {
      var step = { kind: 'tool', n: ++seq, name: name, args: clone(args || {}) };
      if (activeCall) step.callId = activeCall;
      else if (loopDepth > 0) step.outside = true;
      trace.push(step);
      return step;
    },
    setActiveCall: function (id) { activeCall = id || null; },
    trackLoop: function (d) { loopDepth = Math.max(0, loopDepth + d); },
    log: function (k, t) { emit({ k: k, t: t }); },
    // 这次运行已经请求了几次模型（模拟模型和真实模型都算）
    calls: function () { return calls; }
  };
  var load = function (provides) {
    return globalThis.__factory.apply(null, NAMES.map(function (n) { return provides.indexOf(n) >= 0 ? IMPL[n] : undefined; }));
  };
  var state = { mode: null, results: [], current: null };

  // 有项目文件的课程（coding agent）交回这次运行改了哪些文件，其他课程没有
  var fileChanges = function () { return courseExt && courseExt.changes ? courseExt.changes() : null; };
  // 「运行」进行中，宿主定时取一份轨迹，界面边跑边显示
  globalThis.__lessonTrace = function () { return JSON.stringify(trace); };
  globalThis.__lessonSnapshot = function () {
    return JSON.stringify({ logs: logs, trace: trace, calls: Math.min(calls, activeCap), results: state.results, current: state.current, files: fileChanges() });
  };

  globalThis.__lessonRun = async function (payload) {
    var t0 = Date.now();
    var provides = payload.provides;
    state.mode = payload.mode;
    hiddenFiles = payload.hidden || [];
    realMode = !!payload.real;
    if (payload.mode === 'run') {
      reset(provides);
      if (realMode) { activeCap = payload.real.cap; realModelName = payload.real.model || ''; }
      var error = null;
      try {
        var exp = await load(provides);
        if (!exp.main) throw new Error('没有找到 main 函数。');
        await exp.main();
      } catch (err) { error = describe(err); }
      return JSON.stringify({ error: error, logs: logs, trace: trace, calls: Math.min(calls, activeCap), ms: Date.now() - t0, files: fileChanges() });
    }
    var results = state.results = [];
    for (var i = 0; i < payload.checks.length; i++) {
      var c = payload.checks[i];
      // 只展开第一条失败，后面的检查不再运行
      if (results.some(function (x) { return !x.ok; })) { results.push({ label: c.label, ok: false, skipped: true, trace: [], calls: 0 }); continue; }
      reset(provides);
      state.current = c.label;
      var ok = true, cerr = null;
      try {
        var test = (0, eval)('(' + c.src + ')');
        var cexp = await load(provides);
        await test({
          exp: cexp,
          trace: function () { return trace; },
          logs: function () { return logs; },
          calls: function () { return calls; },
          mcpClient: function () { return connectWeatherServer('lesson-check'); },
          expect: function (cond, msg) { if (!cond) throw CheckFail(msg); },
          course: courseExt ? courseExt.checkKit : null
        });
      } catch (err) { ok = false; cerr = describe(err); if (!(err && err.checkFail)) cerr.runtime = true; }
      results.push({ label: c.label, ok: ok, error: cerr, trace: clone(trace), calls: calls });
    }
    state.current = null;
    return JSON.stringify({ results: results, ms: Date.now() - t0 });
  };
})();
`;
