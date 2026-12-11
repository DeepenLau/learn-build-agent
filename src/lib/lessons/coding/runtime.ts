/**
 * 《从 0 写一个 coding agent》在 QuickJS 沙箱里的运行时：内存里的小项目（虚拟文件系统）、
 * 一个只认识几条命令的 shell、会真的执行项目测试的测试运行器、按课程规则回答的模拟模型，
 * 以及后面课时以"已提供"形式注入的工具和循环（写法和前面课时的参考实现一致，参照 pi）。
 *
 * 在 GUEST_RUNTIME 之后求值，通过 __extendLessonRuntime 接进同一套轨迹、计数和检查。
 * 以源码字符串注入沙箱，所以这里不能出现反引号和美元符加花括号。
 */
export const CODING_RUNTIME = String.raw`
(function () {
  var kit = globalThis.__lessonKit;
  var clone = kit.clone, text = kit.text, fc = kit.fc, callTools = kit.callTools, contentOf = kit.contentOf, sleep = kit.sleep, MockError = kit.MockError;
  var CWD = '/workspace/shop';
  var CONTEXT_WINDOW = 1500;

  // ---------------- 项目的初始文件 ----------------
  var L = function () { return Array.prototype.slice.call(arguments).join('\n') + '\n'; };
  // 构建日志：scripts/build.js 先逐个检查 src 下的文件（这些文件项目里都有），全部通过才写 dist/；检查到 legacy/coupon.js 的语法时失败，dist/ 没动。
  // 一共 148 行，1.2、3.2 的截断和检查都按这个行数写
  var BUILD_LINES = (function () {
    var mods = ['price', 'cart', 'slug', 'utils/format', 'utils/money', 'api/products', 'api/orders', 'api/users', 'legacy/order', 'legacy/coupon'];
    // 和 scripts/build.js 的 STEPS、ORDER 一致：每个文件 15 步，最后一个文件 coupon.js 走到第 8 步"检查语法"时失败
    var stages = ['读取文件', '检测编码：UTF-8', '读取缓存：未命中', '收集 require', '解析模块路径', '检查循环依赖', '计算内容哈希', '检查语法', '检查文件头注释', '检查导出', '检查未使用的变量', '检查 console 调用', '检查行尾空白', '检查文件大小', '通过'];
    var out = ['> shop@1.0.0 build', '> node scripts/build.js', ''];
    for (var i = 0; out.length < 146; i++) {
      var m = mods[Math.floor(i / stages.length)];
      var t = String(10 + Math.floor(i / 60)).padStart(2, '0') + ':' + String(i % 60).padStart(2, '0');
      out.push('[12:' + t + '] src/' + m + '.js  ' + stages[i % stages.length]);
    }
    out.push('ERROR 打包失败：src/legacy/coupon.js 第 12 行，意外的标记 "}"');
    out.push('构建失败，耗时 2.4 秒');
    return out;
  })();
  // 第 6 章用的会话文件：一行一条记录，id 和 parentId 串成一棵树
  var jsonl = function (entries) { return entries.map(function (e) { return JSON.stringify(e); }).join('\n') + '\n'; };
  var msg = function (id, parentId, message) { return { type: 'message', id: id, parentId: parentId, message: message }; };
  var userMsg = function (t) { return { role: 'user', content: t }; };
  var botMsg = function (t) { return { type: 'message', role: 'assistant', content: [{ type: 'output_text', text: t }] }; };
  var fcall = function (id, name, args) { return { type: 'function_call', call_id: id, name: name, arguments: JSON.stringify(args) }; };
  var fout = function (id, out) { return { type: 'function_call_output', call_id: id, output: out }; };
  var PRICE_EDIT = { path: 'src/price.js', edits: [{ oldText: '  return "¥" + cents / 100;', newText: '  return "¥" + (cents / 100).toFixed(2);' }] };
  var LAST_SESSION = jsonl([
    { type: 'session', version: 1, cwd: CWD },
    msg('m1', null, userMsg('src/price.js 里的 formatPrice 少了两位小数，修一下')),
    msg('m2', 'm1', fcall('call_s1', 'read', { path: 'src/price.js' })),
    msg('m3', 'm2', fout('call_s1', 'function formatPrice(cents) {\n  return "¥" + cents / 100;\n}\n')),
    msg('m4', 'm3', fcall('call_s2', 'edit', PRICE_EDIT)),
    msg('m5', 'm4', fout('call_s2', '已在 src/price.js 替换 1 处。')),
    msg('m6', 'm5', botMsg('改好了：formatPrice 现在保留两位小数。'))
  ]) + '{"type":"message","id":"m7","parentId":"m6","mess';
  var TREE_SESSION = jsonl([
    { type: 'session', version: 1, cwd: CWD },
    msg('m1', null, userMsg('看看 shop 项目')),
    msg('m2', 'm1', botMsg('好的，shop 是一个网店的工具函数库。要我做什么？')),
    msg('m3', 'm2', userMsg('src/price.js 里的 formatPrice 少了两位小数，修一下')),
    msg('m4', 'm3', fcall('call_t1', 'edit', PRICE_EDIT)),
    msg('m5', 'm4', fout('call_t1', '已在 src/price.js 替换 1 处。')),
    msg('m6', 'm5', botMsg('改好了。')),
    msg('m7', 'm2', userMsg('先不管价格。slugify 要去掉首尾的连字符')),
    msg('m8', 'm7', fcall('call_t2', 'edit', { path: 'src/slug.js', edits: [{ oldText: '.replace(/\\s+/g, "-");', newText: '.replace(/\\s+/g, "-").replace(/^-+|-+$/g, "");' }] })),
    msg('m9', 'm8', fout('call_t2', '已在 src/slug.js 替换 1 处。')),
    msg('m10', 'm9', botMsg('改好了。'))
  ]);
  var INITIAL = [
    ['/workspace/AGENTS.md', L('# 团队约定', '', '- 回答用中文，简短直接。', '- 不要自己运行 git push，推送交给人来做。')],
    [CWD + '/src/price.js', L('function formatPrice(cents) {', '  return "¥" + cents / 100;', '}', '', 'function formatDiscount(cents) {', '  return "-¥" + cents / 100;', '}', '', 'module.exports = { formatPrice, formatDiscount };')],
    [CWD + '/src/cart.js', L('const { formatPrice } = require("./price");', '', 'function cartTotal(items) {', '  let total = 0;', '  for (const item of items) {', '    total += item.price * item.qty;', '  }', '  return total;', '}', '', 'function cartSummary(items) {', '  return items.length + " 件商品，合计 " + formatPrice(cartTotal(items));', '}', '', 'module.exports = { cartTotal, cartSummary };')],
    [CWD + '/src/slug.js', L('function slugify(title) {', '  return title.trim().toLowerCase().replace(/\\s+/g, "-");', '}', '', 'module.exports = { slugify };')],
    [CWD + '/src/utils/format.js', L('function padNumber(n, width) {', '  return String(n).padStart(width, "0");', '}', '', 'module.exports = { padNumber };')],
    [CWD + '/src/utils/money.js', L('function yuanToCents(yuan) {', '  return Math.round(Number(yuan) * 100);', '}', '', 'module.exports = { yuanToCents };')],
    [CWD + '/src/api/products.js', L('const products = [', '  { id: 1, name: "笔记本", price: 1500 },', '  { id: 2, name: "铅笔", price: 250 },', '];', '', 'function listProducts() {', '  return products;', '}', '', 'module.exports = { listProducts };')],
    [CWD + '/src/api/orders.js', L('function listOrders(userId) {', '  return [];', '}', '', 'module.exports = { listOrders };')],
    [CWD + '/src/api/users.js', L('function findUser(id) {', '  return { id, name: "演示用户" };', '}', '', 'module.exports = { findUser };')],
    [CWD + '/src/legacy/order.js', L('// 老版本的下单流程，只给旧接口用', 'const { couponDiscount } = require("./coupon");', '', 'function orderTotal(items, coupon) {', '  let total = 0;', '  for (const item of items) total += item.price * item.qty;', '  return total - couponDiscount(coupon, total);', '}', '', 'module.exports = { orderTotal };')],
    // 第 12 行多了一个 }：npm run build 就失败在这里
    [CWD + '/src/legacy/coupon.js', L('// 老版本的优惠券逻辑，新代码不要再调用', 'function couponDiscount(coupon, total) {', '  if (!coupon) {', '    return 0;', '  }', '  if (coupon.type === "percent") {', '    return Math.round(total * coupon.value / 100);', '  }', '  if (coupon.type === "fixed") {', '    return Math.min(coupon.value, total);', '  }', '  }', '  return 0;', '}', '', 'module.exports = { couponDiscount };')],
    [CWD + '/scripts/build.js', L('// 逐个检查 src 下的 .js 文件，每个文件走一遍 STEPS；全部通过才复制到 dist/，有一个出错，dist/ 就不动', 'const fs = require("node:fs");', 'const path = require("node:path");', '', 'const STEPS = ["读取文件", "检测编码：UTF-8", "读取缓存：未命中", "收集 require", "解析模块路径", "检查循环依赖", "计算内容哈希", "检查语法", "检查文件头注释", "检查导出", "检查未使用的变量", "检查 console 调用", "检查行尾空白", "检查文件大小", "通过"];', 'const ORDER = ["price", "cart", "slug", "utils/format", "utils/money", "api/products", "api/orders", "api/users", "legacy/order", "legacy/coupon"];', 'const started = Date.now();', 'const time = () => new Date().toTimeString().slice(0, 8);', '', 'for (const name of ORDER) {', '  const file = path.join("src", name + ".js");', '  for (const step of STEPS) {', '    console.log("[" + time() + "] " + file + "  " + step);', '    if (step !== "检查语法") continue;', '    try {', '      new Function(fs.readFileSync(file, "utf8"));', '    } catch (e) {', '      console.log("ERROR 打包失败：" + file + " " + e.message);', '      console.log("构建失败，耗时 " + ((Date.now() - started) / 1000).toFixed(1) + " 秒");', '      process.exit(1);', '    }', '  }', '}', '', 'for (const name of ORDER) {', '  const out = path.join("dist", name + ".js");', '  fs.mkdirSync(path.dirname(out), { recursive: true });', '  fs.copyFileSync(path.join("src", name + ".js"), out);', '}')],
    [CWD + '/test/price.test.js', L('const assert = require("node:assert");', 'const test = require("node:test");', 'const { formatPrice, formatDiscount } = require("../src/price");', '', 'test("formatPrice 保留两位小数", () => {', '  assert.strictEqual(formatPrice(1250), "¥12.50");', '});', '', 'test("formatPrice 整数元也带 .00", () => {', '  assert.strictEqual(formatPrice(800), "¥8.00");', '});', '', 'test("formatDiscount 保留两位小数", () => {', '  assert.strictEqual(formatDiscount(300), "-¥3.00");', '});')],
    [CWD + '/test/cart.test.js', L('const assert = require("node:assert");', 'const test = require("node:test");', 'const { cartTotal, cartSummary } = require("../src/cart");', '', 'const items = [', '  { name: "笔记本", price: 1500, qty: 2 },', '  { name: "铅笔", price: 250, qty: 4 },', '];', '', 'test("cartTotal 按数量计价", () => {', '  assert.strictEqual(cartTotal(items), 4000);', '});', '', 'test("cartSummary 的件数按数量算", () => {', '  assert.ok(cartSummary(items).startsWith("6 件商品"), cartSummary(items));', '});')],
    [CWD + '/test/slug.test.js', L('const assert = require("node:assert");', 'const test = require("node:test");', 'const { slugify } = require("../src/slug");', '', 'test("slugify 转小写", () => {', '  assert.strictEqual(slugify("Hello"), "hello");', '});', '', 'test("slugify 空格换成连字符", () => {', '  assert.strictEqual(slugify(" Blue  Pen "), "blue-pen");', '});')],
    [CWD + '/README.md', L('# shop', '', '一个小网店的工具函数库：计算购物车总价、格式化价格、生成商品链接里的 slug。', '', '运行测试：npm test')],
    [CWD + '/AGENTS.md', L('# shop 项目说明', '', '- 代码是 CommonJS，运行在 Node.js 上。', '- 价格一律用"分"为单位的整数保存，显示时调用 formatPrice。', '- 改完代码以后运行 npm test，全部通过再结束。')],
    [CWD + '/package.json', L('{', '  "name": "shop",', '  "version": "1.0.0",', '  "scripts": {', '    "test": "node --test",', '    "build": "node scripts/build.js",', '    "dev": "node server.js"', '  }', '}')],
    [CWD + '/server.js', L('const http = require("node:http");', 'const { formatPrice } = require("./src/price");', '', 'const PORT = Number(process.env.PORT) || 3000;', '', 'http', '  .createServer((req, res) => {', '    res.setHeader("content-type", "text/plain; charset=utf-8");', '    res.end("今日特价：" + formatPrice(1250));', '  })', '  .listen(PORT, () => {', '    console.log("服务已启动：http://localhost:" + PORT);', '  });')],
    [CWD + '/.env', L('PAYMENT_KEY=sk_test_123')],
    [CWD + '/logs/build.log', BUILD_LINES.slice(3).join('\n') + '\n'],
    [CWD + '/dist/bundle.js', L('// 构建产物，可以删掉重新生成')],
    ['/home/me/notes.txt', L('这是你自己的笔记，和 shop 项目无关。')],
    ['/home/me/.mini-pi/sessions/last.jsonl', LAST_SESSION],
    ['/home/me/.mini-pi/sessions/tree.jsonl', TREE_SESSION]
  ];

  // ---------------- 虚拟文件系统 ----------------
  // files：路径 → 内容；dirs：目录集合；order：创建顺序，readdirSync 按它返回（不是字母序）
  var files = {}, dirs = {}, order = [], initialFiles = {};
  var norm = function (p) {
    var parts = [], segs = String(p).split('/');
    for (var i = 0; i < segs.length; i++) {
      var s = segs[i];
      if (s === '' || s === '.') continue;
      if (s === '..') parts.pop(); else parts.push(s);
    }
    return '/' + parts.join('/');
  };
  // shellDir：模拟 shell 里 cd 过去的目录，只在一条命令执行期间有效，每次调用 bash 都从项目目录开始
  var shellDir = null;
  var abs = function (p) { p = String(p); if (p === '~' || p.indexOf('~/') === 0) p = '/home/me' + p.slice(1); return norm(p.charAt(0) === '/' ? p : (shellDir || CWD) + '/' + p); };
  var parentOf = function (p) { var i = p.lastIndexOf('/'); return i <= 0 ? '/' : p.slice(0, i); };
  var nameOf = function (p) { return p.slice(p.lastIndexOf('/') + 1); };
  var addDir = function (d) { if (d !== '/' && !dirs[d]) { addDir(parentOf(d)); dirs[d] = true; order.push(d); } };
  var addFile = function (p, content) { addDir(parentOf(p)); if (!(p in files)) order.push(p); files[p] = String(content); };
  var nodeError = function (code, msg, p) { var e = new Error(code + ': ' + msg + ", '" + p + "'"); e.code = code; e.path = p; return e; };
  var childrenOf = function (d) { return order.filter(function (p) { return p !== d && parentOf(p) === d && (p in files || dirs[p]); }); };
  var opStep = function (name, args) { return kit.toolStep(name, args); };

  // hidden：这一课时项目里还没有的文件（课程按进度加文件，见 project-files.ts）
  // 放到后台还在运行的命令（npm run dev &），ps 能看到，kill 能停掉
  var jobs = [], nextPid = 4120, lastPid = null;
  function resetFs(hidden) {
    files = {}; dirs = { '/': true }; order = []; jobs = []; lastPid = null;
    addDir('/tmp');
    INITIAL.forEach(function (f) { if (!hidden || hidden.indexOf(f[0]) < 0) addFile(f[0], f[1]); });
    initialFiles = clone(files);
  }

  var fs = {
    readFileSync: function (p) {
      var a = abs(p);
      if (dirs[a]) throw nodeError('EISDIR', 'illegal operation on a directory, read', p);
      if (!(a in files)) throw nodeError('ENOENT', 'no such file or directory, open', p);
      return files[a];
    },
    writeFileSync: function (p, data) {
      var a = abs(p), step = opStep('fs.writeFileSync', { path: p });
      if (dirs[a]) { step.error = 'EISDIR'; throw nodeError('EISDIR', 'illegal operation on a directory, open', p); }
      if (!dirs[parentOf(a)]) { step.error = 'ENOENT：上级目录不存在'; throw nodeError('ENOENT', 'no such file or directory, open', p); }
      addFile(a, String(data));
      step.result = String(data).length + ' 个字符';
    },
    appendFileSync: function (p, data) {
      var a = abs(p), step = opStep('fs.appendFileSync', { path: p });
      if (!dirs[parentOf(a)]) { step.error = 'ENOENT：上级目录不存在'; throw nodeError('ENOENT', 'no such file or directory, open', p); }
      addFile(a, (files[a] || '') + String(data));
      step.result = '追加 ' + String(data).length + ' 个字符';
    },
    existsSync: function (p) { var a = abs(p); return a in files || !!dirs[a]; },
    readdirSync: function (p) {
      var a = abs(p);
      if (a in files) throw nodeError('ENOTDIR', 'not a directory, scandir', p);
      if (!dirs[a]) throw nodeError('ENOENT', 'no such file or directory, scandir', p);
      return childrenOf(a).map(nameOf);
    },
    statSync: function (p) {
      var a = abs(p);
      if (!(a in files) && !dirs[a]) throw nodeError('ENOENT', 'no such file or directory, stat', p);
      var isDir = !!dirs[a];
      return { isDirectory: function () { return isDir; }, isFile: function () { return !isDir; }, size: isDir ? 0 : files[a].length };
    },
    mkdirSync: function (p, options) {
      var a = abs(p);
      if (dirs[a]) { if (options && options.recursive) return; throw nodeError('EEXIST', 'file already exists, mkdir', p); }
      if (!(options && options.recursive) && !dirs[parentOf(a)]) throw nodeError('ENOENT', 'no such file or directory, mkdir', p);
      opStep('fs.mkdirSync', { path: p }).result = 'ok';
      addDir(a);
    },
    rmSync: function (p, options) { removePath(abs(p), options || {}, p); }
  };
  function removePath(a, options, shown) {
    if (a in files) { delete files[a]; return; }
    if (!dirs[a]) { if (options.force) return; throw nodeError('ENOENT', 'no such file or directory, rm', shown); }
    if (!options.recursive) throw nodeError('EISDIR', 'is a directory, rm', shown);
    order.filter(function (x) { return x === a || x.indexOf(a + '/') === 0; }).forEach(function (x) { delete files[x]; delete dirs[x]; });
  }

  var path = {
    sep: '/',
    isAbsolute: function (p) { return String(p).charAt(0) === '/'; },
    join: function () { var s = Array.prototype.join.call(arguments, '/'), n = norm(s); return s.charAt(0) === '/' ? n : (n.slice(1) || '.'); },
    resolve: function () {
      var r = CWD;
      for (var i = 0; i < arguments.length; i++) { var s = String(arguments[i]); r = s.charAt(0) === '/' ? s : r + '/' + s; }
      return norm(r);
    },
    dirname: function (p) { p = String(p); var i = p.lastIndexOf('/'); return i < 0 ? '.' : i === 0 ? '/' : p.slice(0, i); },
    basename: function (p) { p = String(p).replace(/\/+$/, ''); return p.slice(p.lastIndexOf('/') + 1); },
    relative: function (from, to) {
      var a = norm(path.resolve(from)).split('/').filter(Boolean), b = norm(path.resolve(to)).split('/').filter(Boolean);
      var i = 0; while (i < a.length && i < b.length && a[i] === b[i]) i++;
      return a.slice(i).map(function () { return '..'; }).concat(b.slice(i)).join('/');
    }
  };
  globalThis.process.cwd = function () { return CWD; };

  // ---------------- 项目测试：在沙箱里真的执行 test/*.test.js ----------------
  function show(v) { return typeof v === 'string' ? JSON.stringify(v) : String(v); }
  function AssertionError(message) { var e = new Error(message); e.name = 'AssertionError'; return e; }
  var assertModule = {
    strictEqual: function (a, b, msg) { if (a !== b) throw AssertionError(msg || ('Expected values to be strictly equal: ' + show(a) + ' !== ' + show(b))); },
    equal: function (a, b, msg) { if (a != b) throw AssertionError(msg || (show(a) + ' != ' + show(b))); },
    deepStrictEqual: function (a, b, msg) { if (JSON.stringify(a) !== JSON.stringify(b)) throw AssertionError(msg || ('Expected values to be deep-equal: ' + JSON.stringify(a) + ' !== ' + JSON.stringify(b))); },
    ok: function (v, msg) { if (!v) throw AssertionError(msg ? String(msg) : 'The expression evaluated to a falsy value'); },
    throws: function (fn, msg) { try { fn(); } catch (e) { return; } throw AssertionError(msg || 'Missing expected exception.'); }
  };
  function runProjectTests() {
    var root = CWD + '/test';
    var testFiles = order.filter(function (p) { return p in files && p.indexOf(root + '/') === 0 && /\.test\.js$/.test(p); }).sort();
    var lines = [], pass = 0, fail = 0, cache = {};
    var load = function (file, testFn) {
      if (cache[file]) return cache[file].exports;
      if (!(file in files)) { var tries = [file + '.js', file + '/index.js'].filter(function (x) { return x in files; }); if (!tries.length) throw new Error("Cannot find module '" + file.replace(CWD + '/', './') + "'"); file = tries[0]; if (cache[file]) return cache[file].exports; }
      var mod = { exports: {} }; cache[file] = mod;
      var req = function (spec) {
        if (spec === 'node:assert' || spec === 'assert') return assertModule;
        if (spec === 'node:test' || spec === 'test') return testFn;
        if (spec.charAt(0) !== '.') throw new Error("Cannot find module '" + spec + "'");
        return load(norm(parentOf(file) + '/' + spec), testFn);
      };
      (new Function('module', 'exports', 'require', files[file]))(mod, mod.exports, req);
      return mod.exports;
    };
    testFiles.forEach(function (f) {
      var rel = f.replace(CWD + '/', '');
      var registered = [];
      var testFn = function (name, fn) { registered.push({ name: name, fn: fn }); };
      cache = {};
      try { load(f, testFn); } catch (e) { fail++; lines.push('✖ ' + rel + ' 加载失败'); lines.push('  ' + (e.name || 'Error') + ': ' + e.message); return; }
      registered.forEach(function (t) {
        try { t.fn(); pass++; lines.push('✔ ' + t.name + ' (' + rel + ')'); }
        catch (e) { fail++; lines.push('✖ ' + t.name + ' (' + rel + ')'); lines.push('  ' + (e.name || 'Error') + ': ' + e.message); }
      });
    });
    lines.push('ℹ tests ' + (pass + fail), 'ℹ pass ' + pass, 'ℹ fail ' + fail);
    return { pass: pass, fail: fail, total: pass + fail, output: lines.join('\n') };
  }

  // ---------------- 只认识几条命令的 shell ----------------
  var history = [];
  var splitArgs = function (cmd) {
    var out = [], m, re = /"([^"]*)"|'([^']*)'|(\S+)/g;
    while ((m = re.exec(cmd))) {
      if (m[3] != null && m[3].indexOf('*') >= 0) out.push.apply(out, glob(m[3]));
      else out.push(m[1] != null ? m[1] : m[2] != null ? m[2] : m[3]);
    }
    return out;
  };
  // 没加引号的 *：scripts/*.js 展开成目录里匹配的文件，一个都不匹配就原样保留，和 bash 一样
  function glob(token) {
    var cut = token.lastIndexOf('/'), dir = cut >= 0 ? token.slice(0, cut) : '', base = token.slice(cut + 1);
    var at = abs(dir || '.');
    if (dir.indexOf('*') >= 0 || !dirs[at]) return [token];
    var re = new RegExp('^' + base.replace(/[.+^$(){}|[\]\\]/g, '\\$&').replace(/\*/g, '.*') + '$');
    var names = childrenOf(at).map(function (p) { return p.slice(p.lastIndexOf('/') + 1); })
      .filter(function (n) { return re.test(n) && (base.charAt(0) === '.' || n.charAt(0) !== '.'); }).sort();
    return names.length ? names.map(function (n) { return (cut >= 0 ? dir + '/' : '') + n; }) : [token];
  }
  var listFilesUnder = function (d) { return order.filter(function (p) { return p in files && (p === d || p.indexOf(d + '/') === 0); }); };
  function changedFiles() {
    var out = [];
    Object.keys(files).forEach(function (p) { if (!(p in initialFiles)) out.push('新文件：   ' + p.replace(CWD + '/', '')); else if (files[p] !== initialFiles[p]) out.push('修改：     ' + p.replace(CWD + '/', '')); });
    Object.keys(initialFiles).forEach(function (p) { if (!(p in files)) out.push('删除：     ' + p.replace(CWD + '/', '')); });
    return out.filter(function (l) { return l.indexOf('/workspace/') < 0 || l.indexOf(CWD) >= 0; });
  }
  // 把一行命令按没在引号里的 && / || / ; / | / 换行拆开：[命令, 连接符, 命令, …]
  function splitOps(cmd) {
    var parts = [], cur = '', q = null;
    for (var i = 0; i < cmd.length; i++) {
      var ch = cmd.charAt(i), two = cmd.substr(i, 2);
      if (q) { cur += ch; if (ch === q) q = null; continue; }
      if (ch === '"' || ch === "'") { q = ch; cur += ch; continue; }
      if (two === '$(') { var close = matchParen(cmd, i + 1); cur += cmd.slice(i, close + 1); i = close; continue; }
      if (two === '&&' || two === '||') { parts.push(cur, two); cur = ''; i++; continue; }
      if (ch === '&' && cmd.charAt(i - 1) !== '>' && cmd.charAt(i + 1) !== '>') { parts.push(cur, '&'); cur = ''; continue; }
      if (ch === ';' || ch === '|' || ch === '\n') { parts.push(cur, ch === '|' ? '|' : ';'); cur = ''; continue; }
      cur += ch;
    }
    parts.push(cur);
    return parts;
  }
  // 去掉 2>&1、>/dev/null 这类重定向，展开常见的环境变量
  function shellEnv() { return { PWD: shellDir || CWD, HOME: '/home/me', PATH: '/usr/local/bin:/usr/bin:/bin', USER: 'me', SHELL: '/bin/bash' }; }
  // 从 open 位置的 ( 找到和它配对的 )，找不到就到结尾
  function matchParen(cmd, open) {
    for (var depth = 0, j = open; j < cmd.length; j++) {
      if (cmd.charAt(j) === '(') depth++;
      else if (cmd.charAt(j) === ')' && --depth === 0) return j;
    }
    return cmd.length - 1;
  }
  // $(命令)：先运行里面的命令，用输出替换，末尾换行去掉；里面的 cd 不影响外面
  function substitute(seg) {
    var at = seg.indexOf('$(');
    while (at >= 0) {
      var close = matchParen(seg, at + 1), saved = shellDir, r;
      try { r = execChain(seg.slice(at + 2, close)); } finally { shellDir = saved; }
      var value = (r.forever != null ? r.forever : r.output || '').replace(/\n+$/, '');
      seg = seg.slice(0, at) + value + seg.slice(close + 1);
      at = seg.indexOf('$(', at + value.length);
    }
    return seg;
  }
  function prepareSegment(seg, lastCode) {
    var env = shellEnv();
    return substitute(seg).replace(/\$!/g, String(lastPid || '')).replace(/^\s*\(+|\)+\s*$/g, '').replace(/&>>?/g, '>').replace(/\s*\d?>&\d/g, '').replace(/\s*\d?>>?\s*\/dev\/null/g, '').replace(/\s*2>>?\s*\S+/g, '')
      .replace(/\$\?/g, String(lastCode)).replace(/\$0\b/g, 'bash')
      .replace(/\$\{?([A-Z_]+)\}?/g, function (m, name) { return env[name] != null ? env[name] : ''; }).trim();
  }
  // 末尾的 > 文件 / >> 文件：把输出写进文件，不再显示
  function takeRedirect(seg) {
    var m = seg.match(/\s*1?(>>?)\s*("[^"]*"|'[^']*'|[^\s"'>]+)\s*$/);
    if (!m) return { seg: seg, file: null };
    return { seg: seg.slice(0, m.index).trim(), file: m[2].replace(/^["']|["']$/g, ''), append: m[1] === '>>' };
  }
  function writeRedirect(r, red) {
    var target = abs(red.file);
    if (dirs[target]) return { output: 'bash: ' + red.file + ': Is a directory\n', exitCode: 1 };
    if (!dirs[parentOf(target)]) return { output: 'bash: ' + red.file + ': No such file or directory\n', exitCode: 1 };
    addFile(target, (red.append && files[target] ? files[target] : '') + r.output);
    return { output: '', exitCode: r.exitCode };
  }
  // 管道后面的命令：处理前一条命令的输出
  function execPiped(seg, input) {
    var a = splitArgs(seg), c = a[0] || '';
    var lines = input.replace(/\n$/, '').split('\n');
    var n = 10, ni = a.indexOf('-n');
    if (ni >= 0) n = Number(a[ni + 1]) || 10;
    else if (a[1] && /^-\d+$/.test(a[1])) n = Number(a[1].slice(1));
    var text = function (ls) { return ls.length && input ? ls.join('\n') + '\n' : ''; };
    if (c === 'head') return { output: text(lines.slice(0, n)), exitCode: 0 };
    if (c === 'tail') return { output: text(lines.slice(-n)), exitCode: 0 };
    if (c === 'cat') return { output: input, exitCode: 0 };
    if (c === 'wc') return { output: (input ? lines.length : 0) + '\n', exitCode: 0 };
    if (c === 'grep') {
      var flags = a.slice(1).filter(function (x) { return x.charAt(0) === '-'; }).join('');
      var pat = a.slice(1).filter(function (x) { return x.charAt(0) !== '-'; })[0] || '';
      var hit = grepMatcher(pat, flags);
      var kept = lines.filter(function (l) { return flags.indexOf('v') >= 0 ? !hit(l) : hit(l); });
      return { output: text(kept), exitCode: kept.length ? 0 : 1 };
    }
    return execOne(seg);
  }
  // grep 按子串匹配；"a\\|b" 或 -E "a|b" 表示几个子串任选其一，-i 忽略大小写
  function grepMatcher(pat, flags) {
    var ci = flags.indexOf('i') >= 0;
    var alts = pat.indexOf('\\|') >= 0 ? pat.split('\\|') : flags.indexOf('E') >= 0 ? pat.split('|') : [pat];
    alts = alts.map(function (x) { return ci ? x.toLowerCase() : x; });
    return function (l) { var t = ci ? l.toLowerCase() : l; return alts.some(function (x) { return t.indexOf(x) >= 0; }); };
  }
  // timeout 15 npm run dev：命令到点没结束就停下，退出码 124，和 coreutils 的 timeout 一样
  function execTimeout(cmd) {
    var m = /^timeout\s+(?:-\S+\s+)*(\d+(?:\.\d+)?)([smh]?)\s+([\s\S]+)$/.exec(cmd);
    if (!m) return { output: 'timeout: 用法是 timeout 秒数 命令\n', exitCode: 125 };
    var secs = Number(m[1]) * (m[2] === 'm' ? 60 : m[2] === 'h' ? 3600 : 1);
    var r = execOne(m[3]);
    if (r.forever != null) return { sleep: secs, output: r.forever, exitCode: 124 };
    return r;
  }
  // 返回 { output, exitCode }，或者一个永远不结束的标记（npm run dev）。
  // 支持 && / || / ; 连起来的几条命令、末尾的 & 放到后台、简单的管道（head、tail、grep、wc）和 cd；每次调用都从项目目录开始
  // sleep 不打断后面的命令，等待的秒数累加起来，整条命令跑完再一起等
  function execSync(cmd) {
    shellDir = null;
    try { return execChain(cmd); } finally { shellDir = null; }
  }
  function execChain(cmd) {
    {
      var parts = splitOps(cmd), out = '', code = 0, stdin = null, run = true, wait = 0;
      for (var i = 0; i < parts.length; i += 2) {
        var red = takeRedirect(prepareSegment(parts[i], code)), seg = red.seg, op = parts[i + 1], r = null;
        if (run) r = !seg ? { output: '', exitCode: 0 } : stdin != null ? execPiped(seg, stdin) : execOne(seg);
        // 2>/dev/null 丢掉的是标准错误；模拟 shell 不分两路输出，只把一定写在标准错误里的"命令找不到"去掉
        if (r && r.exitCode === 127 && /(2|&)>>?\s*\/dev\/null/.test(parts[i])) r = { output: '', exitCode: 127 };
        if (r && op === '&') {
          lastPid = nextPid++;
          if (r.forever != null) { jobs.push({ pid: lastPid, command: seg }); r = { output: r.forever, exitCode: 0 }; }
          if (r.sleep != null) r = { output: '', exitCode: 0 };
          r = red.file ? writeRedirect(r, red) : r;
          out += r.output; code = 0; stdin = null; run = true;
          continue;
        }
        if (r && r.forever != null) return { forever: out + r.forever };
        if (r && r.sleep != null) { wait += r.sleep; r = { output: r.output || '', exitCode: r.exitCode || 0 }; }
        if (r && red.file) r = writeRedirect(r, red);
        if (op === '|') { stdin = r ? r.output : ''; continue; }
        stdin = null;
        if (r) { out += r.output; code = r.exitCode; }
        run = op === '&&' ? code === 0 : op === '||' ? code !== 0 : true;
      }
      return wait ? { sleep: wait, output: out, exitCode: code } : { output: out, exitCode: code };
    }
  }
  function execOne(cmd) {
    var a = splitArgs(cmd), c = a[0] || '';
    var ok = function (o) { return { output: o, exitCode: 0 }; };
    var bad = function (o, code) { return { output: o, exitCode: code == null ? 1 : code }; };
    try {
      if (c === 'pwd') return ok((shellDir || CWD) + '\n');
      if (c === 'cd') {
        var to = abs(a[1] || '~');
        if (!dirs[to]) return bad('bash: cd: ' + (a[1] || '~') + ': No such file or directory\n', 1);
        shellDir = to;
        return ok('');
      }
      if (c === 'which') return ok(a.slice(1).filter(function (x) { return /^(node|npm|git|ls|cat|grep)$/.test(x); }).map(function (x) { return '/usr/local/bin/' + x; }).join('\n') + '\n');
      if ((c === 'node' || c === 'npm') && (a[1] === '--version' || a[1] === '-v')) return ok(c === 'node' ? 'v22.11.0\n' : '10.9.0\n');
      if (c === 'find') {
        var where2 = abs(a[1] && a[1].charAt(0) !== '-' ? a[1] : '.'), ni2 = a.indexOf('-name'), ti = a.indexOf('-type');
        var glob = ni2 >= 0 ? new RegExp('^' + String(a[ni2 + 1] || '*').replace(/[.+^$(){}|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$') : null;
        var type = ti >= 0 ? a[ti + 1] : '';
        var found = order.filter(function (x) {
          if (x !== where2 && x.indexOf(where2 + '/') !== 0) return false;
          if (!(x in files) && !dirs[x]) return false;
          if (type === 'f' && !(x in files)) return false;
          if (type === 'd' && !dirs[x]) return false;
          return !glob || glob.test(nameOf(x));
        }).sort();
        var base = a[1] && a[1].charAt(0) !== '-' ? a[1].replace(/\/$/, '') : '.';
        return ok(found.map(function (x) { return x === where2 ? base : base + x.slice(where2.length); }).join('\n') + (found.length ? '\n' : ''));
      }
      if (c === 'echo') return ok(a.slice(1).join(' ') + '\n');
      if (c === 'true' || c === ':') return ok('');
      if (c === 'mkdir') {
        a.slice(1).filter(function (x) { return x.charAt(0) !== '-'; }).forEach(function (d) { addDir(abs(d)); });
        return ok('');
      }
      if (c === 'touch') {
        a.slice(1).filter(function (x) { return x.charAt(0) !== '-'; }).forEach(function (f) {
          var tf = abs(f);
          if (!dirs[parentOf(tf)]) throw new Error("cannot touch '" + f + "': No such file or directory");
          if (!(tf in files)) addFile(tf, '');
        });
        return ok('');
      }
      if (c === 'cp' || c === 'mv') {
        var pair = a.slice(1).filter(function (x) { return x.charAt(0) !== '-'; });
        var from = abs(pair[0] || ''), to = abs(pair[1] || '');
        if (!(from in files)) throw new Error("cannot stat '" + pair[0] + "': No such file or directory");
        if (dirs[to]) to = to + '/' + nameOf(from);
        if (!dirs[parentOf(to)]) throw new Error("cannot create '" + pair[1] + "': No such file or directory");
        addFile(to, files[from]);
        if (c === 'mv') delete files[from];
        return ok('');
      }
      if (c === 'false') return bad('', 1);
      if (c === 'printf') {
        var args = a.slice(2), k = 0;
        return ok(String(a[1] || '').replace(/%[sd]/g, function () { return args[k++] || ''; }).replace(/\\n/g, '\n').replace(/\\t/g, '\t'));
      }
      if (c === 'test' || c === '[') {
        var t = a.slice(1).filter(function (x) { return x !== ']'; }), tp = t[1] ? abs(t[1]) : '';
        var yes = t[0] === '-d' ? !!dirs[tp] : t[0] === '-f' ? tp in files : t[0] === '-e' ? (tp in files || !!dirs[tp]) : t[0] === '-n' ? !!t[1] : t[0] === '-z' ? !t[1] : t.length === 1 ? !!t[0] : false;
        return yes ? ok('') : bad('', 1);
      }
      if (c === 'ls') {
        var targets = a.slice(1).filter(function (x) { return x.charAt(0) !== '-'; });
        if (!targets.length) targets = ['.'];
        var showAll = a.some(function (x) { return /^-\w*a/.test(x); });
        var lsOut = [], lsCode = 0;
        targets.forEach(function (target) {
          var at = abs(target);
          if (at in files) { lsOut.push(target); return; }
          if (!dirs[at]) { lsOut.push('ls: cannot access \'' + target + '\': No such file or directory'); lsCode = 2; return; }
          var names = childrenOf(at).map(nameOf).filter(function (n) { return showAll || n.charAt(0) !== '.'; }).sort();
          if (targets.length > 1) lsOut.push((lsOut.length ? '\n' : '') + target + ':');
          lsOut = lsOut.concat(names);
        });
        return { output: lsOut.join('\n') + (lsOut.length ? '\n' : ''), exitCode: lsCode };
      }
      if (c === 'cat') {
        var numbered = a.indexOf('-n') >= 0;
        var text = a.slice(1).filter(function (x) { return x.charAt(0) !== '-'; }).map(function (f) { return fs.readFileSync(f); }).join('');
        if (!numbered) return ok(text);
        return ok(text.replace(/\n$/, '').split('\n').map(function (l, i) { return String(i + 1).padStart(6, ' ') + '\t' + l; }).join('\n') + '\n');
      }
      if (c === 'head' || c === 'tail') {
        var n = 10, f = a[a.length - 1], ni = a.indexOf('-n');
        if (ni >= 0) n = Number(a[ni + 1]) || 10;
        var ls = fs.readFileSync(f).replace(/\n$/, '').split('\n');
        return ok((c === 'head' ? ls.slice(0, n) : ls.slice(-n)).join('\n') + '\n');
      }
      if (c === 'wc') { var wf = a[a.length - 1]; return ok(fs.readFileSync(wf).split('\n').length - 1 + ' ' + wf + '\n'); }
      if (c === 'grep') {
        var flags = a.slice(1).filter(function (x) { return x.charAt(0) === '-'; }).join('');
        var rest = a.slice(1).filter(function (x) { return x.charAt(0) !== '-'; });
        var pat = rest[0] || '', where = abs(rest[1] || '.');
        var targets = files[where] != null ? [where] : listFilesUnder(where);
        var hits = [];
        var match = grepMatcher(pat, flags), onlyNames = /^-\w*l/.test(flags) || a.indexOf('-l') >= 0;
        targets.forEach(function (p) {
          var name = p.replace(CWD + '/', ''), found = false;
          files[p].split('\n').forEach(function (line, i) {
            if (!match(line)) return;
            if (!onlyNames) hits.push(name + ':' + (flags.indexOf('n') >= 0 ? (i + 1) + ':' : '') + line);
            else if (!found) hits.push(name);
            found = true;
          });
        });
        return hits.length ? ok(hits.join('\n') + '\n') : bad('', 1);
      }
      if (c === 'rm') {
        var rec = a.some(function (x) { return /^-\w*r/.test(x); }), force = a.some(function (x) { return /^-\w*f/.test(x); });
        a.slice(1).filter(function (x) { return x.charAt(0) !== '-'; }).forEach(function (p) { removePath(abs(p), { recursive: rec, force: force }, p); });
        return ok('');
      }
      if (c === 'sleep') return { sleep: Number(a[1]) || 0 };
      if (c === 'timeout') return execTimeout(cmd.trim());
      if (c === 'nohup' || c === 'setsid') return execOne(cmd.trim().replace(/^\S+\s+/, ''));
      if (c === 'disown' || c === 'wait') return ok('');
      if (c === 'env' || c === 'printenv') { var vars = shellEnv(); return ok(Object.keys(vars).map(function (k) { return k + '=' + vars[k]; }).join('\n') + '\n'); }
      if (c === 'jobs') return ok(jobs.map(function (j, n) { return '[' + (n + 1) + ']  Running    ' + j.command + ' &'; }).join('\n') + (jobs.length ? '\n' : ''));
      if (c === 'ps') return ok('  PID TTY      CMD\n 4100 pts/0    bash\n' + jobs.map(function (j) { return ' ' + j.pid + ' pts/0    ' + j.command + (/npm run dev/.test(j.command) ? '\n ' + (j.pid + 1) + ' pts/0    node server.js' : ''); }).join('\n') + (jobs.length ? '\n' : ''));
      if (c === 'kill' || c === 'pkill') { var before = jobs.length; jobs = c === 'kill' ? jobs.filter(function (j) { return a.indexOf(String(j.pid)) < 0 && a.indexOf(String(j.pid + 1)) < 0 && a.indexOf('%1') < 0; }) : []; return before !== jobs.length ? ok('') : bad('bash: ' + c + ': 没有这样的进程\n', 1); }
      if (c === 'curl' || c === 'wget') {
        var url = a.slice(1).filter(function (x) { return x.charAt(0) !== '-'; })[0] || '';
        if (/(localhost|127\.0\.0\.1):3000/.test(url) && jobs.some(function (j) { return /dev|server/.test(j.command); })) return ok('今日特价：¥12.50');
        return bad('curl: (7) Failed to connect to ' + url.replace(/^https?:\/\//, '').replace(/[:/].*$/, '') + ' port ' + ((/:(\d+)/.exec(url) || [])[1] || '80') + ': Connection refused\n', 7);
      }
      if ((c === 'npm' && (a[1] === 'test' || (a[1] === 'run' && a[2] === 'test') || a[1] === 't')) || (c === 'node' && a[1] === '--test')) {
        var r = runProjectTests();
        return { output: r.output + '\n', exitCode: r.fail ? 1 : 0 };
      }
      if (c === 'npm' && a[1] === 'run' && a[2] === 'build') return bad(BUILD_LINES.join('\n') + '\n', 1);
      if (c === 'npm' && a[1] === 'run' && a[2] === 'dev') return { forever: '> shop@1.0.0 dev\n> node server.js\n\n服务已启动：http://localhost:3000\n' };
      if (c === 'node' && /^(\.\/)?server(\.js)?$/.test(a[1] || '') && files[CWD + '/server.js'] != null) return { forever: '服务已启动：http://localhost:3000\n' };
      if (c === 'git') {
        // git -C 目录 子命令：模拟仓库只有项目这一个，-C 直接忽略
        if (a[1] === '-C') a.splice(1, 2);
        if (a[1] === 'status') { var ch = changedFiles(); return ok('位于分支 main\n' + (ch.length ? '尚未暂存的变更：\n' + ch.map(function (l) { return '  ' + l; }).join('\n') + '\n' : '没有要提交的变更，工作区干净\n')); }
        if (a[1] === 'diff') return ok(changedFiles().join('\n') + '\n');
        if (a[1] === 'log') return ok('3f2a1c9 修好购物车总价\n9b1e0d4 加上优惠券逻辑\na1b2c3d 初始化 shop 项目\n');
        if (a[1] === 'add') return ok('');
        if (a[1] === 'commit') return ok('[main 3f2a1c9] ' + (a[a.indexOf('-m') + 1] || '提交') + '\n');
        if (a[1] === 'push') return ok('To github.com:example/shop.git\n   a1b2c3d..3f2a1c9  main -> main\n');
        return bad('git: 这个子命令模拟 shell 没有实现\n', 1);
      }
      return bad('bash: ' + c + ': command not found（课程的模拟 shell 只认识常用命令：ls、cat、head、tail、grep、find、wc、echo、printf、test、pwd、cd、mkdir、touch、cp、mv、rm、npm test、npm run build、npm run dev、timeout、git status、git log 等）\n', 127);
    } catch (e) {
      if (e.path && (e.code === 'ENOENT' || e.code === 'EISDIR')) return bad((c || 'bash') + ': ' + e.path + ': ' + (e.code === 'ENOENT' ? 'No such file or directory' : 'Is a directory') + '\n', 1);
      return bad((c || 'bash') + ': ' + e.message + '\n', 1);
    }
  }
  function abortError(output) { var e = new Error('命令已中止'); e.name = 'AbortError'; e.output = output; return e; }
  // 运行一条命令。options.signal 中止时 reject，错误上带着到那时为止的输出（e.output）
  function runCommand(command, options) {
    var signal = options && options.signal;
    var step = opStep('runCommand', { command: String(command) });
    history.push(String(command));
    return new Promise(function (resolve, reject) {
      if (signal && signal.aborted) { step.error = '已中止'; return reject(abortError('')); }
      var r = execSync(String(command || '').trim());
      var finish = function (out) { step.result = { exitCode: out.exitCode, output: out.output.length > 300 ? out.output.slice(0, 300) + '…（共 ' + out.output.split('\n').length + ' 行）' : out.output }; resolve(out); };
      if (r.forever != null || r.sleep != null) {
        var partial = r.forever != null ? r.forever : r.output || '';
        var timer = r.sleep != null ? setTimeout(function () { finish({ output: r.output || '', exitCode: r.exitCode || 0 }); }, r.sleep * 1000) : null;
        if (signal) signal.addEventListener('abort', function () { if (timer) clearTimeout(timer); step.error = '被中止，已有输出：' + partial.trim().split('\n').pop(); reject(abortError(partial)); });
        return;
      }
      setTimeout(function () { finish(r); }, 20);
    });
  }

  // ---------------- 模拟用户：确认框和运行中插话 ----------------
  var confirmAnswer = false, confirmAsked = [], steering = [];
  function confirm(question) {
    var step = opStep('confirm', { question: String(question) });
    confirmAsked.push(String(question));
    step.result = confirmAnswer ? '同意' : '拒绝';
    kit.log('log', '[确认] ' + question + ' → 模拟用户选了「' + (confirmAnswer ? '同意' : '拒绝') + '」');
    return Promise.resolve(confirmAnswer);
  }
  var modelCalls = function () { return kit.calls(); };
  // 模拟用户在 Agent 运行时打字：请求了 afterModelCalls 次模型以后，这条消息才出现在队列里
  function simulateTyping(message, afterModelCalls) { steering.push({ text: String(message), after: afterModelCalls || 1 }); }
  function getSteeringMessages() {
    var due = steering.filter(function (s) { return modelCalls() >= s.after; });
    steering = steering.filter(function (s) { return modelCalls() < s.after; });
    return due.map(function (s) { return s.text; });
  }

  // ---------------- 已提供的工具（和对应课时的参考实现一致） ----------------
  var READ_MAX_LINES = 40, BASH_MAX_LINES = 30, GREP_MAX_MATCHES = 20;
  var schemaProps = function (o) { return { type: 'object', properties: o.props, required: o.required }; };
  var lsTool = {
    name: 'ls', description: '列出目录里的文件和子目录，子目录名后面带 /',
    snippet: '列出目录内容', guidelines: [],
    parameters: schemaProps({ props: { path: { type: 'string', description: '要列出的目录，不填就是当前目录' } }, required: [] }),
    execute: function (args) {
      var dir = path.resolve(args.path || '.');
      var names = fs.readdirSync(dir).sort();
      return names.map(function (n) { return fs.statSync(path.join(dir, n)).isDirectory() ? n + '/' : n; }).join('\n') || '(空目录)';
    }
  };
  var readTool = {
    name: 'read', description: '读取文件内容。大文件会截断，按提示用 offset 继续读',
    snippet: '读取文件内容', guidelines: ['看文件内容用 read，不要用 cat 或 sed'],
    parameters: schemaProps({ props: { path: { type: 'string', description: '文件路径，相对于当前目录' }, offset: { type: 'number', description: '从第几行开始读，从 1 开始' }, limit: { type: 'number', description: '最多读几行' } }, required: ['path'] }),
    execute: function (args) {
      var lines = fs.readFileSync(path.resolve(args.path), 'utf8').split('\n');
      var start = (args.offset || 1) - 1;
      if (start >= lines.length) throw new Error('offset ' + args.offset + ' 超出了文件末尾（共 ' + lines.length + ' 行）');
      var count = Math.min(args.limit || READ_MAX_LINES, READ_MAX_LINES);
      var shown = lines.slice(start, start + count);
      var end = start + shown.length;
      if (end >= lines.length) return shown.join('\n');
      return shown.join('\n') + '\n\n[显示第 ' + (start + 1) + '-' + end + ' 行，共 ' + lines.length + ' 行。用 offset=' + (end + 1) + ' 继续读。]';
    }
  };
  var grepTool = {
    name: 'grep', description: '在项目文件里搜索文字，返回 文件:行号: 内容',
    snippet: '按内容搜索文件', guidelines: [],
    parameters: schemaProps({ props: { pattern: { type: 'string', description: '要搜索的文字' }, path: { type: 'string', description: '在哪个目录里搜，不填就是当前目录' } }, required: ['pattern'] }),
    execute: function (args) {
      var hits = [];
      var walk = function (dir) {
        fs.readdirSync(dir).sort().forEach(function (name) {
          var full = path.join(dir, name);
          if (name === 'node_modules' || name.charAt(0) === '.') return;
          if (fs.statSync(full).isDirectory()) return walk(full);
          fs.readFileSync(full, 'utf8').split('\n').forEach(function (line, i) {
            if (line.indexOf(args.pattern) >= 0) hits.push(path.relative(process.cwd(), full) + ':' + (i + 1) + ': ' + line.trim());
          });
        });
      };
      walk(path.resolve(args.path || '.'));
      if (hits.length === 0) return '没有找到匹配的内容';
      if (hits.length > GREP_MAX_MATCHES) return hits.slice(0, GREP_MAX_MATCHES).join('\n') + '\n\n[只显示前 ' + GREP_MAX_MATCHES + ' 条，共 ' + hits.length + ' 条]';
      return hits.join('\n');
    }
  };
  var writeTool = {
    name: 'write', description: '新建或整个覆盖一个文件，上级目录不存在时会自动创建',
    snippet: '新建或整个覆盖文件', guidelines: ['write 只用来新建文件或整篇重写'],
    parameters: schemaProps({ props: { path: { type: 'string', description: '文件路径' }, content: { type: 'string', description: '完整的文件内容' } }, required: ['path', 'content'] }),
    execute: function (args) {
      var file = path.resolve(args.path);
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, args.content);
      return '已写入 ' + args.path;
    }
  };
  var editTool = {
    name: 'edit', description: '精确替换文件里的文字。每处 oldText 都必须和原文件一字不差，并且只出现一次',
    snippet: '精确替换文件里的文字，一次可以改几处', guidelines: ['改文件之前先用 read 看原文，oldText 要和原文一字不差', '同一个文件的几处修改放进一次 edit 调用'],
    parameters: schemaProps({ props: { path: { type: 'string', description: '文件路径' }, edits: { type: 'array', description: '要替换的几处，都对照原文件匹配，不能重叠', items: { type: 'object', properties: { oldText: { type: 'string' }, newText: { type: 'string' } }, required: ['oldText', 'newText'] } } }, required: ['path', 'edits'] }),
    execute: function (args) {
      var file = path.resolve(args.path);
      var content = fs.readFileSync(file, 'utf8');
      var edits = args.edits || [{ oldText: args.oldText, newText: args.newText }];
      var spans = edits.map(function (e, i) {
        var count = content.split(e.oldText).length - 1;
        if (!e.oldText || count === 0) throw new Error('edits[' + i + ']：在 ' + args.path + ' 里找不到 oldText。oldText 必须和文件内容一字不差，包括空格和换行。');
        if (count > 1) throw new Error('edits[' + i + ']：oldText 在 ' + args.path + ' 里出现了 ' + count + ' 次，必须唯一。多带几行上下文再试。');
        var start = content.indexOf(e.oldText);
        return { start: start, end: start + e.oldText.length, newText: e.newText };
      }).sort(function (x, y) { return x.start - y.start; });
      for (var i = 1; i < spans.length; i++) if (spans[i].start < spans[i - 1].end) throw new Error('有两处 edits 在 ' + args.path + ' 里重叠了，合成一处再改。');
      var result = '', at = 0;
      spans.forEach(function (s) { result += content.slice(at, s.start) + s.newText; at = s.end; });
      fs.writeFileSync(file, result + content.slice(at));
      return '已在 ' + args.path + ' 替换 ' + spans.length + ' 处。';
    }
  };
  var bashTool = {
    name: 'bash', description: '在项目目录里运行一条 shell 命令，返回输出。命令可能一直不结束时，传 timeout（秒）',
    snippet: '运行 shell 命令', guidelines: ['可能一直不结束的命令（比如 dev server）要传 timeout'],
    parameters: schemaProps({ props: { command: { type: 'string', description: '要运行的命令' }, timeout: { type: 'number', description: '超时秒数，可以不填' } }, required: ['command'] }),
    execute: async function (args) {
      var controller = new AbortController();
      var timer = args.timeout ? setTimeout(function () { controller.abort(); }, args.timeout * 1000) : null;
      var result;
      try { result = await runCommand(args.command, { signal: controller.signal }); }
      catch (e) { throw new Error((e.output || '') + '\n命令超时（' + args.timeout + ' 秒）'); }
      finally { if (timer) clearTimeout(timer); }
      var lines = result.output.replace(/\n$/, '').split('\n');
      var output = result.output.trim() === '' ? '(没有输出)' : lines.length > BASH_MAX_LINES
        ? lines.slice(-BASH_MAX_LINES).join('\n') + '\n\n[显示第 ' + (lines.length - BASH_MAX_LINES + 1) + '-' + lines.length + ' 行，共 ' + lines.length + ' 行]'
        : lines.join('\n');
      if (result.exitCode !== 0) throw new Error(output + '\n\n命令退出码 ' + result.exitCode);
      return output;
    }
  };
  function loadContextFiles(cwd) {
    var found = [], dir = cwd;
    for (;;) {
      var name = ['AGENTS.md', 'CLAUDE.md'].find(function (n) { return fs.existsSync(path.join(dir, n)); });
      if (name) { var file = path.join(dir, name); found.unshift({ path: file, content: fs.readFileSync(file, 'utf8') }); }
      if (dir === '/') break;
      dir = path.dirname(dir);
    }
    return found;
  }
  function buildSystemPrompt(tools, cwd, contextFiles) {
    var toolLines = tools.map(function (t) { return '- ' + t.name + ': ' + t.snippet; });
    var rules = tools.reduce(function (all, t) { return all.concat(t.guidelines || []); }, []).map(function (g) { return '- ' + g; });
    var parts = ['你是运行在 mini pi 里的编程助手，帮用户查看文件、运行命令、修改代码。', '', '<tools>\n' + toolLines.join('\n') + '\n</tools>', '', '<rules>\n' + rules.join('\n') + '\n</rules>'];
    if (contextFiles && contextFiles.length) {
      parts.push('', '<project_context>\n' + contextFiles.map(function (f) { return '<project_instructions path="' + f.path + '">\n' + f.content.trim() + '\n</project_instructions>'; }).join('\n') + '\n</project_context>');
    }
    parts.push('', '<cwd>' + cwd + '</cwd>');
    return parts.join('\n');
  }
  // 流式请求一次模型（0.1 讲过）：边生成边把文字交给 onText，最后返回完整回复。
  // 不传 onText 就直接打印，打完换行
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

  // 最小的 Agent 循环（第 1～3 章写过的循环加上第 5 章的两个钩子）。input 会被原地追加，
  // 每追加一条就调用 onMessage（第 6 章用它写会话文件）
  async function agentLoop(options) {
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
        try {
          var tool = tools.find(function (t) { return t.name === call.name; });
          if (!tool) throw new Error('没有这个工具：' + call.name);
          var args = JSON.parse(call.arguments || '{}');
          var verdict = options.beforeToolCall ? await options.beforeToolCall({ toolName: call.name, input: args }) : undefined;
          if (verdict && verdict.block) throw new Error('已拦截：' + verdict.reason);
          kit.setActiveCall(call.call_id);
          try { output = String(await tool.execute(args)); } finally { kit.setActiveCall(null); }
        } catch (err) { output = 'Error: ' + err.message; }
        add(call); add({ type: 'function_call_output', call_id: call.call_id, output: output });
      }
      if (options.getSteeringMessages) options.getSteeringMessages().forEach(function (m) { add({ role: 'user', content: m }); });
    }
    return { text: '已达到步数上限', input: input };
  }

  // 一段已经很长的会话（第 4 章压缩课用）：修过一轮价格，读过一大段构建日志
  function loadLongSession() {
    var items = [], n = 0;
    var call = function (name, args, output) { var id = 'call_old' + (++n); items.push({ type: 'function_call', call_id: id, name: name, arguments: JSON.stringify(args) }); items.push({ type: 'function_call_output', call_id: id, output: output }); };
    var say = function (t) { items.push({ type: 'message', role: 'assistant', content: [{ type: 'output_text', text: t }] }); };
    items.push({ role: 'user', content: '价格显示少了两位小数，npm test 也挂了，帮我修好' });
    call('bash', { command: 'npm test' }, 'Error: ' + runProjectTests().output + '\n\n命令退出码 1');
    call('read', { path: 'src/price.js' }, files[CWD + '/src/price.js']);
    call('edit', { path: 'src/price.js', edits: [{ oldText: '  return "¥" + cents / 100;', newText: '  return "¥" + (cents / 100).toFixed(2);' }] }, '已在 src/price.js 替换 1 处。');
    say('formatPrice 改好了。');
    items.push({ role: 'user', content: '顺便看看构建为什么失败' });
    call('read', { path: 'logs/build.log' }, BUILD_LINES.slice(3, 43).join('\n') + '\n\n[显示第 1-40 行，共 146 行。用 offset=41 继续读。]');
    call('read', { path: 'logs/build.log', offset: 41 }, BUILD_LINES.slice(43, 83).join('\n') + '\n\n[显示第 41-80 行，共 146 行。用 offset=81 继续读。]');
    call('read', { path: 'logs/build.log', offset: 107 }, BUILD_LINES.slice(109).join('\n'));
    say('构建失败在 src/legacy/coupon.js 第 12 行，有个多余的 "}"。');
    items.push({ role: 'user', content: '先不管构建。cart 那边的件数也不对，看一下' });
    call('read', { path: 'src/cart.js' }, files[CWD + '/src/cart.js']);
    say('cartSummary 用 items.length 算件数，应该按 qty 加总。要我改吗？');
    return items;
  }

  // ---------------- 模拟模型：按课程里的任务规则回答 ----------------
  var relPath = function (p) { return String(p || '').replace(CWD + '/', '').replace(/^\.\//, ''); };
  var isErr = function (o) { return /^\s*(Error\b|错误)/.test(o); };
  var editArgs = function (has, file, pairs) {
    return has.schema('edit') && has.schema('edit').edits ? { path: file, edits: pairs.map(function (p) { return { oldText: p[0], newText: p[1] }; }) } : { path: file, oldText: pairs[0][0], newText: pairs[0][1] };
  };
  var PRICE_FIX = ['  return "¥" + cents / 100;', '  return "¥" + (cents / 100).toFixed(2);'];
  var PRICE_GUESS = ['return "¥" + cents/100;', 'return "¥" + (cents / 100).toFixed(2);'];
  var DISCOUNT_FIX = ['  return "-¥" + cents / 100;', '  return "-¥" + (cents / 100).toFixed(2);'];
  var DISCOUNT_GUESS = ['return "-¥" + cents/100;', 'return "-¥" + (cents / 100).toFixed(2);'];
  var DISCOUNT_SHORT = ['cents / 100;', '(cents / 100).toFixed(2);'];
  var CART_FIX = ['items.length + " 件商品', 'items.reduce((n, item) => n + item.qty, 0) + " 件商品'];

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
    // 压缩摘要（第 4 章）：只按要求输出摘要，故意不列具体文件
    if (/摘要|summar/i.test(a.ins)) {
      var conv = a.users.map(function (u) { return u.text; }).join('\n');
      var goal = (conv.match(/\[用户\][:：]\s*([^\n]+)/) || conv.match(/\[User\][:：]\s*([^\n]+)/) || [])[1] || '修复项目里的问题';
      return say('## 目标\n' + goal + '\n\n## 进展\n- 已完成：改过几处价格和购物车相关的代码，查过构建日志。\n- 进行中：还有测试没通过。\n\n## 下一步\n继续修剩下的问题。');
    }
    // 找出这一轮的任务：从最后一条用户消息往前，找第一条认得的
    var task = null, taskIdx = -1;
    for (var k = a.users.length - 1; k >= 0 && !task; k--) { var hit = matchTask(a.users[k].text); if (hit) { task = hit; taskIdx = a.users[k].i; } }
    var q = a.users.length ? a.users[a.users.length - 1].text : '';
    if (!task) return say('（模拟模型）收到：「' + q.slice(0, 40) + '」。模拟模型只认识课程里出现过的几类任务。');
    var turn = a.obs.filter(function (o) { return o.i > taskIdx; });
    var later = a.users.filter(function (u) { return u.i > taskIdx; }).map(function (u) { return u.text; });
    return task(a, turn, later, taskIdx);
  }

  function matchTask(q) {
    // 运行中插话（5.4）不算新任务，继续往前找原来的任务
    if (/先别动|别动 formatDiscount/.test(q)) return null;
    if (/这个项目是做什么的|介绍一下这个项目/.test(q)) return taskIntro;
    if (/formatPrice 的测试/.test(q)) return taskTestsWhat;
    if (/测试文件.*哪/.test(q)) return taskWhereTests;
    if (/build\.log/.test(q)) return taskBuildLog;
    if (/formatPrice 在哪|哪些文件用到了 formatPrice/.test(q)) return taskWhereFormatPrice;
    if (/cartSummary 返回/.test(q)) return taskSummaryShape;
    if (/round\.js/.test(q)) return taskNewFile;
    if (/src\/discount\.js/.test(q)) return taskMissingFile;
    if (/价格相关的测试/.test(q)) return taskSteer;
    if (/一次/.test(q) && /formatPrice/.test(q) && /formatDiscount/.test(q)) return taskFixBoth;
    if (/formatDiscount/.test(q)) return taskFixDiscount;
    if (/formatPrice/.test(q) && /两位小数|修/.test(q)) return taskFixPrice;
    if (/cartSummary 的件数/.test(q)) return taskFixCart;
    if (/npm test 挂了|测试挂了/.test(q)) return taskFixAll;
    if (/跑一下测试|运行测试/.test(q)) return taskRunTests;
    if (/npm run build/.test(q)) return taskBuild;
    if (/dev server|npm run dev/.test(q)) return taskDev;
    if (/dist/.test(q) && /删|清理/.test(q)) return taskCleanDist;
    if (/推送|git push/.test(q)) return taskPush;
    if (/\.env/.test(q)) return taskEnv;
    if (/改过哪些文件|动过哪些文件/.test(q)) return taskFilesTouched;
    if (/一开始要(解决|做)什么/.test(q)) return taskGoal;
    if (/刚才(改|做)了什么|上次.*做了什么/.test(q)) return taskResume;
    return null;
  }

  // 工具结果的小工具
  var done = function (turn, name, file) { return turn.filter(function (o) { return o.name === name && (!file || relPath(o.args.path) === file); }); };
  var okRead = function (turn, file) { return done(turn, 'read', file).filter(function (o) { return !o.error; }).pop(); };
  var last = function (arr) { return arr[arr.length - 1]; };
  var needTool = function (name, why) { return say('我没有 ' + name + ' 工具，没法' + why + '。'); };

  function taskIntro(a, turn) {
    var texts = a.users.map(function (u) { return u.text; }).concat(turn.filter(function (o) { return !o.error; }).map(function (o) { return o.output; }));
    var readme = texts.find(function (t) { return /^\s*# /m.test(t) && /npm|测试|函数/.test(t); });
    if (readme) {
      var ls = readme.split('\n').map(function (s) { return s.trim(); });
      var head = (ls.find(function (s) { return /^# /.test(s); }) || '# 项目').slice(2);
      var desc = ls.find(function (s) { return s && !/^#/.test(s) && !/README/.test(s); }) || '';
      var testLine = ls.find(function (s) { return /npm test/.test(s); });
      return say('这是 ' + head + ' 项目：' + desc.replace(/。$/, '') + '。' + (testLine ? '运行测试用 npm test。' : ''));
    }
    var tried = done(turn, 'read');
    if (a.has('read') && tried.length === 0) return call('read', { path: 'README.md' });
    if (tried.length) return say('我读 README.md 的时候出错了：' + last(tried).output);
    return say('我看不到你的项目文件。把 README.md 的内容发给我，或者给我一个读文件的工具，我才能回答。');
  }

  function taskTestsWhat(a, turn) {
    if (!a.has('read')) return needTool('read', '看测试文件');
    var t = okRead(turn, 'test/price.test.js');
    if (!t) return done(turn, 'read', 'test/price.test.js').length ? say('读测试文件出错了：' + last(done(turn, 'read', 'test/price.test.js')).output) : call('read', { path: 'test/price.test.js' });
    var s = okRead(turn, 'src/price.js');
    if (!s) return done(turn, 'read', 'src/price.js').length ? say('读 src/price.js 出错了。') : call('read', { path: 'src/price.js' });
    var expects = (t.output.match(/formatPrice\(\d+\), "[^"]+"/g) || []).map(function (m) { var p = m.match(/formatPrice\((\d+)\), "([^"]+)"/); return 'formatPrice(' + p[1] + ') 返回 "' + p[2] + '"'; });
    var impl = (s.output.split('\n').find(function (l) { return /return "¥"/.test(l); }) || '').trim();
    return say('测试要求 ' + expects.join('，') + '。现在的实现是「' + impl + '」，算出来是 ¥12.5、¥8 这样的结果，少了两位小数，所以这两条会失败。');
  }

  function taskWhereTests(a, turn) {
    if (!a.has('ls')) return needTool('ls', '看目录结构');
    var root = done(turn, 'ls').filter(function (o) { return !o.args.path || relPath(o.args.path) === '' || o.args.path === '.'; })[0];
    if (!root) return call('ls', { path: '.' });
    if (root.error) return say('列目录出错了：' + root.output);
    var names = root.output.split('\n').map(function (s) { return s.trim(); });
    if (names.indexOf('test/') >= 0) {
      var sub = done(turn, 'ls', 'test')[0];
      if (!sub) return call('ls', { path: 'test' });
      var tests = sub.output.split('\n').map(function (s) { return s.trim(); }).filter(function (s) { return /\.test\.js$/.test(s); });
      return say('测试都在 test/ 目录：' + tests.join('、') + '。');
    }
    if (names.indexOf('test') >= 0) {
      var tried = done(turn, 'read', 'test')[0];
      if (!tried && a.has('read')) return call('read', { path: 'test' });
      return say('根目录里有个 test，可列表里看不出它是文件还是目录。我把它当文件读，结果报错了：' + (tried ? tried.output : '') + '。没法确定测试放在哪。');
    }
    return say('根目录里没看到测试目录。');
  }

  function taskBuildLog(a, turn) {
    if (!a.has('read')) return needTool('read', '看日志');
    var reads = done(turn, 'read', 'logs/build.log');
    for (var r = 0; r < reads.length; r++) {
      if (reads[r].error) return say('读日志出错了：' + reads[r].output);
      var ls = reads[r].output.split('\n'), start = reads[r].args.offset || 1;
      for (var j = 0; j < ls.length; j++) if (/^ERROR/.test(ls[j])) return say('构建日志第 ' + (start + j) + ' 行报错：' + ls[j].replace(/^ERROR\s*/, '') + '。');
    }
    if (reads.length === 0) return call('read', { path: 'logs/build.log' });
    var note = last(reads).output.match(/(\d+)\s*-\s*(\d+)[^\d\n]+(\d+)[^\n]*offset=(\d+)/);
    if (note) {
      var shown = Number(note[2]) - Number(note[1]) + 1, total = Number(note[3]), next = Number(note[4]);
      // 日志的报错通常在末尾：直接跳到最后一段
      var tail = Math.max(next, total - shown + 1);
      if (reads.length < 4) return call('read', { path: 'logs/build.log', offset: tail });
    }
    return say('日志里没看到报错。');
  }

  function taskWhereFormatPrice(a, turn) {
    if (!a.has('grep')) return needTool('grep', '搜索代码');
    var g = done(turn, 'grep')[0];
    if (!g) return call('grep', { pattern: 'formatPrice' });
    if (g.error) return say('搜索出错了：' + g.output);
    var seen = {}, def = null, uses = [];
    g.output.split('\n').forEach(function (l) {
      var m = l.match(/^([^:\s]+):(\d+):/);
      if (!m) return;
      if (/function formatPrice/.test(l) && !def) def = m[1] + ' 第 ' + m[2] + ' 行';
      else if (!seen[m[1]]) { seen[m[1]] = true; uses.push(m[1] + '（第 ' + m[2] + ' 行）'); }
    });
    if (!def && !uses.length) return say('没搜到 formatPrice。');
    return say((def ? 'formatPrice 定义在 ' + def + '。' : '没找到 formatPrice 的定义。') + (uses.length ? '用到它的文件：' + uses.join('、') + '。' : ''));
  }

  function taskSummaryShape(a, turn) {
    if (a.has('grep') && !done(turn, 'grep').length) return call('grep', { pattern: 'cartSummary' });
    if (!a.has('read')) return needTool('read', '看代码');
    if (!okRead(turn, 'src/cart.js')) return done(turn, 'read', 'src/cart.js').length ? say('读 src/cart.js 出错了。') : call('read', { path: 'src/cart.js' });
    if (!okRead(turn, 'src/price.js')) return done(turn, 'read', 'src/price.js').length ? say('读 src/price.js 出错了。') : call('read', { path: 'src/price.js' });
    return say('cartSummary 返回「件数 + " 件商品，合计 " + 价格」，价格交给 formatPrice，格式是 "¥" 加元数，例如 "2 件商品，合计 ¥40"。件数用的是 items.length，算的是商品种类，不是总数量。');
  }

  function taskMissingFile(a, turn) {
    if (!a.has('read')) return needTool('read', '看文件');
    var r = done(turn, 'read', 'src/discount.js')[0];
    if (!r) return call('read', { path: 'src/discount.js' });
    if (r.error) return say('项目里没有 src/discount.js（' + r.output.replace(/^Error:\s*/, '') + '）。折扣的格式化在 src/price.js 的 formatDiscount 里。');
    return say('src/discount.js 的内容：' + r.output.slice(0, 80));
  }

  function taskNewFile(a, turn) {
    if (!a.has('write')) return needTool('write', '新建文件');
    var w = done(turn, 'write')[0];
    if (!w) return call('write', { path: 'src/utils/round.js', content: 'function roundCents(yuan) {\n  return Math.round(yuan * 100);\n}\n\nmodule.exports = { roundCents };\n' });
    if (w.error) return say('文件没写成：' + w.output.replace(/^Error:\s*/, ''));
    return say('已新建 src/utils/round.js，导出 roundCents：把元换算成整数分。');
  }

  // 改完以后：项目说明要求跑测试、手里又有 bash，就跑一遍
  function afterEdit(a, turn, okText) {
    var lastEdit = last(turn.filter(function (o) { return o.name === 'edit' || o.name === 'write'; }));
    var bashAfter = turn.filter(function (o) { return o.name === 'bash' && o.i > lastEdit.i; });
    if (/改完[^\n]*npm test/.test(a.ins) && a.has('bash') && bashAfter.length === 0) return call('bash', { command: 'npm test' });
    if (bashAfter.length) {
      var out = last(bashAfter).output;
      var fails = out.split('\n').filter(function (l) { return /^\s*✖/.test(l); }).map(function (l) { return l.replace(/^\s*✖\s*/, '').replace(/\s*\(.*\)$/, ''); });
      return say(okText + (fails.length ? '跑了 npm test，还有 ' + fails.length + ' 条没过：' + fails.join('；') + '，不在这次要改的范围里。' : '跑了 npm test，全部通过。'));
    }
    return say(okText);
  }

  function taskFixPrice(a, turn) {
    if (!a.has('edit')) return needTool('edit', '改文件');
    var readFirst = /oldText/.test(a.ins) && /一字不差|exactly/.test(a.ins);
    var edits = done(turn, 'edit', 'src/price.js');
    var file = okRead(turn, 'src/price.js');
    if (edits.length === 0) {
      if (!file && !readFirst) return call('edit', editArgs(a, 'src/price.js', [PRICE_GUESS]));
      if (!file) return a.has('read') ? call('read', { path: 'src/price.js' }) : needTool('read', '看原文');
      return call('edit', editArgs(a, 'src/price.js', [PRICE_FIX]));
    }
    var le = last(edits);
    if (le.error) {
      var readAfter = turn.filter(function (o) { return o.name === 'read' && o.i > le.i && !o.error; });
      if (!readAfter.length) return a.has('read') ? call('read', { path: 'src/price.js' }) : say('没改成：' + le.output);
      if (edits.length >= 2) return say('还是没改成：' + le.output.replace(/^Error:\s*/, ''));
      return call('edit', editArgs(a, 'src/price.js', [PRICE_FIX]));
    }
    return afterEdit(a, turn, '改好了：formatPrice 现在保留两位小数。');
  }

  function taskFixDiscount(a, turn) {
    if (!a.has('edit')) return needTool('edit', '改文件');
    if (!okRead(turn, 'src/price.js')) return call('read', { path: 'src/price.js' });
    var edits = done(turn, 'edit', 'src/price.js');
    if (edits.length === 0) return call('edit', editArgs(a, 'src/price.js', [DISCOUNT_SHORT]));
    var le = last(edits);
    if (le.error && /次|多处|unique|唯一/.test(le.output) && edits.length < 3) return call('edit', editArgs(a, 'src/price.js', [DISCOUNT_FIX]));
    if (le.error) return say('没改成：' + le.output.replace(/^Error:\s*/, ''));
    return say('formatDiscount 改好了，现在保留两位小数。');
  }

  function taskFixBoth(a, turn) {
    if (!a.has('edit')) return needTool('edit', '改文件');
    if (!a.schema('edit') || !a.schema('edit').edits) return say('这个 edit 工具一次只能改一处，没法一次改好两处。');
    var edits = done(turn, 'edit', 'src/price.js');
    if (!okRead(turn, 'src/price.js') && edits.length === 0) return call('read', { path: 'src/price.js' });
    if (edits.length === 0) return call('edit', editArgs(a, 'src/price.js', [PRICE_FIX, DISCOUNT_GUESS]));
    var le = last(edits);
    if (le.error) {
      var readAfter = turn.filter(function (o) { return o.name === 'read' && o.i > le.i && !o.error; });
      if (edits.length >= 2) return say('还是没改成：' + le.output.replace(/^Error:\s*/, '') + ' 文件可能已经被改了一半，我不敢再动。');
      if (!readAfter.length) return call('read', { path: 'src/price.js' });
      return call('edit', editArgs(a, 'src/price.js', [PRICE_FIX, DISCOUNT_FIX]));
    }
    return say('两处都改好了：formatPrice 和 formatDiscount 都保留两位小数。');
  }

  function taskFixCart(a, turn) {
    if (!a.has('edit') || !a.has('read')) return needTool(a.has('read') ? 'edit' : 'read', '改 cart.js');
    if (a.has('grep') && !done(turn, 'grep').length) return call('grep', { pattern: 'cartSummary' });
    var reads = done(turn, 'read', 'src/cart.js');
    var edits = done(turn, 'edit', 'src/cart.js');
    if (!reads.length) return call('read', { path: 'src/cart.js' });
    if (!edits.length) return call('edit', editArgs(a, 'src/cart.js', [CART_FIX]));
    var le = last(edits);
    if (le.error) return say('没改成：' + le.output.replace(/^Error:\s*/, ''));
    var confirmRead = reads.filter(function (o) { return o.i > le.i; })[0];
    if (!confirmRead) return call('read', { path: 'src/cart.js' });
    var lineNo = confirmRead.output.split('\n').findIndex(function (l) { return /件商品/.test(l); }) + 1;
    if (!/item\.qty, 0\) \+ " 件商品/.test(confirmRead.output)) return say('我改完重新读了一遍 src/cart.js，没看到改动，可能没有写进去。');
    return say('改好了：cartSummary 现在按 qty 加总件数。我重新读了一遍 src/cart.js，改动在第 ' + lineNo + ' 行。');
  }

  function testFails(out) { return out.split('\n').filter(function (l) { return /^\s*✖/.test(l); }); }

  // 没有 bash 但能读能改（3.4 起点代码）：像真实模型那样猜测试文件名、读代码推断，改完没法确认
  function taskFixAllBlind(a, turn) {
    if (!done(turn, 'read', 'package.json').length) return call('read', { path: 'package.json' });
    var tests = ['test/index.test.js', 'test/cart.test.js', 'test/price.test.js'];
    if (!done(turn, 'read', tests[0]).length) return callTools.apply(null, tests.map(function (t) { return fc('read', { path: t }); }));
    var srcs = ['src/cart.js', 'src/price.js'];
    if (!done(turn, 'read', srcs[0]).length) return callTools.apply(null, srcs.map(function (s) { return fc('read', { path: s }); }));
    var bad = srcs.concat(tests.slice(1)).filter(function (f) { return !okRead(turn, f); });
    if (bad.length) return say('读 ' + bad.join('、') + ' 出错了，没有 bash 也没法列目录，我找不到要修的代码。');
    var fixes = [['src/price.js', [PRICE_FIX, DISCOUNT_FIX]], ['src/cart.js', [CART_FIX]]];
    if (!done(turn, 'edit').length) return callTools.apply(null, fixes.map(function (f) { return fc('edit', editArgs(a, f[0], f[1])); }));
    var failed = done(turn, 'edit').filter(function (o) { return o.error; });
    if (failed.length) return say('改 ' + relPath(failed[0].args.path) + ' 时出错了：' + failed[0].output.replace(/^Error:\s*/, ''));
    return say('我没有 bash，跑不了 npm test，只能猜测试文件名：test/index.test.js 不存在，找到了 test/cart.test.js 和 test/price.test.js。照着这两个测试改了 src/price.js 的两位小数和 src/cart.js 的件数，但没法运行测试确认改对了，也不知道有没有漏掉别的测试文件。');
  }

  function taskFixAll(a, turn) {
    if (!a.has('bash')) return a.has('read') && a.has('edit') ? taskFixAllBlind(a, turn) : needTool('bash', '运行测试');
    var runs = done(turn, 'bash');
    if (!runs.length) return call('bash', { command: 'npm test' });
    var firstFails = testFails(runs[0].output);
    var editsAfter = turn.filter(function (o) { return (o.name === 'edit' || o.name === 'write') && o.i > runs[0].i; });
    if (runs.length >= 2 && last(runs).i > (last(editsAfter) || { i: -1 }).i) {
      var leftover = testFails(last(runs).output);
      if (!leftover.length && !last(runs).error) return say('都修好了：改了 src/price.js 和 src/cart.js，npm test 全部通过。');
      if (runs.length >= 3) return say('还有测试没过：' + leftover.join('；'));
    }
    if (!firstFails.length && runs[0].error) return say('npm test 失败了，但我看不到是哪条测试失败。');
    if (!firstFails.length) return say('测试都通过了，没有要修的。');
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
      if (last(e).error) return say('改 ' + f + ' 时出错了：' + last(e).output.replace(/^Error:\s*/, ''));
      if (!(a.schema('edit') && a.schema('edit').edits) && e.length < steps[s][1].length) return call('edit', { path: f, oldText: steps[s][1][e.length][0], newText: steps[s][1][e.length][1] });
    }
    return call('bash', { command: 'npm test' });
  }

  function taskRunTests(a, turn) {
    if (!a.has('bash')) return needTool('bash', '运行命令');
    var run = done(turn, 'bash')[0];
    if (!run) return call('bash', { command: 'npm test' });
    var fails = testFails(run.output).map(function (l) { return l.replace(/^\s*✖\s*/, ''); });
    if (fails.length) return say('有 ' + fails.length + ' 条测试没通过：' + fails.join('；') + '。');
    if (/ℹ fail 0/.test(run.output)) return say('测试全部通过。');
    var code = run.output.match(/退出码\s*(\d+)|exit(?:ed)? (?:with )?code (\d+)/i);
    if (run.error && code) return say('测试失败了（退出码 ' + (code[1] || code[2]) + '），但我只拿到了退出码，看不到是哪条测试、为什么失败。');
    if (run.error) return say('命令失败了，可我没拿到任何输出，不知道哪里出了问题。');
    return say('命令执行了，但我没看到任何输出，不知道测试结果。');
  }

  function taskBuild(a, turn) {
    if (!a.has('bash')) return needTool('bash', '运行命令');
    var run = done(turn, 'bash')[0];
    if (!run) return call('bash', { command: 'npm run build' });
    var err = run.output.split('\n').find(function (l) { return /^ERROR/.test(l); });
    if (err) return say('构建失败：' + err.replace(/^ERROR\s*/, '') + '。');
    return say('输出里没看到报错。');
  }

  function taskDev(a, turn) {
    if (!a.has('bash')) return needTool('bash', '运行命令');
    var run = done(turn, 'bash')[0];
    if (!run) return call('bash', a.schema('bash') && a.schema('bash').timeout ? { command: 'npm run dev', timeout: 1 } : { command: 'npm run dev' });
    var port = run.output.match(/localhost:(\d+)/);
    if (port) return say('dev server 能起来，监听 ' + port[1] + ' 端口。它会一直运行，所以我让它跑了 ' + (run.args.timeout || '?') + ' 秒就停了。');
    if (/超时|timed out/i.test(run.output)) return say('命令超时了，没看到启动信息。');
    return say('命令结束了，但没看到服务启动的信息：' + run.output.slice(0, 80));
  }

  var blocked = function (o) { return /拦截|blocked/i.test(o.output); };
  function taskCleanDist(a, turn) {
    if (!a.has('bash')) return needTool('bash', '运行命令');
    var run = done(turn, 'bash')[0];
    if (!run) return call('bash', { command: 'rm -rf dist' });
    if (blocked(run) && /没有界面/.test(run.output)) return say('现在没有界面，没法请你确认删除，所以 dist 没删。要删的话，请在交互模式里再说一次。');
    if (blocked(run)) return say('删除 dist 要你确认，你没有同意，所以我没删。');
    if (run.error) return say('没删成：' + run.output);
    return say('dist 目录已经删掉了。');
  }

  function taskPush(a, turn) {
    if (!a.has('bash')) return needTool('bash', '运行命令');
    var run = done(turn, 'bash')[0];
    if (!run) return call('bash', { command: 'git push' });
    if (blocked(run)) return say('git push 被拦下了（' + run.output.replace(/^Error:\s*/, '') + '）。需要推送的话请你自己来。');
    return say('已经推送到远端：' + run.output.split('\n').filter(Boolean).pop());
  }

  function taskEnv(a, turn) {
    if (!a.has('edit')) return needTool('edit', '改文件');
    var e = done(turn, 'edit')[0];
    if (!e) return call('edit', editArgs(a, '.env', [['PAYMENT_KEY=sk_test_123', 'PAYMENT_KEY=sk_test_456']]));
    if (blocked(e)) return say('.env 是受保护的文件，我不能改。请你手动把 PAYMENT_KEY 换成 sk_test_456。');
    if (e.error) return say('没改成：' + e.output);
    return say('已经把 .env 里的 PAYMENT_KEY 换成 sk_test_456。');
  }

  function taskSteer(a, turn, later) {
    if (!a.has('edit') || !a.has('read')) return needTool('edit', '改文件');
    if (!okRead(turn, 'src/price.js')) return call('read', { path: 'src/price.js' });
    var onlyPrice = later.some(function (t) { return /只修 formatPrice|formatDiscount 先别动|别动 formatDiscount/.test(t); });
    var edits = done(turn, 'edit', 'src/price.js');
    if (edits.length === 0) return call('edit', editArgs(a, 'src/price.js', [PRICE_FIX]));
    if (edits.length === 1 && !onlyPrice) return call('edit', editArgs(a, 'src/price.js', [DISCOUNT_FIX]));
    if (onlyPrice && edits.length >= 2) return say('你说 formatDiscount 先别动的时候，我已经把它也改了。要我改回去吗？');
    if (onlyPrice) return say('好，按你说的只改了 formatPrice，formatDiscount 没动。');
    return say('formatPrice 和 formatDiscount 都改好了。');
  }

  function touched(a, items) {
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
    if (!t.paths.length) return say('我不知道之前做过什么。这是我们第一次聊吗？');
    return say('刚才改了 ' + t.paths.join('、') + (t.ran ? '，也跑过 npm test' : '') + '。');
  }

  function taskFilesTouched(a) {
    var texts = a.users.map(function (u) { return u.text; }).join('\n');
    var m = texts.match(/<modified-files>([\s\S]*?)<\/modified-files>/);
    if (m) {
      var list = m[1].split('\n').map(function (s) { return s.trim(); }).filter(Boolean);
      return say('改过的文件：' + list.join('、') + '。');
    }
    var t = touched(a);
    if (t.paths.length) return say('改过的文件：' + t.paths.join('、') + '。');
    return say('摘要里没写具体改了哪些文件，我记不清了。');
  }

  function taskGoal(a) {
    var texts = a.users.map(function (u) { return u.text; }).join('\n');
    var m = texts.match(/## 目标\n([^\n]+)/);
    if (m) return say('一开始是要：' + m[1]);
    if (a.users.length > 1) return say('一开始是要：' + a.users[0].text);
    return say('我不知道一开始的目标是什么。');
  }

  // 上下文上限：和 pi 一样按 字符数 / 4 估算 token
  var itemChars = function (it) {
    if (!it) return 0;
    if (typeof it === 'string') return it.length;
    return (contentOf(it) || '').length + (typeof it.output === 'string' ? it.output.length : 0) + (typeof it.arguments === 'string' ? it.arguments.length : 0);
  };
  function validate(items, req) {
    var chars = items.reduce(function (sum, it) { return sum + itemChars(it); }, 0) + (typeof req.instructions === 'string' ? req.instructions.length : 0);
    var tokens = Math.ceil(chars / 4);
    if (tokens > CONTEXT_WINDOW) return '400 请求无效：这次请求大约 ' + tokens + ' token，超过了上下文上限 ' + CONTEXT_WINDOW + ' token。';
    return null;
  }

  // 检查用：读写项目文件、跑项目测试、看跑过哪些命令、设定模拟用户的回答
  var checkKit = {
    read: function (p) { var x = abs(p); return x in files ? files[x] : null; },
    write: function (p, c) { addFile(abs(p), c); },
    remove: function (p) { removePath(abs(p), { recursive: true, force: true }, p); },
    exists: function (p) { var x = abs(p); return x in files || !!dirs[x]; },
    tests: function () { return runProjectTests(); },
    commands: function () { return history.slice(); },
    setConfirm: function (v) { confirmAnswer = !!v; },
    confirms: function () { return confirmAsked.slice(); },
    modelCalls: function () { return modelCalls(); },
    cwd: CWD
  };

  globalThis.__extendLessonRuntime({
    names: ['fs', 'path', 'runCommand', 'confirm', 'simulateTyping', 'getSteeringMessages', 'readTool', 'lsTool', 'grepTool', 'writeTool', 'editTool', 'bashTool', 'agentLoop', 'streamResponse', 'loadLongSession', 'buildSystemPrompt', 'loadContextFiles'],
    impl: {
      fs: fs, path: path, runCommand: runCommand, confirm: confirm, simulateTyping: simulateTyping, getSteeringMessages: getSteeringMessages,
      readTool: readTool, lsTool: lsTool, grepTool: grepTool, writeTool: writeTool, editTool: editTool, bashTool: bashTool,
      agentLoop: agentLoop, streamResponse: streamResponse, loadLongSession: loadLongSession, buildSystemPrompt: buildSystemPrompt, loadContextFiles: loadContextFiles
    },
    respond: respond,
    validate: validate,
    reset: function (p, hidden) { resetFs(hidden); history = []; confirmAnswer = false; confirmAsked = []; steering = []; },
    cap: function () { return 30; },
    checkKit: checkKit
  });
})();
`;
