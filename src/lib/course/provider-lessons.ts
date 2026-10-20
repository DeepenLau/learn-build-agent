import type { Lesson } from './types';
import { executionDeclarations } from './sales-data';

const openAIReference=`const response = await course.model({
  instructions: "你是业务助理。只根据提供的数据回答，用一句中文给出合计。",
  input: "华东销售额 120 元，华南销售额 260 元。合计多少元？",
  max_output_tokens: 512,
});
console.log(response.output_text);
return response.output_text;`;
const deepSeekReference=`let text = "";
for await (const delta of course.stream({
  instructions: "你是业务助理。只根据提供的数据回答，用一句中文给出合计。",
  input: "华东销售额 120 元，华南销售额 260 元。合计多少元？",
  max_output_tokens: 512,
})) {
  text += delta;
}
console.log(text);
return text;`;

export const openAILesson: Lesson = {
  id:'0.10',chapterId:'0',order:11,title:'配置 OpenAI 真实调用并核对返回结果（选做）',
  objective:'在不把密钥写入练习代码的前提下配置 OpenAI，发出一次真实请求，并区分配置已应用、请求完成与答案可靠。',
  prerequisites:['已完成 0.3，能运行并查看输出','自己的 OpenAI API Key 和可用 API 余额（真实调用选做）'],minutes:10,status:'published',version:'1',
  sections:[
    {title:'先用模拟把路径走通',paragraphs:['本节是选做。没有 API Key 也可以运行右侧示例、查看执行轨迹并完成模拟检查。模拟输出是预置的“合计 380 元”，不会证明某个模型真的算对。','真实模式只替换模型响应的来源；你的 TypeScript、状态和后续工具流程仍在隔离环境执行。运行结果标明这次使用的实际模式，与上方“下次运行”选择分别展示。']},
    {title:'配置 Key 与可用模型',paragraphs:['在 OpenAI 平台创建自己的 API Key，并确认账户能够使用准备选择的模型。ChatGPT 订阅或模型出现在文档中，都不等于这把 API Key 具备对应权限。不要把 Key 粘贴到编辑器、提示词或日志。','打开顶部“模型配置”，选择 OpenAI，填写 API Key 与模型名称。默认建议 gpt-6-luna，可按账户权限修改。只读服务地址是 https://api.openai.com/v1，不能输入其他转发地址。','点击“应用配置”只检查字段格式并更新页面内存，不访问模型，状态显示“尚未验证”。取消或按 Esc 关闭会丢弃这次编辑。供应商切换会清空正在编辑的 Key。']},
    {title:'主动切换并运行一次',paragraphs:['应用配置后，将工作区“下次运行”改成“真实调用”，点击运行代码。只有这一步发出付费请求。先观察模型请求，再查看模型返回与最终输出；认证、权限或模型不存在时会显示可区分的错误，不会自动回退模拟。','配置和模式在启动时捕获。运行期间修改模型配置只影响下一次运行；切换课时会停止当前运行。Key 跨站内课时导航保留在页面内存，刷新后清除并恢复模拟模式。'],code:openAIReference},
    {title:'理解请求与费用边界',paragraphs:['course.model 是受控入口，练习代码拿不到 Key。本站后端在这次请求期间临时使用 Key，以官方 OpenAI TypeScript SDK 调用 Responses 接口，响应存储设置为 store: false；本站不保存或记录 Key。供应商自己的数据政策仍由供应商决定。','请求仅允许文本和函数工具。模型名取自已应用配置，不接受任意地址、内置联网工具或服务端会话引用。本课最多 3 次模型请求、2000 输出 Token、15 秒；每次派发前都会限制输出额度，SDK 自动重试关闭。输入 Token 同样可能计费，输出上限不是费用承诺。','点击“停止运行”会停止本平台等待和后续派发，并保留已有轨迹；不能保证供应商立即停止计算或撤销已发生费用。']},
    {title:'核对证据，再评价答案',paragraphs:['先确认结果标明真实调用、供应商和所选模型，且轨迹中存在模型返回。然后检查是否确实回答 380 元，是否只使用了输入的两笔金额，是否没有编造日期、币种来源或其他业务结论。','“已收到普通响应”只表示本配置收到一次对应返回，不表示流式、函数工具、所有模型或所有问题都已经验证。“检查练习”始终是确定性的模拟检查，两者不能混为一谈。','尝试修改一笔金额再次运行，观察答案是否随输入改变。真实质量用上述清单人工判断；不要把整句文案逐字相等当成真实答案质量标准。']},
    {title:'遇到错误时做什么',paragraphs:['authentication：重新检查 Key；permission / model：核对模型名与账户权限；balance：检查余额；rate_limit：等待后手动重试；timeout / network：检查网络并缩短请求；incomplete：输出未完成，缩短任务后重试。','失败不会自动重试，也不会自动改成模拟。可以保留错误轨迹，自行切回“模拟响应”继续学习。官方参考：OpenAI Responses 与 TypeScript SDK；文档核对日期 2026-10-21。']},
  ],
  exercise:{version:'1',checksVersion:'1',starter:openAIReference,reference:openAIReference,failureCode:'const response = await course.model({ input: "销售合计" }); return response;',hints:['响应正文在 output_text 中，返回这个字段。','先看结果模式与错误，再检查答案是否使用了两笔金额；模拟检查不调用真实模型。'],declarations:executionDeclarations,simulation:{modelResponses:[{response:{output_text:'合计 380 元。',output:[],usage:{output_tokens:8}}}]},checks:[{id:'model-text',label:'模拟检查：正确读取并返回 output_text（真实答案另行人工核对）',expected:'合计 380 元。',events:[{kind:'model-request'},{kind:'model-response'}]},{id:'changed-response',label:'替换模拟响应后仍读取返回正文',expected:'合计 50 元。',simulation:{modelResponses:[{response:{output_text:'合计 50 元。',output:[]}}]}}],modelQuality:{criteria:['确认结果标明真实调用与正确供应商、模型','答案依据 120 与 260 两笔金额，合计 380 元','没有添加输入之外的业务事实'],examples:[{answer:'合计 380 元。',assessment:'金额正确，范围与输入一致。'},{answer:'本月全国销售增长 20%。',assessment:'输入没有月份、全国范围或增幅，属于无依据结论。'}]},budget:{timeMs:15000,outputChars:16000,memoryBytes:16*1024*1024,maxSteps:12,maxRequests:3,maxOutputTokens:2000},sampleOutput:'模拟响应：合计 380 元。\n真实请求可能使用不同措辞；请按本节清单核对。'},
};

