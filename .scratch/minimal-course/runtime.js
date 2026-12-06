/* PROTOTYPE：课时代码运行时。整个 workerMain 会被转成字符串送进 Web Worker，也被验证脚本直接加载。
 * 平台注入课时代码的名字（每课按 provides 选用，没提供的传 undefined）：
 *   model(request, { signal })  模拟模型，请求和返回结构与 OpenAI Responses API 相同
 *   getWeather({ city })        查天气
 *   getAirQuality({ city })     查空气质量（西安会抛异常，用于 2.4）
 *   tools                       get_weather 和 get_air_quality 两个工具说明
 *   runTool(call)               按名字分发并校验参数，返回 function_call_output；工具抛出的异常不拦截
 */
function workerMain() {
  const WEATHER = {
    杭州: [18, '小雨'], 北京: [6, '晴'], 上海: [16, '多云'], 广州: [24, '多云'], 成都: [14, '阴'],
    武汉: [13, '晴'], 西安: [8, '晴'], 南京: [12, '小雨'], 长沙: [15, '阴'], 沈阳: [-3, '晴'],
    哈尔滨: [-12, '小雪'], 昆明: [17, '晴'], 拉萨: [5, '晴'], 福州: [21, '多云'], 南昌: [16, '阴'],
  };
  const AIR = { 杭州: [42, '优'], 北京: [128, '轻度污染'], 上海: [61, '良'], 广州: [55, '良'], 成都: [88, '良'] };
  const CITIES = Object.keys(WEATHER);
  const CITY_INTRO = {
    杭州: '杭州是浙江省的省会，西湖在城西，春秋两季最适合去，冬天湿冷，夏天闷热。',
    北京: '北京是中国的首都，故宫和长城都在这里，秋天天气最好，冬天干冷，春天风沙不小。',
  };
  const NAMES = ['model', 'getWeather', 'getAirQuality', 'tools', 'runTool'];
  const CAP = 12;

  let calls = 0, trace = [], logs = [], seq = 0, toolSeq = 0;
  const clone = (v) => JSON.parse(JSON.stringify(v === undefined ? null : v));
  class MockError extends Error { constructor(m, limit) { super(m); this.mock = true; this.limit = !!limit; } }
  class CheckFail extends Error {}
  self.expect = (cond, msg) => { if (!cond) throw new CheckFail(msg); };

  function sleep(ms, signal) {
    return new Promise((resolve, reject) => {
      const abortErr = () => { const e = new Error('请求已取消'); e.name = 'AbortError'; return e; };
      if (signal && signal.aborted) return reject(abortErr());
      const t = setTimeout(() => { if (signal) signal.removeEventListener('abort', onAbort); resolve(); }, ms);
      const onAbort = () => { clearTimeout(t); reject(abortErr()); };
      if (signal) signal.addEventListener('abort', onAbort, { once: true });
    });
  }

  const TOOLS = [
    { type: 'function', name: 'get_weather', description: '查询某个城市现在的天气', parameters: { type: 'object', properties: { city: { type: 'string', description: '城市名，例如 杭州' } }, required: ['city'] } },
    { type: 'function', name: 'get_air_quality', description: '查询某个城市现在的空气质量指数', parameters: { type: 'object', properties: { city: { type: 'string', description: '城市名，例如 北京' } }, required: ['city'] } },
  ];

  /* ---------------- 工具 ---------------- */
  function getWeather(args) {
    const a = args || {};
    const step = { kind: 'tool', n: ++seq, name: 'getWeather', args: clone(a) };
    trace.push(step);
    if (typeof a.city !== 'string' || a.city === '') {
      step.error = 'getWeather 需要字符串参数 city，收到的是 ' + JSON.stringify(a);
      throw new Error(step.error);
    }
    const w = WEATHER[a.city];
    const result = w ? { city: a.city, temp: w[0], condition: w[1], updatedAt: '2026-12-06 08:00' } : { error: '没有 ' + a.city + ' 的天气数据' };
    step.result = clone(result);
    return result;
  }
  function getAirQuality(args) {
    const a = args || {};
    const step = { kind: 'tool', n: ++seq, name: 'getAirQuality', args: clone(a) };
    trace.push(step);
    if (typeof a.city !== 'string' || a.city === '') { step.error = 'getAirQuality 需要字符串参数 city'; throw new Error(step.error); }
    if (a.city === '西安') { step.error = '空气质量服务暂时不可用'; throw new Error(step.error); }
    const q = AIR[a.city] || [55, '良'];
    const result = { city: a.city, aqi: q[0], level: q[1] };
    step.result = clone(result);
    return result;
  }
  function runTool(call) {
    const out = (value) => ({ type: 'function_call_output', call_id: call.call_id, output: JSON.stringify(value) });
    let args;
    try { args = JSON.parse(call.arguments); } catch (e) { return out({ error: 'arguments 不是合法的 JSON' }); }
    const fn = { get_weather: getWeather, get_air_quality: getAirQuality }[call.name];
    if (!fn) return out({ error: '没有这个工具：' + call.name });
    if (!args || typeof args.city !== 'string' || args.city === '') return out({ error: '参数错误：需要字符串参数 city' });
    return out(fn(args));
  }

  /* ---------------- 模拟模型 ---------------- */
  const contentOf = (it) => typeof it.content === 'string' ? it.content : Array.isArray(it.content) ? it.content.map((c) => c.text || '').join('') : '';
  const text = (t) => ({ id: 'resp_' + seq, status: 'completed', output: [{ type: 'message', role: 'assistant', content: [{ type: 'output_text', text: t }] }], output_text: t });
  const fc = (name, args) => ({ type: 'function_call', call_id: 'call_' + (++toolSeq) + 'k' + (seq * 7 % 10), name, arguments: JSON.stringify(args) });
  const callTools = (...items) => ({ id: 'resp_' + seq, status: 'completed', output: items, output_text: '' });
  const citiesIn = (q) => CITIES.filter((c) => q.includes(c)).sort((a, b) => q.indexOf(a) - q.indexOf(b));
  const parse = (raw) => { try { return typeof raw === 'string' ? JSON.parse(raw) : raw; } catch (e) { return null; } };
  function validTool(tools, name) {
    const t = Array.isArray(tools) ? tools.find((x) => x && x.name === name) : null;
    if (!t) return { ok: false, why: 'missing' };
    if (typeof t.description !== 'string' || t.description.trim() === '') return { ok: false, why: 'description' };
    if (!t.parameters || !t.parameters.properties || !t.parameters.properties.city) return { ok: false, why: 'param' };
    return { ok: true };
  }
  const SHORT = /一句话|不超过\s*\d+\s*个?字|简短|简洁/;
  const ENGLISH = /英文|English/i;

  function respond(items, req) {
    const lastUserIdx = items.map((i) => i && i.role === 'user').lastIndexOf(true);
    const users = items.filter((i) => i && i.role === 'user').map(contentOf);
    const q = users[users.length - 1] || '';
    const ins = typeof req.instructions === 'string' ? req.instructions : '';
    // 本轮（最后一条用户消息之后）拿到的工具结果，按工具名归类
    const callsById = {};
    items.forEach((i) => { if (i && i.type === 'function_call') callsById[i.call_id] = i; });
    const results = items.slice(lastUserIdx + 1).filter((i) => i && i.type === 'function_call_output').map((o) => {
      const c = callsById[o.call_id] || {};
      return { name: c.name, args: parse(c.arguments) || {}, data: parse(o.output), raw: o.output };
    });
    const resultFor = (name, city) => results.filter((r) => r.name === name && (!city || r.args.city === city)).pop();

    // ---- 不需要工具的问题 ----
    if (/介绍你自己|你是谁/.test(q)) return text('我是课程里的模拟模型，按写好的规则回答问题。');
    if (/穿什么/.test(q)) {
      if (ENGLISH.test(ins)) return text('Wear a light jacket and bring an umbrella.');
      if (SHORT.test(ins)) return text('穿件薄外套，记得带伞。');
      return text('今天穿什么，主要看气温和天气。气温在 15°C 上下的话，建议穿一件薄外套，里面搭长袖 T 恤；如果下雨，记得带伞，最好换一双防水的鞋。早晚温差大时，可以多带一件针织衫，热了就脱下来。拿不准的时候，宁可多穿一点。');
    }
    if (/周末/.test(q)) {
      if (ENGLISH.test(ins)) return text('Take a walk by the lake.');
      if (SHORT.test(ins)) return text('去湖边走走，晒晒太阳。');
      return text('周末可以先看天气再决定。天晴就去湖边或者山上走走，顺路找家小店吃午饭；下雨的话，博物馆和书店都是不错的选择，人也比平时少一些。要是想彻底放松，在家睡个懒觉、做顿饭也挺好。');
    }
    const intro = q.match(/介绍一下(杭州|北京)/);
    if (intro) return text(CITY_INTRO[intro[1]]);
    if (/我住在哪/.test(q)) {
      for (const u of users.slice(0, -1)) { const m = u.match(/我住在([一-龥]{2,3}?)[。，,.！!\s]|我住在([一-龥]{2,3})$/); if (m) return text('你住在' + (m[1] || m[2]) + '。'); }
      return text('我不知道你住在哪，这次请求里没有提到。');
    }
    const home = q.match(/我住在([一-龥]{2,3}?)[。，,.！!\s]|我住在([一-龥]{2,3})$/);
    if (home) return text('好的，记住了，你住在' + (home[1] || home[2]) + '。');
    if (/^你好/.test(q)) return text('你好！想查哪个城市的天气？');

    // ---- 慢请求（2.5）：一直不回复，直到被取消 ----
    if (/详细分析/.test(q)) return { slow: true };

    // ---- 跑步：先查天气，再查空气，最后回答（2.1 起） ----
    if (/适合跑步/.test(q)) {
      const city = citiesIn(q)[0] || '杭州';
      if (!validTool(req.tools, 'get_weather').ok) return text('我查不到实时天气，没法判断适不适合跑步。');
      const w = resultFor('get_weather', city);
      if (!w) return callTools(fc('get_weather', { city }));
      const a = resultFor('get_air_quality', city);
      if (!a && validTool(req.tools, 'get_air_quality').ok) return callTools(fc('get_air_quality', { city }));
      const wd = w.data || {};
      if (wd.temp == null) return text('没有查到' + city + '的天气。');
      const head = city + '现在' + wd.condition + '，' + wd.temp + '°C';
      const ad = a && a.data;
      if (!ad || ad.aqi == null) return text(head + '。空气质量暂时查不到，出门前最好再看一眼当地的实时数据。');
      const verdict = /雨|雪/.test(wd.condition) ? '在下' + (wd.condition.includes('雪') ? '雪' : '雨') + '，不太适合在室外跑步。' : ad.aqi > 100 ? '空气不太好，建议改在室内跑。' : '天气和空气都不错，适合跑步。';
      return text(head + '，空气质量指数 ' + ad.aqi + '（' + ad.level + '）。' + verdict);
    }

    // ---- 空气质量（1.4） ----
    if (/空气/.test(q)) {
      const city = citiesIn(q)[0] || '北京';
      if (!validTool(req.tools, 'get_air_quality').ok) return text('我查不到空气质量数据。');
      const r = results[results.length - 1];
      if (!r) return callTools(fc('get_air_quality', { city }));
      const d = r.data || {};
      if (d.aqi != null) return text(city + '现在的空气质量指数是 ' + d.aqi + '，等级：' + d.level + '。');
      if (d.temp != null) return text('工具返回的是天气数据，不是空气质量，我没法回答空气怎么样。');
      if (d.error) return text('没查到空气质量：' + d.error);
      return text('工具返回了「' + String(r.raw).slice(0, 60) + '」，我读不懂这个格式。');
    }

    // ---- 天气 ----
    if (/天气|多少度|气温|冷|热/.test(q)) {
      const v = validTool(req.tools, 'get_weather');
      if (!v.ok) {
        if (v.why === 'description') return text('我看到一个叫 get_weather 的工具，但它没有描述，我不确定它是做什么的，就没有用它。');
        if (v.why === 'param') return text('get_weather 的参数里没有 city，我不知道该怎么告诉它查哪个城市。');
        return text('我查不到实时天气，没法告诉你准确的温度。');
      }
      // 停不下来的问题（2.2）：一个城市接一个城市地查
      if (/所有|每个|全部/.test(q)) return callTools(fc('get_weather', { city: CITIES[results.length % CITIES.length] }));
      // 参数写错再改正（1.6）
      if (/帝都/.test(q)) {
        const last = results[results.length - 1];
        if (!last) return callTools(fc('get_weather', { location: '北京' }));
        if (last.data && last.data.error) return callTools(fc('get_weather', { city: '北京' }));
        if (last.data && last.data.temp != null) return text('北京现在' + last.data.condition + '，' + last.data.temp + '°C，挺冷的，出门多穿点。');
        return text('工具返回了我看不懂的结果。');
      }
      const cities = citiesIn(q);
      // 两个城市比较（1.5）：一次回复里请求两个调用
      if (cities.length >= 2 && /哪个/.test(q)) {
        const [a, b] = cities;
        const ra = resultFor('get_weather', a), rb = resultFor('get_weather', b);
        if (!ra && !rb) return callTools(fc('get_weather', { city: a }), fc('get_weather', { city: b }));
        if (!ra || !rb) return text('我只拿到了' + (ra ? a : b) + '的数据，' + (ra ? b : a) + '的没查到，没法比较。');
        const ta = ra.data && ra.data.temp, tb = rb.data && rb.data.temp;
        if (ta == null || tb == null) return text('有一个城市没查到天气，没法比较。');
        return text(a + ' ' + ta + '°C，' + b + ' ' + tb + '°C，' + (ta < tb ? a : b) + '更冷。');
      }
      const city = cities[0] || '杭州';
      const r = resultFor('get_weather');
      if (!r) return callTools(fc('get_weather', { city }));
      const d = r.data;
      if (d && d.temp != null) return text(d.city + '现在' + d.condition + '，' + d.temp + '°C（数据更新于 ' + String(d.updatedAt).slice(11) + '）。');
      if (d && d.error) return text('没有查到：' + d.error);
      return text('工具返回了「' + String(r.raw).slice(0, 60) + '」，我读不懂这个格式。');
    }
    return text('（模拟模型）收到：「' + q.slice(0, 40) + '」。原型里的模拟模型只认识几种问题。');
  }

  async function model(req, options) {
    calls++;
    const signal = options && options.signal;
    if (calls > CAP) { trace.push({ kind: 'limit', n: ++seq }); throw new MockError('平台中止：这次运行已经请求了 ' + CAP + ' 次模型。循环是不是停不下来？', true); }
    if (!req || typeof req !== 'object' || req.input == null) throw new MockError('400 请求无效：缺少 input。');
    const items = typeof req.input === 'string' ? [{ role: 'user', content: req.input }] : Array.isArray(req.input) ? req.input : null;
    if (!items) throw new MockError('400 请求无效：input 只能是字符串或数组。');
    const step = { kind: 'model', n: ++seq, request: clone(req), signal: !!signal };
    trace.push(step);
    const ids = new Set();
    for (const it of items) {
      if (it && it.type === 'function_call') ids.add(it.call_id);
      if (it && it.type === 'function_call_output' && !ids.has(it.call_id)) {
        step.error = '400 请求无效：input 里有 call_id 为 "' + it.call_id + '" 的工具结果，但它前面没有对应的 function_call。模型需要先看到自己发出的那条调用。';
        throw new MockError(step.error);
      }
    }
    const answered = new Set(items.filter((i) => i && i.type === 'function_call_output').map((i) => i.call_id));
    for (const id of ids) if (!answered.has(id)) { step.error = '400 请求无效：工具调用 ' + id + ' 没有对应的 function_call_output。'; throw new MockError(step.error); }
    let out = respond(items, req);
    try {
      await sleep(out.slow ? 10000 : 60, signal);
    } catch (e) { step.error = '请求被取消（AbortError）'; throw e; }
    if (out.slow) out = text('全国天气大体是北冷南暖。');
    // 输出上限：模拟模型里一个字算一个 token
    const max = req.max_output_tokens;
    if (typeof max === 'number' && out.output_text && out.output_text.length > max) {
      const cut = out.output_text.slice(0, max);
      out = { ...text(cut), status: 'incomplete', incomplete_details: { reason: 'max_output_tokens' } };
    }
    step.response = clone(out);
    return out;
  }

  /* ---------------- 执行 ---------------- */
  const fmt = (v) => typeof v === 'string' ? v : (() => { try { return JSON.stringify(v, null, 2); } catch (e) { return String(v); } })();
  const fakeConsole = {
    log: (...a) => logs.push({ k: 'log', t: a.map(fmt).join(' ') }),
    info: (...a) => logs.push({ k: 'log', t: a.map(fmt).join(' ') }),
    warn: (...a) => logs.push({ k: 'warn', t: a.map(fmt).join(' ') }),
    error: (...a) => logs.push({ k: 'error', t: a.map(fmt).join(' ') }),
  };
  function lineOf(err) {
    const m = String(err && err.stack || '').match(/<anonymous>:(\d+):(\d+)/);
    return m ? Math.max(1, Number(m[1]) - 2) : null;
  }
  function describe(err) {
    if (err instanceof CheckFail) return { message: err.message };
    if (err && err.mock) return { message: err.message, mock: true, limit: err.limit };
    return { message: (err && err.name ? err.name + '：' : '') + (err && err.message || String(err)), line: lineOf(err) };
  }
  const reset = () => { calls = 0; trace = []; logs = []; seq = 0; toolSeq = 0; };
  const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
  const IMPL = { model, getWeather, getAirQuality, tools: TOOLS, runTool };
  // 学员代码放进内层作用域，可以自己声明 tools 等同名变量；前缀和第一行同行，行号不变。
  function load(js, exportsList, provides) {
    const ret = exportsList.map((n) => n + ': typeof ' + n + ' === "function" ? ' + n + ' : undefined').join(', ');
    const fn = new AsyncFunction(...NAMES, 'console', 'return (async () => { ' + js + '\n;return { ' + ret + ' }; })();');
    return fn(...NAMES.map((n) => provides.includes(n) ? IMPL[n] : undefined), fakeConsole);
  }

  self.onmessage = async (e) => {
    const { mode, js, checks, exports: exportsList = ['main'], provides = NAMES } = e.data;
    const t0 = Date.now();
    if (mode === 'run') {
      reset();
      let error = null;
      try {
        const exp = await load(js, exportsList, provides);
        if (!exp.main) throw new Error('没有找到 main 函数。');
        await exp.main();
      } catch (err) { error = describe(err); }
      self.postMessage({ type: 'run', error, logs, trace: clone(trace), calls: Math.min(calls, CAP), ms: Date.now() - t0 });
      return;
    }
    const results = [];
    for (const c of checks) {
      // 只展开第一条失败，后面的检查不再运行
      if (results.some((x) => !x.ok)) { results.push({ label: c.label, ok: false, skipped: true, trace: [], calls: 0 }); continue; }
      reset();
      const test = (0, eval)('(' + c.src + ')');
      let ok = true, error = null;
      try {
        const exp = await load(js, exportsList, provides);
        await test({ exp, trace: () => trace, logs: () => logs, calls: () => calls });
      } catch (err) { ok = false; error = describe(err); if (!(err instanceof CheckFail)) error.runtime = true; }
      results.push({ label: c.label, ok, error, trace: clone(trace), calls });
    }
    self.postMessage({ type: 'submit', results, ms: Date.now() - t0 });
  };
}
