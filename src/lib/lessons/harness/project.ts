import type { BillingProjectLocale } from '@/i18n/runtime/types';

/**
 * 《从零写一个 Agent Harness》的 billing 虚拟项目：绝对路径 → 内容。
 * 沙箱里的虚拟文件系统（harness/runtime.ts）和页面上的「项目」页签共用这一份。
 * 哪些文件要到后面的课才出现，见 harness/project-files.ts。
 */
export const BILLING_CWD = '/workspace/billing';

const L = (...lines: string[]) => lines.join('\n') + '\n';

const DEFAULT_BILLING_LOCALE: BillingProjectLocale = {
  readmeMd: L(
    '# billing',
    '',
    '一个计费工具库，包含价格计算、购物车汇总与税费模块。',
    '',
    '运行测试：npm test',
  ),
  cartItemsUnit: ' 件商品',
  cartTotalLabel: '，折后合计 ',
  testFormatMoney: 'formatMoney 格式化两位小数金额',
  testApplyDiscount: 'applyDiscount 按比例折扣计算分值',
  testCartSubtotal: 'cartSubtotal 按数量累计商品小计',
  testCartTotal: 'cartTotal 应用整单折扣',
  testCartLabel: 'cartLabel 格式化商品数与折后金额',
  testCalcTax: 'calcTax 按默认税率计算税额',
  testWithTax: 'withTax 返回含税总额',
  testDefaultTypes: '默认币种与税率常量正确',
  testCreateLineItem: 'createLineItem 构造标准商品条目',
  skillTaxRulesMd: L(
    '---',
    'name: tax-rules',
    'description: 区域税率、免税规则与计税舍入规范。处理按州或地区算税、核对税率表或修改 src/tax.js 时加载。',
    '---',
    '',
    '# billing 计税规范',
    '',
    '仓库里的 `src/tax.js` 默认只使用 8%（`0.08`）通用税率。只要任务涉及指定州或地区的税额，就按本规范查表计算，不要沿用默认值。',
    '',
    '## 查表步骤',
    '',
    '1. 结合工具返回的 `baseDir`，读取相对路径 `references/tax-table.md` 获取各地区现行税率。',
    '2. 不要凭记忆估算州税率，也不要在没读 `references/tax-table.md` 的情况下直接给出税额。',
    '3. 表里标注为免税（`0%`）的地区直接返回 `0` 分，不要再乘以默认税率。',
    '',
    '## 舍入与展示',
    '',
    '- 金额和税额统一用整数「分」（`cents`）计算，不要用浮点数美元直接相加。',
    '- 计税公式为 `Math.round(cents * rate)`，按四舍五入取整到分。',
    '- 回答时同时写明分值和美元金额（例如 `825 分 / $8.25`），方便对账。',
    '',
    '## 修改代码前核对',
    '',
    '- 保留 `src/tax.js` 的默认参数 `rate = 0.08`，避免破坏现有的 `test/tax.test.js`。',
    '- 新增地区税率逻辑后补充对应单元测试，并运行 `npm test` 确认全部通过。',
  ),
  skillTaxTableMd: L(
    '# 区域税率表（2026）',
    '',
    '| 地区代码 | 地区名称 | 税率 | 小数 | 说明 |',
    '| --- | --- | --- | --- | --- |',
    '| CA | California（加州） | 8.25% | 0.0825 | 含州税与基础地方附加税 |',
    '| NY | New York（纽约州） | 8.875% | 0.08875 | 含纽约市地方税 |',
    '| TX | Texas（德州） | 6.25% | 0.0625 | 标准州税 |',
    '| OR | Oregon（俄勒冈州） | 0% | 0.00 | 免税州，税额固定为 0 分 |',
    '',
    '计税公式：`tax = Math.round(cents * rate)`。',
  ),
  skillInvoiceFormatMd: L(
    '---',
    'name: invoice-format',
    'description: 账单编号、抬头字段与明细排版规范。生成发票文本、校验编号格式或调整账单输出时加载。',
    '---',
    '',
    '# billing 账单排版规范',
    '',
    '发给客户的账单、收据和导出明细必须使用统一的编号格式与字段顺序，方便财务系统自动解析。',
    '',
    '## 编号规则',
    '',
    '- 账单编号固定为 `INV-YYYYMM-NNNN`（例如 `INV-202612-0042`），月份补齐两位，序号补齐四位。',
    '- 不要省略 `INV-` 前缀，也不要用随机字符替代递增序号。',
    '',
    '## 抬头与明细字段',
    '',
    '1. 抬头按顺序写明：账单编号、开票日期（ISO `YYYY-MM-DD`）、客户名称、币种（默认 `USD`）。',
    '2. 明细按「SKU | 数量 | 单价 | 小计」四列对齐，金额统一调用 `src/price.js` 的 `formatMoney(cents)`。',
    '3. 汇总区必须分行列出商品小计、折扣金额、税额和应付总额，不能把折扣和税额合并。',
    '',
    '## 页脚与检查',
    '',
    '- 页脚默认写明付款期限 `Net 30` 和财务邮箱 `billing@example.com`。',
    '- 修改模板后抽样核对含折扣与免税订单的输出，确认金额小数位保留两位。',
  ),
  billingLogStart: '开始日终对账',
  billingLogConfig: '对账配置已加载',
  billingLogDupNote: '检测到重复扣款记录',
  billingLogOk: '对账一致',
  billingLogWarn: '本批次存在异常需要排查',
  billingLogError: '对账失败：检测到 1 笔重复扣款，发票号与交易号见日志开头 BATCH-202612-07 标记行',
  agentsMd: L(
    '# billing 项目说明',
    '',
    '- 代码是 CommonJS，运行在 Node.js 上。',
    '- 金额和税额统一用整数「分」（cents）计算，不要用浮点数美元直接相加。',
    '- 跨模块修改前先制定方案等待确认，再在隔离工作区里并行修改并三方合并。',
    '- 改完代码以后运行 npm test，全部通过再结束。',
    '- 不要把 console.log 调试语句留在 src/ 里，不要修改 .env，也不要自己运行 git push。',
  ),
};

