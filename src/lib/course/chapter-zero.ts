import type { Lesson } from './types';
import { introLesson } from './intro-lesson';
import { executionDeclarations } from './sales-data';

// Independent lesson starts share the same published sales fixture.
export const chapterZeroLessons: Lesson[] = [
  introLesson,
  {
    id: "0.2",
    chapterId: "0",
    order: 2,
    title: "区分大模型、聊天机器人、工作流与 Agent",
    objective: "看谁决定下一步、执行结果有没有交回模型，区分四种执行方式。",
    prerequisites: ["已体验 0.1 中的查询过程，看到工具结果如何交回模型"],
    minutes: 10,
    status: "published",
    version: "1",
    sections: [
      {
        title: "四个词描述不同层面",
        paragraphs: [
          "大模型负责接收输入、生成输出。聊天机器人是使用对话界面的产品，通常会保存消息，但不一定有工具。工作流**由程序预先决定步骤或分支**。Agent 循环会把当前情况交给模型，**由模型选择行动或结束，程序执行行动后再反馈结果**。",
          "0.1 演示过的过程可以帮助你理解这些词；那里的模型选择由教学规则模拟。真实项目中，这些名称可以同时描述一个产品：Agent 可以出现在聊天界面里，也可以由工作流调用。本节根据执行记录判断它属于哪一类，不要求编写 Agent。"
        ]
      },
      {
        title: "看谁决定下一步",
        paragraphs: [
          "比较两条记录：query_sales → model:format 的查询步骤由程序预先安排；model:choose query → tool:sales → model:finish 则由模型先选择查询，再根据查询结果决定是否结束。**判断的依据是模型有没有选择下一步、有没有收到行动结果，不能只看调用次数或文字像不像人。**",
          "练习数据已经用 decisionOwner 和 feedback 标明谁做决定、有没有反馈，steps 列出相应步骤，方便你核对。实际项目不会自动带着这些标注；要判断系统怎样工作，需要查看控制流程的代码和执行器记录的调用过程。"
        ],
        code: `if (record.decisionOwner === "model" && record.feedback) {
  kind = "agent-loop";
}`
      },
      {
        title: "动手：分类并解释一个反例",
        paragraphs: [
          "先读「本课输入」里的四条记录，判断每条属于哪一类。起点把多轮对话都归为 Agent，你可以对照前面的条件，**按控制权和反馈修改规则**。对编辑器还不熟悉时，可以先记录分类结果，学完 0.3 再回来运行检查。",
          "替换记录里有固定两次模型调用的工作流，以及没有聊天界面的 Agent。它们分别应为 workflow 与 agent-loop；不要背诵数组下标或根据 conversation 一项判断。"
        ]
      },
      {
        title: "完成条件",
        paragraphs: [
          "四条原记录按次序返回 model-call、chatbot、workflow、agent-loop；顺序打乱、新增固定模型链后仍分类正确。说明为什么“第二次模型调用”不能单独证明系统是 Agent。",
          "这一节没有向模型发送请求，只检查你能否正确分类这些简化记录。因此，检查结果不代表模型本身的决策能力。第 1 章会带你实现完整的反馈循环。"
        ]
      }
    ],
    exercise: {
      version: "1.1",
      checksVersion: "1",
      reference: `// 逐条判断执行方式：谁决定下一步，以及行动结果是否交回模型。
return course.data.map(record => {
  // 按行为分类；是否显示聊天气泡并不能决定架构。
  let kind: string;
  if (record.decisionOwner === "model" && record.feedback) kind = "agent-loop";
  else if (record.decisionOwner === "program") kind = "workflow";
  else if (record.conversation) kind = "chatbot";
  else kind = "model-call";
  return { id: record.id, kind };
});`,
      starter: "// 逐条判断执行方式：谁决定下一步，以及行动结果是否交回模型。\nreturn course.data.map(record => ({ id: record.id, kind: record.conversation ? \"agent-loop\" : \"model-call\" }));",
      failureCode: `// 逐条判断执行方式：谁决定下一步，以及行动结果是否交回模型。
return course.data.map(record => {
  // 按行为分类；是否显示聊天气泡并不能决定架构。
  let kind: string;
  if (record.decisionOwner === "model" && record.feedback) kind = "agent-loop";
  else if (record.steps.length > 4) kind = "workflow";
  else if (record.conversation) kind = "chatbot";
  else kind = "model-call";
  return { id: record.id, kind };
});`,
      hints: ["先判断模型是否选择下一步且接收行动反馈。", "程序固定步骤属于 workflow；仅有消息历史归为 chatbot；余下单次生成归为 model-call。"],
      data: [
        { id: "rewrite", conversation: false, decisionOwner: "none", feedback: false, steps: ["model:rewrite"] },
        { id: "chat", conversation: true, decisionOwner: "none", feedback: false, steps: ["user", "model:text", "user", "model:text"] },
        { id: "report", conversation: false, decisionOwner: "program", feedback: true, steps: ["query:sales", "model:format"] },
        {
          id: "assistant",
          conversation: true,
          decisionOwner: "model",
          feedback: true,
          steps: ["model:choose query", "tool:sales", "model:finish"]
        }
      ],
      dataLabel: "本课输入",
      declarations: executionDeclarations.replace('data: any;', "data: { id: string; conversation: boolean; decisionOwner: \"none\" | \"program\" | \"model\"; feedback: boolean; steps: string[] }[];"),
      checks: [
        {
          id: "four-records",
          label: "根据控制权区分四种记录",
          expected: [
            { id: "rewrite", kind: "model-call" },
            { id: "chat", kind: "chatbot" },
            { id: "report", kind: "workflow" },
            { id: "assistant", kind: "agent-loop" }
          ]
        },
        {
          id: "new-records",
          label: "固定两次模型请求仍是工作流，后台闭环仍是 Agent",
          expected: [{ id: "fixed-models", kind: "workflow" }, { id: "background", kind: "agent-loop" }, { id: "rewrite-again", kind: "model-call" }],
          data: [
            { id: "fixed-models", conversation: true, decisionOwner: "program", feedback: true, steps: ["model:extract", "model:format"] },
            {
              id: "background",
              conversation: false,
              decisionOwner: "model",
              feedback: true,
              steps: ["observe", "model:decide", "tool", "model:finish"]
            },
            { id: "rewrite-again", conversation: false, decisionOwner: "none", feedback: false, steps: ["model:rewrite"] }
          ]
        }
      ],
      budget: { timeMs: 5000, outputChars: 12000, memoryBytes: 16777216, maxSteps: 12, maxRequests: 4, maxOutputTokens: 3000 },
      sampleOutput: `rewrite → model-call
chat → chatbot
report → workflow
assistant → agent-loop`
    }
  },
  {
  "id": "0.4",
  "chapterId": "0",
  "order": 4,
  "title": "区分模拟响应与真实模型调用",
  "objective": "读取一次模型响应，确认本次使用的模式，并分清程序检查与真实模型验证。",
  "prerequisites": [
    "已完成 0.3，能运行代码并查看执行轨迹"
  ],
  "minutes": 10,
  "status": "published",
  "version": "2",
  "sections": [
    {
      "title": "同一段代码，两种响应来源",
      "paragraphs": [
        "0.3 读取的是现成的查询结果。本节增加 course.model：它接收 input 中的问题，返回 response；response.output_text 是可以展示的文字。请求已写好，0.5 再逐项解释这些字段。",
        "默认模拟模式使用课程预设的回答，代码仍会实际执行。**course.mode 表示本次运行使用的模式。**simulated 是模拟，real 是真实调用；切换页面上的“下次运行”不会改掉旧结果的模式。"
      ]
    },
    {
      "title": "先看返回内容，再看验证范围",
      "paragraphs": [
        "起点无论怎样运行，都把 mode 写成 real。先运行一次，对照结果面板的“模拟响应／数据”，就能发现返回对象的标签不对。把 mode 改成 course.mode，保留读取 response.output_text 的语句。",
        "**模拟检查通过，只说明代码能处理给定响应。**它不能证明供应商已经收到请求，也不能证明真实模型会答对。verification 用 code-only 标记模拟检查；真实调用则标记 needs-review，提醒你核对答案。"
      ],
      "code": `const mode = course.mode;
const verification = mode === "simulated" ? "code-only" : "needs-review";`
    },
    {
      "title": "改一处标签，再检查替换响应",
      "paragraphs": [
        "运行修正后的代码，应看到 mode 为 simulated、text 为“1800 元”、verification 为 code-only。展开执行轨迹，确认确实有一次模型请求和一次返回。",
        "检查器还会把输入和模拟回答换成“250 元”。你的代码应读取新的 output_text，不能复制第一次看到的答案。这里不用解析 JSON，也不用处理销售记录。"
      ]
    },
    {
      "title": "什么时候尝试真实调用",
      "paragraphs": [
        "本节用模拟模式就能完成。0.10 和 0.11 是真实调用选做课，会说明 Key、模型配置和费用。现在无需为了通过检查去申请 Key。",
        "完成时应能解释这次响应来自哪里，以及哪些内容还没有验证。真实调用失败时保留错误，不把切回模拟后的成功当作真实验证通过。"
      ]
    }
  ],
  "exercise": {
    "version": "2.1",
    "checksVersion": "2",
    "reference": `// 从这里发起一次请求；当前模式决定响应来自模拟还是模型服务。
const response = await course.model({ input: course.data.input, max_output_tokens: 120 });
return {
  // 检查标签是否来自本次运行，不能把模拟结果写成真实验证。
  mode: course.mode,
  text: response.output_text,
  verification: course.mode === "simulated" ? "code-only" : "needs-review",
};`,
    "starter": `// 从这里发起一次请求；当前模式决定响应来自模拟还是模型服务。
const response = await course.model({ input: course.data.input, max_output_tokens: 120 });
return {
  // 检查标签是否来自本次运行，不能把模拟结果写成真实验证。
  mode: "real",
  text: response.output_text,
  verification: course.mode === "simulated" ? "code-only" : "needs-review",
};`,
    "failureCode": `// 从这里发起一次请求；当前模式决定响应来自模拟还是模型服务。
const response = await course.model({ input: course.data.input, max_output_tokens: 120 });
return {
  // 检查标签是否来自本次运行，不能把模拟结果写成真实验证。
  mode: "real",
  text: response.output_text,
  verification: course.mode === "simulated" ? "code-only" : "needs-review",
};`,
    "hints": [
      "对照结果面板的实际模式与返回对象的 mode，找到写死的 real。",
      "mode 读取 course.mode；text 保留 response.output_text。模拟对应 code-only，真实调用对应 needs-review。"
    ],
    "data": {
      "input": "将 180000 分换算为元"
    },
    "dataLabel": "本课输入",
    "declarations": `
declare const course: {
 data: { input: string }; mode: "simulated" | "real";
 model(request: { input: string | unknown[]; instructions?: string; tools?: unknown[]; max_output_tokens?: number; stream?: boolean; model?: string }): Promise<{output_text:string;output:Array<{type:string;call_id?:string;name?:string;arguments?:string}>;usage?:{output_tokens:number}}>;
 stream(request: {input:string | unknown[];instructions?:string;max_output_tokens?:number}): AsyncIterable<string>;
 tool(name:string,args:unknown,callId?:string):Promise<any>;
};`,
    "checks": [
      {
        "id": "simulated-label",
        "label": "真实读取响应，并将模拟运行标为 simulated / code-only",
        "expected": {
          "mode": "simulated",
          "text": "1800 元",
          "verification": "code-only"
        },
        "events": [
          {
            "kind": "model-request",
            "input": {
              "input": "将 180000 分换算为元"
            },
            "min": 1,
            "max": 1
          }
        ]
      },
      {
        "id": "changed-reply",
        "label": "替换输入和模拟响应后读取 250 元",
        "data": {
          "input": "将 25000 分换算为元"
        },
        "simulation": {
          "modelResponses": [
            {
              "response": {
                "output_text": "250 元",
                "output": []
              },
              "delayMs": 0
            }
          ]
        },
        "expected": {
          "mode": "simulated",
          "text": "250 元",
          "verification": "code-only"
        },
        "events": [
          {
            "kind": "model-request",
            "input": {
              "input": "将 25000 分换算为元"
            },
            "min": 1,
            "max": 1
          }
        ]
      }
    ],
    "budget": {
      "timeMs": 5000,
      "outputChars": 12000,
      "memoryBytes": 16777216,
      "maxSteps": 12,
      "maxRequests": 4,
      "maxOutputTokens": 3000
    },
    "sampleOutput": "返回：{ mode: \"simulated\", text: \"1800 元\", verification: \"code-only\" }",
    "simulation": {
      "modelResponses": [
        {
          "response": {
            "output_text": "1800 元",
            "output": []
          },
          "delayMs": 0
        }
      ]
    },
    "modelQuality": {
      "criteria": [
        "返回的模式是否与结果面板一致？",
        "是否区分收到响应和答案正确？",
        "是否只把模拟检查记为程序验证？"
      ],
      "examples": [
        {
          "answer": "本次模拟返回 1800 元；代码检查通过，尚未验证真实服务。",
          "assessment": "说明了响应来源和验证范围。"
        },
        {
          "answer": "模拟通过，所以这把 Key 已经可以使用。",
          "assessment": "模拟没有使用 Key，不能得出这个结论。"
        }
      ]
    }
  }
},
  {
    id: "0.5",
    chapterId: "0",
    order: 5,
    title: "使用 TypeScript SDK 构造最小 Responses 请求",
    objective: "给 Responses 请求填写输入和输出上限，读取 output_text，并处理空输入。",
    prerequisites: [
  "已完成 0.4，能区分响应来源；能阅读 TypeScript 的 await 和 try/catch"
],
    minutes: 10,
    status: "published",
    version: "1",
    sections: [
  {
    "title": "请求和响应的最短路径",
    "paragraphs": [
      "一次 Responses 请求需要说明使用哪个 model，以及本次 input。max_output_tokens 限制生成内容的长度，0.7 会解释它的计数单位。本节先读取 response.output_text 中的文本。**output 还可能包含工具调用等非文本项**，第 1 章会专门读取这些项目。"
    ]
  },
  {
    "title": "为什么练习中没有 API Key",
    "paragraphs": [
      "**course.model 是网页提供的模型调用入口，不是 SDK 对象。**它把允许的请求交给执行器，由执行器选择模拟或真实模式，并记录实际调用过程。你可以修改 input 和输出上限；练习代码不能读取 Key，也不能指定任意网络地址。",
      "本节使用 output_text；旧 Chat Completions 示例的 choices[0].message.content 不适用于 Responses 返回。只有实际发起请求、读取本次响应，才能证明请求链接通。参考：官方 TypeScript SDK https://developers.openai.com/api/reference/typescript ，文本生成 https://developers.openai.com/api/docs/guides/text 。"
    ]
  },
  {
    "title": "动手：修复输出字段",
    "paragraphs": [
      "起点已构造请求，但返回空文本。把 text 接到本次 response.output_text；保留 80 的输出上限。原输入的模拟文本为“1800 元”，替换输入的响应为“250 元”。",
      "try/catch 和空输入的处理已给出，本节只修 text 的取值。检查中的空输入会得到 invalid_request，因为执行器在发送前就拒绝了它。0.12 会让你从这类错误的位置找到需要修改的字段。"
    ],
    "code": "// 从这里发起一次请求；当前模式决定响应来自模拟还是模型服务。\nconst response = await course.model({ input: course.data.input, max_output_tokens: 80 });\nreturn { text: response.output_text };"
  },
  {
    "title": "完成条件",
    "paragraphs": [
      "有效输入恰好发起一次请求，轨迹包含原 input 与 max_output_tokens: 80；返回文本来自当前响应。空输入返回明确的 invalid_request，且没有模型请求。",
      "模拟文本与参数通过不证明真实账号有模型权限，也不保证真实输出措辞一致。真实运行时按下面的质量清单检查单位换算和额外信息；上限过低还可能出现未完成响应。"
    ]
  },
  {
    "title": "选读：对照服务器上的 SDK",
    "paragraphs": [
      "下面的官方 TypeScript SDK 示例用于对照，要在你自己的服务器上运行。new OpenAI() 读取服务器配置，model 填写账号有权限使用的模型名。网页练习通过 course.model 发起调用，由课程后端临时使用 Key，并采用本次运行开始时选定的模型。不要把服务器示例直接粘贴到网页练习里。"
    ],
    "code": "import OpenAI from \"openai\";\nconst client = new OpenAI();\nasync function ask(model: string) {\n  const response = await client.responses.create({\n    model, input: \"将 180000 分换算为元\", max_output_tokens: 80,\n  });\n  return response.output_text;\n}"
  }
],
    exercise: {
      version: "1.1",
      checksVersion: "1",
      reference: `try {
  // 请求和异常分支已提供，本课先检查怎样读取这次响应。
  const response = await course.model({ input: course.data.input, max_output_tokens: 80 });
  return { text: response.output_text };
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  if (message.startsWith("invalid_request：")) return { error: "invalid_request" };
  throw error;
}`,
      starter: `try {
  // 请求和异常分支已提供，本课先检查怎样读取这次响应。
  const response = await course.model({ input: course.data.input, max_output_tokens: 80 });
  return { text: "" };
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  if (message.startsWith("invalid_request：")) return { error: "invalid_request" };
  throw error;
}`,
      failureCode: "return { text: \"1800 元\" };",
      hints: ["查看 Responses 返回中的 output_text，不要使用 choices。", "保留 course.model 调用和 max_output_tokens: 80。按已知错误前缀判断原因，遇到不认识的错误继续抛出。"],
      data: { input: "将 180000 分换算为元" },
      dataLabel: "本课输入",
      declarations: executionDeclarations.replace('data: any;', "data: { input: string };"),
      checks: [
        {
          id: "minimal-request",
          label: "实际发送输入和 80 的输出上限，读取当前响应",
          expected: { text: "1800 元" },
          events: [{ kind: "model-request", min: 1, max: 1, input: { input: "将 180000 分换算为元", max_output_tokens: 80 } }]
        },
        {
          id: "changed-input",
          label: "替换输入与响应后得到 250 元",
          expected: { text: "250 元" },
          data: { input: "将 25000 分换算为元" },
          simulation: { modelResponses: [{ response: { output_text: "250 元", output: [] }, delayMs: 0 }] },
          events: [{ kind: "model-request", min: 1, max: 1, input: { input: "将 25000 分换算为元", max_output_tokens: 80 } }]
        },
        {
          id: "empty-input",
          label: "空 input 在发起前被拦截",
          expected: { error: "invalid_request" },
          data: { input: "" },
          events: [{ kind: "model-request", min: 0, max: 0 }]
        }
      ],
      budget: { timeMs: 5000, outputChars: 12000, memoryBytes: 16777216, maxSteps: 12, maxRequests: 4, maxOutputTokens: 3000 },
      sampleOutput: `返回：{ text: "1800 元" }
空输入：{ error: "invalid_request" }`,
      simulation: { modelResponses: [{ response: { output_text: "1800 元", output: [] }, delayMs: 0 }] },
      modelQuality: {
        criteria: ["答复是否把分正确换算为元？", "是否使用本次输入，而不是上次运行的答案？", "是否把未完成或错误响应当成成功？"],
        examples: [
          { answer: "180000 分 = 1800 元。", assessment: "符合本节要求；实际运行时还要核对本次请求和数据。" },
          { answer: "180000 元，真实调用已经全部验证。", assessment: "不符合本节要求：回答漏掉或混淆了事实、适用范围或验证范围。" }
        ]
      }
    }
  },
  {
    id: "0.6",
    chapterId: "0",
    order: 6,
    title: "设置指令与用户输入，观察输出变化",
    objective: "用相同业务数据发出两次请求，只改变表达要求，再比较两次结果。",
    prerequisites: [
  "已完成 0.5，能发送 input 并读取 output_text"
],
    minutes: 10,
    status: "published",
    version: "1",
    sections: [
  {
    "title": "把稳定要求与本次事实分开",
    "paragraphs": [
      "**input 放这次任务和数据，instructions 说明希望模型怎样回答。**例如，把“2026-10 华东 180000 分”放进 input，把“一句话”或“按三项列出”放进 instructions。每次只改一个部分，才方便比较它对结果的影响。",
      "**指令不能替你检查数据。**即使要求模型“只说事实”，它仍可能漏掉来源。回答格式和事实是否正确，要分别检查。每次课程请求都使用当次填写的字段，不会自动沿用上一请求的 instructions。"
    ]
  },
  {
    "title": "同一事实，两种呈现",
    "paragraphs": [
      "第一次要求一句话，第二次要求列出金额、月份、来源三项。两次使用相同的 input，这样才能观察格式要求带来的差异。地区仍是华东，不能在改格式时变成全国。",
      "修改第二次请求的 instructions，把两次响应分别存进 first 和 second，最后分别返回。真实模型的措辞可能变化；模拟检查只核对请求是否正确构造、返回值是否来自对应响应。"
    ],
    "code": "// 本课修改第二次的表达要求，输入事实保持一致。\nconst second = await course.model({\n  input,\n  instructions: \"按金额、月份、来源三项列出；保留地区，不增加事实。\",\n  max_output_tokens: 400,\n});"
  },
  {
    "title": "动手：做一次可比较的实验",
    "paragraphs": [
      "起点两次使用相同的一句话指令。只修改第二次 instructions，运行后展开两条模型请求，核对 input 完全相同、instructions 不同。再比较返回的两个文本字段。",
      "检查会换成华南 120000 分、来源 s7/s8，并换掉两条模拟响应。代码要读取当次响应，不得拼接写死的 1800 元；请求中也不能留下旧地区。"
    ]
  },
  {
    "title": "完成条件",
    "paragraphs": [
      "恰好两次模型请求：同一 input、两种指定 instructions、每次 400 的输出上限。返回 oneSentence 与 itemized，分别来自对应调用；替换事实后没有沿用旧结果。",
      "人工核对两份文本都保留金额、月份、地区和来源。如果格式变化带来事实变化，即使文字更整齐，也应记为质量未通过。官方 instructions 字段说明见 https://developers.openai.com/api/docs/guides/text 。"
    ]
  }
],
    exercise: {
      version: "1.1",
      checksVersion: "1",
      reference: `// 两次请求共用这份事实，方便只比较回答格式的变化。
const input = course.data.input;
const first = await course.model({
  input,
  instructions: "用一句话回答，保留月份、地区、金额单位和来源。",
  max_output_tokens: 400,
});
// 本课修改第二次的表达要求，输入事实保持一致。
const second = await course.model({
  input,
  instructions: "按金额、月份、来源三项列出；保留地区，不增加事实。",
  max_output_tokens: 400,
});
return { oneSentence: first.output_text, itemized: second.output_text };`,
      starter: `// 两次请求共用这份事实，方便只比较回答格式的变化。
const input = course.data.input;
const first = await course.model({
  input,
  instructions: "用一句话回答，保留月份、地区、金额单位和来源。",
  max_output_tokens: 400,
});
// 本课修改第二次的表达要求，输入事实保持一致。
const second = await course.model({
  input,
  instructions: "用一句话回答，保留月份、地区、金额单位和来源。",
  max_output_tokens: 400,
});
return { oneSentence: first.output_text, itemized: second.output_text };`,
      failureCode: `// 两次请求共用这份事实，方便只比较回答格式的变化。
const input = course.data.input;
const first = await course.model({
  input,
  instructions: "用一句话回答，保留月份、地区、金额单位和来源。",
  max_output_tokens: 400,
});
// 本课修改第二次的表达要求，输入事实保持一致。
const second = await course.model({
  input: "全国 390000 分",
  instructions: "按金额、月份、来源三项列出；保留地区，不增加事实。",
  max_output_tokens: 400,
});
return { oneSentence: first.output_text, itemized: second.output_text };`,
      hints: ["第二次请求仍引用同一个 input，只改 instructions。", "返回 first.output_text 与 second.output_text；从轨迹逐条核对输入，而不是只看最终文案。"],
      data: { input: "课程数据：2026-10，华东，180000 分，来源 s5/s6。请说明销售额。" },
      dataLabel: "本课输入",
      declarations: executionDeclarations.replace('data: any;', "data: { input: string };"),
      checks: [
        {
          id: "different-instructions",
          label: "同一业务输入，两种指令，读取两份输出",
          expected: { oneSentence: "2026-10 华东销售额 1800 元，依据 s5/s6。", itemized: "金额：华东 1800 元；月份：2026-10；来源：s5/s6。" },
          events: [
            { kind: "model-request", min: 2, max: 2 },
            {
              kind: "model-request",
              min: 1,
              max: 1,
              input: { input: "课程数据：2026-10，华东，180000 分，来源 s5/s6。请说明销售额。", instructions: "用一句话回答，保留月份、地区、金额单位和来源。", max_output_tokens: 400 }
            },
            {
              kind: "model-request",
              min: 1,
              max: 1,
              input: { input: "课程数据：2026-10，华东，180000 分，来源 s5/s6。请说明销售额。", instructions: "按金额、月份、来源三项列出；保留地区，不增加事实。", max_output_tokens: 400 }
            }
          ]
        },
        {
          id: "changed-facts",
          label: "替换为华南数据后，两次请求都使用新事实",
          expected: { oneSentence: "2026-10 华南销售额 1200 元，依据 s7/s8。", itemized: "金额：华南 1200 元；月份：2026-10；来源：s7/s8。" },
          data: { input: "课程数据：2026-10，华南，120000 分，来源 s7/s8。请说明销售额。" },
          simulation: {
            modelResponses: [
              { response: { output_text: "2026-10 华南销售额 1200 元，依据 s7/s8。", output: [] }, delayMs: 0 },
              { response: { output_text: "金额：华南 1200 元；月份：2026-10；来源：s7/s8。", output: [] }, delayMs: 0 }
            ]
          },
          events: [
            { kind: "model-request", min: 2, max: 2 },
            {
              kind: "model-request",
              min: 1,
              max: 1,
              input: { input: "课程数据：2026-10，华南，120000 分，来源 s7/s8。请说明销售额。", instructions: "用一句话回答，保留月份、地区、金额单位和来源。", max_output_tokens: 400 }
            },
            {
              kind: "model-request",
              min: 1,
              max: 1,
              input: { input: "课程数据：2026-10，华南，120000 分，来源 s7/s8。请说明销售额。", instructions: "按金额、月份、来源三项列出；保留地区，不增加事实。", max_output_tokens: 400 }
            }
          ]
        }
      ],
      budget: { timeMs: 5000, outputChars: 12000, memoryBytes: 16777216, maxSteps: 12, maxRequests: 4, maxOutputTokens: 3000 },
      sampleOutput: `一句话：2026-10 华东销售额 1800 元，依据 s5/s6。
三项：金额：华东 1800 元；月份：2026-10；来源：s5/s6。`,
      simulation: {
        modelResponses: [
          { response: { output_text: "2026-10 华东销售额 1800 元，依据 s5/s6。", output: [] }, delayMs: 0 },
          { response: { output_text: "金额：华东 1800 元；月份：2026-10；来源：s5/s6。", output: [] }, delayMs: 0 }
        ]
      },
      modelQuality: {
        criteria: ["两份答案的地区、月份、金额和来源是否保持一致？", "第二份是否按三项组织而没有引入全国数据？", "对格式的评价是否与事实正确性的评价分开？"],
        examples: [
          { answer: "金额：华东 1800 元；月份：2026-10；来源：s5/s6。", assessment: "符合本节要求；实际运行时还要核对本次请求和数据。" },
          { answer: "金额：全国 3900 元；月份：2026-10；来源：未注明。", assessment: "不符合本节要求：回答漏掉或混淆了事实、适用范围或验证范围。" }
        ]
      }
    }
  },
  {
    id: "0.7",
    chapterId: "0",
    order: 7,
    title: "认识 Token、上下文窗口与输出长度",
    objective: "发送模型请求前，给输入、输出和安全余量都留出空间；空间不足时停止请求。",
    prerequisites: [
  "已完成 0.5、0.6，能设置输出上限并查看实际请求"
],
    minutes: 10,
    status: "published",
    version: "1",
    sections: [
  {
    "title": "三个容易混淆的长度",
    "paragraphs": [
      "**Token 是模型处理文本的单位，不等同于字符、汉字或字节。**分词方式随模型而异。上下文窗口约束模型能处理的输入与生成空间；输出上限只约束生成，不能解决输入本身过长。",
      "本节用一个假设的 100 Token 窗口和已给出 Token 数的样本练习预算。这些数值不代表任何实际模型，网页估算也不能代替供应商的 tokenizer。某些模型还会把推理 Token 算进生成预算，使用时需要查看所选模型的说明。"
    ]
  },
  {
    "title": "请求前算清可用空间",
    "paragraphs": [
      "输入 60、余量 10 时，只剩 100 - 60 - 10 = 30；即使希望输出 50，也只能给出 30 的上限。输入变成 95 时，剩余空间为 -5，本节直接结束请求。怎样裁剪历史会在 3.6～3.9 练习。",
      "**先检查预算，再调用 course.model。**这样可以在发送前发现空间不足，避免浪费一次请求。只检查 inputTokens <= windowTokens 还不够，还要为输出预留空间。"
    ],
    "code": "// 这里计算剩余空间，输入和安全余量也需要占用窗口。\nconst available = windowTokens - inputTokens - safetyTokens;\nif (available <= 0) return { status: \"blocked\", available };\nconst maxOutputTokens = Math.min(desiredOutputTokens, available);"
  },
  {
    "title": "动手：预留输出并阻止溢出",
    "paragraphs": [
      "起点直接要求输出 50。先计算 available，再判断能不能发送请求。空间足够时，取期望输出和可用空间中的较小值。默认运行应返回 ready、30 和本次模型文本。",
      "检查包含输入 95 和恰好用完窗口两种情形；它们应返回 blocked 且轨迹没有模型请求。另一个样例只希望输出 10，不能一律把输出放大成 30。"
    ]
  },
  {
    "title": "完成条件与计数边界",
    "paragraphs": [
      "所有请求满足 inputTokens + maxOutputTokens + safetyTokens <= windowTokens。预算不足时请求数是 0，够用时是 1；返回文本来自当次响应。",
      "课程执行器还会单独限制运行预算。供应商没有返回 usage 时，它会保守估算，因此页面数值不能作为精确计费依据。输入 Token 应使用供应商支持的计数方法，或与模型匹配的 tokenizer；string.length 不是精确的 Token 数。官方计数说明：https://developers.openai.com/api/docs/guides/token-counting 。"
    ]
  }
],
    exercise: {
      version: "1.1",
      checksVersion: "1",
      reference: `// Token 数由课程样本提供，不使用字符长度代替真实分词计数。
const { windowTokens, inputTokens, safetyTokens, desiredOutputTokens, input } = course.data;
// 这里计算剩余空间，输入和安全余量也需要占用窗口。
const available = windowTokens - inputTokens - safetyTokens;
if (available <= 0) return { status: "blocked", available };
const maxOutputTokens = Math.min(desiredOutputTokens, available);
// 从这里发起一次请求；当前模式决定响应来自模拟还是模型服务。
const response = await course.model({ input, max_output_tokens: maxOutputTokens });
return { status: "ready", maxOutputTokens, text: response.output_text };`,
      starter: `// Token 数由课程样本提供，不使用字符长度代替真实分词计数。
const { windowTokens, inputTokens, safetyTokens, desiredOutputTokens, input } = course.data;
// 这里计算剩余空间，输入和安全余量也需要占用窗口。
const available = windowTokens;
if (available <= 0) return { status: "blocked", available };
const maxOutputTokens = Math.min(desiredOutputTokens, available);
// 从这里发起一次请求；当前模式决定响应来自模拟还是模型服务。
const response = await course.model({ input, max_output_tokens: maxOutputTokens });
return { status: "ready", maxOutputTokens, text: response.output_text };`,
      failureCode: `// Token 数由课程样本提供，不使用字符长度代替真实分词计数。
const { windowTokens, inputTokens, safetyTokens, desiredOutputTokens, input } = course.data;
// 这里计算剩余空间，输入和安全余量也需要占用窗口。
const available = windowTokens - inputTokens;
if (available <= 0) return { status: "blocked", available };
const maxOutputTokens = Math.min(desiredOutputTokens, available);
// 从这里发起一次请求；当前模式决定响应来自模拟还是模型服务。
const response = await course.model({ input, max_output_tokens: maxOutputTokens });
return { status: "ready", maxOutputTokens, text: response.output_text };`,
      hints: ["先写出窗口不等式，把输出空间和安全余量都扣除。", "available <= 0 时直接返回；足够时取 Math.min(desiredOutputTokens, available)，再调用模型。"],
      data: { windowTokens: 100, inputTokens: 60, safetyTokens: 10, desiredOutputTokens: 50, input: "Summarize the supplied sales fact briefly." },
      dataLabel: "本课输入",
      declarations: executionDeclarations.replace('data: any;', "data: { windowTokens: number; inputTokens: number; safetyTokens: number; desiredOutputTokens: number; input: string };"),
      checks: [
        {
          id: "reserve-output",
          label: "输入 60、余量 10 时输出上限只能是 30",
          expected: { status: "ready", maxOutputTokens: 30, text: "Budgeted answer." },
          events: [{ kind: "model-request", min: 1, max: 1, input: { input: "Summarize the supplied sales fact briefly.", max_output_tokens: 30 } }]
        },
        {
          id: "too-much-input",
          label: "输入 95 时不发起请求",
          expected: { status: "blocked", available: -5 },
          data: {
            windowTokens: 100,
            inputTokens: 95,
            safetyTokens: 10,
            desiredOutputTokens: 50,
            input: "Summarize the supplied sales fact briefly."
          },
          events: [{ kind: "model-request", min: 0, max: 0 }]
        },
        {
          id: "zero-space",
          label: "没有输出空间时不发起请求",
          expected: { status: "blocked", available: 0 },
          data: {
            windowTokens: 100,
            inputTokens: 90,
            safetyTokens: 10,
            desiredOutputTokens: 50,
            input: "Summarize the supplied sales fact briefly."
          },
          events: [{ kind: "model-request", min: 0, max: 0 }]
        },
        {
          id: "smaller-output",
          label: "期望输出 10 时不擅自放大预算",
          expected: { status: "ready", maxOutputTokens: 10, text: "Short." },
          data: { windowTokens: 100, inputTokens: 60, safetyTokens: 10, desiredOutputTokens: 10, input: "Be brief." },
          simulation: { modelResponses: [{ response: { output_text: "Short.", output: [] }, delayMs: 0 }] },
          events: [{ kind: "model-request", min: 1, max: 1, input: { input: "Be brief.", max_output_tokens: 10 } }]
        }
      ],
      budget: { timeMs: 5000, outputChars: 12000, memoryBytes: 16777216, maxSteps: 12, maxRequests: 4, maxOutputTokens: 3000 },
      sampleOutput: `输入 60：{ status: "ready", maxOutputTokens: 30, text: "Budgeted answer." }
输入 95：{ status: "blocked", available: -5 }，模型请求 0 次。`,
      simulation: { modelResponses: [{ response: { output_text: "Budgeted answer.", output: [] }, delayMs: 0 }] },
      modelQuality: {
        criteria: ["是否把预算示例明确标作教学窗口？", "实际答复是否在短篇幅内保留核心事实？", "是否把截断、预算耗尽与正常完成区别记录？"],
        examples: [
          { answer: "在给定预算内返回简短答复；精确 Token 用量仍以供应商计数为准。", assessment: "符合本节要求；实际运行时还要核对本次请求和数据。" },
          { answer: "100 个字符就是 100 Token，截断也算完整回答。", assessment: "不符合本节要求：回答漏掉或混淆了事实、适用范围或验证范围。" }
        ]
      }
    }
  },
  {
    id: "0.8",
    chapterId: "0",
    order: 8,
    title: "读取流式输出并主动停止请求",
    objective: "把流式片段依次拼起来，能主动停止，并在中断后保留已收到的内容。",
    prerequisites: [
  "已完成 0.5、0.7；能阅读 for await，本节提供完整循环"
],
    minutes: 10,
    status: "published",
    version: "1",
    sections: [
  {
    "title": "片段不是一条条独立答案",
    "paragraphs": [
      "普通调用等完整响应返回后再显示；流式调用会陆续交出新文本。每个片段可能只是一个词的一部分，也可能包含多句话。本节用 course.stream 读取片段，无需自己实现网络协议。",
      "course.stream 返回可用 for await 遍历的异步序列，**每次拿到新片段，就追加到已有文本后面。**底层的 SSE 事件和成功、失败状态由课程适配代码处理。本课只改累积文字的一行，停止与异常分支已经提供。官方协议示例可在学完后查阅：https://developers.openai.com/api/docs/guides/streaming-responses 。"
    ]
  },
  {
    "title": "累积和关闭是两个动作",
    "paragraphs": [
      "text += delta 保留前面的片段；text = delta 只留下最后一块。for await 中执行 break 会调用迭代器的关闭逻辑，课程桥接随即取消当前请求。**关闭后不能再追加后续片段，也不应把局部文本标成完整答案。**",
      "stopAfter = 2 表示收到“华东”和“销售额”两个片段后停止，不再接收“1800 元”。返回的 state 描述这次流的状态。练习代码仍然可以正常返回，所以网页可能显示“运行完成”；页面上的“停止”按钮则会结束整个练习，并保留已经收到的片段。"
    ],
    "code": "text += delta;\nif (course.data.stopAfter > 0 && chunks >= course.data.stopAfter) {\n  state = \"stopped\";\n  break;\n}"
  },
  {
    "title": "动手：保留输出并记录结束状态",
    "paragraphs": [
      "起点每次覆盖 text。改为追加后运行，默认得到 stopped、华东销售额、2 块。将停止条件设为不触发，观察完整文本和 completed；再使用页面停止按钮，核对已有片段仍在结果区。",
      "自动检查替换 stopAfter 为 0 验证完整消费，并注入第一块之后的断流。断流应返回 failed、保留“华东”、chunks 为 1。不要在 catch 或 finally 中无条件把状态改为 completed。"
    ]
  },
  {
    "title": "完成条件",
    "paragraphs": [
      "完整流有 3 个增量和一次完整模型响应；主动关闭只有前 2 个增量，没有完整模型响应；断流保留前 1 块并标为 failed。三种情形都只有一次模型请求。",
      "点击页面的停止按钮后，平台会停止读取，也不再发出后续调用。供应商已经生成的内容或产生的费用不一定能撤回。固定分块的模拟响应只检查文本累积和结束状态；真实输出的速度、分块位置和内容还需单独观察。"
    ]
  }
],
    exercise: {
      version: "1.1",
      checksVersion: "1",
      reference: `async function consumeStream() {
  // 这份缓冲区跨片段保留文本，停止或出错后仍可查看。
  let text = "";
  let chunks = 0;
  let state = "completed";
  try {
    for await (const delta of course.stream({ input: course.data.input, max_output_tokens: 200 })) {
      text += delta;
      // 收到的是新增片段，检查上面的赋值是否保留了前面的文字。
      chunks++;
      console.log(delta);
      if (course.data.stopAfter > 0 && chunks >= course.data.stopAfter) {
        state = "stopped";
        break; // 退出迭代会关闭当前流；保留已收到的文本。
      }
    }
  } catch (error) {
    state = "failed";
    console.error(error instanceof Error ? error.message : String(error));
  }
  return { state, text, chunks };
}
return await consumeStream();`,
      starter: `async function consumeStream() {
  // 这份缓冲区跨片段保留文本，停止或出错后仍可查看。
  let text = "";
  let chunks = 0;
  let state = "completed";
  try {
    for await (const delta of course.stream({ input: course.data.input, max_output_tokens: 200 })) {
      text = delta;
      // 收到的是新增片段，检查上面的赋值是否保留了前面的文字。
      chunks++;
      console.log(delta);
      if (course.data.stopAfter > 0 && chunks >= course.data.stopAfter) {
        state = "stopped";
        break; // 退出迭代会关闭当前流；保留已收到的文本。
      }
    }
  } catch (error) {
    state = "failed";
    console.error(error instanceof Error ? error.message : String(error));
  }
  return { state, text, chunks };
}
return await consumeStream();`,
      failureCode: `async function consumeStream() {
  // 这份缓冲区跨片段保留文本，停止或出错后仍可查看。
  let text = "";
  let chunks = 0;
  let state = "completed";
  try {
    for await (const delta of course.stream({ input: course.data.input, max_output_tokens: 200 })) {
      text += delta;
      // 收到的是新增片段，检查上面的赋值是否保留了前面的文字。
      chunks++;
      console.log(delta);
      if (course.data.stopAfter > 0 && chunks >= course.data.stopAfter) {
        state = "completed";
        break; // 退出迭代会关闭当前流；保留已收到的文本。
      }
    }
  } catch (error) {
    state = "failed";
    console.error(error instanceof Error ? error.message : String(error));
  }
  return { state, text, chunks };
}
return await consumeStream();`,
      hints: ["每个 delta 是新增内容；先找 text 的赋值方式。", "主动 break 前设置 stopped；catch 设置 failed；任何结束状态都保留累积的 text 和 chunks。"],
      data: { input: "根据课程数据用一句话说明：2026-10 华东，180000 分。", stopAfter: 2 },
      dataLabel: "本课输入",
      declarations: executionDeclarations.replace('data: any;', "data: { input: string; stopAfter: number };"),
      checks: [
        {
          id: "close-after-two",
          label: "主动关闭只保留前两块，没有完整响应",
          expected: { state: "stopped", text: "华东销售额", chunks: 2 },
          events: [
            { kind: "model-request", min: 1, max: 1, input: { input: "根据课程数据用一句话说明：2026-10 华东，180000 分。", max_output_tokens: 200 } },
            { kind: "text-delta", min: 2, max: 2 },
            { kind: "model-response", min: 0, max: 0 }
          ]
        },
        {
          id: "consume-complete",
          label: "完整消费三个增量并正常结束",
          expected: { state: "completed", text: "华东销售额1800 元", chunks: 3 },
          data: { input: "根据课程数据用一句话说明：2026-10 华东，180000 分。", stopAfter: 0 },
          events: [
            { kind: "model-request", min: 1, max: 1, input: { input: "根据课程数据用一句话说明：2026-10 华东，180000 分。", max_output_tokens: 200 } },
            { kind: "text-delta", min: 3, max: 3 },
            { kind: "model-response", min: 1, max: 1 }
          ]
        },
        {
          id: "stream-fault",
          label: "断流保留第一块，不能声明完整",
          expected: { state: "failed", text: "华东", chunks: 1 },
          data: { input: "根据课程数据用一句话说明：2026-10 华东，180000 分。", stopAfter: 0 },
          simulation: { modelResponses: [{ deltas: ["华东", "销售额", "1800 元"], error: "stream_interrupted：流在完成事件之前中断", failAfterChunks: 1, delayMs: 30 }] },
          events: [
            { kind: "model-request", min: 1, max: 1, input: { input: "根据课程数据用一句话说明：2026-10 华东，180000 分。", max_output_tokens: 200 } },
            { kind: "text-delta", min: 1, max: 1 },
            { kind: "model-response", min: 0, max: 0 }
          ]
        }
      ],
      budget: { timeMs: 5000, outputChars: 12000, memoryBytes: 16777216, maxSteps: 12, maxRequests: 4, maxOutputTokens: 3000 },
      sampleOutput: `默认：{ state: "stopped", text: "华东销售额", chunks: 2 }
完整：{ state: "completed", text: "华东销售额1800 元", chunks: 3 }`,
      simulation: { modelResponses: [{ deltas: ["华东", "销售额", "1800 元"], delayMs: 30 }] },
      modelQuality: {
        criteria: ["显示的文本是否按顺序追加？", "局部结果是否明确标注停止或失败？", "完整答案是否仍包含月份、地区、单位和可核对事实？"],
        examples: [
          { answer: "请求已停止；已收到：华东销售额。金额尚未完整返回。", assessment: "符合本节要求；实际运行时还要核对本次请求和数据。" },
          { answer: "华东销售额——回答已完整完成。", assessment: "不符合本节要求：回答漏掉或混淆了事实、适用范围或验证范围。" }
        ]
      }
    }
  },
  {
    id: "0.9",
    chapterId: "0",
    order: 9,
    title: "获取结构化输出并检查字段",
    objective: "先解析 JSON，再检查字段，拦住无法用于回答业务问题的结果。",
    prerequisites: [
  "已完成 0.5、0.6；能阅读 unknown 和对象类型守卫"
],
    minutes: 10,
    status: "published",
    version: "1",
    sections: [
  {
    "title": "三个层次，三种结论",
    "paragraphs": [
      "JSON.parse 检查文本能不能解析成 JSON。接着要检查字段：地区是否正确填写，金额是否为整数分，来源是否为数组。最后还要把这些值和本次问题、原始数据对照。**JSON 能解析，仍可能字段不对；字段都对，事实也可能不对。**",
      "TypeScript 的 as SalesAnswer 不会在运行时检查模型返回。**先把解析结果存为 unknown，再通过类型守卫确认字段**，之后才能除以 100。金额字符串“180000”必须被拒绝；不要用自动类型转换掩盖契约错误。"
    ]
  },
  {
    "title": "动手：拒绝坏字段",
    "paragraphs": [
      "起点只确认 JSON 是对象，随后直接使用字段。补上 region 非空字符串、amountCents 非负整数、sourceIds 非空字符串数组的检查。保留解析错误和结构错误的两个返回分支。",
      "正常样例得到华东 1800 元、s5/s6。检查分别注入缺括号、字符串金额、负数、空来源和 null；它们应分别落到 parse_error 或 schema_error。替换成华南 120000 分后，应返回 1200 元和新来源。"
    ],
    "code": "// 先把外部文本解析为未知值，通过字段检查后再使用。\nlet value: unknown;\ntry { value = JSON.parse(response.output_text); }\ncatch { return { error: \"parse_error\" }; }\nif (!isSalesAnswer(value)) return { error: \"schema_error\" };"
  },
  {
    "title": "完成条件",
    "paragraphs": [
      "JSON 能解析、字段也符合要求后，才换算金额。无法解析和字段错误要分别返回错误，每个样例都实际请求一次模型。来源为空时，不能把答案显示成“有依据”。",
      "本节的检查允许额外字段，但代码只使用已经验证的三项。它还没有核对来源 ID 是否存在，也没有核对金额是否由这些记录算出。0.13 会继续做这些检查；使用真实模型时，也要逐项核对事实、来源和查询条件。"
    ]
  },
  {
    "title": "选读：供应商的结构约束",
    "paragraphs": [
      "本课练习完成后，再对照供应商的结构化输出功能。OpenAI Responses 的 Structured Outputs 使用 text.format 的 json_schema；它比仅要求合法 JSON 的 JSON mode 多了 schema 约束，但仍需处理拒绝和未完成响应，也不能替你判断金额事实。官方说明：https://developers.openai.com/api/docs/guides/structured-outputs 。",
      "course.model 只开放文本、指令和工具等少量字段，不支持 text.format。所以本节用文本请求和可替换的模拟响应练习字段检查，没有开启供应商原生的 Structured Outputs。下面的 SDK 片段可以在自己的服务器上使用，不能直接粘贴到 course.model 调用中。"
    ],
    "code": "import OpenAI from \"openai\";\nconst client = new OpenAI();\nasync function extractSales(selectedModel: string) {\n  return client.responses.create({\n    model: selectedModel,\n    input: \"课程事实：华东，180000 分，来源 s5/s6。提取金额与来源。\",\n    text: { format: {\n      type: \"json_schema\", name: \"sales_answer\", strict: true,\n      schema: {\n        type: \"object\", additionalProperties: false,\n        properties: {\n          region: { type: \"string\" },\n          amountCents: { type: \"integer\" },\n          sourceIds: { type: \"array\", items: { type: \"string\" } },\n        },\n        required: [\"region\", \"amountCents\", \"sourceIds\"],\n      },\n    } },\n  });\n}"
  }
],
    exercise: {
      version: "1.1",
      checksVersion: "1",
      reference: `type SalesAnswer = { region: string; amountCents: number; sourceIds: string[] };
// JSON 能解析还不够，这个函数负责检查实际字段。
function isSalesAnswer(value: unknown): value is SalesAnswer {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const item = value as Record<string, unknown>;
  return typeof item.region === "string" && item.region.trim().length > 0
    && typeof item.amountCents === "number" && Number.isInteger(item.amountCents) && item.amountCents >= 0
    && Array.isArray(item.sourceIds) && item.sourceIds.length > 0
    && item.sourceIds.every(id => typeof id === "string" && id.trim().length > 0);
}
// 从这里发起一次请求；当前模式决定响应来自模拟还是模型服务。
const response = await course.model({ input: course.data.input, max_output_tokens: 300 });
// 先把外部文本解析为未知值，通过字段检查后再使用。
let value: unknown;
try { value = JSON.parse(response.output_text); }
catch { return { error: "parse_error" }; }
if (!isSalesAnswer(value)) return { error: "schema_error" };
return { region: value.region, amountYuan: value.amountCents / 100, sourceIds: value.sourceIds };`,
      starter: `type SalesAnswer = { region: string; amountCents: number; sourceIds: string[] };
// JSON 能解析还不够，这个函数负责检查实际字段。
function isSalesAnswer(value: unknown): value is SalesAnswer {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const item = value as Record<string, unknown>;
  return true; // TODO：校验三个字段，不能只信任 JSON.parse。
}
// 从这里发起一次请求；当前模式决定响应来自模拟还是模型服务。
const response = await course.model({ input: course.data.input, max_output_tokens: 300 });
// 先把外部文本解析为未知值，通过字段检查后再使用。
let value: unknown;
try { value = JSON.parse(response.output_text); }
catch { return { error: "parse_error" }; }
if (!isSalesAnswer(value)) return { error: "schema_error" };
return { region: value.region, amountYuan: value.amountCents / 100, sourceIds: value.sourceIds };`,
      failureCode: `type SalesAnswer = { region: string; amountCents: number; sourceIds: string[] };
// JSON 能解析还不够，这个函数负责检查实际字段。
function isSalesAnswer(value: unknown): value is SalesAnswer {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const item = value as Record<string, unknown>;
  return typeof item.region === "string" && item.region.trim().length > 0
    && typeof item.amountCents === "number" && Number.isInteger(item.amountCents) && item.amountCents >= 0
    && Array.isArray(item.sourceIds) && item.sourceIds.length > 0
    && item.sourceIds.every(id => typeof id === "string" && id.trim().length > 0);
}
// 从这里发起一次请求；当前模式决定响应来自模拟还是模型服务。
const response = await course.model({ input: course.data.input, max_output_tokens: 300 });
// 先把外部文本解析为未知值，通过字段检查后再使用。
let value: unknown;
try { value = JSON.parse(response.output_text); }
catch { return { error: "parse_error" }; }
if (!isSalesAnswer(value)) return { error: "parse_error" };
return { region: value.region, amountYuan: value.amountCents / 100, sourceIds: value.sourceIds };`,
      hints: ["先排除 null、数组和非对象；每个字段都要检查类型。", "用 Number.isInteger 与 >= 0 检查金额；来源数组必须非空，且每个元素都是非空字符串。"],
      data: { input: "只返回 JSON，字段 region、amountCents、sourceIds。课程事实：华东，180000 分，来源 s5/s6。" },
      dataLabel: "本课输入",
      declarations: executionDeclarations.replace('data: any;', "data: { input: string };"),
      checks: [
        {
          id: "valid-json",
          label: "结构正确后换算 1800 元并保留来源",
          expected: { region: "华东", amountYuan: 1800, sourceIds: ["s5", "s6"] },
          events: [
            {
              kind: "model-request",
              min: 1,
              max: 1,
              input: { input: "只返回 JSON，字段 region、amountCents、sourceIds。课程事实：华东，180000 分，来源 s5/s6。", max_output_tokens: 300 }
            }
          ]
        },
        {
          id: "changed-json",
          label: "响应替换后读取新金额和来源",
          expected: { region: "华南", amountYuan: 1200, sourceIds: ["s7", "s8"] },
          simulation: {
            modelResponses: [
              {
                response: { output_text: "{\"region\":\"华南\",\"amountCents\":120000,\"sourceIds\":[\"s7\",\"s8\"]}", output: [] },
                delayMs: 0
              }
            ]
          },
          events: [
            {
              kind: "model-request",
              min: 1,
              max: 1,
              input: { input: "只返回 JSON，字段 region、amountCents、sourceIds。课程事实：华东，180000 分，来源 s5/s6。" }
            }
          ]
        },
        {
          id: "broken-json",
          label: "缺右括号是解析错误",
          expected: { error: "parse_error" },
          simulation: { modelResponses: [{ response: { output_text: "{\"region\":\"华东\"", output: [] }, delayMs: 0 }] },
          events: [
            {
              kind: "model-request",
              min: 1,
              max: 1,
              input: { input: "只返回 JSON，字段 region、amountCents、sourceIds。课程事实：华东，180000 分，来源 s5/s6。" }
            }
          ]
        },
        {
          id: "string-amount",
          label: "合法 JSON 的字符串金额是结构错误",
          expected: { error: "schema_error" },
          simulation: {
            modelResponses: [{ response: { output_text: "{\"region\":\"华东\",\"amountCents\":\"180000\",\"sourceIds\":[\"s5\"]}", output: [] }, delayMs: 0 }]
          },
          events: [
            {
              kind: "model-request",
              min: 1,
              max: 1,
              input: { input: "只返回 JSON，字段 region、amountCents、sourceIds。课程事实：华东，180000 分，来源 s5/s6。" }
            }
          ]
        },
        {
          id: "negative-amount",
          label: "负数金额不符合本课契约",
          expected: { error: "schema_error" },
          simulation: {
            modelResponses: [{ response: { output_text: "{\"region\":\"华东\",\"amountCents\":-1,\"sourceIds\":[\"s5\"]}", output: [] }, delayMs: 0 }]
          },
          events: [
            {
              kind: "model-request",
              min: 1,
              max: 1,
              input: { input: "只返回 JSON，字段 region、amountCents、sourceIds。课程事实：华东，180000 分，来源 s5/s6。" }
            }
          ]
        },
        {
          id: "empty-sources",
          label: "空来源不能用于有依据的答案",
          expected: { error: "schema_error" },
          simulation: {
            modelResponses: [{ response: { output_text: "{\"region\":\"华东\",\"amountCents\":180000,\"sourceIds\":[]}", output: [] }, delayMs: 0 }]
          },
          events: [
            {
              kind: "model-request",
              min: 1,
              max: 1,
              input: { input: "只返回 JSON，字段 region、amountCents、sourceIds。课程事实：华东，180000 分，来源 s5/s6。" }
            }
          ]
        },
        {
          id: "null-answer",
          label: "null 是合法 JSON，但不是销售答案",
          expected: { error: "schema_error" },
          simulation: { modelResponses: [{ response: { output_text: "null", output: [] }, delayMs: 0 }] },
          events: [
            {
              kind: "model-request",
              min: 1,
              max: 1,
              input: { input: "只返回 JSON，字段 region、amountCents、sourceIds。课程事实：华东，180000 分，来源 s5/s6。" }
            }
          ]
        }
      ],
      budget: { timeMs: 5000, outputChars: 12000, memoryBytes: 16777216, maxSteps: 12, maxRequests: 4, maxOutputTokens: 3000 },
      sampleOutput: `合法响应：{ region: "华东", amountYuan: 1800, sourceIds: ["s5", "s6"] }
坏文本：parse_error；坏字段：schema_error。`,
      simulation: {
        modelResponses: [{ response: { output_text: "{\"region\":\"华东\",\"amountCents\":180000,\"sourceIds\":[\"s5\",\"s6\"]}", output: [] }, delayMs: 0 }]
      },
      modelQuality: {
        criteria: ["字段的类型正确后，金额是否仍与事实一致？", "来源 ID 是否能在实际数据中找到？", "坏 JSON、坏结构、业务错误是否分别说明？"],
        examples: [
          { answer: "返回华东 1800 元，来源 s5/s6；结构通过后继续核对原数据。", assessment: "符合本节要求；实际运行时还要核对本次请求和数据。" },
          { answer: "返回 {\"region\":\"华东\",\"amountCents\":\"180000\"}，能解析所以可信。", assessment: "不符合本节要求：回答漏掉或混淆了事实、适用范围或验证范围。" }
        ]
      }
    }
  },
  {
  "id": "0.12",
  "chapterId": "0",
  "order": 12,
  "title": "从错误信息定位第一次调用失败",
  "objective": "从错误位置找到空输入，修改后重新运行，确认请求已经发出并返回结果。",
  "prerequisites": [
    "已完成 0.3～0.5，能运行并查看请求；0.10、0.11 选做配置可以跳过"
  ],
  "minutes": 10,
  "status": "published",
  "version": "2",
  "sections": [
    {
      "title": "先看请求有没有发出",
      "paragraphs": [
        "起点把 input 设成空字符串。运行后会看到 invalid_request：input 不能为空，执行轨迹里也没有模型请求。这说明错误发生在发送之前。",
        "**先看最早的错误和出错字段，再决定改哪里。**点击错误位置，找到 input。这个错误需要补齐问题，重复发送同样的空输入不会改变结果。"
      ]
    },
    {
      "title": "只修正这一处输入",
      "paragraphs": [
        "「本课输入」已经提供了一句有效问题。把请求里的空字符串改成 course.data.input，再次运行，应收到“1800 元”。这次只需要修一处字段，不用增加重试循环或重新编写错误分类。",
        "**修正后重新运行，再检查轨迹里是否出现模型请求和返回。**两次运行要分别看：第一次在发送前失败，第二次才成功取得模拟响应。"
      ],
      "code": `// 从这里发起一次请求；当前模式决定响应来自模拟还是模型服务。
const response = await course.model({ input: course.data.input, max_output_tokens: 80 });
return { text: response.output_text };`
    },
    {
      "title": "检查修复是否适用于新输入",
      "paragraphs": [
        "点击「检查练习」。检查器会替换问题和响应，确认代码读取本次 input 与 output_text。默认返回 1800 元，替换后返回 250 元；两次都只发送一个请求。",
        "先记录错误文字和位置，修正后再运行，比较请求有没有发出、是否收到了响应。第 4 章会练习在代码中保留结构化失败记录。"
      ]
    },
    {
      "title": "遇到其他错误时",
      "paragraphs": [
        "若以后做真实调用遇到 authentication，应检查 Key；permission 或 model 要核对权限和模型名。这些情况和空 input 不同，修改问题未必能解决。4.2～4.5 会逐类展开。",
        "本课完成条件是能指出原来的错误字段，修复后实际发出一次请求，并读取新的结果。这里使用模拟响应，没有验证真实账号或网络。"
      ]
    }
  ],
  "exercise": {
    "version": "2.1",
    "checksVersion": "2",
    "reference": `// 从这里发起一次请求；当前模式决定响应来自模拟还是模型服务。
const response = await course.model({ input: course.data.input, max_output_tokens: 80 });
return { text: response.output_text };`,
    "starter": `// 先运行，观察错误位置和请求是否已经发出。
// 从这里发起一次请求；当前模式决定响应来自模拟还是模型服务。
const response = await course.model({ input: "", max_output_tokens: 80 });
return { text: response.output_text };`,
    "failureCode": `// 先运行，观察错误位置和请求是否已经发出。
// 从这里发起一次请求；当前模式决定响应来自模拟还是模型服务。
const response = await course.model({ input: "", max_output_tokens: 80 });
return { text: response.output_text };`,
    "hints": [
      "错误指出 input 不能为空，轨迹里没有模型请求，先修请求字段。",
      "把 input 的空字符串改成 course.data.input，保留 response.output_text；重新运行后再检查。"
    ],
    "data": {
      "input": "将 180000 分换算为元"
    },
    "dataLabel": "本课输入",
    "declarations": `
declare const course: {
 data: { input: string }; mode: "simulated" | "real";
 model(request: { input: string | unknown[]; instructions?: string; tools?: unknown[]; max_output_tokens?: number; stream?: boolean; model?: string }): Promise<{output_text:string;output:Array<{type:string;call_id?:string;name?:string;arguments?:string}>;usage?:{output_tokens:number}}>;
 stream(request: {input:string | unknown[];instructions?:string;max_output_tokens?:number}): AsyncIterable<string>;
 tool(name:string,args:unknown,callId?:string):Promise<any>;
};`,
    "checks": [
      {
        "id": "repair-input",
        "label": "修正 input 后恰好请求一次并返回 1800 元",
        "expected": {
          "text": "1800 元"
        },
        "events": [
          {
            "kind": "model-request",
            "min": 1,
            "max": 1,
            "input": {
              "input": "将 180000 分换算为元",
              "max_output_tokens": 80
            }
          }
        ]
      },
      {
        "id": "repair-new-input",
        "label": "换一个输入后读取 250 元",
        "expected": {
          "text": "250 元"
        },
        "data": {
          "input": "将 25000 分换算为元"
        },
        "simulation": {
          "modelResponses": [
            {
              "response": {
                "output_text": "250 元",
                "output": []
              },
              "delayMs": 0
            }
          ]
        },
        "events": [
          {
            "kind": "model-request",
            "min": 1,
            "max": 1,
            "input": {
              "input": "将 25000 分换算为元",
              "max_output_tokens": 80
            }
          }
        ]
      }
    ],
    "budget": {
      "timeMs": 5000,
      "outputChars": 12000,
      "memoryBytes": 16777216,
      "maxSteps": 12,
      "maxRequests": 4,
      "maxOutputTokens": 3000
    },
    "sampleOutput": "起点：invalid_request：input 不能为空，没有模型请求。\n修复：{ text: \"1800 元\" }",
    "simulation": {
      "modelResponses": [
        {
          "response": {
            "output_text": "1800 元",
            "output": []
          },
          "delayMs": 0
        }
      ]
    },
    "modelQuality": {
      "criteria": [
        "能否指出首次失败发生在发送前的 input 检查？",
        "修复后是否确实收到本次响应，而不是只打印成功？",
        "是否区分模拟修复与真实服务验证？"
      ],
      "examples": [
        {
          "answer": "空 input 在派发前失败；补上输入后模拟返回 1800 元。真实认证尚未验证。",
          "assessment": "符合本节要求；实际运行时还要核对本次请求和数据。"
        },
        {
          "answer": "请求失败，所以改一下销售数据再自动重试十次。",
          "assessment": "不符合本节要求：回答漏掉或混淆了事实、适用范围或验证范围。"
        }
      ]
    }
  }
},
  {
  "id": "0.13",
  "chapterId": "0",
  "order": 13,
  "title": "阶段挑战：修改输入与输出要求，验证一次完整调用",
  "objective": "为华南销售问题构造一次完整请求，检查返回结构、来源和错误情况，再换成华北数据验证。",
  "prerequisites": [
    "已完成 0.5～0.9 和 0.12；能核对金额、结构和错误阶段"
  ],
  "minutes": 10,
  "status": "published",
  "version": "2",
  "sections": [
    {
      "title": "挑战：从华东一句话迁移到华南 JSON",
      "paragraphs": [
        "新的使用者要的是“2026-10 华南销售额，返回可供程序读取的 JSON，并附来源”。起点沿用了华东条件与一句话指令；请独立修正它，不能沿用上一题的 1800 元或 s5/s6。",
        "本节提供已经整理好的月份、地区、金额和来源，查询计算已完成。你要**让请求条件、返回字段和数据来源相互对应**。这次挑战综合 0.5 的请求、0.6 的指令和 0.9 的字段检查，查询工具的实现留到第 2 章。"
      ]
    },
    {
      "title": "任务与约束",
      "paragraphs": [
        "从 course.data 读取 month、region、amountCents、sourceIds，将四项事实序列化到 input。使用 instructions 要求同样的四个 JSON 字段，输出上限 400，恰好调用一次模型。",
        "起点已经提供解析、字段和事实核对代码，保留这些部分。本课只修任务地区和回答格式。JSON 无法解析时返回 parse_error，缺字段时返回 schema_error，字段齐全但与输入事实不符时返回 evidence_mismatch。**只有与数据一致的答案才能换算成元并展示。**"
      ],
      "code": `// 把本次业务事实发给模型；本课只改地区和表达要求，校验已提供。
const input = JSON.stringify({ month, region, amountCents, sourceIds });
// input 传业务事实；instructions 要求 JSON 结构。
// 校验输出后，再把 amountCents 除以 100。`
    },
    {
      "title": "先预测，再验收",
      "paragraphs": [
        "默认输入给出华南 120000 分、来源 s7/s8，即 1200 元。检查会换成华北 90000 分、来源 s9/s10，即 900 元。实际发给模型的请求也必须使用新条件，不能只改最后显示的地区。",
        "另有缺来源、坏 JSON、错误金额、错误月份四种响应。即使错误金额仍是合法整数，也不能显示“已验收”；这正是结构校验之外的事实检查。先自己完成，再按需打开分层提示与参考实现。"
      ]
    },
    {
      "title": "完成条件与迁移复盘",
      "paragraphs": [
        "默认与华北两组均通过，四种错误由已提供的检查代码拒绝；每项都实际发起一次满足输入与指令要求的请求。金额和来源应来自本次输入，不接受常量答案或日志里的“通过”。",
        "完成后想一想：来源数组非空，为什么仍要与已知来源逐项比较？本节把输入事实当作核对依据，真实模型的 JSON 格式和回答内容仍需人工核对。",
        "到这里，你已练习把给定事实交给模型，并检查返回结果。**第 1 章会让模型先提出查询请求，由程序执行工具，再根据查到的数据回答。**工具先由课程提供，第 2 章再实现查询与校验。"
      ]
    }
  ],
  "exercise": {
    "version": "2.1",
    "checksVersion": "2",
    "reference": `type SalesAnswer = { region: string; amountCents: number; sourceIds: string[] };
// JSON 能解析还不够，这个函数负责检查实际字段。
function isSalesAnswer(value: unknown): value is SalesAnswer {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const item = value as Record<string, unknown>;
  return typeof item.region === "string" && item.region.trim().length > 0
    && typeof item.amountCents === "number" && Number.isInteger(item.amountCents) && item.amountCents >= 0
    && Array.isArray(item.sourceIds) && item.sourceIds.length > 0
    && item.sourceIds.every(id => typeof id === "string" && id.trim().length > 0);
}
const { month, region, amountCents, sourceIds } = course.data;
// 把本次业务事实发给模型；本课只改地区和表达要求，校验已提供。
const input = JSON.stringify({ month, region, amountCents, sourceIds });
// 从这里发起一次请求；当前模式决定响应来自模拟还是模型服务。
const response = await course.model({
  input,
  instructions: "只使用输入事实，返回 JSON 对象，字段 month、region、amountCents、sourceIds；金额保持整数分，来源不可省略。",
  max_output_tokens: 400,
});
let answer: unknown;
try { answer = JSON.parse(response.output_text); }
catch { return { error: "parse_error" }; }
if (!isSalesAnswer(answer) || !("month" in answer) || typeof answer.month !== "string") {
  return { error: "schema_error" };
}
// 来源要和输入事实对应，非空数组本身不能证明答案有依据。
const checkedSources = answer.sourceIds;
const sameSources = checkedSources.length === sourceIds.length
  && sourceIds.every(id => checkedSources.includes(id));
if (answer.month !== month || answer.region !== region || answer.amountCents !== amountCents || !sameSources) {
  return { error: "evidence_mismatch" };
}
return { month, region, amountYuan: answer.amountCents / 100, sourceIds };`,
    "starter": `type SalesAnswer = { region: string; amountCents: number; sourceIds: string[] };
// JSON 能解析还不够，这个函数负责检查实际字段。
function isSalesAnswer(value: unknown): value is SalesAnswer {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const item = value as Record<string, unknown>;
  return typeof item.region === "string" && item.region.trim().length > 0
    && typeof item.amountCents === "number" && Number.isInteger(item.amountCents) && item.amountCents >= 0
    && Array.isArray(item.sourceIds) && item.sourceIds.length > 0
    && item.sourceIds.every(id => typeof id === "string" && id.trim().length > 0);
}
const { month, amountCents, sourceIds } = course.data;
const region = "华东"; // TODO：读取新任务的地区。
// 把本次业务事实发给模型；本课只改地区和表达要求，校验已提供。
const input = JSON.stringify({ month, region, amountCents, sourceIds });
// 从这里发起一次请求；当前模式决定响应来自模拟还是模型服务。
const response = await course.model({
  input,
  instructions: "用一句话说明华东销售额。",
  max_output_tokens: 400,
});
let answer: unknown;
try { answer = JSON.parse(response.output_text); }
catch { return { error: "parse_error" }; }
if (!isSalesAnswer(answer) || !("month" in answer) || typeof answer.month !== "string") {
  return { error: "schema_error" };
}
// 来源要和输入事实对应，非空数组本身不能证明答案有依据。
const checkedSources = answer.sourceIds;
const sameSources = checkedSources.length === sourceIds.length
  && sourceIds.every(id => checkedSources.includes(id));
if (answer.month !== month || answer.region !== region || answer.amountCents !== amountCents || !sameSources) {
  return { error: "evidence_mismatch" };
}
return { month, region, amountYuan: answer.amountCents / 100, sourceIds };`,
    "failureCode": `type SalesAnswer = { region: string; amountCents: number; sourceIds: string[] };
// JSON 能解析还不够，这个函数负责检查实际字段。
function isSalesAnswer(value: unknown): value is SalesAnswer {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const item = value as Record<string, unknown>;
  return typeof item.region === "string" && item.region.trim().length > 0
    && typeof item.amountCents === "number" && Number.isInteger(item.amountCents) && item.amountCents >= 0
    && Array.isArray(item.sourceIds) && item.sourceIds.length > 0
    && item.sourceIds.every(id => typeof id === "string" && id.trim().length > 0);
}
const { month, region, amountCents, sourceIds } = course.data;
// 把本次业务事实发给模型；本课只改地区和表达要求，校验已提供。
const input = JSON.stringify({ month, region, amountCents, sourceIds });
// 从这里发起一次请求；当前模式决定响应来自模拟还是模型服务。
const response = await course.model({
  input,
  instructions: "只使用输入事实，返回 JSON 对象，字段 month、region、amountCents、sourceIds；金额保持整数分，来源不可省略。",
  max_output_tokens: 400,
});
let answer: unknown;
try { answer = JSON.parse(response.output_text); }
catch { return { error: "parse_error" }; }
if (!isSalesAnswer(answer) || !("month" in answer) || typeof answer.month !== "string") {
  return { error: "schema_error" };
}
// 来源要和输入事实对应，非空数组本身不能证明答案有依据。
const checkedSources = answer.sourceIds;
const sameSources = checkedSources.length === sourceIds.length
  && sourceIds.every(id => checkedSources.includes(id));
if (answer.region !== region || !sameSources) {
  return { error: "evidence_mismatch" };
}
return { month, region, amountYuan: answer.amountCents / 100, sourceIds };`,
    "hints": [
      "先修实际请求：读取 course.data.region，核对 input 中的华南、120000 与 s7/s8。",
      "再修输出要求：instructions 指定四个 JSON 字段，保持金额单位为分。",
      "解析和事实核对已经提供。先对照 input 与 instructions；字段、金额、来源检查保持不变。"
    ],
    "data": {
      "month": "2026-10",
      "region": "华南",
      "amountCents": 120000,
      "sourceIds": [
        "s7",
        "s8"
      ]
    },
    "dataLabel": "已整理好的业务事实",
    "declarations": `
declare const course: {
 data: { month: string; region: string; amountCents: number; sourceIds: string[] }; mode: "simulated" | "real";
 model(request: { input: string | unknown[]; instructions?: string; tools?: unknown[]; max_output_tokens?: number; stream?: boolean; model?: string }): Promise<{output_text:string;output:Array<{type:string;call_id?:string;name?:string;arguments?:string}>;usage?:{output_tokens:number}}>;
 stream(request: {input:string | unknown[];instructions?:string;max_output_tokens?:number}): AsyncIterable<string>;
 tool(name:string,args:unknown,callId?:string):Promise<any>;
};`,
    "checks": [
      {
        "id": "south-challenge",
        "label": "新条件华南：一次请求、1200 元、s7/s8",
        "expected": {
          "month": "2026-10",
          "region": "华南",
          "amountYuan": 1200,
          "sourceIds": [
            "s7",
            "s8"
          ]
        },
        "events": [
          {
            "kind": "model-request",
            "min": 1,
            "max": 1,
            "input": {
              "input": "{\"month\":\"2026-10\",\"region\":\"华南\",\"amountCents\":120000,\"sourceIds\":[\"s7\",\"s8\"]}",
              "instructions": "只使用输入事实，返回 JSON 对象，字段 month、region、amountCents、sourceIds；金额保持整数分，来源不可省略。",
              "max_output_tokens": 400
            }
          }
        ]
      },
      {
        "id": "north-transfer",
        "label": "迁移为华北：请求随条件变化，返回 900 元",
        "expected": {
          "month": "2026-10",
          "region": "华北",
          "amountYuan": 900,
          "sourceIds": [
            "s9",
            "s10"
          ]
        },
        "data": {
          "month": "2026-10",
          "region": "华北",
          "amountCents": 90000,
          "sourceIds": [
            "s9",
            "s10"
          ]
        },
        "simulation": {
          "modelResponses": [
            {
              "response": {
                "output_text": "{\"month\":\"2026-10\",\"region\":\"华北\",\"amountCents\":90000,\"sourceIds\":[\"s9\",\"s10\"]}",
                "output": []
              },
              "delayMs": 0
            }
          ]
        },
        "events": [
          {
            "kind": "model-request",
            "min": 1,
            "max": 1,
            "input": {
              "input": "{\"month\":\"2026-10\",\"region\":\"华北\",\"amountCents\":90000,\"sourceIds\":[\"s9\",\"s10\"]}",
              "instructions": "只使用输入事实，返回 JSON 对象，字段 month、region、amountCents、sourceIds；金额保持整数分，来源不可省略。",
              "max_output_tokens": 400
            }
          }
        ]
      },
      {
        "id": "challenge-parse",
        "label": "坏 JSON 明确返回解析错误",
        "expected": {
          "error": "parse_error"
        },
        "simulation": {
          "modelResponses": [
            {
              "response": {
                "output_text": "{\"month\":",
                "output": []
              },
              "delayMs": 0
            }
          ]
        },
        "events": [
          {
            "kind": "model-request",
            "min": 1,
            "max": 1,
            "input": {
              "input": "{\"month\":\"2026-10\",\"region\":\"华南\",\"amountCents\":120000,\"sourceIds\":[\"s7\",\"s8\"]}",
              "instructions": "只使用输入事实，返回 JSON 对象，字段 month、region、amountCents、sourceIds；金额保持整数分，来源不可省略。",
              "max_output_tokens": 400
            }
          }
        ]
      },
      {
        "id": "challenge-source",
        "label": "缺少来源不能显示答案通过",
        "expected": {
          "error": "schema_error"
        },
        "simulation": {
          "modelResponses": [
            {
              "response": {
                "output_text": "{\"month\":\"2026-10\",\"region\":\"华南\",\"amountCents\":120000}",
                "output": []
              },
              "delayMs": 0
            }
          ]
        },
        "events": [
          {
            "kind": "model-request",
            "min": 1,
            "max": 1,
            "input": {
              "input": "{\"month\":\"2026-10\",\"region\":\"华南\",\"amountCents\":120000,\"sourceIds\":[\"s7\",\"s8\"]}",
              "instructions": "只使用输入事实，返回 JSON 对象，字段 month、region、amountCents、sourceIds；金额保持整数分，来源不可省略。",
              "max_output_tokens": 400
            }
          }
        ]
      },
      {
        "id": "challenge-amount",
        "label": "结构合法但金额不符时拒绝答案",
        "expected": {
          "error": "evidence_mismatch"
        },
        "simulation": {
          "modelResponses": [
            {
              "response": {
                "output_text": "{\"month\":\"2026-10\",\"region\":\"华南\",\"amountCents\":180000,\"sourceIds\":[\"s7\",\"s8\"]}",
                "output": []
              },
              "delayMs": 0
            }
          ]
        },
        "events": [
          {
            "kind": "model-request",
            "min": 1,
            "max": 1,
            "input": {
              "input": "{\"month\":\"2026-10\",\"region\":\"华南\",\"amountCents\":120000,\"sourceIds\":[\"s7\",\"s8\"]}",
              "instructions": "只使用输入事实，返回 JSON 对象，字段 month、region、amountCents、sourceIds；金额保持整数分，来源不可省略。",
              "max_output_tokens": 400
            }
          }
        ]
      },
      {
        "id": "challenge-period",
        "label": "结构合法但月份不符时拒绝答案",
        "expected": {
          "error": "evidence_mismatch"
        },
        "simulation": {
          "modelResponses": [
            {
              "response": {
                "output_text": "{\"month\":\"2026-09\",\"region\":\"华南\",\"amountCents\":120000,\"sourceIds\":[\"s7\",\"s8\"]}",
                "output": []
              },
              "delayMs": 0
            }
          ]
        },
        "events": [
          {
            "kind": "model-request",
            "min": 1,
            "max": 1,
            "input": {
              "input": "{\"month\":\"2026-10\",\"region\":\"华南\",\"amountCents\":120000,\"sourceIds\":[\"s7\",\"s8\"]}",
              "instructions": "只使用输入事实，返回 JSON 对象，字段 month、region、amountCents、sourceIds；金额保持整数分，来源不可省略。",
              "max_output_tokens": 400
            }
          }
        ]
      }
    ],
    "budget": {
      "timeMs": 5000,
      "outputChars": 12000,
      "memoryBytes": 16777216,
      "maxSteps": 12,
      "maxRequests": 4,
      "maxOutputTokens": 3000
    },
    "sampleOutput": "返回：{ month: \"2026-10\", region: \"华南\", amountYuan: 1200, sourceIds: [\"s7\", \"s8\"] }\n迁移华北：900 元，s9/s10；缺来源：schema_error；事实不符：evidence_mismatch。",
    "simulation": {
      "modelResponses": [
        {
          "response": {
            "output_text": "{\"month\":\"2026-10\",\"region\":\"华南\",\"amountCents\":120000,\"sourceIds\":[\"s7\",\"s8\"]}",
            "output": []
          },
          "delayMs": 0
        }
      ]
    },
    "modelQuality": {
      "criteria": [
        "模型是否遵从当前华南或华北条件，而非沿用华东？",
        "金额与来源是否能逐行回算？",
        "输出是否符合约定 JSON，错误时是否拒绝显示业务答案？"
      ],
      "examples": [
        {
          "answer": "2026-10 华南：1200 元，依据 s7/s8；请求、结构和数据三者一致。",
          "assessment": "符合本节要求；实际运行时还要核对本次请求和数据。"
        },
        {
          "answer": "华南销售额 1800 元，来源 s7/s8；JSON 合法所以已验收。",
          "assessment": "不符合本节要求：回答漏掉或混淆了事实、适用范围或验证范围。"
        }
      ]
    }
  }
}
];
