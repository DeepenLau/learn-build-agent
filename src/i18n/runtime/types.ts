export interface BuildRuntimeLocale {
  /** Canonical zh-CN city name -> localized city name (15 cities). */
  cities: Record<string, string>;
  /** Canonical zh-CN condition -> localized condition (小雨, 晴, 多云, 阴, 小雪). */
  conditions: Record<string, string>;
  /** Canonical zh-CN air quality level -> localized level (优, 良, 轻度污染). */
  airLevels: Record<string, string>;
  /** Canonical zh-CN city ('杭州' | '北京') -> localized city intro text. */
  cityIntro: Record<string, string>;
  /** Three default todo titles matching DEFAULT_TODOS. */
  defaultTodos: [string, string, string];
  /** Case-insensitive regex source strings for mock model intent/pattern matching. */
  kw: Record<string, string>;
  /** Localized mock replies, tool descriptions, and error messages with `{var}` placeholders. */
  text: Record<string, string>;
}

export interface ProjectLocale {
  /** 15 build stages matching scripts/build.js and BUILD_LINES. */
  buildStages: string[];
  buildErrorLine: string;
  buildFailedLine: string;
  teamAgentsMd: string;
  shopAgentsMd: string;
  readmeMd: string;
  cartItemsUnit: string;
  cartTotalLabel: string;
  productNotebook: string;
  productPencil: string;
  demoUser: string;
  legacyOrderComment: string;
  legacyCouponComment: string;
  buildScriptComment: string;
  testPriceDecimals: string;
  testPriceInt: string;
  testDiscountDecimals: string;
  testCartTotal: string;
  testCartSummary: string;
  testSlugLower: string;
  testSlugHyphen: string;
  serverSpecial: string;
  serverStarted: string;
  distComment: string;
  notesTxt: string;
  lastSessionUser: string;
  lastSessionEditResult: string;
  lastSessionAssistant: string;
  treeSessionUser1: string;
  treeSessionBot1: string;
  treeSessionUser2: string;
  treeSessionEdit1: string;
  treeSessionBot2: string;
  treeSessionUser3: string;
  treeSessionEdit2: string;
  treeSessionBot3: string;
}

export interface CodingRuntimeLocale {
  /** Case-insensitive regex source strings for coding mock model task matching. */
  kw: Record<string, string>;
  /** Localized replies, tool descriptions, fs/shell messages, system prompt, and long session. */
  text: Record<string, string>;
  /** Localized virtual /workspace/shop files. */
  project: ProjectLocale;
}

export interface BillingProjectLocale {
  readmeMd: string;
  cartItemsUnit: string;
  cartTotalLabel: string;
  testFormatMoney: string;
  testApplyDiscount: string;
  testCartSubtotal: string;
  testCartTotal: string;
  testCartLabel: string;
  testCalcTax: string;
  testWithTax: string;
  testDefaultTypes: string;
  testCreateLineItem: string;
  skillTaxRulesMd: string;
  skillTaxTableMd: string;
  skillInvoiceFormatMd: string;
  billingLogStart: string;
  billingLogConfig: string;
  billingLogDupNote: string;
  billingLogOk: string;
  billingLogWarn: string;
  billingLogError: string;
  agentsMd: string;
}

export interface HarnessRuntimeLocale {
  /** Case-insensitive regex source strings for harness mock model task matching. */
  kw: Record<string, string>;
  /** Localized replies, errors, and harness runtime messages with `{var}` placeholders. */
  text: Record<string, string>;
  /** Localized virtual /workspace/billing files. */
  project: BillingProjectLocale;
}

/** Compact runtime subset passed to the client workspace and QuickJS worker for a single course. */
export interface CourseRuntimeLocale {
  build?: BuildRuntimeLocale;
  coding?: CodingRuntimeLocale;
  harness?: HarnessRuntimeLocale;
}

/** Full per-locale runtime pack stored in `src/i18n/runtime/<locale>.json`. */
export interface RuntimeLocalePack {
  build: BuildRuntimeLocale;
  coding: CodingRuntimeLocale;
  harness: HarnessRuntimeLocale;
  codeStrings: Record<string, string>;
  checkTemplates: Record<string, string>;
  codeRegexes: Record<string, string>;
}