export function buildBillingProjectFiles(p: BillingProjectLocale = DEFAULT_BILLING_LOCALE): {
  projectFiles: readonly (readonly [path: string, content: string])[];
} {
  const cartSuffix = JSON.stringify(p.cartItemsUnit + p.cartTotalLabel);

  const billingLogLines: string[] = [
    `[BATCH-202612-07] ${p.billingLogStart} | gateway=stripe-us | currency=USD`,
    `[BATCH-202612-07] ${p.billingLogConfig} | mode=daily-reconcile | retries=2`,
    `[BATCH-202612-07] FLAG invoice=INV-202612-0088 dup_tx=tx_9941 amount=4500 ${p.billingLogDupNote}`,
  ];
  for (let i = 0; i < 195; i++) {
    const num = String(101 + i).padStart(4, '0');
    const mm = String(Math.floor(i / 60)).padStart(2, '0');
    const ss = String(i % 60).padStart(2, '0');
    const cents = 1200 + (i % 9) * 350;
    billingLogLines.push(
      `[00:${mm}:${ss}] INFO batch=BATCH-202612-07 invoice=INV-202612-${num} cents=${cents} ${p.billingLogOk}`,
    );
  }
  billingLogLines.push(
    `[00:03:15] WARN batch=BATCH-202612-07 processed=196 failed=1 ${p.billingLogWarn}`,
    `[00:03:16] ERROR batch=BATCH-202612-07 ${p.billingLogError}`,
  );

  const projectFiles: readonly (readonly [path: string, content: string])[] = [
    [
      BILLING_CWD + '/package.json',
      L(
        '{',
        '  "name": "billing",',
        '  "version": "1.0.0",',
        '  "scripts": {',
        '    "test": "node --test"',
        '  }',
        '}',
      ),
    ],
    [
      BILLING_CWD + '/README.md',
      p.readmeMd.endsWith('\n') ? p.readmeMd : p.readmeMd + '\n',
    ],
    [
      BILLING_CWD + '/src/price.js',
      L(
        'function formatMoney(cents) {',
        '  return "$" + (cents / 100).toFixed(2);',
        '}',
        '',
        'function applyDiscount(cents, rate) {',
        '  return Math.round(cents * (1 - rate));',
        '}',
        '',
        'module.exports = { formatMoney, applyDiscount };',
      ),
    ],
    [
      BILLING_CWD + '/src/cart.js',
      L(
        'const { applyDiscount, formatMoney } = require("./price");',
        '',
        'function cartSubtotal(items) {',
        '  let total = 0;',
        '  for (const item of items) {',
        '    total += item.price * item.qty;',
        '  }',
        '  return total;',
        '}',
        '',
        'function cartTotal(items, discountRate = 0) {',
        '  return applyDiscount(cartSubtotal(items), discountRate);',
        '}',
        '',
        'function cartLabel(items, discountRate = 0) {',
        '  const count = items.reduce((n, item) => n + item.qty, 0);',
        `  return count + ${cartSuffix} + formatMoney(cartTotal(items, discountRate));`,
        '}',
        '',
        'module.exports = { cartSubtotal, cartTotal, cartLabel };',
      ),
    ],
    [
      BILLING_CWD + '/src/tax.js',
      L(
        'function calcTax(cents, rate = 0.08) {',
        '  return Math.round(cents * rate);',
        '}',
        '',
        'function withTax(cents, rate = 0.08) {',
        '  return cents + calcTax(cents, rate);',
        '}',
        '',
        'module.exports = { calcTax, withTax };',
      ),
    ],
    [
      BILLING_CWD + '/src/types.js',
      L(
        'const DEFAULT_CURRENCY = "USD";',
        'const DEFAULT_TAX_RATE = 0.08;',
        '',
        'function createLineItem(sku, price, qty = 1) {',
        '  return { sku, price, qty };',
        '}',
        '',
        'module.exports = { DEFAULT_CURRENCY, DEFAULT_TAX_RATE, createLineItem };',
      ),
    ],
    [
      BILLING_CWD + '/test/price.test.js',
      L(
        'const assert = require("node:assert");',
        'const test = require("node:test");',
        'const { formatMoney, applyDiscount } = require("../src/price");',
        '',
        `test(${JSON.stringify(p.testFormatMoney)}, () => {`,
        '  assert.strictEqual(formatMoney(1250), "$12.50");',
        '  assert.strictEqual(formatMoney(800), "$8.00");',
        '});',
        '',
        `test(${JSON.stringify(p.testApplyDiscount)}, () => {`,
        '  assert.strictEqual(applyDiscount(2000, 0.1), 1800);',
        '});',
      ),
    ],
    [
      BILLING_CWD + '/test/cart.test.js',
      L(
        'const assert = require("node:assert");',
        'const test = require("node:test");',
        'const { cartSubtotal, cartTotal, cartLabel } = require("../src/cart");',
        '',
        'const items = [',
        '  { sku: "plan-pro", price: 1500, qty: 2 },',
        '  { sku: "seat-add", price: 500, qty: 2 },',
        '];',
        '',
        `test(${JSON.stringify(p.testCartSubtotal)}, () => {`,
        '  assert.strictEqual(cartSubtotal(items), 4000);',
        '});',
        '',
        `test(${JSON.stringify(p.testCartTotal)}, () => {`,
        '  assert.strictEqual(cartTotal(items, 0.1), 3600);',
        '});',
        '',
        `test(${JSON.stringify(p.testCartLabel)}, () => {`,
        `  assert.strictEqual(cartLabel(items, 0.1), "4" + ${cartSuffix} + "$36.00");`,
        '});',
      ),
    ],
    [
      BILLING_CWD + '/test/tax.test.js',
      L(
        'const assert = require("node:assert");',
        'const test = require("node:test");',
        'const { calcTax, withTax } = require("../src/tax");',
        '',
        `test(${JSON.stringify(p.testCalcTax)}, () => {`,
        '  assert.strictEqual(calcTax(1000), 80);',
        '});',
        '',
        `test(${JSON.stringify(p.testWithTax)}, () => {`,
        '  assert.strictEqual(withTax(1000), 1080);',
        '});',
      ),
    ],
    [
      BILLING_CWD + '/test/types.test.js',
      L(
        'const assert = require("node:assert");',
        'const test = require("node:test");',
        'const { DEFAULT_CURRENCY, DEFAULT_TAX_RATE, createLineItem } = require("../src/types");',
        '',
        `test(${JSON.stringify(p.testDefaultTypes)}, () => {`,
        '  assert.strictEqual(DEFAULT_CURRENCY, "USD");',
        '  assert.strictEqual(DEFAULT_TAX_RATE, 0.08);',
        '});',
        '',
        `test(${JSON.stringify(p.testCreateLineItem)}, () => {`,
        '  assert.deepStrictEqual(createLineItem("plan-pro", 1500, 2), {',
        '    sku: "plan-pro",',
        '    price: 1500,',
        '    qty: 2,',
        '  });',
        '});',
      ),
    ],
    [BILLING_CWD + '/.env', L('BILLING_API_KEY=sk_test_billing_123')],
    [
      BILLING_CWD + '/.agents/skills/tax-rules/SKILL.md',
      p.skillTaxRulesMd.endsWith('\n') ? p.skillTaxRulesMd : p.skillTaxRulesMd + '\n',
    ],
    [
      BILLING_CWD + '/.agents/skills/tax-rules/references/tax-table.md',
      p.skillTaxTableMd.endsWith('\n') ? p.skillTaxTableMd : p.skillTaxTableMd + '\n',
    ],
    [
      BILLING_CWD + '/.agents/skills/invoice-format/SKILL.md',
      p.skillInvoiceFormatMd.endsWith('\n') ? p.skillInvoiceFormatMd : p.skillInvoiceFormatMd + '\n',
    ],
    [BILLING_CWD + '/logs/billing.log', billingLogLines.join('\n') + '\n'],
    [
      BILLING_CWD + '/AGENTS.md',
      p.agentsMd.endsWith('\n') ? p.agentsMd : p.agentsMd + '\n',
    ],
  ];

  return { projectFiles };
}

const DEFAULT_BUILT = buildBillingProjectFiles();
export const BILLING_PROJECT_FILES: readonly (readonly [path: string, content: string])[] = DEFAULT_BUILT.projectFiles;

/** 项目里的文件写成相对 /workspace/billing 的路径，项目外的保留完整路径。 */
export const displayBillingPath = (path: string) =>
  path.startsWith(BILLING_CWD + '/') ? path.slice(BILLING_CWD.length + 1) : path;
