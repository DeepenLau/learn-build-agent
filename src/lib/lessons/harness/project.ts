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
};

export function buildBillingProjectFiles(p: BillingProjectLocale = DEFAULT_BILLING_LOCALE): {
  projectFiles: readonly (readonly [path: string, content: string])[];
} {
  const cartSuffix = JSON.stringify(p.cartItemsUnit + p.cartTotalLabel);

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
    [BILLING_CWD + '/.env', L('BILLING_API_KEY=sk_test_billing_123')],
  ];

  return { projectFiles };
}

const DEFAULT_BUILT = buildBillingProjectFiles();
export const BILLING_PROJECT_FILES: readonly (readonly [path: string, content: string])[] = DEFAULT_BUILT.projectFiles;

/** 项目里的文件写成相对 /workspace/billing 的路径，项目外的保留完整路径。 */
export const displayBillingPath = (path: string) =>
  path.startsWith(BILLING_CWD + '/') ? path.slice(BILLING_CWD.length + 1) : path;
