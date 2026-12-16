import type { ProjectLocale } from '@/i18n/runtime/types';

/**
 * 《从零写一个 coding agent》的 shop 项目在第一课时的全部文件：绝对路径 → 内容。
 * 沙箱里的虚拟文件系统（runtime.ts）和页面上的「项目」页签共用这一份。
 * 哪些文件要到后面的课才出现，见 project-files.ts。
 */
export const CWD = '/workspace/shop';

const L = (...lines: string[]) => lines.join('\n') + '\n';

const DEFAULT_PROJECT_LOCALE: ProjectLocale = {
  buildStages: ['读取文件', '检测编码：UTF-8', '读取缓存：未命中', '收集 require', '解析模块路径', '检查循环依赖', '计算内容哈希', '检查语法', '检查文件头注释', '检查导出', '检查未使用的变量', '检查 console 调用', '检查行尾空白', '检查文件大小', '通过'],
  buildErrorLine: 'ERROR 打包失败：src/legacy/coupon.js 第 12 行，意外的标记 "}"',
  buildFailedLine: '构建失败，耗时 2.4 秒',
  teamAgentsMd: L('# 团队约定', '', '- 回答用中文，简短直接。', '- 不要自己运行 git push，推送交给人来做。'),
  shopAgentsMd: L('# shop 项目说明', '', '- 代码是 CommonJS，运行在 Node.js 上。', '- 价格一律用"分"为单位的整数保存，显示时调用 formatPrice。', '- 改完代码以后运行 npm test，全部通过再结束。'),
  readmeMd: L('# shop', '', '一个小网店的工具函数库：计算购物车总价、格式化价格、生成商品链接里的 slug。', '', '运行测试：npm test'),
  cartItemsUnit: ' 件商品',
  cartTotalLabel: '，合计 ',
  productNotebook: '笔记本',
  productPencil: '铅笔',
  demoUser: '演示用户',
  legacyOrderComment: '// 老版本的下单流程，只给旧接口用',
  legacyCouponComment: '// 老版本的优惠券逻辑，新代码不要再调用',
  buildScriptComment: '// 逐个检查 src 下的 .js 文件，每个文件走一遍 STEPS；全部通过才复制到 dist/，有一个出错，dist/ 就不动',
  testPriceDecimals: 'formatPrice 保留两位小数',
  testPriceInt: 'formatPrice 整数元也带 .00',
  testDiscountDecimals: 'formatDiscount 保留两位小数',
  testCartTotal: 'cartTotal 按数量计价',
  testCartSummary: 'cartSummary 的件数按数量算',
  testSlugLower: 'slugify 转小写',
  testSlugHyphen: 'slugify 空格换成连字符',
  serverSpecial: '今日特价：',
  serverStarted: '服务已启动：http://localhost:',
  distComment: '// 构建产物，可以删掉重新生成',
  notesTxt: '这是你自己的笔记，和 shop 项目无关。',
  lastSessionUser: 'src/price.js 里的 formatPrice 少了两位小数，修一下',
  lastSessionEditResult: '已在 src/price.js 替换 1 处。',
  lastSessionAssistant: '改好了：formatPrice 现在保留两位小数。',
  treeSessionUser1: '看看 shop 项目',
  treeSessionBot1: '好的，shop 是一个网店的工具函数库。要我做什么？',
  treeSessionUser2: 'src/price.js 里的 formatPrice 少了两位小数，修一下',
  treeSessionEdit1: '已在 src/price.js 替换 1 处。',
  treeSessionBot2: '改好了。',
  treeSessionUser3: '先不管价格。slugify 要去掉首尾的连字符',
  treeSessionEdit2: '已在 src/slug.js 替换 1 处。',
  treeSessionBot3: '改好了。',
};