export const deepSeekLesson: Lesson = {
  id:'0.11',chapterId:'0',order:12,title:'配置 DeepSeek 的 Key、服务地址和模型名（选做）',
  objective:'配置 DeepSeek 并观察真实流式响应，理解 Responses 兼容接口的无状态边界，正确保留上下文和函数调用标识。',
  prerequisites:['已阅读 0.10 的临时凭据与运行模式说明','自己的 DeepSeek API Key 和可用余额（真实调用选做）'],minutes:10,status:'published',version:'1',
  sections:[
    {title:'三项配置一起对应供应商',paragraphs:['在 DeepSeek 开放平台创建自己的 API Key，并核对可用余额。打开“模型配置”，切换 DeepSeek；旧的 OpenAI Key 会清空，避免把上一家凭据发送给另一家。取消编辑则保留此前已应用的配置。','填入 DeepSeek Key，服务地址固定为 https://api.deepseek.com。默认模型为 deepseek-flash；当前官方文档也列出 deepseek-v4-pro。模型名称可以修改，但是否有权限必须以实际响应为准。','本节同样通过 OpenAI 官方 TypeScript SDK 的 responses.create 调用 DeepSeek 的 /responses。兼容的接口形状不代表两家模型、参数和数据处理行为完全相同。']},
    {title:'用流式结果观察等待过程',paragraphs:['应用配置后先确认“尚未验证”，再选择真实调用。下面的循环逐段累积文本；结果区同时显示收到的片段。普通响应则使用上一节的 course.model。没有 Key 时运行默认模拟，仍能练习累积过程。','收到一些文本不等于请求成功。只有成功终态才视为模型完成；超时、输出截断或连接提前关闭都保留部分文本并显示失败原因。点击停止会保留已收到片段，且不再派发后续调用。'],code:deepSeekReference},
    {title:'上下文必须显式带回',paragraphs:['DeepSeek Responses 是无状态接口，不支持 previous_response_id、conversation、store 或 background。部分不支持参数会被静默忽略，本课程代理提前拒绝它们；OpenAI 也按显式上下文方式教学。','下一轮应携带原输入与需要保留的响应 output，再加入追问或函数结果。不要只复制 output_text：函数调用和模型需要的推理项可能位于 output。DeepSeek 支持推理明文 content，但不支持 OpenAI 的加密推理或摘要；不能把两家运行的上下文混用。'],code:`const input = [{ role: "user", content: "华东 120 元，华南 260 元。合计多少？" }];
const first = await course.model({ input, max_output_tokens: 512 });
input.push(...first.output);
input.push({ role: "user", content: "再增加华北 300 元，现在合计多少？" });
const second = await course.model({ input, max_output_tokens: 512 });
return second.output_text;`},
    {title:'函数工具如何续接',paragraphs:['模型返回 type 为 function_call 的条目时，先检查函数名、解析并校验 arguments，再运行课程允许的工具。每条结果使用对应 call_id 回传；不要误用响应条目的 id。多个调用可能同时返回，逐个处理并检查预算。','下面是后续函数工具章节的结构预览，不是本节流式练习的验收代码。模型没有替你执行工具，执行和是否继续仍由你的代码决定。'],code:`// 保留模型返回的所有必要上下文。
input.push(...response.output);
for (const call of response.output) {
  if (call.type !== "function_call") continue;
  // 先校验 call.name 与 JSON.parse(call.arguments)，再调用允许的工具。
  const result = await course.tool(call.name, JSON.parse(call.arguments), call.call_id);
  input.push({ type: "function_call_output", call_id: call.call_id, output: JSON.stringify(result) });
}
const next = await course.model({ input, max_output_tokens: 512 });`},
    {title:'兼容范围与实际验证分开',paragraphs:['本课只开放文本和函数工具。DeepSeek 对 parallel_tool_calls 和 max_tool_calls 的处理与 OpenAI 不同；不能依靠这些参数保证单个函数或限制课时调用次数，平台自己的预算始终生效。','这份课程按 2026-10-21 官方文档核对了普通、流式和函数调用格式。开发验证中的可控传输测试不等于你的 Key 已联网成功，也不表示答案正确。应用配置仍为尚未验证；真实运行收到结果后只标注实际观察到的响应类型。','在输出中确认使用 DeepSeek、正确模型、真实模式与 380 元。然后尝试停止一段输出，并主动切回模拟运行；两次结果应清楚区分，旧结果不会被换标签。']},
    {title:'处理余额与连接问题',paragraphs:['DeepSeek 的 402 表示余额不足，429 表示限流，503 表示服务繁忙；认证失败、模型名错误、超时和响应格式错误分别显示。修复配置或等待后，手动运行一次，不做隐式重试。','Key 只存在当前页面内存和本站的单次请求中，导航保留、刷新清除；请不要输入 Key 到可导出的代码。没有可用 Key 时，完成模拟流式练习即可继续课程。官方参考：DeepSeek Responses API 兼容性说明和错误码文档。']},
  ],
  exercise:{version:'1',checksVersion:'1',starter:deepSeekReference,reference:deepSeekReference,failureCode:deepSeekReference.replace('text += delta','text = delta'),hints:['+= 累积片段；只用 = 会留下最后一段。','部分输出应与成功终态分别判断。失败后可手动切回模拟，旧结果仍显示真实模式。'],declarations:executionDeclarations,simulation:{modelResponses:[{deltas:['合计',' 380',' 元。'],delayMs:60,response:{output_text:'合计 380 元。',output:[],usage:{output_tokens:8}}}]},checks:[{id:'stream-text',label:'模拟检查：累积所有文本片段并返回“合计 380 元。”',expected:'合计 380 元。',events:[{kind:'text-delta',min:3,max:3},{kind:'model-response'}]},{id:'changed-stream',label:'替换模拟片段后仍完整累积',expected:'另一个答案',simulation:{modelResponses:[{deltas:['另一个','答案'],delayMs:1}]}}],modelQuality:{criteria:['确认真实 DeepSeek 运行收到成功终态','合计为 380 元且仅依据输入','停止或失败后的部分文本不被误记为完整答复'],examples:[{answer:'合计 380 元。',assessment:'计算正确；仍需核对本次结果标识为真实调用。'},{answer:'合计 380',assessment:'若运行已停止，只能记录部分输出，不能据此判定完整返回。'}]},budget:{timeMs:15000,outputChars:16000,memoryBytes:16*1024*1024,maxSteps:12,maxRequests:3,maxOutputTokens:2000},sampleOutput:'模拟片段：“合计” → “ 380” → “ 元。”\n最终文本：合计 380 元。'},
};
