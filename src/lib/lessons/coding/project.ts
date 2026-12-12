/**
 * 《从 0 写一个 coding agent》的 shop 项目在第一课时的全部文件：绝对路径 → 内容。
 * 沙箱里的虚拟文件系统（runtime.ts）和页面上的「项目」页签共用这一份。
 * 哪些文件要到后面的课才出现，见 project-files.ts。
 */
export const CWD = '/workspace/shop';

const L = (...lines: string[]) => lines.join('\n') + '\n';
// 构建日志：scripts/build.js 先逐个检查 src 下的文件（这些文件项目里都有），全部通过才写 dist/；检查到 legacy/coupon.js 的语法时失败，dist/ 没动。
// 一共 148 行，1.2、3.2 的截断和检查都按这个行数写
export const BUILD_LINES: readonly string[] = (() => {
  const mods = ['price', 'cart', 'slug', 'utils/format', 'utils/money', 'api/products', 'api/orders', 'api/users', 'legacy/order', 'legacy/coupon'];
  // 和 scripts/build.js 的 STEPS、ORDER 一致：每个文件 15 步，最后一个文件 coupon.js 走到第 8 步"检查语法"时失败
  const stages = ['读取文件', '检测编码：UTF-8', '读取缓存：未命中', '收集 require', '解析模块路径', '检查循环依赖', '计算内容哈希', '检查语法', '检查文件头注释', '检查导出', '检查未使用的变量', '检查 console 调用', '检查行尾空白', '检查文件大小', '通过'];
  const out = ['> shop@1.0.0 build', '> node scripts/build.js', ''];
  for (let i = 0; out.length < 146; i++) {
    const m = mods[Math.floor(i / stages.length)];
    const t = String(10 + Math.floor(i / 60)).padStart(2, '0') + ':' + String(i % 60).padStart(2, '0');
    out.push('[12:' + t + '] src/' + m + '.js  ' + stages[i % stages.length]);
  }
  out.push('ERROR 打包失败：src/legacy/coupon.js 第 12 行，意外的标记 "}"');
  out.push('构建失败，耗时 2.4 秒');
  return out;
})();
// 第 6 章用的会话文件：一行一条记录，id 和 parentId 串成一棵树
const jsonl = (entries: object[]) => entries.map((e) => JSON.stringify(e)).join('\n') + '\n';
const msg = (id: string, parentId: string | null, message: object) => ({ type: 'message', id, parentId, message });
const userMsg = (t: string) => ({ role: 'user', content: t });
const botMsg = (t: string) => ({ type: 'message', role: 'assistant', content: [{ type: 'output_text', text: t }] });
const fcall = (id: string, name: string, args: object) => ({ type: 'function_call', call_id: id, name, arguments: JSON.stringify(args) });
const fout = (id: string, out: string) => ({ type: 'function_call_output', call_id: id, output: out });
const PRICE_EDIT = { path: 'src/price.js', edits: [{ oldText: '  return "¥" + cents / 100;', newText: '  return "¥" + (cents / 100).toFixed(2);' }] };
const LAST_SESSION = jsonl([
  { type: 'session', version: 1, cwd: CWD },
  msg('m1', null, userMsg('src/price.js 里的 formatPrice 少了两位小数，修一下')),
  msg('m2', 'm1', fcall('call_s1', 'read', { path: 'src/price.js' })),
  msg('m3', 'm2', fout('call_s1', 'function formatPrice(cents) {\n  return "¥" + cents / 100;\n}\n')),
  msg('m4', 'm3', fcall('call_s2', 'edit', PRICE_EDIT)),
  msg('m5', 'm4', fout('call_s2', '已在 src/price.js 替换 1 处。')),
  msg('m6', 'm5', botMsg('改好了：formatPrice 现在保留两位小数。'))
]) + '{"type":"message","id":"m7","parentId":"m6","mess';
const TREE_SESSION = jsonl([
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
export const PROJECT_FILES: readonly (readonly [path: string, content: string])[] = [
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

/** 项目里的文件写成相对 /workspace/shop 的路径，项目外的保留完整路径。 */
export const displayPath = (path: string) => (path.startsWith(CWD + '/') ? path.slice(CWD.length + 1) : path);