const jsonl = (entries: object[]) => entries.map((e) => JSON.stringify(e)).join('\n') + '\n';
const msg = (id: string, parentId: string | null, message: object) => ({ type: 'message', id, parentId, message });
const userMsg = (t: string) => ({ role: 'user', content: t });
const botMsg = (t: string) => ({ type: 'message', role: 'assistant', content: [{ type: 'output_text', text: t }] });
const fcall = (id: string, name: string, args: object) => ({ type: 'function_call', call_id: id, name, arguments: JSON.stringify(args) });
const fout = (id: string, out: string) => ({ type: 'function_call_output', call_id: id, output: out });
const PRICE_EDIT = { path: 'src/price.js', edits: [{ oldText: '  return "¥" + cents / 100;', newText: '  return "¥" + (cents / 100).toFixed(2);' }] };

export function buildProjectFiles(p: ProjectLocale = DEFAULT_PROJECT_LOCALE): {
  buildLines: readonly string[];
  projectFiles: readonly (readonly [path: string, content: string])[];
} {
  const mods = ['price', 'cart', 'slug', 'utils/format', 'utils/money', 'api/products', 'api/orders', 'api/users', 'legacy/order', 'legacy/coupon'];
  const stages = p.buildStages;
  const syntaxStage = stages[7];
  const buildLines = ['> shop@1.0.0 build', '> node scripts/build.js', ''];
  for (let i = 0; buildLines.length < 146; i++) {
    const m = mods[Math.floor(i / stages.length)];
    const t = String(10 + Math.floor(i / 60)).padStart(2, '0') + ':' + String(i % 60).padStart(2, '0');
    buildLines.push('[12:' + t + '] INFO src/' + m + '.js  ' + stages[i % stages.length] + '  (' + (3 + ((i * 7) % 40)) + 'ms)');
  }
  buildLines.push(p.buildErrorLine);
  buildLines.push(p.buildFailedLine);

  const lastSession = jsonl([
    { type: 'session', version: 1, cwd: CWD },
    msg('m1', null, userMsg(p.lastSessionUser)),
    msg('m2', 'm1', fcall('call_s1', 'read', { path: 'src/price.js' })),
    msg('m3', 'm2', fout('call_s1', 'function formatPrice(cents) {\n  return "¥" + cents / 100;\n}\n')),
    msg('m4', 'm3', fcall('call_s2', 'edit', PRICE_EDIT)),
    msg('m5', 'm4', fout('call_s2', p.lastSessionEditResult)),
    msg('m6', 'm5', botMsg(p.lastSessionAssistant)),
  ]) + '{"type":"message","id":"m7","parentId":"m6","mess';

  const treeSession = jsonl([
    { type: 'session', version: 1, cwd: CWD },
    msg('m1', null, userMsg(p.treeSessionUser1)),
    msg('m2', 'm1', botMsg(p.treeSessionBot1)),
    msg('m3', 'm2', userMsg(p.treeSessionUser2)),
    msg('m4', 'm3', fcall('call_t1', 'edit', PRICE_EDIT)),
    msg('m5', 'm4', fout('call_t1', p.treeSessionEdit1)),
    msg('m6', 'm5', botMsg(p.treeSessionBot2)),
    msg('m7', 'm2', userMsg(p.treeSessionUser3)),
    msg('m8', 'm7', fcall('call_t2', 'edit', { path: 'src/slug.js', edits: [{ oldText: '.replace(/\\s+/g, "-");', newText: '.replace(/\\s+/g, "-").replace(/^-+|-+$/g, "");' }] })),
    msg('m9', 'm8', fout('call_t2', p.treeSessionEdit2)),
    msg('m10', 'm9', botMsg(p.treeSessionBot3)),
  ]);

  const cartSuffix = JSON.stringify(p.cartItemsUnit + p.cartTotalLabel);
  const cartExpectPrefix = JSON.stringify('6' + p.cartItemsUnit);

  const projectFiles: readonly (readonly [path: string, content: string])[] = [
    ['/workspace/AGENTS.md', p.teamAgentsMd.endsWith('\n') ? p.teamAgentsMd : p.teamAgentsMd + '\n'],
    [CWD + '/src/price.js', L('function formatPrice(cents) {', '  return "¥" + cents / 100;', '}', '', 'function formatDiscount(cents) {', '  return "-¥" + cents / 100;', '}', '', 'module.exports = { formatPrice, formatDiscount };')],
    [CWD + '/src/cart.js', L('const { formatPrice } = require("./price");', '', 'function cartTotal(items) {', '  let total = 0;', '  for (const item of items) {', '    total += item.price * item.qty;', '  }', '  return total;', '}', '', 'function cartSummary(items) {', `  return items.length + ${cartSuffix} + formatPrice(cartTotal(items));`, '}', '', 'module.exports = { cartTotal, cartSummary };')],
    [CWD + '/src/slug.js', L('function slugify(title) {', '  return title.trim().toLowerCase().replace(/\\s+/g, "-");', '}', '', 'module.exports = { slugify };')],
    [CWD + '/src/utils/format.js', L('function padNumber(n, width) {', '  return String(n).padStart(width, "0");', '}', '', 'module.exports = { padNumber };')],
    [CWD + '/src/utils/money.js', L('function yuanToCents(yuan) {', '  return Math.round(Number(yuan) * 100);', '}', '', 'module.exports = { yuanToCents };')],
    [CWD + '/src/api/products.js', L('const products = [', `  { id: 1, name: ${JSON.stringify(p.productNotebook)}, price: 1500 },`, `  { id: 2, name: ${JSON.stringify(p.productPencil)}, price: 250 },`, '];', '', 'function listProducts() {', '  return products;', '}', '', 'module.exports = { listProducts };')],
    [CWD + '/src/api/orders.js', L('function listOrders(userId) {', '  return [];', '}', '', 'module.exports = { listOrders };')],
    [CWD + '/src/api/users.js', L('function findUser(id) {', `  return { id, name: ${JSON.stringify(p.demoUser)} };`, '}', '', 'module.exports = { findUser };')],
    [CWD + '/src/legacy/order.js', L(p.legacyOrderComment, 'const { couponDiscount } = require("./coupon");', '', 'function orderTotal(items, coupon) {', '  let total = 0;', '  for (const item of items) total += item.price * item.qty;', '  return total - couponDiscount(coupon, total);', '}', '', 'module.exports = { orderTotal };')],
    // 第 12 行多了一个 }：npm run build 就失败在这里
    [CWD + '/src/legacy/coupon.js', L(p.legacyCouponComment, 'function couponDiscount(coupon, total) {', '  if (!coupon) {', '    return 0;', '  }', '  if (coupon.type === "percent") {', '    return Math.round(total * coupon.value / 100);', '  }', '  if (coupon.type === "fixed") {', '    return Math.min(coupon.value, total);', '  }', '  }', '  return 0;', '}', '', 'module.exports = { couponDiscount };')],
    [CWD + '/scripts/build.js', L(p.buildScriptComment, 'const fs = require("node:fs");', 'const path = require("node:path");', '', `const STEPS = ${JSON.stringify(stages)};`, 'const ORDER = ["price", "cart", "slug", "utils/format", "utils/money", "api/products", "api/orders", "api/users", "legacy/order", "legacy/coupon"];', 'const started = Date.now();', 'const time = () => new Date().toTimeString().slice(0, 8);', '', 'for (const name of ORDER) {', '  const file = path.join("src", name + ".js");', '  for (const step of STEPS) {', '    const t0 = Date.now();', '    let error = null;', `    if (step === ${JSON.stringify(syntaxStage)}) {`, '      try {', '        new Function(fs.readFileSync(file, "utf8"));', '      } catch (e) {', '        error = e;', '      }', '    }', '    console.log("[" + time() + "] INFO " + file + "  " + step + "  (" + (Date.now() - t0) + "ms)");', '    if (error) {', `      console.log("ERROR " + file + " " + error.message);`, '      process.exit(1);', '    }', '  }', '}', '', 'for (const name of ORDER) {', '  const out = path.join("dist", name + ".js");', '  fs.mkdirSync(path.dirname(out), { recursive: true });', '  fs.copyFileSync(path.join("src", name + ".js"), out);', '}')],
    [CWD + '/test/price.test.js', L('const assert = require("node:assert");', 'const test = require("node:test");', 'const { formatPrice, formatDiscount } = require("../src/price");', '', `test(${JSON.stringify(p.testPriceDecimals)}, () => {`, '  assert.strictEqual(formatPrice(1250), "¥12.50");', '});', '', `test(${JSON.stringify(p.testPriceInt)}, () => {`, '  assert.strictEqual(formatPrice(800), "¥8.00");', '});', '', `test(${JSON.stringify(p.testDiscountDecimals)}, () => {`, '  assert.strictEqual(formatDiscount(300), "-¥3.00");', '});')],
    [CWD + '/test/cart.test.js', L('const assert = require("node:assert");', 'const test = require("node:test");', 'const { cartTotal, cartSummary } = require("../src/cart");', '', 'const items = [', `  { name: ${JSON.stringify(p.productNotebook)}, price: 1500, qty: 2 },`, `  { name: ${JSON.stringify(p.productPencil)}, price: 250, qty: 4 },`, '];', '', `test(${JSON.stringify(p.testCartTotal)}, () => {`, '  assert.strictEqual(cartTotal(items), 4000);', '});', '', `test(${JSON.stringify(p.testCartSummary)}, () => {`, `  assert.ok(cartSummary(items).startsWith(${cartExpectPrefix}), cartSummary(items));`, '});')],
    [CWD + '/test/slug.test.js', L('const assert = require("node:assert");', 'const test = require("node:test");', 'const { slugify } = require("../src/slug");', '', `test(${JSON.stringify(p.testSlugLower)}, () => {`, '  assert.strictEqual(slugify("Hello"), "hello");', '});', '', `test(${JSON.stringify(p.testSlugHyphen)}, () => {`, '  assert.strictEqual(slugify(" Blue  Pen "), "blue-pen");', '});')],
    [CWD + '/README.md', p.readmeMd.endsWith('\n') ? p.readmeMd : p.readmeMd + '\n'],
    [CWD + '/AGENTS.md', p.shopAgentsMd.endsWith('\n') ? p.shopAgentsMd : p.shopAgentsMd + '\n'],
    [CWD + '/package.json', L('{', '  "name": "shop",', '  "version": "1.0.0",', '  "scripts": {', '    "test": "node --test",', '    "build": "node scripts/build.js",', '    "dev": "node server.js"', '  }', '}')],
    [CWD + '/server.js', L('const http = require("node:http");', 'const { formatPrice } = require("./src/price");', '', 'const PORT = Number(process.env.PORT) || 3000;', '', 'http', '  .createServer((req, res) => {', '    res.setHeader("content-type", "text/plain; charset=utf-8");', `    res.end(${JSON.stringify(p.serverSpecial)} + formatPrice(1250));`, '  })', '  .listen(PORT, () => {', `    console.log(${JSON.stringify(p.serverStarted)} + PORT);`, '  });')],
    [CWD + '/.env', L('PAYMENT_KEY=sk_test_123')],
    [CWD + '/logs/build.log', buildLines.slice(3).join('\n') + '\n'],
    [CWD + '/dist/bundle.js', L(p.distComment)],
    ['/home/me/notes.txt', L(p.notesTxt)],
    ['/home/me/.mini-pi/sessions/last.jsonl', lastSession],
    ['/home/me/.mini-pi/sessions/tree.jsonl', treeSession],
  ];

  return { buildLines, projectFiles };
}

const DEFAULT_BUILT = buildProjectFiles();
// 构建日志：scripts/build.js 先逐个检查 src 下的文件（这些文件项目里都有），全部通过才写 dist/；检查到 legacy/coupon.js 的语法时失败，dist/ 没动。
// 一共 148 行，1.2、3.2 的截断和检查都按这个行数写
export const BUILD_LINES: readonly string[] = DEFAULT_BUILT.buildLines;
export const PROJECT_FILES: readonly (readonly [path: string, content: string])[] = DEFAULT_BUILT.projectFiles;

/** 项目里的文件写成相对 /workspace/shop 的路径，项目外的保留完整路径。 */
export const displayPath = (path: string) => (path.startsWith(CWD + '/') ? path.slice(CWD.length + 1) : path);
