import type { LessonData } from '../types';

// 第 7 章课时：评测
const CH7 = '第 7 章 · 评测';

export const chapter7: Record<string, LessonData> = {
  'first-eval': {
    num: '7.1', chapter: CH7, title: '写第一个评测用例',
    goal: '用一组固定用例批量运行 miniAgent，算出通过率和每条用例的结果。',
    body: [
      '改完一行提示词，凭感觉手动试一两个问题往往漏掉退化。把常问的问题和期望关键词写进评测集，每次改动一键重跑。',
      '本章已提供你在第 2 章写过的 <code>miniAgent(question)</code>，它返回 <code>{ answer, steps }</code>。起点代码只手动跑了一条。',
    ],
    task: [
      '实现 <code>runEval(cases)</code>，依次用每个用例的 <code>question</code> 调用 <code>miniAgent</code>。',
      '检查 <code>answer</code> 是否包含用例里的全部 <code>expectedIncludes</code> 关键词。',
      '返回 <code>{ total, passed, passRate, details }</code>，其中 <code>passRate = passed / total</code>，每条 detail 含 <code>name</code>、<code>ok</code>、<code>answer</code>。',
    ],
    api: [['miniAgent(question, options?)', '已提供的最小 Agent，返回 { answer, steps }。']],
    hints: [
      '用 <code>c.expectedIncludes.every((kw: string) => answer.includes(kw))</code> 判断一条用例是否通过。',
      '<code>total === 0</code> 时 <code>passRate</code> 设为 0，避免除以零。',
    ],
    after: '有了固定评测集，你就不用靠记忆判断"这次改得好不好"。但只看最终文字还不够，下一课检查执行轨迹。',
    tryNext: '往 cases 里加一条期望 "99°C" 的用例，观察 details 和 passRate 的变化。',
    file: 'first-eval.ts', provides: ['miniAgent'], exports: ['main', 'runEval'],
    realCap: 12,
    starter: `// 已提供：miniAgent(question) -> Promise<{ answer, steps }>

async function runEval(
  cases: Array<{ name: string; question: string; expectedIncludes: string[] }>,
) {
  // TODO：目前没有批量运行用例，也没有算通过率
  return { total: 0, passed: 0, passRate: 0, details: [] };
}

async function main() {
  const cases = [
    {
      name: "杭州天气",
      question: "杭州今天天气怎么样？",
      expectedIncludes: ["杭州", "18°C"],
    },
    {
      name: "北京空气",
      question: "北京空气怎么样？",
      expectedIncludes: ["北京", "128"],
    },
    {
      name: "两城比较",
      question: "杭州和北京哪个更冷？",
      expectedIncludes: ["北京更冷"],
    },
  ];
  console.log(await runEval(cases));
}
`,
    practice: `// 已提供：miniAgent(question) -> Promise<{ answer, steps }>

async function runEval(
  cases: Array<{ name: string; question: string; expectedIncludes: string[] }>,
) {
  // 依次运行每条用例，记录是否全部命中预期关键词
@@  const details: any[] = [];
@@  for (const c of cases) {
@@    const { answer } = await miniAgent(c.question);
@@    const ok = c.expectedIncludes.every((kw) => answer.includes(kw));
@@    details.push({ name: c.name, ok, answer });
@@  }
@@  const total = cases.length;
@@  const passed = details.filter((d) => d.ok).length;
@@  return { total, passed, passRate: total === 0 ? 0 : passed / total, details };
}

async function main() {
  const cases = [
    {
      name: "杭州天气",
      question: "杭州今天天气怎么样？",
      expectedIncludes: ["杭州", "18°C"],
    },
    {
      name: "北京空气",
      question: "北京空气怎么样？",
      expectedIncludes: ["北京", "128"],
    },
    {
      name: "两城比较",
      question: "杭州和北京哪个更冷？",
      expectedIncludes: ["北京更冷"],
    },
  ];
  console.log(await runEval(cases));
}
`,
    checks: [
      { label: '全通过时 passRate 为 1', test: async (ctx) => {
        const r = await ctx.exp.runEval([
          { name: '杭州天气', question: '杭州今天天气怎么样？', expectedIncludes: ['杭州', '18°C'] },
          { name: '北京空气', question: '北京空气怎么样？', expectedIncludes: ['北京', '128'] },
        ]);
        ctx.expect(r && r.total === 2 && r.passed === 2 && r.passRate === 1, `返回的是 ${JSON.stringify(r)}。`);
      }},
      { label: '有失败用例时准确标出并计算通过率', test: async (ctx) => {
        const r = await ctx.exp.runEval([
          { name: '会过', question: '杭州今天天气怎么样？', expectedIncludes: ['18°C'] },
          { name: '会挂', question: '北京今天天气怎么样？', expectedIncludes: ['99°C'] },
        ]);
        ctx.expect(r.total === 2 && r.passed === 1 && r.passRate === 0.5, `total=${r.total}, passed=${r.passed}, passRate=${r.passRate}`);
        ctx.expect(r.details[0].ok === true && r.details[1].ok === false, `details=${JSON.stringify(r.details)}`);
      }},
      { label: '部分关键词命中不能算通过', test: async (ctx) => {
        const r = await ctx.exp.runEval([
          { name: '少一个词', question: '杭州今天天气怎么样？', expectedIncludes: ['杭州', '99°C'] },
        ]);
        ctx.expect(r.passed === 0, '只命中了"杭州"没命中"99°C"，不应该算通过。');
      }},
    ],
    mistakes: [
      { name: '用 some 代替 every，命中一个词就算过', replace: ['c.expectedIncludes.every(', 'c.expectedIncludes.some('], fails: '部分关键词命中不能算通过' },
    ],
  },

  'trace-eval': {
    num: '7.2', chapter: CH7, title: '检查轨迹：调用了哪个工具、调了几次',
    goal: '除了看回答文字，还要断言轨迹里是否调了必选工具、没调禁用工具、次数不超限。',
    body: [
      '只看最终回答会漏掉过程问题：比如 Agent 乱猜蒙对了数字却没查工具，或者问一个简单问题却来回调了五次工具。',
      '第 2.3 课记录下来的 <code>steps</code> 这时候就派上用场了。起点代码始终返回 <code>{ ok: true }</code>。',
    ],
    task: [
      '实现 <code>checkTrace(steps, rule)</code>，从 <code>steps</code> 里筛出 <code>type === "tool"</code> 的步骤。',
      '依次检查：<ul><li><code>mustCall</code> 里的工具名都出现过。</li><li><code>forbidCall</code> 里的工具名一个都没出现。</li><li>总工具调用数不超过 <code>maxToolCalls</code>。</li></ul>',
      '返回 <code>{ ok: reasons.length === 0, reasons }</code>，每项失败原因写进 <code>reasons</code>。',
    ],
    api: [['miniAgent(question)', '返回 { answer, steps }，其中工具步骤长这样：{ type: "tool", name, output }。']],
    hints: [
      '先取出工具名数组：<code>const used = steps.filter((s) => s.type === "tool").map((s) => s.name)</code>。',
      '<code>mustCall</code>、<code>forbidCall</code>、<code>maxToolCalls</code> 都是可选字段，检查前先判断有没有传。',
    ],
    after: '轨迹断言能抓住很多表面看不出来的浪费和越界，是 Agent 评测区别于普通问答评测的地方。',
    tryNext: '把问"你好"的 maxToolCalls 设为 0，确认闲聊没有多余的工具调用。',
    file: 'trace-eval.ts', provides: ['miniAgent'], exports: ['main', 'checkTrace'],
    starter: `// 已提供：miniAgent(question) -> Promise<{ answer, steps }>

function checkTrace(
  steps: any[],
  rule: { mustCall?: string[]; forbidCall?: string[]; maxToolCalls?: number },
) {
  // TODO：没有检查工具调用记录
  return { ok: true, reasons: [] as string[] };
}

async function main() {
  const { steps } = await miniAgent("杭州现在适合跑步吗？");
  console.log(
    "正常规则：",
    checkTrace(steps, {
      mustCall: ["get_weather", "get_air_quality"],
      maxToolCalls: 2,
    }),
  );
  console.log("严格次数：", checkTrace(steps, { maxToolCalls: 1 }));
}
`,
    practice: `// 已提供：miniAgent(question) -> Promise<{ answer, steps }>

function checkTrace(
  steps: any[],
  rule: { mustCall?: string[]; forbidCall?: string[]; maxToolCalls?: number },
) {
  const used = steps.filter((s) => s.type === "tool").map((s) => s.name);
  const reasons: string[] = [];
  // 1. 必选工具必须调用过
@@  for (const name of rule.mustCall || []) {
@@    if (!used.includes(name)) reasons.push("缺少必选工具：" + name);
@@  }
  // 2. 禁用工具一个都不能出现
@@  for (const name of rule.forbidCall || []) {
@@    if (used.includes(name)) reasons.push("调用了禁用工具：" + name);
@@  }
  // 3. 工具总次数不能超过 maxToolCalls
@@  if (
@@    typeof rule.maxToolCalls === "number" &&
@@    used.length > rule.maxToolCalls
@@  ) {
@@    reasons.push(
@@      "工具调用次数超限：" + used.length + " > " + rule.maxToolCalls,
@@    );
@@  }
  return { ok: reasons.length === 0, reasons };
}

async function main() {
  const { steps } = await miniAgent("杭州现在适合跑步吗？");
  console.log(
    "正常规则：",
    checkTrace(steps, {
      mustCall: ["get_weather", "get_air_quality"],
      maxToolCalls: 2,
    }),
  );
  console.log("严格次数：", checkTrace(steps, { maxToolCalls: 1 }));
}
`,
    checks: [
      { label: '满足必选工具和次数上限时通过', test: async (ctx) => {
        const steps = [
          { type: 'model', calls: 1 },
          { type: 'tool', name: 'get_weather', output: '{"city":"杭州","temp":18}' },
          { type: 'model', calls: 1 },
          { type: 'tool', name: 'get_air_quality', output: '{"city":"杭州","aqi":42}' },
          { type: 'model', calls: 0 },
        ];
        const r = ctx.exp.checkTrace(steps, { mustCall: ['get_weather', 'get_air_quality'], forbidCall: ['delete_todo'], maxToolCalls: 2 });
        ctx.expect(r && r.ok === true && r.reasons.length === 0, `应该通过，实际：${JSON.stringify(r)}`);
      }},
      { label: '缺少必选工具时失败并写出原因', test: async (ctx) => {
        const steps = [{ type: 'model', calls: 0 }];
        const r = ctx.exp.checkTrace(steps, { mustCall: ['get_weather'] });
        ctx.expect(r && r.ok === false && r.reasons.some((x: string) => x.includes('get_weather')), `返回：${JSON.stringify(r)}`);
      }},
      { label: '调用禁用工具或超过次数上限时失败', test: async (ctx) => {
        const fakeSteps = [
          { type: 'model', calls: 1 },
          { type: 'tool', name: 'get_weather', output: '{}' },
          { type: 'tool', name: 'delete_todo', output: '{}' },
        ];
        const r1 = ctx.exp.checkTrace(fakeSteps, { forbidCall: ['delete_todo'] });
        const r2 = ctx.exp.checkTrace(fakeSteps, { maxToolCalls: 1 });
        ctx.expect(r1.ok === false && r2.ok === false, `r1=${JSON.stringify(r1)}, r2=${JSON.stringify(r2)}`);
      }},
    ],
    mistakes: [
      { name: '统计次数时把 model 步骤也算进去了', replace: ['used.length > rule.maxToolCalls', 'steps.length > rule.maxToolCalls'], fails: '满足必选工具和次数上限时通过' },
    ],
  },

  'llm-judge': {
    num: '7.3', chapter: CH7, title: '让模型给回答打分',
    goal: '用裁判模型按评分标准返回结构化的 { score, reason }，区分高质量回答和敷衍回答。',
    body: [
      '有些问题没有唯一标准答案，例如穿衣建议是否实用、语气是否清晰。靠关键词匹配很容易误杀好回答，或者放过敷衍回答。',
      '常见做法是用另一个模型调用当"裁判"：给出评分标准（rubric），要求输出 1～5 分和理由。起点代码只检查字数大于 5，把敷衍回答也放过去了。',
    ],
    task: [
      '在 <code>judgeAnswer(question, answer, rubric)</code> 里请求一次模型，用 <code>instructions</code> 设定裁判身份和评分标准，并用 <code>text.format</code> 要求返回 JSON Schema（<code>score</code>、<code>reason</code>）。',
      '解析出 <code>{ score, reason }</code>，按 <code>score >= 4</code> 判定 <code>pass</code>，返回 <code>{ pass, score, reason }</code>。',
    ],
    api: [['client.responses.create({ model, instructions, input, text })', 'instructions 包含"评分/裁判"时，模拟模型会按回答质量返回 { score, reason } 的 JSON。']],
    hints: [
      '把原问题、待评估的回答和评分标准一起拼进 <code>input</code> 发给裁判模型。',
      '<code>pass: data.score >= 4</code> 作为是否达标的门槛。',
    ],
    after: '用模型打分（LLM-as-a-Judge）也有偏差，例如偏爱长回答。实际项目里常把确定性检查（关键词、轨迹）放在前面，模型打分只用于开放维度，并用人工样本定期校准。',
    tryNext: '传入一句"我不知道"，看看裁判模型给几分、理由写了什么。',
    file: 'llm-judge.ts', provides: [], exports: ['main', 'judgeAnswer'],
    starter: `import OpenAI from "openai";

const client = new OpenAI();

async function judgeAnswer(question: string, answer: string, rubric: string) {
  // TODO：只看字数，敷衍的回答也会通过
  return { pass: answer.length > 5, score: 5, reason: "长度够了" };
}

async function main() {
  const rubric = "必须给出具体温度，并附带实用的出行建议。";
  console.log(
    "好回答：",
    await judgeAnswer(
      "杭州今天天气怎么样？",
      "杭州现在小雨，18°C，出门记得带伞。",
      rubric,
    ),
  );
  console.log(
    "差回答：",
    await judgeAnswer(
      "杭州今天天气怎么样？",
      "今天天气看起来还不错哦。",
      rubric,
    ),
  );
}
`,
    practice: `import OpenAI from "openai";

const client = new OpenAI();

async function judgeAnswer(question: string, answer: string, rubric: string) {
  // 请裁判模型按标准打 1～5 分并给出理由
@@  const res = await client.responses.create({
@@    model: "gpt-4.1-mini",
@@    instructions:
@@      "你是严格的评分裁判。请根据评分标准给回答打 1 到 5 分，只输出 JSON。",
@@    input: "问题：" + question + "\\n回答：" + answer + "\\n评分标准：" + rubric,
@@    text: {
@@      format: {
@@        type: "json_schema",
@@        name: "judge_result",
@@        schema: {
@@          type: "object",
@@          properties: {
@@            score: { type: "number" },
@@            reason: { type: "string" },
@@          },
@@          required: ["score", "reason"],
@@        },
@@      },
@@    },
@@  });
  // 解析评分结果，4 分及以上算通过
@@  const data = JSON.parse(res.output_text);
@@  return { pass: data.score >= 4, score: data.score, reason: data.reason };
}

async function main() {
  const rubric = "必须给出具体温度，并附带实用的出行建议。";
  console.log(
    "好回答：",
    await judgeAnswer(
      "杭州今天天气怎么样？",
      "杭州现在小雨，18°C，出门记得带伞。",
      rubric,
    ),
  );
  console.log(
    "差回答：",
    await judgeAnswer(
      "杭州今天天气怎么样？",
      "今天天气看起来还不错哦。",
      rubric,
    ),
  );
}
`,
    checks: [
      { label: '调用了模型并要求 JSON Schema 输出', test: async (ctx) => {
        await ctx.exp.judgeAnswer('杭州天气？', '杭州现在小雨，18°C，建议带伞。', '包含温度和建议');
        const req = ctx.trace().filter((s) => s.kind === 'model')[0]?.request || {};
        ctx.expect(ctx.calls() === 1 && req.text?.format?.type === 'json_schema', '没有使用 json_schema 请求裁判模型。');
      }},
      { label: '高质量回答拿到高分并通过', test: async (ctx) => {
        const r = await ctx.exp.judgeAnswer('杭州今天天气怎么样？', '杭州现在小雨，18°C，出门记得带伞。', '必须包含温度和建议');
        ctx.expect(r && r.pass === true && r.score >= 4 && typeof r.reason === 'string', `返回：${JSON.stringify(r)}`);
      }},
      { label: '敷衍回答或未作答被判不通过', test: async (ctx) => {
        const r1 = await ctx.exp.judgeAnswer('杭州今天天气怎么样？', '今天天气看起来还不错哦。', '必须包含温度和建议');
        const r2 = await ctx.exp.judgeAnswer('杭州今天天气怎么样？', '我不知道', '必须包含温度和建议');
        ctx.expect(r1.pass === false && r1.score <= 3, `敷衍回答应该不通过：${JSON.stringify(r1)}`);
        ctx.expect(r2.pass === false && r2.score === 1, `未作答应该得 1 分：${JSON.stringify(r2)}`);
      }},
    ],
    mistakes: [
      { name: '通过门槛设太低（>= 2）', replace: ['data.score >= 4', 'data.score >= 2'], fails: '敷衍回答或未作答被判不通过' },
    ],
  },

  'prompt-regression': {
    num: '7.4', chapter: CH7, title: '改提示词前后跑一遍回归',
    goal: '对比新旧两版 instructions 在同一组用例上的表现，揪出"修了一个坏了另一个"的回归。',
    body: [
      '改提示词最怕拆东墙补西墙：为了变简短加了一句"只用 5 个字"，结果把温度数字也砍掉了。光看总通过率还不够，还要看有没有原来能过的用例变挂了。',
      '起点代码只比较了总分，放过了出现回归的候选版本。',
    ],
    task: [
      '实现 <code>comparePrompts(cases, baseline, candidate)</code>，用同一组用例分别跑两版 <code>instructions</code>。',
      '找出所有"旧版通过但新版失败"的用例名放进 <code>regressions</code>，所有"旧版失败但新版通过"的放进 <code>improvements</code>。',
      '返回 <code>{ baselineRate, candidateRate, regressions, improvements, safeToShip }</code>，只有 <code>regressions.length === 0 && candidateRate >= baselineRate</code> 时 <code>safeToShip</code> 为 <code>true</code>。',
    ],
    api: [['miniAgent(question, { instructions })', '支持传入不同 instructions 进行对照评测。']],
    hints: [
      '写一个内部辅助函数 <code>evalOne(instructions)</code>，返回每条用例的 <code>{ name, ok }</code> 列表。',
      '遍历用例下标 <code>i</code>：<code>base[i].ok && !cand[i].ok</code> 就是一条回归。',
    ],
    after: '每次改提示词、换模型、改工具描述，都跑一遍这套回归对比。到这里你已经掌握了构建、保护和验证一个 Agent 的全套基本功，最后一课是结业挑战。',
    tryNext: '试着用"只用一句话简短回答，保留温度和建议。"作为 candidate，看看能不能安全上线。',
    file: 'prompt-regression.ts', provides: ['miniAgent'], exports: ['main', 'comparePrompts'],
    realCap: 24,
    starter: `// 已提供：miniAgent(question, { instructions })

async function comparePrompts(
  cases: Array<{
    name: string;
    question: string;
    check: (answer: string) => boolean;
  }>,
  baseline: string,
  candidate: string,
) {
  // TODO：没有逐条对比两版结果，看不出哪些用例退化了
  return {
    baselineRate: 0,
    candidateRate: 0,
    regressions: [] as string[],
    improvements: [] as string[],
    safeToShip: true,
  };
}

async function main() {
  const cases = [
    {
      name: "含温度",
      question: "杭州今天天气怎么样？",
      check: (a: string) => a.includes("18°C"),
    },
    {
      name: "够简短",
      question: "今天该穿什么出门？",
      check: (a: string) => a.length <= 20,
    },
  ];
  console.log(
    "坏改动：",
    await comparePrompts(cases, "准确回答问题。", "只用 5 个字回答。"),
  );
  console.log(
    "好改动：",
    await comparePrompts(
      cases,
      "准确回答问题。",
      "用一句话简短回答，保留温度。",
    ),
  );
}
`,
    practice: `// 已提供：miniAgent(question, { instructions })

async function comparePrompts(
  cases: Array<{
    name: string;
    question: string;
    check: (answer: string) => boolean;
  }>,
  baseline: string,
  candidate: string,
) {
  const runAll = async (instructions: string) => {
    const out: boolean[] = [];
    for (const c of cases) {
      const { answer } = await miniAgent(c.question, { instructions });
      out.push(c.check(answer));
    }
    return out;
  };
  // 分别跑旧版和新版
@@  const base = await runAll(baseline);
@@  const cand = await runAll(candidate);
@@  const regressions: string[] = [];
@@  const improvements: string[] = [];
@@  for (let i = 0; i < cases.length; i++) {
    // 旧版通过、新版失败 -> 回归；反之 -> 改进
@@    if (base[i] && !cand[i]) regressions.push(cases[i].name);
@@    if (!base[i] && cand[i]) improvements.push(cases[i].name);
@@  }
  const baselineRate = cases.length
    ? base.filter(Boolean).length / cases.length
    : 0;
  const candidateRate = cases.length
    ? cand.filter(Boolean).length / cases.length
    : 0;
  // 零回归且通过率不下降才允许上线
@@  return {
@@    baselineRate,
@@    candidateRate,
@@    regressions,
@@    improvements,
@@    safeToShip: regressions.length === 0 && candidateRate >= baselineRate,
@@  };
}

async function main() {
  const cases = [
    {
      name: "含温度",
      question: "杭州今天天气怎么样？",
      check: (a: string) => a.includes("18°C"),
    },
    {
      name: "够简短",
      question: "今天该穿什么出门？",
      check: (a: string) => a.length <= 20,
    },
  ];
  console.log(
    "坏改动：",
    await comparePrompts(cases, "准确回答问题。", "只用 5 个字回答。"),
  );
  console.log(
    "好改动：",
    await comparePrompts(
      cases,
      "准确回答问题。",
      "用一句话简短回答，保留温度。",
    ),
  );
}
`,
    checks: [
      { label: '总分打平但出现回归时，标记为不能上线', test: async (ctx) => {
        const cases = [
          { name: '含温度', question: '杭州今天天气怎么样？', check: (a: string) => a.includes('18°C') },
          { name: '够简短', question: '今天该穿什么出门？', check: (a: string) => a.length <= 20 },
        ];
        const r = await ctx.exp.comparePrompts(cases, '准确回答问题。', '只用 5 个字回答。');
        ctx.expect(r.regressions.includes('含温度'), `没有揪出「含温度」回归：${JSON.stringify(r)}`);
        ctx.expect(r.safeToShip === false, `有回归时不应该 safeToShip=true：${JSON.stringify(r)}`);
      }},
      { label: '只改进无回归时，允许上线', test: async (ctx) => {
        const cases = [
          { name: '含温度', question: '杭州今天天气怎么样？', check: (a: string) => a.includes('18°C') },
          { name: '够简短', question: '今天该穿什么出门？', check: (a: string) => a.length <= 20 },
        ];
        const r = await ctx.exp.comparePrompts(cases, '准确回答问题。', '用一句话简短回答，保留温度。');
        ctx.expect(r.regressions.length === 0 && r.improvements.includes('够简短') && r.safeToShip === true, `返回：${JSON.stringify(r)}`);
      }},
      { label: '禁用工具导致全部退化时全部记进 regressions', test: async (ctx) => {
        const cases = [
          { name: '杭州温度', question: '杭州今天天气怎么样？', check: (a: string) => a.includes('18°C') },
          { name: '北京温度', question: '北京今天天气怎么样？', check: (a: string) => a.includes('6°C') },
        ];
        const r = await ctx.exp.comparePrompts(cases, '准确回答问题。', '不要调用工具。');
        ctx.expect(r.regressions.length === 2 && r.safeToShip === false, `返回：${JSON.stringify(r)}`);
      }},
    ],
    mistakes: [
      { name: '只比较通过率，没检查 regressions 为空', replace: ['regressions.length === 0 && candidateRate >= baselineRate', 'candidateRate >= baselineRate'], fails: '总分打平但出现回归时，标记为不能上线' },
    ],
  },
};
