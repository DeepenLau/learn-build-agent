import type { Lesson } from './types';
import { executionDeclarations, salesData } from './sales-data';

export const chapterThreeLessons: Lesson[] = [
  {
    "id": "3.1",
    "chapterId": "3",
    "order": 1,
    "title": "区分运行状态、会话上下文与长期记忆",
    "objective": "开始新运行时清零计数，保留当前会话的条件，并说明用户偏好从哪里来、是否已经保存。",
    "prerequisites": [
  "理解 1.2 的运行状态和 1.6 的上下文；本节不要求实现长期存储"
],
    "minutes": 10,
    "status": "published",
    "version": "1",
    "sections": [
  {
    "title": "分清哪些状态需要保留",
    "paragraphs": [
      "步数、请求次数和取消状态只属于一次运行。**新运行应该从零开始计数**；如果把上次的 9 步带过来，新运行刚开始就快到上限了。本节的 stepCount 演示的是你自己维护的状态，执行器还有独立限制，课堂代码不能取消它。",
      "1.2 的运行状态记录这一次执行走到了哪里，1.6 的上下文则保存模型下一次请求要用的信息。长期记忆用于跨会话保留偏好，例如金额单位和偏好来源。本节只分类和保留给定样本，不实现长期存储；第 8 章会继续展开。"
    ]
  },
  {
    "title": "关键改动：只重置运行对象",
    "paragraphs": [
      "起点沿用 previousRun 的计数，却清空了 session，正好把该重置和该保留的内容弄反了。**新建 run，复制会话数组，并保留偏好的 source**，就能分别处理这些状态。",
      "复制数组后，本次追加消息不会改动输入样本。但它只是在内存中复制数据，还没有实现持久保存或跨标签页同步。"
    ],
    "code": "// 每次运行从自己的状态开始；会话和用户偏好另行保留。\nconst run = { stepCount: 0 };\nconst session = { region: course.data.session.region, messages: [...course.data.session.messages] };"
  },
  {
    "title": "动手与预期现象",
    "paragraphs": [
      "运行起点会看到 stepCount=9 且地区缺失。修复后应为 0、华东、原消息和“元/用户明确设置”。替换输入改为华南与分单位时，结果也应随之变化。",
      "试着把 previousRun.stepCount 改成 100：新运行仍应从 0 开始。解释为什么仅执行 return memory 不构成长久记住用户。"
    ]
  },
  {
    "title": "完成条件",
    "paragraphs": [
      "原数据与替换数据均保留会话和偏好来源，仅运行计数重置。参考实现是完整起点，后续课程不依赖这一页的内存；每次运行都重新读取 course.data。"
    ]
  }
],
    "exercise": {
      "version": "1.1",
      "checksVersion": "1",
      "reference": `// 每次运行从自己的状态开始；会话和用户偏好另行保留。
const run = { stepCount: 0 };
const session = { region: course.data.session.region, messages: [...course.data.session.messages] };
// 仅显式传入的偏好示例；本课没有长期存储服务。
const memory = { ...course.data.memory };
return { stepCount: run.stepCount, region: session.region, messages: session.messages, unit: memory.unit, memorySource: memory.source };`,
      "starter": `// 每次运行从自己的状态开始；会话和用户偏好另行保留。
const run = { stepCount: course.data.previousRun.stepCount };
const session = { region: "", messages: [...course.data.session.messages] };
// 仅显式传入的偏好示例；本课没有长期存储服务。
const memory = { ...course.data.memory };
return { stepCount: run.stepCount, region: session.region, messages: session.messages, unit: memory.unit, memorySource: memory.source };`,
      "failureCode": `// 每次运行从自己的状态开始；会话和用户偏好另行保留。
const run = { stepCount: course.data.previousRun.stepCount };
const session = { region: "", messages: [...course.data.session.messages] };
// 仅显式传入的偏好示例；本课没有长期存储服务。
const memory = { ...course.data.memory };
return { stepCount: run.stepCount, region: session.region, messages: session.messages, unit: memory.unit, memorySource: memory.source };`,
      "hints": [
        "先判断哪些状态只属于这次运行，哪些要留给后续会话。",
        "run 从零开始；session 复制已有条件；memory 保留偏好值和来源，并说明本课还没有持久保存。"
      ],
      "data": {
        "previousRun": {
          "stepCount": 9
        },
        "session": {
          "region": "华东",
          "messages": [
            "10月销售额"
          ]
        },
        "memory": {
          "unit": "元",
          "source": "用户明确设置"
        }
      },
      "dataLabel": "会话练习输入",
      "declarations": executionDeclarations.replace("data: any;", "data: { previousRun: { stepCount: number }; session: { region: string; messages: string[] }; memory: { unit: string; source: string } };") + "",
      "checks": [
        {
          "id": "lifetimes",
          "label": "新运行从零开始，会话与偏好可追溯",
          "expected": {
            "stepCount": 0,
            "region": "华东",
            "messages": [
              "10月销售额"
            ],
            "unit": "元",
            "memorySource": "用户明确设置"
          }
        },
        {
          "id": "changed-session",
          "label": "华南和分单位保留，旧计数 100 不继承",
          "expected": {
            "stepCount": 0,
            "region": "华南",
            "messages": [
              "11月销售额",
              "仅线上"
            ],
            "unit": "分",
            "memorySource": "设置页导入"
          },
          "data": {
            "previousRun": {
              "stepCount": 100
            },
            "session": {
              "region": "华南",
              "messages": [
                "11月销售额",
                "仅线上"
              ]
            },
            "memory": {
              "unit": "分",
              "source": "设置页导入"
            }
          }
        }
      ],
      "budget": {
        "timeMs": 5000,
        "outputChars": 24000,
        "memoryBytes": 16777216,
        "maxSteps": 20,
        "maxRequests": 6,
        "maxOutputTokens": 6000
      },
      "sampleOutput": "{\n  \"stepCount\": 0,\n  \"region\": \"华东\",\n  \"messages\": [\n    \"10月销售额\"\n  ],\n  \"unit\": \"元\",\n  \"memorySource\": \"用户明确设置\"\n}",
      "modelQuality": {
        "criteria": [
          "区分一次运行计数、当前会话条件、跨会话偏好三个寿命。",
          "明确偏好来源，不把本课传入样本说成已经持久保存。",
          "模拟检查只验证程序如何处理给定输入；真实回答是否准确、是否符合条件、表达是否清楚，需要另外判断。"
        ],
        "examples": [
          {
            "answer": "新运行0步，继续查华东；元单位来自用户明确设置，本课未持久保存。",
            "assessment": "运行计数已清零，会话条件和偏好来源都保留下来，也说明了尚未持久保存。"
          },
          {
            "answer": "把9步继承到新运行，并称偏好已永久保存。",
            "assessment": "旧运行的计数不该带进新运行，传入的偏好样本也不能算作已经永久保存。"
          }
        ]
      }
    }
  },
  {
    "id": "3.2",
    "chapterId": "3",
    "order": 2,
    "title": "保存多轮输入和模型输出",
    "objective": "按问答顺序保存完整模型输出，让第二轮能读到前文，并且只添加一次当前问题。",
    "prerequisites": [
  "理解 3.1 的会话上下文和 0.5 的文本响应"
],
    "minutes": 10,
    "status": "published",
    "version": "1",
    "sections": [
  {
    "title": "模型不会自动接着上一页聊天",
    "paragraphs": [
      "**每次 course.model 只会读取本次传入的 input。**第一次请求结束后，需要自己把 response.output 加进 history；否则，history 里仍然只有用户问题。模型返回了文字，不代表执行器已经替你保存对话。",
      "本节用两个固定问题练习如何保存多轮问答。模拟器按请求顺序返回预设答案，漏掉历史也可能得到同样的文字。因此，检查器会直接核对第二次请求的 input 内容和顺序。"
    ]
  },
  {
    "title": "关键改动：追加输出，再追加新问题",
    "paragraphs": [
      "正确顺序是 user(华东) → assistant(华东结果) → user(同月华南)。第二个 user 只追加一次；若重新赋值 history，前一轮就消失。",
      "保存完整 output 可以为下一节的函数调用和非文本项留出位置。**界面展示用 output_text，回传历史用 output**；不要互相替代。"
    ],
    "code": "conversation.push(...first.output);\n// 追加追问前，检查上一轮模型输出是否已经保存。\nconversation.push({ role: \"user\", content: course.data.followup });"
  },
  {
    "title": "动手与预期现象",
    "paragraphs": [
      "起点忘了保存第一轮模型输出，第二轮请求只有两个用户问题。补上追加语句，在执行轨迹展开第二次模型请求，核对三项顺序和唯一的追问。",
      "原样本最终为华南 1200 元，历史四项。检查把月份和两次响应换成 11 月，答案应变 1100 元，前文应保留 1500 元；把最后文字写死会失败。"
    ]
  },
  {
    "title": "完成条件",
    "paragraphs": [
      "检查要确认：实际发生两次模型请求，第二次 input 包含完整的三项内容，最终历史有四项，并且返回的是第二次响应的 output_text。这验证了上下文的传递方式；真实模型能否理解“同月”，还要按质量清单判断。"
    ]
  }
],
    "exercise": {
      "version": "1.1",
      "checksVersion": "1",
      "reference": `// 这份数组用于下一次请求，检查是否保存了需要的历史项目。
const conversation: unknown[] = [{ role: "user", content: course.data.first }];
const first = await course.model({ input: conversation });
conversation.push(...first.output);
// 追加追问前，检查上一轮模型输出是否已经保存。
conversation.push({ role: "user", content: course.data.followup });
const second = await course.model({ input: conversation });
conversation.push(...second.output);
return { answer: second.output_text, historyLength: conversation.length };`,
      "starter": `// 这份数组用于下一次请求，检查是否保存了需要的历史项目。
const conversation: unknown[] = [{ role: "user", content: course.data.first }];
const first = await course.model({ input: conversation });
console.log(first.output_text);
// 追加追问前，检查上一轮模型输出是否已经保存。
conversation.push({ role: "user", content: course.data.followup });
const second = await course.model({ input: conversation });
conversation.push(...second.output);
return { answer: second.output_text, historyLength: conversation.length };`,
      "failureCode": `// 这份数组用于下一次请求，检查是否保存了需要的历史项目。
const conversation: unknown[] = [{ role: "user", content: course.data.first }];
const first = await course.model({ input: conversation });
console.log(first.output_text);
// 追加追问前，检查上一轮模型输出是否已经保存。
conversation.push({ role: "user", content: course.data.followup });
const second = await course.model({ input: conversation });
conversation.push(...second.output);
return { answer: second.output_text, historyLength: conversation.length };`,
      "hints": [
        "展开第二次请求，找第一轮 assistant 是否缺席。",
        "first.output 应在追加 followup 之前整体 push；second.output 在返回前追加。"
      ],
      "data": {
        "first": "2026-10 华东销售额？",
        "followup": "同月华南呢？"
      },
      "dataLabel": "会话练习输入",
      "declarations": executionDeclarations.replace("data: any;", "data: { first: string; followup: string };") + "",
      "checks": [
        {
          "id": "ordered-history",
          "label": "10 月第二轮包含完整前文及一次追问",
          "expected": {
            "answer": "华南1200元，依据s7/s8。",
            "historyLength": 4
          },
          "events": [
            {
              "kind": "model-request",
              "input": {
                "input": [
                  {
                    "role": "user",
                    "content": "2026-10 华东销售额？"
                  }
                ]
              },
              "min": 1,
              "max": 1
            },
            {
              "kind": "model-request",
              "input": {
                "input": [
                  {
                    "role": "user",
                    "content": "2026-10 华东销售额？"
                  },
                  {
                    "type": "message",
                    "role": "assistant",
                    "content": "华东1800元，依据s5/s6。"
                  },
                  {
                    "role": "user",
                    "content": "同月华南呢？"
                  }
                ]
              },
              "min": 1,
              "max": 1
            },
            {
              "kind": "model-request",
              "min": 2,
              "max": 2
            }
          ]
        },
        {
          "id": "new-responses",
          "label": "11 月响应与历史随输入变化",
          "expected": {
            "answer": "华南1100元，依据s12。",
            "historyLength": 4
          },
          "data": {
            "first": "2026-11 华东销售额？",
            "followup": "同月华南呢？"
          },
          "simulation": {
            "modelResponses": [
              {
                "response": {
                  "output_text": "华东1500元，依据s11。",
                  "output": [
                    {
                      "type": "message",
                      "role": "assistant",
                      "content": "华东1500元，依据s11。"
                    }
                  ]
                }
              },
              {
                "response": {
                  "output_text": "华南1100元，依据s12。",
                  "output": [
                    {
                      "type": "message",
                      "role": "assistant",
                      "content": "华南1100元，依据s12。"
                    }
                  ]
                }
              }
            ]
          },
          "events": [
            {
              "kind": "model-request",
              "input": {
                "input": [
                  {
                    "role": "user",
                    "content": "2026-11 华东销售额？"
                  },
                  {
                    "type": "message",
                    "role": "assistant",
                    "content": "华东1500元，依据s11。"
                  },
                  {
                    "role": "user",
                    "content": "同月华南呢？"
                  }
                ]
              },
              "min": 1,
              "max": 1
            }
          ]
        }
      ],
      "budget": {
        "timeMs": 5000,
        "outputChars": 24000,
        "memoryBytes": 16777216,
        "maxSteps": 20,
        "maxRequests": 6,
        "maxOutputTokens": 6000
      },
      "sampleOutput": "{\n  \"answer\": \"华南1200元，依据s7/s8。\",\n  \"historyLength\": 4\n}",
      "modelQuality": {
        "criteria": [
          "第二轮回答对应最新用户问题，引用同月的绝对月份。",
          "前一轮问答仍在 input 且当前追问仅出现一次。",
          "模拟检查只验证程序如何处理给定输入；真实回答是否准确、是否符合条件、表达是否清楚，需要另外判断。"
        ],
        "examples": [
          {
            "answer": "同月指2026-10，华南1200元，依据s7/s8；前面的华东答案仍在历史。",
            "assessment": "追问的月份和地区对应正确，上一轮问答也仍在历史中。"
          },
          {
            "answer": "用华东1800元回答同月华南，或者覆盖前文只留最后一句。",
            "assessment": "答案用错了地区，或历史只剩最后一句，后续请求就无法正确使用前文。"
          }
        ]
      },
      "simulation": {
        "modelResponses": [
          {
            "response": {
              "output_text": "华东1800元，依据s5/s6。",
              "output": [
                {
                  "type": "message",
                  "role": "assistant",
                  "content": "华东1800元，依据s5/s6。"
                }
              ]
            }
          },
          {
            "response": {
              "output_text": "华南1200元，依据s7/s8。",
              "output": [
                {
                  "type": "message",
                  "role": "assistant",
                  "content": "华南1200元，依据s7/s8。"
                }
              ]
            }
          }
        ]
      }
    }
  },
  {
    "id": "3.3",
    "chapterId": "3",
    "order": 3,
    "title": "保留工具调用与结果的配对关系",
    "objective": "按完整问答轮次删减历史，保留 function_call、同一 call_id 的结果和原有顺序。",
    "prerequisites": [
  "已完成 1.6、2.9 的调用配对与 3.2 的历史保存"
],
    "minutes": 10,
    "status": "published",
    "version": "1",
    "sections": [
  {
    "title": "工具结果不能单独出现",
    "paragraphs": [
      "模型发出的 function_call 声明了工具名、参数与 call_id，**function_call_output 用相同 call_id 交回结果。**只有结果没有调用，模型无法知道它属于什么请求；仅有调用没有结果，则像一项尚未完成的工作。",
      "本节复用给定历史，不重新查询。9 月和 10 月各作为一个完整块保存；移除时，要把用户问题、调用、结果和回答一起移出。这一节先检查块的完整性，3.6 再分配空间，3.8 再决定保留哪些近期轮次。"
    ]
  },
  {
    "title": "先选整轮历史，再展开内容",
    "paragraphs": [
      "起点 flatten 后只留最后两项，会保留 10 月的结果和答案，却丢掉 call_oct。**应该先对 turns 选最近 keep 个块，再展开为模型 input。**",
      "示例还会检查每个调用是否恰好对应一个输出。实际项目还需要拒绝没有对应调用的输出，以及重复 ID。检查器会核对真实 input 的顺序和数量，只在返回值里列出 callIds 不能证明配对正确。"
    ],
    "code": "const selected = course.data.turns.slice(-course.data.keep);\nconst conversation: Item[] = selected.flat();"
  },
  {
    "title": "动手与预期现象",
    "paragraphs": [
      "只保留一轮时，裁剪后的历史应包含 10 月完整的四项内容，再追加当前请求；9 月的调用和结果一起移除。模拟器仍可能返回正确文字，所以要展开轨迹里的 input，检查起点到底漏了什么。",
      "替换场景 keep=2，包含 10 月华东与 11 月华南两轮；不得写死只保留 call_oct。尝试把一个输出的 call_id 改错，配对检查应阻止发送。"
    ]
  },
  {
    "title": "完成条件",
    "paragraphs": [
      "参考实现要通过保留完整轮次、更换为两轮历史、故意破坏调用配对这几种检查。它们验证的是历史如何组织。本节使用给定的历史样本，没有因此访问真实业务系统。"
    ]
  }
],
    "exercise": {
      "version": "1.1",
      "checksVersion": "1",
      "reference": `// turns 在加入历史时就是完整轮次，裁剪也以轮次为单位。
const selected = course.data.turns.slice(-course.data.keep);
const conversation: Item[] = selected.flat();
const calls = conversation.filter(item => item.type === "function_call");
for (const call of calls) {
  // 调用和结果按 call_id 对应，裁剪历史时也要保留这一对。
  const outputs = conversation.filter(item => item.type === "function_call_output" && item.call_id === call.call_id);
  if (outputs.length !== 1) throw new Error("调用结果必须一对一");
}
const input = [...conversation, { role: "user", content: course.data.question }];
const response = await course.model({ input });
return { answer: response.output_text, callIds: calls.map(item => item.call_id) };`,
      "starter": `// turns 在加入历史时就是完整轮次，裁剪也以轮次为单位。
const selected = course.data.turns.slice(-course.data.keep);
const conversation: Item[] = course.data.turns.flat().slice(-2);
const calls = conversation.filter(item => item.type === "function_call");
for (const call of calls) {
  // 调用和结果按 call_id 对应，裁剪历史时也要保留这一对。
  const outputs = conversation.filter(item => item.type === "function_call_output" && item.call_id === call.call_id);
  if (outputs.length !== 1) throw new Error("调用结果必须一对一");
}
const input = [...conversation, { role: "user", content: course.data.question }];
const response = await course.model({ input });
return { answer: response.output_text, callIds: calls.map(item => item.call_id) };`,
      "failureCode": `// turns 在加入历史时就是完整轮次，裁剪也以轮次为单位。
const selected = course.data.turns.slice(-course.data.keep);
const conversation: Item[] = course.data.turns.flat().slice(-2);
const calls = conversation.filter(item => item.type === "function_call");
for (const call of calls) {
  // 调用和结果按 call_id 对应，裁剪历史时也要保留这一对。
  const outputs = conversation.filter(item => item.type === "function_call_output" && item.call_id === call.call_id);
  if (outputs.length !== 1) throw new Error("调用结果必须一对一");
}
const input = [...conversation, { role: "user", content: course.data.question }];
const response = await course.model({ input });
return { answer: response.output_text, callIds: calls.map(item => item.call_id) };`,
      "hints": [
        "观察裁剪后的第一项是否是孤立的 function_call_output。",
        "先 turns.slice(-keep)，再 flat。每轮可能含多项消息，不能只按消息条数截取。"
      ],
      "data": {
        "turns": [
          [
            {
              "role": "user",
              "content": "9月华东？"
            },
            {
              "type": "function_call",
              "call_id": "call_sep",
              "name": "query_sales",
              "arguments": "{\"month\":\"2026-09\",\"region\":\"华东\"}"
            },
            {
              "type": "function_call_output",
              "call_id": "call_sep",
              "output": "{\"amountCents\":150000,\"rowIds\":[\"s1\",\"s2\"]}"
            },
            {
              "type": "message",
              "role": "assistant",
              "content": "1500元"
            }
          ],
          [
            {
              "role": "user",
              "content": "10月华东？"
            },
            {
              "type": "function_call",
              "call_id": "call_oct",
              "name": "query_sales",
              "arguments": "{\"month\":\"2026-10\",\"region\":\"华东\"}"
            },
            {
              "type": "function_call_output",
              "call_id": "call_oct",
              "output": "{\"amountCents\":180000,\"rowIds\":[\"s5\",\"s6\"]}"
            },
            {
              "type": "message",
              "role": "assistant",
              "content": "1800元"
            }
          ]
        ],
        "keep": 1,
        "question": "请复述刚才的数据依据。"
      },
      "dataLabel": "会话练习输入",
      "declarations": executionDeclarations.replace("data: any;", "data: { turns: Item[][]; keep: number; question: string };") + "type Item = { type?: string; role?: string; content?: string; call_id?: string; name?: string; arguments?: string; output?: string; [key: string]: unknown };",
      "checks": [
        {
          "id": "paired-october",
          "label": "删除 9 月完整块，10 月调用结果均保留",
          "expected": {
            "answer": "10月华东1800元，依据s5/s6。",
            "callIds": [
              "call_oct"
            ]
          },
          "events": [
            {
              "kind": "model-request",
              "input": {
                "input": [
                  {
                    "role": "user",
                    "content": "10月华东？"
                  },
                  {
                    "type": "function_call",
                    "call_id": "call_oct",
                    "name": "query_sales",
                    "arguments": "{\"month\":\"2026-10\",\"region\":\"华东\"}"
                  },
                  {
                    "type": "function_call_output",
                    "call_id": "call_oct",
                    "output": "{\"amountCents\":180000,\"rowIds\":[\"s5\",\"s6\"]}"
                  },
                  {
                    "type": "message",
                    "role": "assistant",
                    "content": "1800元"
                  },
                  {
                    "role": "user",
                    "content": "请复述刚才的数据依据。"
                  }
                ]
              },
              "min": 1,
              "max": 1
            }
          ]
        },
        {
          "id": "two-complete-turns",
          "label": "keep=2 保留两个完整事务，顺序不变",
          "expected": {
            "answer": "保留10月华东与11月华南两轮。",
            "callIds": [
              "call_oct",
              "call_nov"
            ]
          },
          "data": {
            "turns": [
              [
                {
                  "role": "user",
                  "content": "9月华东？"
                },
                {
                  "type": "function_call",
                  "call_id": "call_sep",
                  "name": "query_sales",
                  "arguments": "{\"month\":\"2026-09\",\"region\":\"华东\"}"
                },
                {
                  "type": "function_call_output",
                  "call_id": "call_sep",
                  "output": "{\"amountCents\":150000,\"rowIds\":[\"s1\",\"s2\"]}"
                },
                {
                  "type": "message",
                  "role": "assistant",
                  "content": "1500元"
                }
              ],
              [
                {
                  "role": "user",
                  "content": "10月华东？"
                },
                {
                  "type": "function_call",
                  "call_id": "call_oct",
                  "name": "query_sales",
                  "arguments": "{\"month\":\"2026-10\",\"region\":\"华东\"}"
                },
                {
                  "type": "function_call_output",
                  "call_id": "call_oct",
                  "output": "{\"amountCents\":180000,\"rowIds\":[\"s5\",\"s6\"]}"
                },
                {
                  "type": "message",
                  "role": "assistant",
                  "content": "1800元"
                }
              ],
              [
                {
                  "role": "user",
                  "content": "11月华南？"
                },
                {
                  "type": "function_call",
                  "call_id": "call_nov",
                  "name": "query_sales",
                  "arguments": "{\"month\":\"2026-11\",\"region\":\"华南\"}"
                },
                {
                  "type": "function_call_output",
                  "call_id": "call_nov",
                  "output": "{\"amountCents\":110000,\"rowIds\":[\"s12\"]}"
                },
                {
                  "type": "message",
                  "role": "assistant",
                  "content": "1100元"
                }
              ]
            ],
            "keep": 2,
            "question": "比较保留的两轮。"
          },
          "simulation": {
            "modelResponses": [
              {
                "response": {
                  "output_text": "保留10月华东与11月华南两轮。",
                  "output": [
                    {
                      "type": "message",
                      "role": "assistant",
                      "content": "保留10月华东与11月华南两轮。"
                    }
                  ]
                }
              }
            ]
          },
          "events": [
            {
              "kind": "model-request",
              "input": {
                "input": [
                  {
                    "role": "user",
                    "content": "10月华东？"
                  },
                  {
                    "type": "function_call",
                    "call_id": "call_oct",
                    "name": "query_sales",
                    "arguments": "{\"month\":\"2026-10\",\"region\":\"华东\"}"
                  },
                  {
                    "type": "function_call_output",
                    "call_id": "call_oct",
                    "output": "{\"amountCents\":180000,\"rowIds\":[\"s5\",\"s6\"]}"
                  },
                  {
                    "type": "message",
                    "role": "assistant",
                    "content": "1800元"
                  },
                  {
                    "role": "user",
                    "content": "11月华南？"
                  },
                  {
                    "type": "function_call",
                    "call_id": "call_nov",
                    "name": "query_sales",
                    "arguments": "{\"month\":\"2026-11\",\"region\":\"华南\"}"
                  },
                  {
                    "type": "function_call_output",
                    "call_id": "call_nov",
                    "output": "{\"amountCents\":110000,\"rowIds\":[\"s12\"]}"
                  },
                  {
                    "type": "message",
                    "role": "assistant",
                    "content": "1100元"
                  },
                  {
                    "role": "user",
                    "content": "比较保留的两轮。"
                  }
                ]
              },
              "min": 1,
              "max": 1
            }
          ]
        }
      ],
      "budget": {
        "timeMs": 5000,
        "outputChars": 24000,
        "memoryBytes": 16777216,
        "maxSteps": 20,
        "maxRequests": 6,
        "maxOutputTokens": 6000
      },
      "sampleOutput": "{\n  \"answer\": \"10月华东1800元，依据s5/s6。\",\n  \"callIds\": [\n    \"call_oct\"\n  ]\n}",
      "modelQuality": {
        "criteria": [
          "每个保留结果能回到同 call_id 的调用与参数。",
          "移除旧轮次时不保留孤立结果，说明来源属于哪次查询。",
          "模拟检查只验证程序如何处理给定输入；真实回答是否准确、是否符合条件、表达是否清楚，需要另外判断。"
        ],
        "examples": [
          {
            "answer": "10月的call_oct和180000分结果一并保留，9月整轮移出。",
            "assessment": "保留和移除都按整轮处理，留下的工具结果仍有对应调用。"
          },
          {
            "answer": "只保留180000分结果，丢弃关联调用却称历史完整。",
            "assessment": "结果还在，但对应调用已被删掉，历史因此不完整。"
          }
        ]
      },
      "simulation": {
        "modelResponses": [
          {
            "response": {
              "output_text": "10月华东1800元，依据s5/s6。",
              "output": [
                {
                  "type": "message",
                  "role": "assistant",
                  "content": "10月华东1800元，依据s5/s6。"
                }
              ]
            }
          }
        ]
      }
    }
  },
  {
    "id": "3.4",
    "chapterId": "3",
    "order": 4,
    "title": "区分模型输出中的文本与其他上下文项",
    "objective": "把给用户看的文本和发回模型的完整内容分开处理，保留函数调用及接口支持的其他输出项。",
    "prerequisites": [
  "理解 3.2、3.3，能分别保存消息和配对的工具结果"
],
    "minutes": 10,
    "status": "published",
    "version": "1",
    "sections": [
  {
    "title": "文字只是模型输出的一个视图",
    "paragraphs": [
      "**output_text 适合展示给人；output 是带类型的项目列表**，可能含 message、function_call、reasoning 等。模型输出不能假定为“一个字符串”，也不能把每一项都当成用户消息。",
      "本节的固定响应包含文本、带摘要的 reasoning 样本和工具调用。reasoning 作为上下文原样传递，不尝试还原模型隐藏的思考过程。能传哪些字段由课程适配代码决定：OpenAI 只接收白名单中的字段，DeepSeek 不保证支持 reasoning 回传。"
    ]
  },
  {
    "title": "分别保存展示文本和完整输出",
    "paragraphs": [
      "**保留 first.output 的原始次序，再追加与调用标识对应的结果。**起点只构造一条 assistant 文本，虽然页面仍显示“正在查询”，下一请求却没有工具调用与非文本上下文。",
      "这里用给定的历史工具结果练习保存 response.output，不执行新查询。它与 2.10 保留说明消息的原则相同：展示文字和回传项目分别处理。3.7 会把本次实际查询与结果压缩接在一起。"
    ],
    "code": "// 展示文字与回传历史分开处理，历史里可能还有非文本项目。\nconst displayText = first.output_text;\nconst conversation: unknown[] = [...first.output];"
  },
  {
    "title": "动手与预期现象",
    "paragraphs": [
      "运行后 displayText 为“正在查询”，types 应列出 message、reasoning、function_call；第二次请求还应含三项原输出和一个配对结果。",
      "检查会调换非文本项与文本的顺序、改变 call_id 及结果。保留原数组就能适应，按固定下标挑项目或把 call_id 写死会失败。"
    ]
  },
  {
    "title": "完成条件",
    "paragraphs": [
      "第二次请求应保留全部输出项、原顺序和正确的调用配对，展示文本则只读取 output_text。模拟通过不代表所有供应商都接受这些项目。真实调用遇到 unsupported 时，要检查课程适配代码支持哪些字段。"
    ]
  }
],
    "exercise": {
      "version": "1.1",
      "checksVersion": "1",
      "reference": `const first = await course.model({ input: [{ role: "user", content: course.data.question }] });
// 展示文字与回传历史分开处理，历史里可能还有非文本项目。
const displayText = first.output_text;
const conversation: unknown[] = [...first.output];
// 找出调用并保留原始输出项；不把整份 output 变成一条文本。
const call = first.output.find(item => item.type === "function_call");
if (!call?.call_id) throw new Error("缺少调用标识");
conversation.push({ type: "function_call_output", call_id: call.call_id, output: JSON.stringify(course.data.result) });
const next = await course.model({ input: conversation });
return { displayText, types: first.output.map(item => item.type ?? "message"), answer: next.output_text };`,
      "starter": `const first = await course.model({ input: [{ role: "user", content: course.data.question }] });
// 展示文字与回传历史分开处理，历史里可能还有非文本项目。
const displayText = first.output_text;
// 这份数组用于下一次请求，检查是否保存了需要的历史项目。
const conversation: unknown[] = [{ role: "assistant", content: first.output_text }];
// 找出调用并保留原始输出项；不把整份 output 变成一条文本。
const call = first.output.find(item => item.type === "function_call");
if (!call?.call_id) throw new Error("缺少调用标识");
conversation.push({ type: "function_call_output", call_id: call.call_id, output: JSON.stringify(course.data.result) });
const next = await course.model({ input: conversation });
return { displayText, types: first.output.map(item => item.type ?? "message"), answer: next.output_text };`,
      "failureCode": `const first = await course.model({ input: [{ role: "user", content: course.data.question }] });
// 展示文字与回传历史分开处理，历史里可能还有非文本项目。
const displayText = first.output_text;
// 这份数组用于下一次请求，检查是否保存了需要的历史项目。
const conversation: unknown[] = [{ role: "assistant", content: first.output_text }];
// 找出调用并保留原始输出项；不把整份 output 变成一条文本。
const call = first.output.find(item => item.type === "function_call");
if (!call?.call_id) throw new Error("缺少调用标识");
conversation.push({ type: "function_call_output", call_id: call.call_id, output: JSON.stringify(course.data.result) });
const next = await course.model({ input: conversation });
return { displayText, types: first.output.map(item => item.type ?? "message"), answer: next.output_text };`,
      "hints": [
        "展示字段和回传字段是否用了同一个字符串？",
        "history 从 first.output 复制；动态找 function_call 的 call_id，再追加对应输出。"
      ],
      "data": {
        "question": "查询10月华东",
        "result": {
          "amountCents": 180000,
          "rowIds": [
            "s5",
            "s6"
          ]
        }
      },
      "dataLabel": "会话练习输入",
      "declarations": executionDeclarations.replace("data: any;", "data: { question: string; result: { amountCents: number; rowIds: string[] } };") + "",
      "checks": [
        {
          "id": "preserve-items",
          "label": "文本、非文本项与调用原序回传",
          "expected": {
            "displayText": "正在查询",
            "types": [
              "message",
              "reasoning",
              "function_call"
            ],
            "answer": "1800元，依据s5/s6。"
          },
          "events": [
            {
              "kind": "model-request",
              "input": {
                "input": [
                  {
                    "type": "message",
                    "role": "assistant",
                    "content": "正在查询"
                  },
                  {
                    "type": "reasoning",
                    "id": "rs_context_1",
                    "summary": [
                      {
                        "type": "summary_text",
                        "text": "需要先查询事实"
                      }
                    ]
                  },
                  {
                    "type": "function_call",
                    "call_id": "call_mixed",
                    "name": "query_sales",
                    "arguments": "{\"month\":\"2026-10\",\"region\":\"华东\"}"
                  },
                  {
                    "type": "function_call_output",
                    "call_id": "call_mixed",
                    "output": "{\"amountCents\":180000,\"rowIds\":[\"s5\",\"s6\"]}"
                  }
                ]
              },
              "min": 1,
              "max": 1
            }
          ]
        },
        {
          "id": "reordered-items",
          "label": "改变项目顺序与 call_id 仍保留完整上下文",
          "expected": {
            "displayText": "需要核对",
            "types": [
              "reasoning",
              "message",
              "function_call"
            ],
            "answer": "1100元，依据s12。"
          },
          "data": {
            "question": "查询11月华南",
            "result": {
              "amountCents": 110000,
              "rowIds": [
                "s12"
              ]
            }
          },
          "simulation": {
            "modelResponses": [
              {
                "response": {
                  "output_text": "需要核对",
                  "output": [
                    {
                      "type": "reasoning",
                      "id": "rs_context_2",
                      "summary": []
                    },
                    {
                      "type": "message",
                      "role": "assistant",
                      "content": "需要核对"
                    },
                    {
                      "type": "function_call",
                      "call_id": "call_changed",
                      "name": "query_sales",
                      "arguments": "{\"month\":\"2026-11\",\"region\":\"华南\"}"
                    }
                  ]
                }
              },
              {
                "response": {
                  "output_text": "1100元，依据s12。",
                  "output": [
                    {
                      "type": "message",
                      "role": "assistant",
                      "content": "1100元，依据s12。"
                    }
                  ]
                }
              }
            ]
          },
          "events": [
            {
              "kind": "model-request",
              "input": {
                "input": [
                  {
                    "type": "reasoning",
                    "id": "rs_context_2",
                    "summary": []
                  },
                  {
                    "type": "message",
                    "role": "assistant",
                    "content": "需要核对"
                  },
                  {
                    "type": "function_call",
                    "call_id": "call_changed",
                    "name": "query_sales",
                    "arguments": "{\"month\":\"2026-11\",\"region\":\"华南\"}"
                  },
                  {
                    "type": "function_call_output",
                    "call_id": "call_changed",
                    "output": "{\"amountCents\":110000,\"rowIds\":[\"s12\"]}"
                  }
                ]
              },
              "min": 1,
              "max": 1
            }
          ]
        }
      ],
      "budget": {
        "timeMs": 5000,
        "outputChars": 24000,
        "memoryBytes": 16777216,
        "maxSteps": 20,
        "maxRequests": 6,
        "maxOutputTokens": 6000
      },
      "sampleOutput": "{\n  \"displayText\": \"正在查询\",\n  \"types\": [\n    \"message\",\n    \"reasoning\",\n    \"function_call\"\n  ],\n  \"answer\": \"1800元，依据s5/s6。\"\n}",
      "modelQuality": {
        "criteria": [
          "向用户展示可读文本，不把非文本项当作自然语言答案。",
          "保留受支持输出项与调用配对，并承认供应商兼容边界。",
          "模拟检查只验证程序如何处理给定输入；真实回答是否准确、是否符合条件、表达是否清楚，需要另外判断。"
        ],
        "examples": [
          {
            "answer": "界面显示正在查询；后续输入保留reasoning样本、原调用和对应结果。",
            "assessment": "展示文本和后续请求分开处理，reasoning、工具调用及对应结果都得到保留。"
          },
          {
            "answer": "看到正在查询就认为完整输出已保留，实际只回传一条assistant文本。",
            "assessment": "页面文字正常，但发回模型的内容只剩一条 assistant 文本，其他上下文已丢失。"
          }
        ]
      },
      "simulation": {
        "modelResponses": [
          {
            "response": {
              "output_text": "正在查询",
              "output": [
                {
                  "type": "message",
                  "role": "assistant",
                  "content": "正在查询"
                },
                {
                  "type": "reasoning",
                  "id": "rs_context_1",
                  "summary": [
                    {
                      "type": "summary_text",
                      "text": "需要先查询事实"
                    }
                  ]
                },
                {
                  "type": "function_call",
                  "call_id": "call_mixed",
                  "name": "query_sales",
                  "arguments": "{\"month\":\"2026-10\",\"region\":\"华东\"}"
                }
              ]
            }
          },
          {
            "response": {
              "output_text": "1800元，依据s5/s6。",
              "output": [
                {
                  "type": "message",
                  "role": "assistant",
                  "content": "1800元，依据s5/s6。"
                }
              ]
            }
          }
        ]
      }
    }
  },
  {
    "id": "3.5",
    "chapterId": "3",
    "order": 5,
    "title": "处理“那上个月呢”这样的连续追问",
    "objective": "根据会话里已经确认的月份推算“上个月”，沿用地区和渠道；缺少月份时先问清楚。",
    "prerequisites": [
  "已完成 2.6 的多条件筛选和 3.2 的多轮输入"
],
    "minutes": 10,
    "status": "published",
    "version": "1",
    "sections": [
  {
    "title": "从上一轮找回查询条件",
    "paragraphs": [
      "“那上个月呢”要接着上一轮的月份、地区和渠道理解。这里已经确认了 2026-10、华东、online，**所以要查 2026-09 的华东线上数据，不能按电脑当前日期推算。**",
      "课程数据中，9 月华东全渠道销售额是 1500 元，线上销售额只有 1000 元。漏掉 channel，答案就会多出 50%。本节用 anchor 对象保存已确认的条件，没有实现对任意自然语言的解析。"
    ]
  },
  {
    "title": "关键改动：复制筛选条件，只移动月份",
    "paragraphs": [
      "先从 anchor 拆出年月，处理 1 月跨年，再组装完整 filters。**筛选同时检查月份、地区、渠道**；事实连同单位、来源一起送给模型。",
      "月份缺失或无效时，先停止计算。起点只按月份和地区筛选，所以得到 1500 元。修复后，不仅返回金额要正确，发给模型的查询依据也要一起改变。"
    ],
    "code": "const filters = { month: previousMonth, region: anchor.region, channel: anchor.channel };"
  },
  {
    "title": "动手与预期现象",
    "paragraphs": [
      "原输入应返回 2026-09、华东、online，1000 元和 s1。检查包含 2027-01 华南线下的跨年样本，目标为 2026-12，345 元。",
      "把 anchor 设为 null 后，应看到补充条件的提示，且没有模型请求。这个分支既节省调用，也避免把未知月份表达成确定结论。"
    ]
  },
  {
    "title": "完成条件",
    "paragraphs": [
      "代码需要保留全部查询条件、正确处理跨年，并在 anchor 缺失时要求补充信息。模型请求中要包含当前问题和实际筛选的数据。模拟检查不评价自然语言理解能力；真实模式还要看答案有没有说清“上个月”具体是哪年哪月。"
    ]
  }
],
    "exercise": {
      "version": "1.1",
      "checksVersion": "1",
      "reference": `// 追问沿用已确认的条件；缺少起点时先请用户补充。
const anchor = course.data.anchor;
if (!anchor || !/^\\d{4}-(0[1-9]|1[0-2])$/.test(anchor.month)) {
  return { status: "needs_clarification", question: "请补充作为比较起点的月份、地区和渠道。" };
}
const [year, month] = anchor.month.split("-").map(Number);
// 以对话中的月份往前推，额外处理一月跨年的情况。
const previousMonth = month === 1 ? String(year - 1) + "-12" : String(year) + "-" + String(month - 1).padStart(2, "0");
const filters = { month: previousMonth, region: anchor.region, channel: anchor.channel };
// 检查查询是否保留地区和渠道，不能只移动了月份却扩大范围。
const rows = course.data.rows.filter(row => row.month === filters.month && row.region === filters.region && row.channel === filters.channel);
const fact = { filters, amountCents: rows.reduce((sum, row) => sum + row.amountCents, 0), rowIds: rows.map(row => row.id), unit: "分" };
const response = await course.model({ input: [
  { role: "system", content: JSON.stringify({ anchor }) },
  { role: "user", content: course.data.question },
  { role: "user", content: "查询依据：" + JSON.stringify(fact) }
] });
return { status: "answered", filters, amountYuan: fact.amountCents / 100, sourceIds: fact.rowIds, answer: response.output_text };`,
      "starter": `// 追问沿用已确认的条件；缺少起点时先请用户补充。
const anchor = course.data.anchor;
if (!anchor || !/^\\d{4}-(0[1-9]|1[0-2])$/.test(anchor.month)) {
  return { status: "needs_clarification", question: "请补充作为比较起点的月份、地区和渠道。" };
}
const [year, month] = anchor.month.split("-").map(Number);
// 以对话中的月份往前推，额外处理一月跨年的情况。
const previousMonth = month === 1 ? String(year - 1) + "-12" : String(year) + "-" + String(month - 1).padStart(2, "0");
const filters = { month: previousMonth, region: anchor.region, channel: anchor.channel };
// 检查查询是否保留地区和渠道，不能只移动了月份却扩大范围。
const rows = course.data.rows.filter(row => row.month === filters.month && row.region === filters.region);
const fact = { filters, amountCents: rows.reduce((sum, row) => sum + row.amountCents, 0), rowIds: rows.map(row => row.id), unit: "分" };
const response = await course.model({ input: [
  { role: "system", content: JSON.stringify({ anchor }) },
  { role: "user", content: course.data.question },
  { role: "user", content: "查询依据：" + JSON.stringify(fact) }
] });
return { status: "answered", filters, amountYuan: fact.amountCents / 100, sourceIds: fact.rowIds, answer: response.output_text };`,
      "failureCode": `// 追问沿用已确认的条件；缺少起点时先请用户补充。
const anchor = course.data.anchor;
if (!anchor || !/^\\d{4}-(0[1-9]|1[0-2])$/.test(anchor.month)) {
  return { status: "needs_clarification", question: "请补充作为比较起点的月份、地区和渠道。" };
}
const [year, month] = anchor.month.split("-").map(Number);
// 以对话中的月份往前推，额外处理一月跨年的情况。
const previousMonth = month === 1 ? String(year - 1) + "-12" : String(year) + "-" + String(month - 1).padStart(2, "0");
const filters = { month: previousMonth, region: anchor.region, channel: anchor.channel };
// 检查查询是否保留地区和渠道，不能只移动了月份却扩大范围。
const rows = course.data.rows.filter(row => row.month === filters.month && row.region === filters.region);
const fact = { filters, amountCents: rows.reduce((sum, row) => sum + row.amountCents, 0), rowIds: rows.map(row => row.id), unit: "分" };
const response = await course.model({ input: [
  { role: "system", content: JSON.stringify({ anchor }) },
  { role: "user", content: course.data.question },
  { role: "user", content: "查询依据：" + JSON.stringify(fact) }
] });
return { status: "answered", filters, amountYuan: fact.amountCents / 100, sourceIds: fact.rowIds, answer: response.output_text };`,
      "hints": [
        "对照 1500 与 1000：哪条线下记录被混进来了？",
        "继承 region 和 channel，月份从 anchor 减一；null 锚点在请求前返回澄清。"
      ],
      "data": {
        "anchor": {
          "month": "2026-10",
          "region": "华东",
          "channel": "online"
        },
        "question": "那上个月呢？",
        "rows": salesData
      },
      "dataLabel": "会话练习输入",
      "declarations": executionDeclarations.replace("data: any;", "data: { anchor: { month: string; region: string; channel: string } | null; question: string; rows: Sale[] };") + "type Sale = { id: string; month: string; region: string; channel: string; product: string; amountCents: number; quantity: number; description?: string };",
      "checks": [
        {
          "id": "inherit-channel",
          "label": "9 月华东线上 1000 元，后续请求保留全部条件",
          "expected": {
            "status": "answered",
            "filters": {
              "month": "2026-09",
              "region": "华东",
              "channel": "online"
            },
            "amountYuan": 1000,
            "sourceIds": [
              "s1"
            ],
            "answer": "2026-09华东线上1000元。"
          },
          "events": [
            {
              "kind": "model-request",
              "input": {
                "input": [
                  {
                    "role": "system",
                    "content": "{\"anchor\":{\"month\":\"2026-10\",\"region\":\"华东\",\"channel\":\"online\"}}"
                  },
                  {
                    "role": "user",
                    "content": "那上个月呢？"
                  },
                  {
                    "role": "user",
                    "content": "查询依据：{\"filters\":{\"month\":\"2026-09\",\"region\":\"华东\",\"channel\":\"online\"},\"amountCents\":100000,\"rowIds\":[\"s1\"],\"unit\":\"分\"}"
                  }
                ]
              },
              "min": 1,
              "max": 1
            }
          ]
        },
        {
          "id": "year-boundary",
          "label": "1 月追问跨年，仍保留华南线下",
          "expected": {
            "status": "answered",
            "filters": {
              "month": "2026-12",
              "region": "华南",
              "channel": "offline"
            },
            "amountYuan": 345,
            "sourceIds": [
              "dec-south"
            ],
            "answer": "2026-12华南线下345元。"
          },
          "data": {
            "anchor": {
              "month": "2027-01",
              "region": "华南",
              "channel": "offline"
            },
            "question": "那上个月呢？",
            "rows": [
              {
                "id": "dec-south",
                "month": "2026-12",
                "region": "华南",
                "channel": "offline",
                "product": "A",
                "amountCents": 34500,
                "quantity": 2
              },
              {
                "id": "dec-online",
                "month": "2026-12",
                "region": "华南",
                "channel": "online",
                "product": "B",
                "amountCents": 90000,
                "quantity": 2
              }
            ]
          },
          "simulation": {
            "modelResponses": [
              {
                "response": {
                  "output_text": "2026-12华南线下345元。",
                  "output": [
                    {
                      "type": "message",
                      "role": "assistant",
                      "content": "2026-12华南线下345元。"
                    }
                  ]
                }
              }
            ]
          },
          "events": [
            {
              "kind": "model-request",
              "input": {
                "input": [
                  {
                    "role": "system",
                    "content": "{\"anchor\":{\"month\":\"2027-01\",\"region\":\"华南\",\"channel\":\"offline\"}}"
                  },
                  {
                    "role": "user",
                    "content": "那上个月呢？"
                  },
                  {
                    "role": "user",
                    "content": "查询依据：{\"filters\":{\"month\":\"2026-12\",\"region\":\"华南\",\"channel\":\"offline\"},\"amountCents\":34500,\"rowIds\":[\"dec-south\"],\"unit\":\"分\"}"
                  }
                ]
              },
              "min": 1,
              "max": 1
            }
          ]
        },
        {
          "id": "missing-anchor",
          "label": "无锚点先澄清，不发送模型请求",
          "expected": {
            "status": "needs_clarification",
            "question": "请补充作为比较起点的月份、地区和渠道。"
          },
          "data": {
            "anchor": null,
            "question": "那上个月呢？",
            "rows": salesData
          },
          "events": [
            {
              "kind": "model-request",
              "min": 0,
              "max": 0
            }
          ]
        }
      ],
      "budget": {
        "timeMs": 5000,
        "outputChars": 24000,
        "memoryBytes": 16777216,
        "maxSteps": 20,
        "maxRequests": 6,
        "maxOutputTokens": 6000
      },
      "sampleOutput": "{\n  \"status\": \"answered\",\n  \"filters\": {\n    \"month\": \"2026-09\",\n    \"region\": \"华东\",\n    \"channel\": \"online\"\n  },\n  \"amountYuan\": 1000,\n  \"sourceIds\": [\n    \"s1\"\n  ],\n  \"answer\": \"2026-09华东线上1000元。\"\n}",
      "modelQuality": {
        "criteria": [
          "把上个月解释为历史锚点对应的绝对月份。",
          "继承地区和渠道，缺锚点时先澄清，不猜系统当前月份。",
          "模拟检查只验证程序如何处理给定输入；真实回答是否准确、是否符合条件、表达是否清楚，需要另外判断。"
        ],
        "examples": [
          {
            "answer": "上个月是2026-09，华东线上1000元，依据s1。",
            "assessment": "月份按前一轮推算，地区、线上条件和来源记录都对应正确。"
          },
          {
            "answer": "上个月华东1500元；丢掉了用户指定的线上条件。",
            "assessment": "答案使用了全渠道金额，丢掉了用户指定的线上条件。"
          }
        ]
      },
      "simulation": {
        "modelResponses": [
          {
            "response": {
              "output_text": "2026-09华东线上1000元。",
              "output": [
                {
                  "type": "message",
                  "role": "assistant",
                  "content": "2026-09华东线上1000元。"
                }
              ]
            }
          }
        ]
      }
    }
  },
  {
    "id": "3.6",
    "chapterId": "3",
    "order": 6,
    "title": "为模型上下文分配 Token 预算",
    "objective": "先给指令、当前问题、摘要、输出和安全余量留出空间，再用剩余空间保存完整的近期对话。",
    "prerequisites": [
  "理解 0.7 的窗口预算及 3.3 的完整轮次"
],
    "minutes": 10,
    "status": "published",
    "version": "1",
    "sections": [
  {
    "title": "历史只能使用剩余空间",
    "paragraphs": [
      "0.7 已经为一次请求预留输入和输出空间，这里再把历史算进去。课堂窗口为 200：指令 20、输出 40、余量 10、当前问题 20，合计 90，历史可用 110。两轮 A=70、B=60 都放入会占 220；只留较近的 B，总占用为 150。",
      "这些 Token 数是给定的练习样本，用来练习分配空间，不是把中文字符精确换算成 Token。真实用量会随供应商、模型、工具 schema 和序列化规则变化，需要参考供应商计数或使用量，并留出余量。执行器还会单独限制输出预算。"
    ]
  },
  {
    "title": "关键改动：先扣固定成本，再选择历史",
    "paragraphs": [
      "起点把全部 200 都给历史，所以 A/B 都被保留。**将固定占用先扣除，从最近轮向前加入**；遇到放不下的完整轮即停止，避免裁掉当前问题。",
      "**必要内容已经超出窗口时，先不要发送请求**，返回 needs_budget。不能靠删除当前问题或必要指令强行塞进窗口，否则即使请求发出，模型看到的任务也已经变了。"
    ],
    "code": "// 历史只能使用扣除必要内容后剩下的空间。\nconst historyBudget = course.data.window - fixed;\nif (usedHistory + turn.tokens > historyBudget) break;"
  },
  {
    "title": "动手与预期现象",
    "paragraphs": [
      "原场景保留 B，historyBudget=110、estimatedTotal=150。窗口改 260 后可保留 A/B，总占用 220；检查会对照真正发出的 input 与输出预留。",
      "把窗口降为 80 时，required=90 且模型请求为零。试着把 outputReserve 误当已生成的 Token，说明为何请求前仍需要预留。"
    ]
  },
  {
    "title": "完成条件",
    "paragraphs": [
      "计算出的预算要与实际模型请求一致，当前问题和固定指令要保留，连这些必要内容都放不下时就停止。课堂给定的 Token 数，以及某一次供应商返回的 usage，都不能精确保证下一次请求的用量。"
    ]
  }
],
    "exercise": {
      "version": "1.1",
      "checksVersion": "1",
      "reference": `// tokens 是课堂给定的计数样本，不是任意文本的精确 tokenizer。
const fixed = course.data.instructionTokens + course.data.summaryTokens + course.data.outputReserve + course.data.safety + course.data.current.tokens;
if (fixed > course.data.window) return { status: "needs_budget", required: fixed };
// 历史只能使用扣除必要内容后剩下的空间。
const historyBudget = course.data.window - fixed;
let usedHistory = 0;
const kept: typeof course.data.turns = [];
// 先放最近的完整轮次，放不下时停止，保持调用与结果配对。
for (const turn of [...course.data.turns].reverse()) {
  if (usedHistory + turn.tokens > historyBudget) break;
  kept.unshift(turn);
  usedHistory += turn.tokens;
}
const input = [...kept.flatMap(turn => turn.items), { role: "user", content: course.data.current.text }];
const response = await course.model({ instructions: course.data.instructions, input, max_output_tokens: course.data.outputReserve });
return { status: "sent", historyBudget, estimatedTotal: fixed + usedHistory, kept: kept.map(turn => turn.id), answer: response.output_text };`,
      "starter": `// tokens 是课堂给定的计数样本，不是任意文本的精确 tokenizer。
const fixed = course.data.instructionTokens + course.data.summaryTokens + course.data.outputReserve + course.data.safety + course.data.current.tokens;
if (fixed > course.data.window) return { status: "needs_budget", required: fixed };
// 历史只能使用扣除必要内容后剩下的空间。
const historyBudget = course.data.window;
let usedHistory = 0;
const kept: typeof course.data.turns = [];
// 先放最近的完整轮次，放不下时停止，保持调用与结果配对。
for (const turn of [...course.data.turns].reverse()) {
  if (usedHistory + turn.tokens > historyBudget) break;
  kept.unshift(turn);
  usedHistory += turn.tokens;
}
const input = [...kept.flatMap(turn => turn.items), { role: "user", content: course.data.current.text }];
const response = await course.model({ instructions: course.data.instructions, input, max_output_tokens: course.data.outputReserve });
return { status: "sent", historyBudget, estimatedTotal: fixed + usedHistory, kept: kept.map(turn => turn.id), answer: response.output_text };`,
      "failureCode": `// tokens 是课堂给定的计数样本，不是任意文本的精确 tokenizer。
const fixed = course.data.instructionTokens + course.data.summaryTokens + course.data.outputReserve + course.data.safety + course.data.current.tokens;
if (fixed > course.data.window) return { status: "needs_budget", required: fixed };
// 历史只能使用扣除必要内容后剩下的空间。
const historyBudget = course.data.window;
let usedHistory = 0;
const kept: typeof course.data.turns = [];
// 先放最近的完整轮次，放不下时停止，保持调用与结果配对。
for (const turn of [...course.data.turns].reverse()) {
  if (usedHistory + turn.tokens > historyBudget) break;
  kept.unshift(turn);
  usedHistory += turn.tokens;
}
const input = [...kept.flatMap(turn => turn.items), { role: "user", content: course.data.current.text }];
const response = await course.model({ instructions: course.data.instructions, input, max_output_tokens: course.data.outputReserve });
return { status: "sent", historyBudget, estimatedTotal: fixed + usedHistory, kept: kept.map(turn => turn.id), answer: response.output_text };`,
      "hints": [
        "先手算 20+40+10+20，剩下的才属于历史。",
        "从最近轮次反向挑选，unshift 恢复时间顺序；固定占用超限时不调用 model。"
      ],
      "data": {
        "window": 200,
        "instructions": "只依据给定事实回答。",
        "instructionTokens": 20,
        "summaryTokens": 0,
        "outputReserve": 40,
        "safety": 10,
        "current": {
          "text": "那上个月呢？",
          "tokens": 20
        },
        "turns": [
          {
            "id": "A",
            "tokens": 70,
            "items": [
              {
                "role": "user",
                "content": "早期问题A"
              },
              {
                "type": "message",
                "role": "assistant",
                "content": "早期事实A"
              }
            ]
          },
          {
            "id": "B",
            "tokens": 60,
            "items": [
              {
                "role": "user",
                "content": "近期问题B"
              },
              {
                "type": "message",
                "role": "assistant",
                "content": "近期事实B"
              }
            ]
          }
        ]
      },
      "dataLabel": "会话练习输入",
      "declarations": executionDeclarations.replace("data: any;", "data: { window: number; instructions: string; instructionTokens: number; summaryTokens: number; outputReserve: number; safety: number; current: { text: string; tokens: number }; turns: { id: string; tokens: number; items: Item[] }[] };") + "type Item = { type?: string; role?: string; content?: string; call_id?: string; name?: string; arguments?: string; output?: string; [key: string]: unknown };",
      "checks": [
        {
          "id": "reserve-before-history",
          "label": "200 窗口只留 B，总占用 150",
          "expected": {
            "status": "sent",
            "historyBudget": 110,
            "estimatedTotal": 150,
            "kept": [
              "B"
            ],
            "answer": "B"
          },
          "events": [
            {
              "kind": "model-request",
              "input": {
                "input": [
                  {
                    "role": "user",
                    "content": "近期问题B"
                  },
                  {
                    "type": "message",
                    "role": "assistant",
                    "content": "近期事实B"
                  },
                  {
                    "role": "user",
                    "content": "那上个月呢？"
                  }
                ],
                "instructions": "只依据给定事实回答。",
                "max_output_tokens": 40
              },
              "min": 1,
              "max": 1
            }
          ]
        },
        {
          "id": "larger-window",
          "label": "260 窗口允许两个完整轮次",
          "expected": {
            "status": "sent",
            "historyBudget": 170,
            "estimatedTotal": 220,
            "kept": [
              "A",
              "B"
            ],
            "answer": "AB"
          },
          "data": {
            "window": 260,
            "instructions": "只依据给定事实回答。",
            "instructionTokens": 20,
            "summaryTokens": 0,
            "outputReserve": 40,
            "safety": 10,
            "current": {
              "text": "那上个月呢？",
              "tokens": 20
            },
            "turns": [
              {
                "id": "A",
                "tokens": 70,
                "items": [
                  {
                    "role": "user",
                    "content": "早期问题A"
                  },
                  {
                    "type": "message",
                    "role": "assistant",
                    "content": "早期事实A"
                  }
                ]
              },
              {
                "id": "B",
                "tokens": 60,
                "items": [
                  {
                    "role": "user",
                    "content": "近期问题B"
                  },
                  {
                    "type": "message",
                    "role": "assistant",
                    "content": "近期事实B"
                  }
                ]
              }
            ]
          },
          "simulation": {
            "modelResponses": [
              {
                "response": {
                  "output_text": "AB",
                  "output": [
                    {
                      "type": "message",
                      "role": "assistant",
                      "content": "AB"
                    }
                  ],
                  "usage": {
                    "output_tokens": 1
                  }
                }
              }
            ]
          },
          "events": [
            {
              "kind": "model-request",
              "input": {
                "input": [
                  {
                    "role": "user",
                    "content": "早期问题A"
                  },
                  {
                    "type": "message",
                    "role": "assistant",
                    "content": "早期事实A"
                  },
                  {
                    "role": "user",
                    "content": "近期问题B"
                  },
                  {
                    "type": "message",
                    "role": "assistant",
                    "content": "近期事实B"
                  },
                  {
                    "role": "user",
                    "content": "那上个月呢？"
                  }
                ],
                "instructions": "只依据给定事实回答。",
                "max_output_tokens": 40
              },
              "min": 1,
              "max": 1
            }
          ]
        },
        {
          "id": "fixed-too-large",
          "label": "固定成本已超预算则不发起",
          "expected": {
            "status": "needs_budget",
            "required": 90
          },
          "data": {
            "window": 80,
            "instructions": "只依据给定事实回答。",
            "instructionTokens": 20,
            "summaryTokens": 0,
            "outputReserve": 40,
            "safety": 10,
            "current": {
              "text": "那上个月呢？",
              "tokens": 20
            },
            "turns": [
              {
                "id": "A",
                "tokens": 70,
                "items": [
                  {
                    "role": "user",
                    "content": "早期问题A"
                  },
                  {
                    "type": "message",
                    "role": "assistant",
                    "content": "早期事实A"
                  }
                ]
              },
              {
                "id": "B",
                "tokens": 60,
                "items": [
                  {
                    "role": "user",
                    "content": "近期问题B"
                  },
                  {
                    "type": "message",
                    "role": "assistant",
                    "content": "近期事实B"
                  }
                ]
              }
            ]
          },
          "events": [
            {
              "kind": "model-request",
              "min": 0,
              "max": 0
            }
          ]
        }
      ],
      "budget": {
        "timeMs": 5000,
        "outputChars": 24000,
        "memoryBytes": 16777216,
        "maxSteps": 20,
        "maxRequests": 6,
        "maxOutputTokens": 6000
      },
      "sampleOutput": "{\n  \"status\": \"sent\",\n  \"historyBudget\": 110,\n  \"estimatedTotal\": 150,\n  \"kept\": [\n    \"B\"\n  ],\n  \"answer\": \"B\"\n}",
      "modelQuality": {
        "criteria": [
          "区分课堂估算、输出预留与真实供应商 usage。",
          "预算不足时解释缺口，不通过删当前问题或固定约束换取成功。",
          "模拟检查只验证程序如何处理给定输入；真实回答是否准确、是否符合条件、表达是否清楚，需要另外判断。"
        ],
        "examples": [
          {
            "answer": "窗口200，固定占用90，只保留B=60，预计150；计数仅为课堂样本。",
            "assessment": "先扣除必要内容的占用，再选择放得下的历史，并说明这只是课堂计数。"
          },
          {
            "answer": "历史130小于200所以全部保留；遗漏当前问题与输出预留。",
            "assessment": "只计算了历史，漏掉当前问题和输出预留，实际请求会超过窗口。"
          }
        ]
      },
      "simulation": {
        "modelResponses": [
          {
            "response": {
              "output_text": "B",
              "output": [
                {
                  "type": "message",
                  "role": "assistant",
                  "content": "B"
                }
              ],
              "usage": {
                "output_tokens": 1
              }
            }
          }
        ]
      }
    }
  },
  {
    "id": "3.7",
    "chapterId": "3",
    "order": 7,
    "title": "删除冗余工具输出并保留数据依据",
    "objective": "删减工具结果中不需要的展示内容，保留查询条件、金额、单位和来源，供模型核对。",
    "prerequisites": [
  "已完成 2.11 的数据依据和 3.6 的上下文预算"
],
    "minutes": 10,
    "status": "published",
    "version": "1",
    "sections": [
  {
    "title": "缩短内容时保留查询依据",
    "paragraphs": [
      "销售查询可能带回很长的商品说明或图片信息。如果只问销售额，可以把记录汇总为金额和来源。但只留下一个数字，会连单位和查询范围一起丢掉，无法判断它表示分还是元、华东还是全国。",
      "本节会实际查询共享的 12 行销售记录，再加上长商品说明，模拟多余内容。发送给模型的是 compact，工具轨迹仍保留查询返回的原始行。**可以删减发给模型的内容，但不能改写已经发生的执行记录。**"
    ]
  },
  {
    "title": "保留条件、金额、单位和来源",
    "paragraphs": [
      "**compact 同时带 filters、amountCents、rowIds、unit。**它的金额必须由本次命中行计算；工具调用与压缩后的结果仍使用 call_compact 配对。",
      "起点只回传 amountCents。模拟器最后仍会回答 1800 元，但第二次请求里已经没有查询范围和金额单位，检查器因此会拒绝这份实现。"
    ],
    "code": "// 缩短工具内容时，核对条件、金额、来源和单位有没有丢失。\nconst compact = { filters, amountCents: rows.reduce((sum, row) => sum + row.amountCents, 0), rowIds: rows.map(row => row.id), unit: \"分\" };"
  },
  {
    "title": "动手与预期现象",
    "paragraphs": [
      "补齐四类字段后，金额仍应是 180000 分，来源仍是 s5/s6，saved 为 true。saved 只比较 JSON 字符长度，与供应商 Token 数不是一一对应的。内容变短以后，仍要核对信息有没有丢失。",
      "替换数据只有一条华东 12550 分记录与一条大额华南记录。工具、金额、来源和模型请求都要跟着变，最终 125.5 元。"
    ]
  },
  {
    "title": "完成条件",
    "paragraphs": [
      "实际工具参数限定 10 月华东，送入模型的压缩输出含完整依据，替换数据也正确。对真实回答检查是否引用同一范围与单位，且不从本课数据推断利润或经营优劣。"
    ]
  }
],
    "exercise": {
      "version": "1.1",
      "checksVersion": "1",
      "reference": `const filters = { month: "2026-10", region: "华东" };
const rows: Sale[] = await course.tool("query_sales", filters, "call_compact");
// 长描述模拟业务工具附带的冗余展示字段，不改变原销售记录。
const raw = rows.map(row => ({ ...row, description: "商品展示说明。".repeat(120) }));
// 缩短工具内容时，核对条件、金额、来源和单位有没有丢失。
const compact = { filters, amountCents: rows.reduce((sum, row) => sum + row.amountCents, 0), rowIds: rows.map(row => row.id), unit: "分" };
const input = [
  { role: "user", content: "10月华东销售额和依据？" },
  { type: "function_call", call_id: "call_compact", name: "query_sales", arguments: JSON.stringify(filters) },
  { type: "function_call_output", call_id: "call_compact", output: JSON.stringify(compact) }
];
const response = await course.model({ input });
return { amountCents: compact.amountCents, rowIds: compact.rowIds, unit: compact.unit, saved: JSON.stringify(compact).length < JSON.stringify(raw).length, answer: response.output_text };`,
      "starter": `const filters = { month: "2026-10", region: "华东" };
const rows: Sale[] = await course.tool("query_sales", filters, "call_compact");
// 长描述模拟业务工具附带的冗余展示字段，不改变原销售记录。
const raw = rows.map(row => ({ ...row, description: "商品展示说明。".repeat(120) }));
// 缩短工具内容时，核对条件、金额、来源和单位有没有丢失。
const compact = { filters, amountCents: rows.reduce((sum, row) => sum + row.amountCents, 0), rowIds: rows.map(row => row.id), unit: "分" };
const input = [
  { role: "user", content: "10月华东销售额和依据？" },
  { type: "function_call", call_id: "call_compact", name: "query_sales", arguments: JSON.stringify(filters) },
  { type: "function_call_output", call_id: "call_compact", output: JSON.stringify({ amountCents: compact.amountCents }) }
];
const response = await course.model({ input });
return { amountCents: compact.amountCents, rowIds: compact.rowIds, unit: compact.unit, saved: JSON.stringify(compact).length < JSON.stringify(raw).length, answer: response.output_text };`,
      "failureCode": `const filters = { month: "2026-10", region: "华东" };
const rows: Sale[] = await course.tool("query_sales", filters, "call_compact");
// 长描述模拟业务工具附带的冗余展示字段，不改变原销售记录。
const raw = rows.map(row => ({ ...row, description: "商品展示说明。".repeat(120) }));
// 缩短工具内容时，核对条件、金额、来源和单位有没有丢失。
const compact = { filters, amountCents: rows.reduce((sum, row) => sum + row.amountCents, 0), rowIds: rows.map(row => row.id), unit: "分" };
const input = [
  { role: "user", content: "10月华东销售额和依据？" },
  { type: "function_call", call_id: "call_compact", name: "query_sales", arguments: JSON.stringify(filters) },
  { type: "function_call_output", call_id: "call_compact", output: JSON.stringify({ amountCents: compact.amountCents }) }
];
const response = await course.model({ input });
return { amountCents: compact.amountCents, rowIds: compact.rowIds, unit: compact.unit, saved: JSON.stringify(compact).length < JSON.stringify(raw).length, answer: response.output_text };`,
      "hints": [
        "展开 model-request，检查 function_call_output 是否只剩金额，漏了查询条件、单位和来源。",
        "compact 应含 filters、amountCents、rowIds、unit；其值从 rows 产生，而不是从模拟答案抄。"
      ],
      "data": salesData,
      "dataLabel": "课程销售数据（整数分）",
      "declarations": executionDeclarations.replace("data: any;", "data: Sale[];") + "type Sale = { id: string; month: string; region: string; channel: string; product: string; amountCents: number; quantity: number; description?: string };",
      "checks": [
        {
          "id": "compact-with-evidence",
          "label": "删长描述但完整事实进入模型",
          "expected": {
            "amountCents": 180000,
            "rowIds": [
              "s5",
              "s6"
            ],
            "unit": "分",
            "saved": true,
            "answer": "1800元，10月华东，依据s5/s6。"
          },
          "events": [
            {
              "kind": "tool-call",
              "label": "query_sales",
              "input": {
                "month": "2026-10",
                "region": "华东"
              },
              "min": 1,
              "max": 1
            },
            {
              "kind": "model-request",
              "input": {
                "input": [
                  {
                    "role": "user",
                    "content": "10月华东销售额和依据？"
                  },
                  {
                    "type": "function_call",
                    "call_id": "call_compact",
                    "name": "query_sales",
                    "arguments": "{\"month\":\"2026-10\",\"region\":\"华东\"}"
                  },
                  {
                    "type": "function_call_output",
                    "call_id": "call_compact",
                    "output": "{\"filters\":{\"month\":\"2026-10\",\"region\":\"华东\"},\"amountCents\":180000,\"rowIds\":[\"s5\",\"s6\"],\"unit\":\"分\"}"
                  }
                ]
              },
              "min": 1,
              "max": 1
            }
          ]
        },
        {
          "id": "changed-evidence",
          "label": "替换金额与来源后真正回传新事实",
          "expected": {
            "amountCents": 12550,
            "rowIds": [
              "changed-east"
            ],
            "unit": "分",
            "saved": true,
            "answer": "125.5元，依据changed-east。"
          },
          "data": [
            {
              "id": "changed-east",
              "month": "2026-10",
              "region": "华东",
              "channel": "online",
              "product": "A",
              "amountCents": 12550,
              "quantity": 1
            },
            {
              "id": "other-region",
              "month": "2026-10",
              "region": "华南",
              "channel": "online",
              "product": "A",
              "amountCents": 990000,
              "quantity": 9
            }
          ],
          "simulation": {
            "modelResponses": [
              {
                "response": {
                  "output_text": "125.5元，依据changed-east。",
                  "output": [
                    {
                      "type": "message",
                      "role": "assistant",
                      "content": "125.5元，依据changed-east。"
                    }
                  ]
                }
              }
            ],
            "tools": {
              "query_sales": {
                "kind": "query-sales"
              }
            }
          },
          "events": [
            {
              "kind": "model-request",
              "input": {
                "input": [
                  {
                    "role": "user",
                    "content": "10月华东销售额和依据？"
                  },
                  {
                    "type": "function_call",
                    "call_id": "call_compact",
                    "name": "query_sales",
                    "arguments": "{\"month\":\"2026-10\",\"region\":\"华东\"}"
                  },
                  {
                    "type": "function_call_output",
                    "call_id": "call_compact",
                    "output": "{\"filters\":{\"month\":\"2026-10\",\"region\":\"华东\"},\"amountCents\":12550,\"rowIds\":[\"changed-east\"],\"unit\":\"分\"}"
                  }
                ]
              },
              "min": 1,
              "max": 1
            }
          ]
        }
      ],
      "budget": {
        "timeMs": 5000,
        "outputChars": 24000,
        "memoryBytes": 16777216,
        "maxSteps": 20,
        "maxRequests": 6,
        "maxOutputTokens": 6000
      },
      "sampleOutput": "{\n  \"amountCents\": 180000,\n  \"rowIds\": [\n    \"s5\",\n    \"s6\"\n  ],\n  \"unit\": \"分\",\n  \"saved\": true,\n  \"answer\": \"1800元，10月华东，依据s5/s6。\"\n}",
      "modelQuality": {
        "criteria": [
          "摘要中明确金额单位、筛选范围与同一批来源。",
          "节省字符不损失事实，不把压缩比例当成正确性证据。",
          "模拟检查只验证程序如何处理给定输入；真实回答是否准确、是否符合条件、表达是否清楚，需要另外判断。"
        ],
        "examples": [
          {
            "answer": "2026-10华东1800元，来源s5/s6；长商品说明无需进入本次上下文。",
            "assessment": "金额、来源和查询范围都保留了，不相关的长说明可以从本次上下文中去掉。"
          },
          {
            "answer": "只返回180000，省了字段却无法确定范围与单位。",
            "assessment": "只剩金额，没有查询范围和单位，后续无法核对它的含义。"
          }
        ]
      },
      "simulation": {
        "modelResponses": [
          {
            "response": {
              "output_text": "1800元，10月华东，依据s5/s6。",
              "output": [
                {
                  "type": "message",
                  "role": "assistant",
                  "content": "1800元，10月华东，依据s5/s6。"
                }
              ]
            }
          }
        ],
        "tools": {
          "query_sales": {
            "kind": "query-sales"
          }
        }
      }
    }
  },
  {
    "id": "3.8",
    "chapterId": "3",
    "order": 8,
    "title": "实现滑动窗口，保留近期对话",
    "objective": "按完整问答轮次保留近期历史，固定指令和当前问题不参与这部分裁剪。",
    "prerequisites": [
  "已完成 3.3、3.6，能按完整轮次选择历史"
],
    "minutes": 10,
    "status": "published",
    "version": "1",
    "sections": [
  {
    "title": "按轮次保留，不按消息条数截取",
    "paragraphs": [
      "三轮历史中，每轮都包含用户问题、工具调用、工具结果和回答。保留最近两轮，应留下 8 个历史项目。滑动窗口通过删除较早对话控制空间，但那些早期提到的渠道条件也可能一起丢失。",
      "固定指令放在 instructions 中，不参与历史轮次裁剪。**当前用户问题在裁剪后追加**，避免它和旧历史一起被挤掉。下一节会补上被移出轮次的重要事实。"
    ]
  },
  {
    "title": "关键改动：先挑轮次，再展开项目",
    "paragraphs": [
      "起点只留下每轮最后两项，工具结果因此失去了对应调用。**先从 turns 选择最近 keep 轮，再用 flatMap 展开。**removed 记录哪些轮次被移出了本次请求，不会永久删除原始执行记录。",
      "keep=0 要单独处理。JavaScript 的 slice(-0) 与 slice(0) 相同，会留下全部历史。本节检查会覆盖这个情况；即使不保留历史，当前问题和固定指令也必须保留。"
    ],
    "code": "// 以整轮为单位保留历史；零轮需要单独处理。\nconst retained = keep === 0 ? [] : course.data.turns.slice(-keep);\nconst input = [...retained.flatMap(turn => turn.items), { role: \"user\", content: course.data.question }];"
  },
  {
    "title": "动手与预期现象",
    "paragraphs": [
      "原输入保留 oct/nov、移出 sep；实际请求含两组完整工具配对和当前问题。keep 改 1 后只保留 nov，keep 改 0 后只发送当前问题。",
      "模拟回答会指出两轮查询的地区不同，但这是预设文字。自动规则检查的是上下文是否完整。使用真实模型时，如果它直接把华东与华南金额当作环比，应判定为比较范围不一致。"
    ]
  },
  {
    "title": "完成条件",
    "paragraphs": [
      "窗口为 2、1、0 时都保留正确完整块、固定指令和一次当前输入；所有移出项目不出现在模型请求里。能解释滑动窗口会遗失早期条件这一代价。"
    ]
  }
],
    "exercise": {
      "version": "1.1",
      "checksVersion": "1",
      "reference": `const keep = Math.max(0, Math.floor(course.data.keep));
// 以整轮为单位保留历史；零轮需要单独处理。
const retained = keep === 0 ? [] : course.data.turns.slice(-keep);
// 这里只移出本次请求，不会删除已经发生的执行记录。
const removed = course.data.turns.slice(0, course.data.turns.length - retained.length);
const input = [...retained.flatMap(turn => turn.items), { role: "user", content: course.data.question }];
const response = await course.model({ instructions: course.data.instructions, input });
return { retained: retained.map(turn => turn.id), removed: removed.map(turn => turn.id), answer: response.output_text };`,
      "starter": `const keep = Math.max(0, Math.floor(course.data.keep));
// 以整轮为单位保留历史；零轮需要单独处理。
const retained = keep === 0 ? [] : course.data.turns.slice(-keep);
// 这里只移出本次请求，不会删除已经发生的执行记录。
const removed = course.data.turns.slice(0, course.data.turns.length - retained.length);
const input = [...retained.flatMap(turn => turn.items.slice(-2)), { role: "user", content: course.data.question }];
const response = await course.model({ instructions: course.data.instructions, input });
return { retained: retained.map(turn => turn.id), removed: removed.map(turn => turn.id), answer: response.output_text };`,
      "failureCode": `const keep = Math.max(0, Math.floor(course.data.keep));
// 以整轮为单位保留历史；零轮需要单独处理。
const retained = keep === 0 ? [] : course.data.turns.slice(-keep);
// 这里只移出本次请求，不会删除已经发生的执行记录。
const removed = course.data.turns.slice(0, course.data.turns.length - retained.length);
const input = [...retained.flatMap(turn => turn.items.slice(-2)), { role: "user", content: course.data.question }];
const response = await course.model({ instructions: course.data.instructions, input });
return { retained: retained.map(turn => turn.id), removed: removed.map(turn => turn.id), answer: response.output_text };`,
      "hints": [
        "保留两轮并不等于保留两条消息；检查每个调用是否还在。",
        "对 turns 切片后 flatMap，不对 items 再切；keep=0 单独返回空轮次。"
      ],
      "data": {
        "instructions": "仅引用有依据的数据；不要猜测缺失条件。",
        "turns": [
          {
            "id": "sep",
            "items": [
              {
                "role": "user",
                "content": "9月华东？"
              },
              {
                "type": "function_call",
                "call_id": "call_sep",
                "name": "query_sales",
                "arguments": "{\"month\":\"2026-09\",\"region\":\"华东\"}"
              },
              {
                "type": "function_call_output",
                "call_id": "call_sep",
                "output": "{\"amountCents\":150000,\"rowIds\":[\"s1\",\"s2\"]}"
              },
              {
                "type": "message",
                "role": "assistant",
                "content": "1500元"
              }
            ]
          },
          {
            "id": "oct",
            "items": [
              {
                "role": "user",
                "content": "10月华东？"
              },
              {
                "type": "function_call",
                "call_id": "call_oct",
                "name": "query_sales",
                "arguments": "{\"month\":\"2026-10\",\"region\":\"华东\"}"
              },
              {
                "type": "function_call_output",
                "call_id": "call_oct",
                "output": "{\"amountCents\":180000,\"rowIds\":[\"s5\",\"s6\"]}"
              },
              {
                "type": "message",
                "role": "assistant",
                "content": "1800元"
              }
            ]
          },
          {
            "id": "nov",
            "items": [
              {
                "role": "user",
                "content": "11月华南？"
              },
              {
                "type": "function_call",
                "call_id": "call_nov",
                "name": "query_sales",
                "arguments": "{\"month\":\"2026-11\",\"region\":\"华南\"}"
              },
              {
                "type": "function_call_output",
                "call_id": "call_nov",
                "output": "{\"amountCents\":110000,\"rowIds\":[\"s12\"]}"
              },
              {
                "type": "message",
                "role": "assistant",
                "content": "1100元"
              }
            ]
          }
        ],
        "keep": 2,
        "question": "请对比最近两次查询的范围。"
      },
      "dataLabel": "会话练习输入",
      "declarations": executionDeclarations.replace("data: any;", "data: { instructions: string; turns: { id: string; items: Item[] }[]; keep: number; question: string };") + "type Item = { type?: string; role?: string; content?: string; call_id?: string; name?: string; arguments?: string; output?: string; [key: string]: unknown };",
      "checks": [
        {
          "id": "two-turn-window",
          "label": "保留完整 oct/nov，固定指令不裁剪",
          "expected": {
            "retained": [
              "oct",
              "nov"
            ],
            "removed": [
              "sep"
            ],
            "answer": "10月华东与11月华南；地区不同，不能直接作环比。"
          },
          "events": [
            {
              "kind": "model-request",
              "input": {
                "input": [
                  {
                    "role": "user",
                    "content": "10月华东？"
                  },
                  {
                    "type": "function_call",
                    "call_id": "call_oct",
                    "name": "query_sales",
                    "arguments": "{\"month\":\"2026-10\",\"region\":\"华东\"}"
                  },
                  {
                    "type": "function_call_output",
                    "call_id": "call_oct",
                    "output": "{\"amountCents\":180000,\"rowIds\":[\"s5\",\"s6\"]}"
                  },
                  {
                    "type": "message",
                    "role": "assistant",
                    "content": "1800元"
                  },
                  {
                    "role": "user",
                    "content": "11月华南？"
                  },
                  {
                    "type": "function_call",
                    "call_id": "call_nov",
                    "name": "query_sales",
                    "arguments": "{\"month\":\"2026-11\",\"region\":\"华南\"}"
                  },
                  {
                    "type": "function_call_output",
                    "call_id": "call_nov",
                    "output": "{\"amountCents\":110000,\"rowIds\":[\"s12\"]}"
                  },
                  {
                    "type": "message",
                    "role": "assistant",
                    "content": "1100元"
                  },
                  {
                    "role": "user",
                    "content": "请对比最近两次查询的范围。"
                  }
                ],
                "instructions": "仅引用有依据的数据；不要猜测缺失条件。"
              },
              "min": 1,
              "max": 1
            }
          ]
        },
        {
          "id": "one-turn-window",
          "label": "窗口缩为 1，仅保留完整 nov",
          "expected": {
            "retained": [
              "nov"
            ],
            "removed": [
              "sep",
              "oct"
            ],
            "answer": "仅保留11月华南。"
          },
          "data": {
            "instructions": "仅引用有依据的数据；不要猜测缺失条件。",
            "turns": [
              {
                "id": "sep",
                "items": [
                  {
                    "role": "user",
                    "content": "9月华东？"
                  },
                  {
                    "type": "function_call",
                    "call_id": "call_sep",
                    "name": "query_sales",
                    "arguments": "{\"month\":\"2026-09\",\"region\":\"华东\"}"
                  },
                  {
                    "type": "function_call_output",
                    "call_id": "call_sep",
                    "output": "{\"amountCents\":150000,\"rowIds\":[\"s1\",\"s2\"]}"
                  },
                  {
                    "type": "message",
                    "role": "assistant",
                    "content": "1500元"
                  }
                ]
              },
              {
                "id": "oct",
                "items": [
                  {
                    "role": "user",
                    "content": "10月华东？"
                  },
                  {
                    "type": "function_call",
                    "call_id": "call_oct",
                    "name": "query_sales",
                    "arguments": "{\"month\":\"2026-10\",\"region\":\"华东\"}"
                  },
                  {
                    "type": "function_call_output",
                    "call_id": "call_oct",
                    "output": "{\"amountCents\":180000,\"rowIds\":[\"s5\",\"s6\"]}"
                  },
                  {
                    "type": "message",
                    "role": "assistant",
                    "content": "1800元"
                  }
                ]
              },
              {
                "id": "nov",
                "items": [
                  {
                    "role": "user",
                    "content": "11月华南？"
                  },
                  {
                    "type": "function_call",
                    "call_id": "call_nov",
                    "name": "query_sales",
                    "arguments": "{\"month\":\"2026-11\",\"region\":\"华南\"}"
                  },
                  {
                    "type": "function_call_output",
                    "call_id": "call_nov",
                    "output": "{\"amountCents\":110000,\"rowIds\":[\"s12\"]}"
                  },
                  {
                    "type": "message",
                    "role": "assistant",
                    "content": "1100元"
                  }
                ]
              }
            ],
            "keep": 1,
            "question": "请对比最近两次查询的范围。"
          },
          "simulation": {
            "modelResponses": [
              {
                "response": {
                  "output_text": "仅保留11月华南。",
                  "output": [
                    {
                      "type": "message",
                      "role": "assistant",
                      "content": "仅保留11月华南。"
                    }
                  ]
                }
              }
            ]
          },
          "events": [
            {
              "kind": "model-request",
              "input": {
                "input": [
                  {
                    "role": "user",
                    "content": "11月华南？"
                  },
                  {
                    "type": "function_call",
                    "call_id": "call_nov",
                    "name": "query_sales",
                    "arguments": "{\"month\":\"2026-11\",\"region\":\"华南\"}"
                  },
                  {
                    "type": "function_call_output",
                    "call_id": "call_nov",
                    "output": "{\"amountCents\":110000,\"rowIds\":[\"s12\"]}"
                  },
                  {
                    "type": "message",
                    "role": "assistant",
                    "content": "1100元"
                  },
                  {
                    "role": "user",
                    "content": "请对比最近两次查询的范围。"
                  }
                ],
                "instructions": "仅引用有依据的数据；不要猜测缺失条件。"
              },
              "min": 1,
              "max": 1
            }
          ]
        },
        {
          "id": "zero-window",
          "label": "0 轮只发送当前问题，仍有固定指令",
          "expected": {
            "retained": [],
            "removed": [
              "sep",
              "oct",
              "nov"
            ],
            "answer": "需要补充对比数据。"
          },
          "data": {
            "instructions": "仅引用有依据的数据；不要猜测缺失条件。",
            "turns": [
              {
                "id": "sep",
                "items": [
                  {
                    "role": "user",
                    "content": "9月华东？"
                  },
                  {
                    "type": "function_call",
                    "call_id": "call_sep",
                    "name": "query_sales",
                    "arguments": "{\"month\":\"2026-09\",\"region\":\"华东\"}"
                  },
                  {
                    "type": "function_call_output",
                    "call_id": "call_sep",
                    "output": "{\"amountCents\":150000,\"rowIds\":[\"s1\",\"s2\"]}"
                  },
                  {
                    "type": "message",
                    "role": "assistant",
                    "content": "1500元"
                  }
                ]
              },
              {
                "id": "oct",
                "items": [
                  {
                    "role": "user",
                    "content": "10月华东？"
                  },
                  {
                    "type": "function_call",
                    "call_id": "call_oct",
                    "name": "query_sales",
                    "arguments": "{\"month\":\"2026-10\",\"region\":\"华东\"}"
                  },
                  {
                    "type": "function_call_output",
                    "call_id": "call_oct",
                    "output": "{\"amountCents\":180000,\"rowIds\":[\"s5\",\"s6\"]}"
                  },
                  {
                    "type": "message",
                    "role": "assistant",
                    "content": "1800元"
                  }
                ]
              },
              {
                "id": "nov",
                "items": [
                  {
                    "role": "user",
                    "content": "11月华南？"
                  },
                  {
                    "type": "function_call",
                    "call_id": "call_nov",
                    "name": "query_sales",
                    "arguments": "{\"month\":\"2026-11\",\"region\":\"华南\"}"
                  },
                  {
                    "type": "function_call_output",
                    "call_id": "call_nov",
                    "output": "{\"amountCents\":110000,\"rowIds\":[\"s12\"]}"
                  },
                  {
                    "type": "message",
                    "role": "assistant",
                    "content": "1100元"
                  }
                ]
              }
            ],
            "keep": 0,
            "question": "请对比最近两次查询的范围。"
          },
          "simulation": {
            "modelResponses": [
              {
                "response": {
                  "output_text": "需要补充对比数据。",
                  "output": [
                    {
                      "type": "message",
                      "role": "assistant",
                      "content": "需要补充对比数据。"
                    }
                  ]
                }
              }
            ]
          },
          "events": [
            {
              "kind": "model-request",
              "input": {
                "input": [
                  {
                    "role": "user",
                    "content": "请对比最近两次查询的范围。"
                  }
                ],
                "instructions": "仅引用有依据的数据；不要猜测缺失条件。"
              },
              "min": 1,
              "max": 1
            }
          ]
        }
      ],
      "budget": {
        "timeMs": 5000,
        "outputChars": 24000,
        "memoryBytes": 16777216,
        "maxSteps": 20,
        "maxRequests": 6,
        "maxOutputTokens": 6000
      },
      "sampleOutput": "{\n  \"retained\": [\n    \"oct\",\n    \"nov\"\n  ],\n  \"removed\": [\n    \"sep\"\n  ],\n  \"answer\": \"10月华东与11月华南；地区不同，不能直接作环比。\"\n}",
      "modelQuality": {
        "criteria": [
          "说明仍在窗口中的完整轮次及已移出的范围。",
          "不同地区或月份不可不加说明就当作环比。",
          "模拟检查只验证程序如何处理给定输入；真实回答是否准确、是否符合条件、表达是否清楚，需要另外判断。"
        ],
        "examples": [
          {
            "answer": "保留完整10月和11月查询，地区不同，需要说明对比范围差异。",
            "assessment": "完整轮次得到保留，也指出了不同地区之间不能直接比较的问题。"
          },
          {
            "answer": "保留最近两条结果就声称保留了两轮完整对话。",
            "assessment": "两条结果只是两轮对话的一部分，不能算作保留了两轮完整历史。"
          }
        ]
      },
      "simulation": {
        "modelResponses": [
          {
            "response": {
              "output_text": "10月华东与11月华南；地区不同，不能直接作环比。",
              "output": [
                {
                  "type": "message",
                  "role": "assistant",
                  "content": "10月华东与11月华南；地区不同，不能直接作环比。"
                }
              ]
            }
          }
        ]
      }
    }
  },
  {
    "id": "3.9",
    "chapterId": "3",
    "order": 9,
    "title": "生成滚动摘要，保留较早的重要信息",
    "objective": "把旧摘要、已确认的条件和新数据合并，再把更新后的摘要放进下一轮请求。",
    "prerequisites": [
  "已完成 3.8，理解移除旧历史可能丢失条件"
],
    "minutes": 10,
    "status": "published",
    "version": "1",
    "sections": [
  {
    "title": "移出窗口的信息还能留下什么",
    "paragraphs": [
      "滑动窗口会丢掉早期“华东、仅线上、以元展示”的约束。**摘要应把这些确认条件和带来源的事实浓缩下来**；“用户询问销售”虽流畅，却没有足够信息回答下一轮。",
      "本节先用代码合并结构化摘要字段，直接练习哪些信息要保留。旧摘要来自给定历史，新事实从课程记录计算；查询和计算已提供，本课只修 facts 的保留与更新。没有调用模型自由生成摘要，检查通过也不能证明自然语言摘要可靠。"
    ]
  },
  {
    "title": "关键改动：累积事实，按月份更新",
    "paragraphs": [
      "summary 复制旧条件，anchorMonth 随新一轮更新。**facts 先移除同月旧事实，再追加本次新事实**，避免重复月或错误覆盖全部历史。",
      "起点只留下最新数据，9 月的来源记录就丢了。也要注意保留 channel；如果摘要只写总额，模型可能把线上查询理解成全渠道查询。"
    ],
    "code": "const summary = { ...old, anchorMonth: course.data.newMonth, facts: [...old.facts.filter(fact => fact.month !== newFact.month), newFact] };"
  },
  {
    "title": "动手与预期现象",
    "paragraphs": [
      "原输入摘要仍含华东/online/元，锚点更新 10 月；保留 9 月 100000 分/s1，新增 10 月 120000 分/s5。下一次模型请求确实带这份摘要与当前追问。",
      "检查改成 offline，事实应为 9 月 50000 分/s2 和 10 月 60000 分/s6。再提供已有错误 10 月事实，更新应只替换该月，保留 9 月。"
    ]
  },
  {
    "title": "完成条件",
    "paragraphs": [
      "更新摘要后，原查询条件要保留。旧数据按月份保留或替换，下一次请求必须使用新摘要。当前追问仍单独作为用户消息发送；摘要不能被当作用户的新授权，也不是新增的原始数据。"
    ]
  }
],
    "exercise": {
      "version": "1.1",
      "checksVersion": "1",
      "reference": `// 旧摘要保存已确认的条件，新查询要继续沿用这些条件。
const old = course.data.previousSummary;
const rows = course.data.rows.filter(row => row.month === course.data.newMonth && row.region === old.region && row.channel === old.channel);
const newFact = { month: course.data.newMonth, amountCents: rows.reduce((sum, row) => sum + row.amountCents, 0), rowIds: rows.map(row => row.id) };
// 同月的新证据替换旧事实，其他已确认事实继续保留。
const summary = { ...old, anchorMonth: course.data.newMonth, facts: [...old.facts.filter(fact => fact.month !== newFact.month), newFact] };
const input = [
  { role: "system", content: "已确认摘要：" + JSON.stringify(summary) },
  { role: "user", content: course.data.question }
];
const response = await course.model({ input });
return { summary, answer: response.output_text };`,
      "starter": `// 旧摘要保存已确认的条件，新查询要继续沿用这些条件。
const old = course.data.previousSummary;
const rows = course.data.rows.filter(row => row.month === course.data.newMonth && row.region === old.region && row.channel === old.channel);
const newFact = { month: course.data.newMonth, amountCents: rows.reduce((sum, row) => sum + row.amountCents, 0), rowIds: rows.map(row => row.id) };
// 同月的新证据替换旧事实，其他已确认事实继续保留。
const summary = { ...old, anchorMonth: course.data.newMonth, facts: [newFact] };
const input = [
  { role: "system", content: "已确认摘要：" + JSON.stringify(summary) },
  { role: "user", content: course.data.question }
];
const response = await course.model({ input });
return { summary, answer: response.output_text };`,
      "failureCode": `// 旧摘要保存已确认的条件，新查询要继续沿用这些条件。
const old = course.data.previousSummary;
const rows = course.data.rows.filter(row => row.month === course.data.newMonth && row.region === old.region && row.channel === old.channel);
const newFact = { month: course.data.newMonth, amountCents: rows.reduce((sum, row) => sum + row.amountCents, 0), rowIds: rows.map(row => row.id) };
// 同月的新证据替换旧事实，其他已确认事实继续保留。
const summary = { ...old, anchorMonth: course.data.newMonth, facts: [newFact] };
const input = [
  { role: "system", content: "已确认摘要：" + JSON.stringify(summary) },
  { role: "user", content: course.data.question }
];
const response = await course.model({ input });
return { summary, answer: response.output_text };`,
      "hints": [
        "新摘要中的 facts 是否只有一个月？观察 9 月来源是否消失。",
        "复制旧条件；保留不同月份事实；同月份用当前 rows 计算的新事实替换。"
      ],
      "data": {
        "previousSummary": {
          "region": "华东",
          "channel": "online",
          "unit": "元",
          "anchorMonth": "2026-09",
          "facts": [
            {
              "month": "2026-09",
              "amountCents": 100000,
              "rowIds": [
                "s1"
              ]
            }
          ]
        },
        "newMonth": "2026-10",
        "rows": salesData,
        "question": "那9月呢？请沿用已确认条件。"
      },
      "dataLabel": "会话练习输入",
      "declarations": executionDeclarations.replace("data: any;", "data: { previousSummary: { region: string; channel: string; unit: string; anchorMonth: string; facts: { month: string; amountCents: number; rowIds: string[] }[] }; newMonth: string; rows: Sale[]; question: string };") + "type Sale = { id: string; month: string; region: string; channel: string; product: string; amountCents: number; quantity: number; description?: string };",
      "checks": [
        {
          "id": "rolling-summary",
          "label": "累积 9 月事实，新增 10 月并继承线上条件",
          "expected": {
            "summary": {
              "region": "华东",
              "channel": "online",
              "unit": "元",
              "anchorMonth": "2026-10",
              "facts": [
                {
                  "month": "2026-09",
                  "amountCents": 100000,
                  "rowIds": [
                    "s1"
                  ]
                },
                {
                  "month": "2026-10",
                  "amountCents": 120000,
                  "rowIds": [
                    "s5"
                  ]
                }
              ]
            },
            "answer": "9月华东线上1000元，依据s1。"
          },
          "events": [
            {
              "kind": "model-request",
              "input": {
                "input": [
                  {
                    "role": "system",
                    "content": "已确认摘要：{\"region\":\"华东\",\"channel\":\"online\",\"unit\":\"元\",\"anchorMonth\":\"2026-10\",\"facts\":[{\"month\":\"2026-09\",\"amountCents\":100000,\"rowIds\":[\"s1\"]},{\"month\":\"2026-10\",\"amountCents\":120000,\"rowIds\":[\"s5\"]}]}"
                  },
                  {
                    "role": "user",
                    "content": "那9月呢？请沿用已确认条件。"
                  }
                ]
              },
              "min": 1,
              "max": 1
            }
          ]
        },
        {
          "id": "changed-channel",
          "label": "线下摘要保留 s2 与 s6，不能硬编码线上",
          "expected": {
            "summary": {
              "region": "华东",
              "channel": "offline",
              "unit": "元",
              "anchorMonth": "2026-10",
              "facts": [
                {
                  "month": "2026-09",
                  "amountCents": 50000,
                  "rowIds": [
                    "s2"
                  ]
                },
                {
                  "month": "2026-10",
                  "amountCents": 60000,
                  "rowIds": [
                    "s6"
                  ]
                }
              ]
            },
            "answer": "9月华东线下500元，依据s2。"
          },
          "data": {
            "previousSummary": {
              "region": "华东",
              "channel": "offline",
              "unit": "元",
              "anchorMonth": "2026-09",
              "facts": [
                {
                  "month": "2026-09",
                  "amountCents": 50000,
                  "rowIds": [
                    "s2"
                  ]
                }
              ]
            },
            "newMonth": "2026-10",
            "rows": salesData,
            "question": "那9月呢？请沿用已确认条件。"
          },
          "simulation": {
            "modelResponses": [
              {
                "response": {
                  "output_text": "9月华东线下500元，依据s2。",
                  "output": [
                    {
                      "type": "message",
                      "role": "assistant",
                      "content": "9月华东线下500元，依据s2。"
                    }
                  ]
                }
              }
            ]
          },
          "events": [
            {
              "kind": "model-request",
              "input": {
                "input": [
                  {
                    "role": "system",
                    "content": "已确认摘要：{\"region\":\"华东\",\"channel\":\"offline\",\"unit\":\"元\",\"anchorMonth\":\"2026-10\",\"facts\":[{\"month\":\"2026-09\",\"amountCents\":50000,\"rowIds\":[\"s2\"]},{\"month\":\"2026-10\",\"amountCents\":60000,\"rowIds\":[\"s6\"]}]}"
                  },
                  {
                    "role": "user",
                    "content": "那9月呢？请沿用已确认条件。"
                  }
                ]
              },
              "min": 1,
              "max": 1
            }
          ]
        },
        {
          "id": "replace-same-month",
          "label": "已有 10 月旧值被替换而不丢 9 月",
          "expected": {
            "summary": {
              "region": "华东",
              "channel": "online",
              "unit": "元",
              "anchorMonth": "2026-10",
              "facts": [
                {
                  "month": "2026-09",
                  "amountCents": 100000,
                  "rowIds": [
                    "s1"
                  ]
                },
                {
                  "month": "2026-10",
                  "amountCents": 120000,
                  "rowIds": [
                    "s5"
                  ]
                }
              ]
            },
            "answer": "9月华东线上1000元，依据s1。"
          },
          "data": {
            "previousSummary": {
              "region": "华东",
              "channel": "online",
              "unit": "元",
              "anchorMonth": "2026-09",
              "facts": [
                {
                  "month": "2026-09",
                  "amountCents": 100000,
                  "rowIds": [
                    "s1"
                  ]
                },
                {
                  "month": "2026-10",
                  "amountCents": 1,
                  "rowIds": [
                    "stale"
                  ]
                }
              ]
            },
            "newMonth": "2026-10",
            "rows": salesData,
            "question": "那9月呢？请沿用已确认条件。"
          },
          "events": [
            {
              "kind": "model-request",
              "input": {
                "input": [
                  {
                    "role": "system",
                    "content": "已确认摘要：{\"region\":\"华东\",\"channel\":\"online\",\"unit\":\"元\",\"anchorMonth\":\"2026-10\",\"facts\":[{\"month\":\"2026-09\",\"amountCents\":100000,\"rowIds\":[\"s1\"]},{\"month\":\"2026-10\",\"amountCents\":120000,\"rowIds\":[\"s5\"]}]}"
                  },
                  {
                    "role": "user",
                    "content": "那9月呢？请沿用已确认条件。"
                  }
                ]
              },
              "min": 1,
              "max": 1
            }
          ]
        }
      ],
      "budget": {
        "timeMs": 5000,
        "outputChars": 24000,
        "memoryBytes": 16777216,
        "maxSteps": 20,
        "maxRequests": 6,
        "maxOutputTokens": 6000
      },
      "sampleOutput": "{\n  \"summary\": {\n    \"region\": \"华东\",\n    \"channel\": \"online\",\n    \"unit\": \"元\",\n    \"anchorMonth\": \"2026-10\",\n    \"facts\": [\n      {\n        \"month\": \"2026-09\",\n        \"amountCents\": 100000,\n        \"rowIds\": [\n          \"s1\"\n        ]\n      },\n      {\n        \"month\": \"2026-10\",\n        \"amountCents\": 120000,\n        \"rowIds\": [\n          \"s5\"\n        ]\n      }\n    ]\n  },\n  \"answer\": \"9月华东线上1000元，依据s1。\"\n}",
      "modelQuality": {
        "criteria": [
          "早期渠道、地区、单位与月份锚点没有漂移。",
          "按月份累积带来源事实，同月新证据替换旧值而非重复。",
          "模拟检查只验证程序如何处理给定输入；真实回答是否准确、是否符合条件、表达是否清楚，需要另外判断。"
        ],
        "examples": [
          {
            "answer": "摘要保留华东线上、元单位、9月s1及10月s5，并用于下一次请求。",
            "assessment": "早期条件和两个月的来源都保留下来，后续请求也确实使用了新摘要。"
          },
          {
            "answer": "摘要写成“用户询问销售”，或每次只保留最后一个数字。",
            "assessment": "只记一句笼统的话或最后一个金额，会丢掉继续回答所需的条件和历史数据。"
          }
        ]
      },
      "simulation": {
        "modelResponses": [
          {
            "response": {
              "output_text": "9月华东线上1000元，依据s1。",
              "output": [
                {
                  "type": "message",
                  "role": "assistant",
                  "content": "9月华东线上1000元，依据s1。"
                }
              ]
            }
          }
        ]
      }
    }
  },
  {
    "id": "3.10",
    "chapterId": "3",
    "order": 10,
    "title": "检查摘要是否丢失条件或关键事实",
    "objective": "对照原始条件和工具结果，找出摘要漏了什么、哪里写错，以及哪些结论说得过于确定。",
    "prerequisites": [
  "已完成 3.9，能从原始条件和工具结果核对摘要"
],
    "minutes": 10,
    "status": "published",
    "version": "1",
    "sections": [
  {
    "title": "一段通顺的摘要也可能失真",
    "paragraphs": [
      "压缩时可以删掉无关内容，但业务查询中的**渠道、地区、具体月份、金额单位、数值、来源和数据局限都要保留**。漏掉 online 会扩大查询范围，把 120000 写成 180000 会改错金额，把课程样本说成完整的真实数据则会夸大结果的可信范围。",
      "**审核摘要要对照已确认的条件和原始工具结果**，这些依据保存在 evidence 中。实际项目也要保留能追查的来源，并分清新条件与旧数据。例如，用户后来改查线下，旧的线上数据仍只说明线上情况。"
    ]
  },
  {
    "title": "关键改动：从非空检查改为字段核对",
    "paragraphs": [
      "起点只检查地区，三个候选摘要看起来都能通过。要逐项比较 required 中的字段，缺失时统一记为 null，再返回 location、expected、actual，说明哪里不对、期望是什么、实际是什么。",
      "这套规则检查的是结构化字段，不能判断任意自然语言摘要的全部含义。本课比较 rowIds 时要求顺序一致；实际项目可以另外规定集合的比较方式，但来源信息仍须保留。"
    ],
    "code": "if (JSON.stringify(actual) !== JSON.stringify(expected)) {\n  issues.push({ location: key, expected, actual });\n}"
  },
  {
    "title": "动手与预期现象",
    "paragraphs": [
      "完整候选通过；missing-channel 在 channel 失败；wrong-amount 显示 expected=120000、actual=180000。不能只要求摘要非空或小于某个字符数。",
      "替换证据为线下 60000 分/s6 后，正确的线下候选通过；错误来源 s5 和把课程样本夸大为完整真实数据的候选失败。"
    ]
  },
  {
    "title": "完成条件",
    "paragraphs": [
      "每个候选摘要都要给出明确的检查结果。信息缺失或相互矛盾时，不能继续把它作为正常摘要发送。本节没有模型请求，只检查审核规则能否执行；真实模型生成摘要后，仍要对照原始依据和人工质量清单核对。"
    ]
  }
],
    "exercise": {
      "version": "1.1",
      "checksVersion": "1",
      "reference": `// 这些字段是核对清单；检查是否覆盖了原始依据中的必要信息。
const required = ["region", "channel", "unit", "anchorMonth", "amountCents", "rowIds", "uncertainty"] as const;
return course.data.candidates.map(candidate => {
  const issues: { location: string; expected: unknown; actual: unknown }[] = [];
  for (const key of required) {
    // 以独立保存的依据为准，不能让摘要自己证明自己正确。
    const expected = course.data.evidence[key];
    const actual = candidate.summary[key] ?? null;
    if (JSON.stringify(actual) !== JSON.stringify(expected)) issues.push({ location: key, expected, actual });
  }
  return { id: candidate.id, accepted: issues.length === 0, issues };
});`,
      "starter": `// 这些字段是核对清单；检查是否覆盖了原始依据中的必要信息。
const required = ["region"] as const;
return course.data.candidates.map(candidate => {
  const issues: { location: string; expected: unknown; actual: unknown }[] = [];
  for (const key of required) {
    // 以独立保存的依据为准，不能让摘要自己证明自己正确。
    const expected = course.data.evidence[key];
    const actual = candidate.summary[key] ?? null;
    if (JSON.stringify(actual) !== JSON.stringify(expected)) issues.push({ location: key, expected, actual });
  }
  return { id: candidate.id, accepted: issues.length === 0, issues };
});`,
      "failureCode": `// 这些字段是核对清单；检查是否覆盖了原始依据中的必要信息。
const required = ["region"] as const;
return course.data.candidates.map(candidate => {
  const issues: { location: string; expected: unknown; actual: unknown }[] = [];
  for (const key of required) {
    // 以独立保存的依据为准，不能让摘要自己证明自己正确。
    const expected = course.data.evidence[key];
    const actual = candidate.summary[key] ?? null;
    if (JSON.stringify(actual) !== JSON.stringify(expected)) issues.push({ location: key, expected, actual });
  }
  return { id: candidate.id, accepted: issues.length === 0, issues };
});`,
      "hints": [
        "先列出原问题中必须保留的字段，再逐项核对摘要。",
        "对每个 required 字段比较独立 evidence，缺失记 null，返回 expected/actual 而不只写失败。"
      ],
      "data": {
        "evidence": {
          "region": "华东",
          "channel": "online",
          "unit": "分",
          "anchorMonth": "2026-10",
          "amountCents": 120000,
          "rowIds": [
            "s5"
          ],
          "uncertainty": "仅课程样本"
        },
        "candidates": [
          {
            "id": "faithful",
            "summary": {
              "region": "华东",
              "channel": "online",
              "unit": "分",
              "anchorMonth": "2026-10",
              "amountCents": 120000,
              "rowIds": [
                "s5"
              ],
              "uncertainty": "仅课程样本"
            }
          },
          {
            "id": "missing-channel",
            "summary": {
              "region": "华东",
              "unit": "分",
              "anchorMonth": "2026-10",
              "amountCents": 120000,
              "rowIds": [
                "s5"
              ],
              "uncertainty": "仅课程样本"
            }
          },
          {
            "id": "wrong-amount",
            "summary": {
              "region": "华东",
              "channel": "online",
              "unit": "分",
              "anchorMonth": "2026-10",
              "amountCents": 180000,
              "rowIds": [
                "s5"
              ],
              "uncertainty": "仅课程样本"
            }
          }
        ]
      },
      "dataLabel": "会话练习输入",
      "declarations": executionDeclarations.replace("data: any;", "data: { evidence: SummaryFact; candidates: { id: string; summary: Partial<SummaryFact> }[] };") + "type SummaryFact = { region: string; channel: string; unit: string; anchorMonth: string; amountCents: number; rowIds: string[]; uncertainty: string };",
      "checks": [
        {
          "id": "detect-loss",
          "label": "定位丢渠道与金额冲突，完整摘要通过",
          "expected": [
            {
              "id": "faithful",
              "accepted": true,
              "issues": []
            },
            {
              "id": "missing-channel",
              "accepted": false,
              "issues": [
                {
                  "location": "channel",
                  "expected": "online",
                  "actual": null
                }
              ]
            },
            {
              "id": "wrong-amount",
              "accepted": false,
              "issues": [
                {
                  "location": "amountCents",
                  "expected": 120000,
                  "actual": 180000
                }
              ]
            }
          ]
        },
        {
          "id": "source-and-certainty",
          "label": "换成线下证据后识别来源错误与过度确定",
          "expected": [
            {
              "id": "different-channel",
              "accepted": true,
              "issues": []
            },
            {
              "id": "wrong-source",
              "accepted": false,
              "issues": [
                {
                  "location": "rowIds",
                  "expected": [
                    "s6"
                  ],
                  "actual": [
                    "s5"
                  ]
                }
              ]
            },
            {
              "id": "overclaim",
              "accepted": false,
              "issues": [
                {
                  "location": "uncertainty",
                  "expected": "仅课程样本",
                  "actual": "完整真实经营数据"
                }
              ]
            }
          ],
          "data": {
            "evidence": {
              "region": "华东",
              "channel": "offline",
              "unit": "分",
              "anchorMonth": "2026-10",
              "amountCents": 60000,
              "rowIds": [
                "s6"
              ],
              "uncertainty": "仅课程样本"
            },
            "candidates": [
              {
                "id": "different-channel",
                "summary": {
                  "region": "华东",
                  "channel": "offline",
                  "unit": "分",
                  "anchorMonth": "2026-10",
                  "amountCents": 60000,
                  "rowIds": [
                    "s6"
                  ],
                  "uncertainty": "仅课程样本"
                }
              },
              {
                "id": "wrong-source",
                "summary": {
                  "region": "华东",
                  "channel": "offline",
                  "unit": "分",
                  "anchorMonth": "2026-10",
                  "amountCents": 60000,
                  "rowIds": [
                    "s5"
                  ],
                  "uncertainty": "仅课程样本"
                }
              },
              {
                "id": "overclaim",
                "summary": {
                  "region": "华东",
                  "channel": "offline",
                  "unit": "分",
                  "anchorMonth": "2026-10",
                  "amountCents": 60000,
                  "rowIds": [
                    "s6"
                  ],
                  "uncertainty": "完整真实经营数据"
                }
              }
            ]
          }
        }
      ],
      "budget": {
        "timeMs": 5000,
        "outputChars": 24000,
        "memoryBytes": 16777216,
        "maxSteps": 20,
        "maxRequests": 6,
        "maxOutputTokens": 6000
      },
      "sampleOutput": "[\n  {\n    \"id\": \"faithful\",\n    \"accepted\": true,\n    \"issues\": []\n  },\n  {\n    \"id\": \"missing-channel\",\n    \"accepted\": false,\n    \"issues\": [\n      {\n        \"location\": \"channel\",\n        \"expected\": \"online\",\n        \"actual\": null\n      }\n    ]\n  },\n  {\n    \"id\": \"wrong-amount\",\n    \"accepted\": false,\n    \"issues\": [\n      {\n        \"location\": \"amountCents\",\n        \"expected\": 120000,\n        \"actual\": 180000\n      }\n    ]\n  }\n]",
      "modelQuality": {
        "criteria": [
          "报告具体缺失字段、冲突数值或错误来源。",
          "保留证据不确定性，摘要流畅不能代替忠实性。",
          "模拟检查只验证程序如何处理给定输入；真实回答是否准确、是否符合条件、表达是否清楚，需要另外判断。"
        ],
        "examples": [
          {
            "answer": "拒绝缺channel的摘要；指出金额从120000被改成180000；保留课程样本局限。",
            "assessment": "明确指出缺失字段和错误金额，同时保留了课程数据的适用范围。"
          },
          {
            "answer": "摘要非空且很短，所以即使丢渠道、写错金额也通过。",
            "assessment": "摘要的长度和是否非空，不能说明查询条件与金额是否正确。"
          }
        ]
      }
    }
  },
  {
    "id": "3.11",
    "chapterId": "3",
    "order": 11,
    "title": "阶段挑战：在有限上下文中完成连续查询",
    "objective": "在给定上下文窗口内，连续查询华东线上两个月的数据并计算增长率，保留查询条件、调用配对和来源。",
    "prerequisites": [
  "已完成 3.5～3.10；查询与预算代码已提供"
],
    "minutes": 20,
    "status": "published",
    "version": "1",
    "sections": [
  {
    "title": "独立挑战：三轮问题共享一个约束",
    "paragraphs": [
      "任务从“2026-10 华东线上销售额”开始，继续“那上个月呢”，再问“两个月相比增长多少”。正确结果为 1200 元、1000 元、增加 200 元和 20%，依据 s5 与 s1。这里把查询计划固定在程序中，让你专注整合上下文；模拟器不会理解任意新提示词。",
      "本节起点和参考实现已包含查询、历史、摘要、窗口检查和计算，可以直接运行。course.data 仍是共享销售数组；每次运行都会从一个新会话样本开始，不会自动提供 course.history，也不依赖前面课时的运行记录。"
    ]
  },
  {
    "title": "缩短原文，同时保留查询条件",
    "paragraphs": [
      "为了模拟过长的工具输出，本节给结果加了 160 次重复说明。课堂窗口容量为 1600，还要给输出预留 200、安全余量预留 100。代码按 JSON 字符数估算每次请求，原始长描述会在发送前触发 context_budget_exceeded。这个估算用于练习取舍，不保证与供应商的 Token 数一致。",
      "把原始记录压缩为 month/amountCents/rowIds，**把地区、渠道、单位和最初确认的月份留在摘要里。**较早问答写入摘要，**最新一轮仍保留用户问题、调用、工具结果和模型输出**，最后再追加当前追问。"
    ],
    "code": "const summary = { ...conditions, facts: facts.slice(0, -1) };\nconst response = await ask([{ role: \"system\", content: JSON.stringify(summary) }, ...recent, { role: \"user\", content: \"两个月相比增长多少？\" }]);"
  },
  {
    "title": "动手：先让预算过关，再防止条件漂移",
    "paragraphs": [
      "起点把 raw 原文放进工具结果，第一次模型请求还没发出就会超限。改为传入 fact 后，比较 rawChars 与 compactChars，并查看三次模型请求。参考实现保留完整的 recent 调用及结果，最终摘要只保留较早的 10 月数据。",
      "然后故意删除查询 filters 里的 channel：全渠道结果变 1800 与 1500，增长率竟仍是 20%。这说明只验 20%会漏掉严重错误；本课同时核对实际工具条件、金额、来源和最终模型上下文。"
    ]
  },
  {
    "title": "验收与边界",
    "paragraphs": [
      "三次请求均满足课堂窗口、两次工具调用都限定 online、最终保留 10 月事实和 9 月完整工具对。替换数据后增长率应为 50%；基期为 0 时返回 null 并说明无法计算，不能除出 Infinity。",
      "先修正发送的内容，再分次核对条件、来源和零基期。这个综合挑战预计约 20 分钟，尚未经过学习者试学校准。模拟检查只验证代码、数据和请求；真实答案仍要核对具体月份、增加额和来源。"
    ]
  }
],
    "exercise": {
      "version": "1.1",
      "checksVersion": "1",
      "reference": `type Fact = { month: string; amountCents: number; rowIds: string[] };
// 后续追问都要保留这些条件，特别是地区、渠道与金额单位。
const conditions = { region: "华东", channel: "online", unit: "分", anchorMonth: "2026-10" };
const instructions = "仅依据课程数据回答，保留地区、渠道、绝对月份、单位与来源。";
const contextWindow = 1600, outputReserve = 200, safety = 100;
const facts: Fact[] = [];
let recent: unknown[] = [];
const costs: number[] = [];
async function ask(input: unknown[]) {
  // 课堂用序列化后的字符数估算空间，不代表供应商的精确 Token 数。
  const cost = JSON.stringify({ instructions, input }).length + outputReserve + safety;
  if (cost > contextWindow) throw new Error("context_budget_exceeded：请先压缩或移出完整旧轮次");
  costs.push(cost);
  return course.model({ instructions, input, max_output_tokens: outputReserve });
}
let month = conditions.anchorMonth;
for (let turn = 0; turn < 2; turn++) {
  if (turn === 1) {
    const [year, n] = month.split("-").map(Number);
    month = n === 1 ? String(year - 1) + "-12" : String(year) + "-" + String(n - 1).padStart(2, "0");
  }
  const filters = { month, region: conditions.region, channel: conditions.channel };
  const callId = "sales_" + turn;
  const rows: Sale[] = await course.tool("query_sales", filters, callId);
  const raw = rows.map(row => ({ ...row, description: "无需回传的商品描述。".repeat(160) }));
  const fact: Fact = { month, amountCents: rows.reduce((sum, row) => sum + row.amountCents, 0), rowIds: rows.map(row => row.id) };
  console.log({ rawChars: JSON.stringify(raw).length, compactChars: JSON.stringify(fact).length });
  // 这一轮保留问题、调用与结果；长描述是否需要回传要单独判断。
  const current: unknown[] = [
    { role: "user", content: turn === 0 ? "2026-10华东线上销售额？" : "那上个月呢？" },
    { type: "function_call", call_id: callId, name: "query_sales", arguments: JSON.stringify(filters) },
    { type: "function_call_output", call_id: callId, output: JSON.stringify(fact) }
  ];
  const response = await ask([{ role: "system", content: JSON.stringify({ ...conditions, facts }) }, ...current]);
  recent = [...current, ...response.output];
  facts.push(fact);
}
// 较早轮次进摘要；最近一轮保留完整调用链，不再重复它的摘要。
const summary = { ...conditions, facts: facts.slice(0, -1) };
const response = await ask([{ role: "system", content: JSON.stringify(summary) }, ...recent, { role: "user", content: "两个月相比增长多少？" }]);
const [current, previous] = facts;
// 差额和增长率使用同一组已核对事实，零基期不计算百分比。
const difference = current.amountCents - previous.amountCents;
return { rounds: facts.map(fact => ({ month: fact.month, amountYuan: fact.amountCents / 100, sourceIds: fact.rowIds })), differenceYuan: difference / 100, growthPercent: previous.amountCents === 0 ? null : difference / previous.amountCents * 100, withinBudget: costs.every(cost => cost <= contextWindow), answer: response.output_text };`,
      "starter": `type Fact = { month: string; amountCents: number; rowIds: string[] };
// 后续追问都要保留这些条件，特别是地区、渠道与金额单位。
const conditions = { region: "华东", channel: "online", unit: "分", anchorMonth: "2026-10" };
const instructions = "仅依据课程数据回答，保留地区、渠道、绝对月份、单位与来源。";
const contextWindow = 1600, outputReserve = 200, safety = 100;
const facts: Fact[] = [];
let recent: unknown[] = [];
const costs: number[] = [];
async function ask(input: unknown[]) {
  // 课堂用序列化后的字符数估算空间，不代表供应商的精确 Token 数。
  const cost = JSON.stringify({ instructions, input }).length + outputReserve + safety;
  if (cost > contextWindow) throw new Error("context_budget_exceeded：请先压缩或移出完整旧轮次");
  costs.push(cost);
  return course.model({ instructions, input, max_output_tokens: outputReserve });
}
let month = conditions.anchorMonth;
for (let turn = 0; turn < 2; turn++) {
  if (turn === 1) {
    const [year, n] = month.split("-").map(Number);
    month = n === 1 ? String(year - 1) + "-12" : String(year) + "-" + String(n - 1).padStart(2, "0");
  }
  const filters = { month, region: conditions.region, channel: conditions.channel };
  const callId = "sales_" + turn;
  const rows: Sale[] = await course.tool("query_sales", filters, callId);
  const raw = rows.map(row => ({ ...row, description: "无需回传的商品描述。".repeat(160) }));
  const fact: Fact = { month, amountCents: rows.reduce((sum, row) => sum + row.amountCents, 0), rowIds: rows.map(row => row.id) };
  console.log({ rawChars: JSON.stringify(raw).length, compactChars: JSON.stringify(fact).length });
  // 这一轮保留问题、调用与结果；长描述是否需要回传要单独判断。
  const current: unknown[] = [
    { role: "user", content: turn === 0 ? "2026-10华东线上销售额？" : "那上个月呢？" },
    { type: "function_call", call_id: callId, name: "query_sales", arguments: JSON.stringify(filters) },
    { type: "function_call_output", call_id: callId, output: JSON.stringify(raw) }
  ];
  const response = await ask([{ role: "system", content: JSON.stringify({ ...conditions, facts }) }, ...current]);
  recent = [...current, ...response.output];
  facts.push(fact);
}
// 较早轮次进摘要；最近一轮保留完整调用链，不再重复它的摘要。
const summary = { ...conditions, facts: facts.slice(0, -1) };
const response = await ask([{ role: "system", content: JSON.stringify(summary) }, ...recent, { role: "user", content: "两个月相比增长多少？" }]);
const [current, previous] = facts;
// 差额和增长率使用同一组已核对事实，零基期不计算百分比。
const difference = current.amountCents - previous.amountCents;
return { rounds: facts.map(fact => ({ month: fact.month, amountYuan: fact.amountCents / 100, sourceIds: fact.rowIds })), differenceYuan: difference / 100, growthPercent: previous.amountCents === 0 ? null : difference / previous.amountCents * 100, withinBudget: costs.every(cost => cost <= contextWindow), answer: response.output_text };`,
      "failureCode": `type Fact = { month: string; amountCents: number; rowIds: string[] };
// 后续追问都要保留这些条件，特别是地区、渠道与金额单位。
const conditions = { region: "华东", channel: "online", unit: "分", anchorMonth: "2026-10" };
const instructions = "仅依据课程数据回答，保留地区、渠道、绝对月份、单位与来源。";
const contextWindow = 1600, outputReserve = 200, safety = 100;
const facts: Fact[] = [];
let recent: unknown[] = [];
const costs: number[] = [];
async function ask(input: unknown[]) {
  // 课堂用序列化后的字符数估算空间，不代表供应商的精确 Token 数。
  const cost = JSON.stringify({ instructions, input }).length + outputReserve + safety;
  if (cost > contextWindow) throw new Error("context_budget_exceeded：请先压缩或移出完整旧轮次");
  costs.push(cost);
  return course.model({ instructions, input, max_output_tokens: outputReserve });
}
let month = conditions.anchorMonth;
for (let turn = 0; turn < 2; turn++) {
  if (turn === 1) {
    const [year, n] = month.split("-").map(Number);
    month = n === 1 ? String(year - 1) + "-12" : String(year) + "-" + String(n - 1).padStart(2, "0");
  }
  const filters = { month, region: conditions.region };
  const callId = "sales_" + turn;
  const rows: Sale[] = await course.tool("query_sales", filters, callId);
  const raw = rows.map(row => ({ ...row, description: "无需回传的商品描述。".repeat(160) }));
  const fact: Fact = { month, amountCents: rows.reduce((sum, row) => sum + row.amountCents, 0), rowIds: rows.map(row => row.id) };
  console.log({ rawChars: JSON.stringify(raw).length, compactChars: JSON.stringify(fact).length });
  // 这一轮保留问题、调用与结果；长描述是否需要回传要单独判断。
  const current: unknown[] = [
    { role: "user", content: turn === 0 ? "2026-10华东线上销售额？" : "那上个月呢？" },
    { type: "function_call", call_id: callId, name: "query_sales", arguments: JSON.stringify(filters) },
    { type: "function_call_output", call_id: callId, output: JSON.stringify(fact) }
  ];
  const response = await ask([{ role: "system", content: JSON.stringify({ ...conditions, facts }) }, ...current]);
  recent = [...current, ...response.output];
  facts.push(fact);
}
// 较早轮次进摘要；最近一轮保留完整调用链，不再重复它的摘要。
const summary = { ...conditions, facts: facts.slice(0, -1) };
const response = await ask([{ role: "system", content: JSON.stringify(summary) }, ...recent, { role: "user", content: "两个月相比增长多少？" }]);
const [current, previous] = facts;
// 差额和增长率使用同一组已核对事实，零基期不计算百分比。
const difference = current.amountCents - previous.amountCents;
return { rounds: facts.map(fact => ({ month: fact.month, amountYuan: fact.amountCents / 100, sourceIds: fact.rowIds })), differenceYuan: difference / 100, growthPercent: previous.amountCents === 0 ? null : difference / previous.amountCents * 100, withinBudget: costs.every(cost => cost <= contextWindow), answer: response.output_text };`,
      "hints": [
        "先看最早失败：原始长描述是否已经进入待发送 input？",
        "把结果压成 fact；conditions 保留 channel；final input 由旧摘要、完整 recent 和当前追问组成。",
        "只对照 20%不够：同时检查两次 tool-call 的 online 与 s5/s1 金额。"
      ],
      "data": salesData,
      "dataLabel": "课程销售数据（整数分）",
      "declarations": executionDeclarations.replace("data: any;", "data: Sale[];") + "type Sale = { id: string; month: string; region: string; channel: string; product: string; amountCents: number; quantity: number; description?: string };",
      "checks": [
        {
          "id": "limited-continuation",
          "label": "1600 课堂窗口完成 1200/1000 与 20%，请求保留线上条件",
          "expected": {
            "rounds": [
              {
                "month": "2026-10",
                "amountYuan": 1200,
                "sourceIds": [
                  "s5"
                ]
              },
              {
                "month": "2026-09",
                "amountYuan": 1000,
                "sourceIds": [
                  "s1"
                ]
              }
            ],
            "differenceYuan": 200,
            "growthPercent": 20,
            "withinBudget": true,
            "answer": "10月比9月增加200元，增长20%，依据s5/s1。"
          },
          "events": [
            {
              "kind": "tool-call",
              "label": "query_sales",
              "input": {
                "month": "2026-10",
                "region": "华东",
                "channel": "online"
              },
              "min": 1,
              "max": 1
            },
            {
              "kind": "model-request",
              "input": {
                "input": [
                  {
                    "role": "system",
                    "content": "{\"region\":\"华东\",\"channel\":\"online\",\"unit\":\"分\",\"anchorMonth\":\"2026-10\",\"facts\":[]}"
                  },
                  {
                    "role": "user",
                    "content": "2026-10华东线上销售额？"
                  },
                  {
                    "type": "function_call",
                    "call_id": "sales_0",
                    "name": "query_sales",
                    "arguments": "{\"month\":\"2026-10\",\"region\":\"华东\",\"channel\":\"online\"}"
                  },
                  {
                    "type": "function_call_output",
                    "call_id": "sales_0",
                    "output": "{\"month\":\"2026-10\",\"amountCents\":120000,\"rowIds\":[\"s5\"]}"
                  }
                ],
                "instructions": "仅依据课程数据回答，保留地区、渠道、绝对月份、单位与来源。",
                "max_output_tokens": 200
              },
              "min": 1,
              "max": 1
            },
            {
              "kind": "tool-call",
              "label": "query_sales",
              "input": {
                "month": "2026-09",
                "region": "华东",
                "channel": "online"
              },
              "min": 1,
              "max": 1
            },
            {
              "kind": "model-request",
              "input": {
                "input": [
                  {
                    "role": "system",
                    "content": "{\"region\":\"华东\",\"channel\":\"online\",\"unit\":\"分\",\"anchorMonth\":\"2026-10\",\"facts\":[{\"month\":\"2026-10\",\"amountCents\":120000,\"rowIds\":[\"s5\"]}]}"
                  },
                  {
                    "role": "user",
                    "content": "那上个月呢？"
                  },
                  {
                    "type": "function_call",
                    "call_id": "sales_1",
                    "name": "query_sales",
                    "arguments": "{\"month\":\"2026-09\",\"region\":\"华东\",\"channel\":\"online\"}"
                  },
                  {
                    "type": "function_call_output",
                    "call_id": "sales_1",
                    "output": "{\"month\":\"2026-09\",\"amountCents\":100000,\"rowIds\":[\"s1\"]}"
                  }
                ],
                "instructions": "仅依据课程数据回答，保留地区、渠道、绝对月份、单位与来源。",
                "max_output_tokens": 200
              },
              "min": 1,
              "max": 1
            },
            {
              "kind": "model-request",
              "input": {
                "input": [
                  {
                    "role": "system",
                    "content": "{\"region\":\"华东\",\"channel\":\"online\",\"unit\":\"分\",\"anchorMonth\":\"2026-10\",\"facts\":[{\"month\":\"2026-10\",\"amountCents\":120000,\"rowIds\":[\"s5\"]}]}"
                  },
                  {
                    "role": "user",
                    "content": "那上个月呢？"
                  },
                  {
                    "type": "function_call",
                    "call_id": "sales_1",
                    "name": "query_sales",
                    "arguments": "{\"month\":\"2026-09\",\"region\":\"华东\",\"channel\":\"online\"}"
                  },
                  {
                    "type": "function_call_output",
                    "call_id": "sales_1",
                    "output": "{\"month\":\"2026-09\",\"amountCents\":100000,\"rowIds\":[\"s1\"]}"
                  },
                  {
                    "type": "message",
                    "role": "assistant",
                    "content": "9月1000元，依据s1。"
                  },
                  {
                    "role": "user",
                    "content": "两个月相比增长多少？"
                  }
                ],
                "instructions": "仅依据课程数据回答，保留地区、渠道、绝对月份、单位与来源。",
                "max_output_tokens": 200
              },
              "min": 1,
              "max": 1
            },
            {
              "kind": "model-request",
              "min": 3,
              "max": 3
            },
            {
              "kind": "tool-call",
              "min": 2,
              "max": 2
            }
          ]
        },
        {
          "id": "changed-baseline",
          "label": "替换数据变成 1200/800 与 50%，排除线下干扰",
          "expected": {
            "rounds": [
              {
                "month": "2026-10",
                "amountYuan": 1200,
                "sourceIds": [
                  "oct-new"
                ]
              },
              {
                "month": "2026-09",
                "amountYuan": 800,
                "sourceIds": [
                  "sep-new"
                ]
              }
            ],
            "differenceYuan": 400,
            "growthPercent": 50,
            "withinBudget": true,
            "answer": "增加400元，增长50%，依据oct-new/sep-new。"
          },
          "data": [
            {
              "id": "oct-new",
              "month": "2026-10",
              "region": "华东",
              "channel": "online",
              "product": "A",
              "amountCents": 120000,
              "quantity": 12
            },
            {
              "id": "sep-new",
              "month": "2026-09",
              "region": "华东",
              "channel": "online",
              "product": "A",
              "amountCents": 80000,
              "quantity": 8
            },
            {
              "id": "offline-trap",
              "month": "2026-10",
              "region": "华东",
              "channel": "offline",
              "product": "B",
              "amountCents": 600000,
              "quantity": 6
            }
          ],
          "simulation": {
            "modelResponses": [
              {
                "response": {
                  "output_text": "10月1200元，依据oct-new。",
                  "output": [
                    {
                      "type": "message",
                      "role": "assistant",
                      "content": "10月1200元，依据oct-new。"
                    }
                  ]
                }
              },
              {
                "response": {
                  "output_text": "9月800元，依据sep-new。",
                  "output": [
                    {
                      "type": "message",
                      "role": "assistant",
                      "content": "9月800元，依据sep-new。"
                    }
                  ]
                }
              },
              {
                "response": {
                  "output_text": "增加400元，增长50%，依据oct-new/sep-new。",
                  "output": [
                    {
                      "type": "message",
                      "role": "assistant",
                      "content": "增加400元，增长50%，依据oct-new/sep-new。"
                    }
                  ]
                }
              }
            ],
            "tools": {
              "query_sales": {
                "kind": "query-sales"
              }
            }
          },
          "events": [
            {
              "kind": "tool-call",
              "label": "query_sales",
              "input": {
                "month": "2026-10",
                "region": "华东",
                "channel": "online"
              },
              "min": 1,
              "max": 1
            },
            {
              "kind": "model-request",
              "input": {
                "input": [
                  {
                    "role": "system",
                    "content": "{\"region\":\"华东\",\"channel\":\"online\",\"unit\":\"分\",\"anchorMonth\":\"2026-10\",\"facts\":[]}"
                  },
                  {
                    "role": "user",
                    "content": "2026-10华东线上销售额？"
                  },
                  {
                    "type": "function_call",
                    "call_id": "sales_0",
                    "name": "query_sales",
                    "arguments": "{\"month\":\"2026-10\",\"region\":\"华东\",\"channel\":\"online\"}"
                  },
                  {
                    "type": "function_call_output",
                    "call_id": "sales_0",
                    "output": "{\"month\":\"2026-10\",\"amountCents\":120000,\"rowIds\":[\"oct-new\"]}"
                  }
                ],
                "instructions": "仅依据课程数据回答，保留地区、渠道、绝对月份、单位与来源。",
                "max_output_tokens": 200
              },
              "min": 1,
              "max": 1
            },
            {
              "kind": "tool-call",
              "label": "query_sales",
              "input": {
                "month": "2026-09",
                "region": "华东",
                "channel": "online"
              },
              "min": 1,
              "max": 1
            },
            {
              "kind": "model-request",
              "input": {
                "input": [
                  {
                    "role": "system",
                    "content": "{\"region\":\"华东\",\"channel\":\"online\",\"unit\":\"分\",\"anchorMonth\":\"2026-10\",\"facts\":[{\"month\":\"2026-10\",\"amountCents\":120000,\"rowIds\":[\"oct-new\"]}]}"
                  },
                  {
                    "role": "user",
                    "content": "那上个月呢？"
                  },
                  {
                    "type": "function_call",
                    "call_id": "sales_1",
                    "name": "query_sales",
                    "arguments": "{\"month\":\"2026-09\",\"region\":\"华东\",\"channel\":\"online\"}"
                  },
                  {
                    "type": "function_call_output",
                    "call_id": "sales_1",
                    "output": "{\"month\":\"2026-09\",\"amountCents\":80000,\"rowIds\":[\"sep-new\"]}"
                  }
                ],
                "instructions": "仅依据课程数据回答，保留地区、渠道、绝对月份、单位与来源。",
                "max_output_tokens": 200
              },
              "min": 1,
              "max": 1
            },
            {
              "kind": "model-request",
              "input": {
                "input": [
                  {
                    "role": "system",
                    "content": "{\"region\":\"华东\",\"channel\":\"online\",\"unit\":\"分\",\"anchorMonth\":\"2026-10\",\"facts\":[{\"month\":\"2026-10\",\"amountCents\":120000,\"rowIds\":[\"oct-new\"]}]}"
                  },
                  {
                    "role": "user",
                    "content": "那上个月呢？"
                  },
                  {
                    "type": "function_call",
                    "call_id": "sales_1",
                    "name": "query_sales",
                    "arguments": "{\"month\":\"2026-09\",\"region\":\"华东\",\"channel\":\"online\"}"
                  },
                  {
                    "type": "function_call_output",
                    "call_id": "sales_1",
                    "output": "{\"month\":\"2026-09\",\"amountCents\":80000,\"rowIds\":[\"sep-new\"]}"
                  },
                  {
                    "type": "message",
                    "role": "assistant",
                    "content": "9月800元，依据sep-new。"
                  },
                  {
                    "role": "user",
                    "content": "两个月相比增长多少？"
                  }
                ],
                "instructions": "仅依据课程数据回答，保留地区、渠道、绝对月份、单位与来源。",
                "max_output_tokens": 200
              },
              "min": 1,
              "max": 1
            },
            {
              "kind": "model-request",
              "min": 3,
              "max": 3
            },
            {
              "kind": "tool-call",
              "min": 2,
              "max": 2
            }
          ]
        },
        {
          "id": "zero-baseline",
          "label": "基期 0 时不编造增长率，仍保留证据",
          "expected": {
            "rounds": [
              {
                "month": "2026-10",
                "amountYuan": 1200,
                "sourceIds": [
                  "oct-new"
                ]
              },
              {
                "month": "2026-09",
                "amountYuan": 0,
                "sourceIds": [
                  "sep-new"
                ]
              }
            ],
            "differenceYuan": 1200,
            "growthPercent": null,
            "withinBudget": true,
            "answer": "增加1200元，基期为0，增长率无法计算。"
          },
          "data": [
            {
              "id": "oct-new",
              "month": "2026-10",
              "region": "华东",
              "channel": "online",
              "product": "A",
              "amountCents": 120000,
              "quantity": 12
            },
            {
              "id": "sep-new",
              "month": "2026-09",
              "region": "华东",
              "channel": "online",
              "product": "A",
              "amountCents": 0,
              "quantity": 8
            }
          ],
          "simulation": {
            "modelResponses": [
              {
                "response": {
                  "output_text": "10月1200元。",
                  "output": [
                    {
                      "type": "message",
                      "role": "assistant",
                      "content": "10月1200元。"
                    }
                  ]
                }
              },
              {
                "response": {
                  "output_text": "9月0元。",
                  "output": [
                    {
                      "type": "message",
                      "role": "assistant",
                      "content": "9月0元。"
                    }
                  ]
                }
              },
              {
                "response": {
                  "output_text": "增加1200元，基期为0，增长率无法计算。",
                  "output": [
                    {
                      "type": "message",
                      "role": "assistant",
                      "content": "增加1200元，基期为0，增长率无法计算。"
                    }
                  ]
                }
              }
            ],
            "tools": {
              "query_sales": {
                "kind": "query-sales"
              }
            }
          },
          "events": [
            {
              "kind": "tool-call",
              "label": "query_sales",
              "input": {
                "month": "2026-10",
                "region": "华东",
                "channel": "online"
              },
              "min": 1,
              "max": 1
            },
            {
              "kind": "model-request",
              "input": {
                "input": [
                  {
                    "role": "system",
                    "content": "{\"region\":\"华东\",\"channel\":\"online\",\"unit\":\"分\",\"anchorMonth\":\"2026-10\",\"facts\":[]}"
                  },
                  {
                    "role": "user",
                    "content": "2026-10华东线上销售额？"
                  },
                  {
                    "type": "function_call",
                    "call_id": "sales_0",
                    "name": "query_sales",
                    "arguments": "{\"month\":\"2026-10\",\"region\":\"华东\",\"channel\":\"online\"}"
                  },
                  {
                    "type": "function_call_output",
                    "call_id": "sales_0",
                    "output": "{\"month\":\"2026-10\",\"amountCents\":120000,\"rowIds\":[\"oct-new\"]}"
                  }
                ],
                "instructions": "仅依据课程数据回答，保留地区、渠道、绝对月份、单位与来源。",
                "max_output_tokens": 200
              },
              "min": 1,
              "max": 1
            },
            {
              "kind": "tool-call",
              "label": "query_sales",
              "input": {
                "month": "2026-09",
                "region": "华东",
                "channel": "online"
              },
              "min": 1,
              "max": 1
            },
            {
              "kind": "model-request",
              "input": {
                "input": [
                  {
                    "role": "system",
                    "content": "{\"region\":\"华东\",\"channel\":\"online\",\"unit\":\"分\",\"anchorMonth\":\"2026-10\",\"facts\":[{\"month\":\"2026-10\",\"amountCents\":120000,\"rowIds\":[\"oct-new\"]}]}"
                  },
                  {
                    "role": "user",
                    "content": "那上个月呢？"
                  },
                  {
                    "type": "function_call",
                    "call_id": "sales_1",
                    "name": "query_sales",
                    "arguments": "{\"month\":\"2026-09\",\"region\":\"华东\",\"channel\":\"online\"}"
                  },
                  {
                    "type": "function_call_output",
                    "call_id": "sales_1",
                    "output": "{\"month\":\"2026-09\",\"amountCents\":0,\"rowIds\":[\"sep-new\"]}"
                  }
                ],
                "instructions": "仅依据课程数据回答，保留地区、渠道、绝对月份、单位与来源。",
                "max_output_tokens": 200
              },
              "min": 1,
              "max": 1
            },
            {
              "kind": "model-request",
              "input": {
                "input": [
                  {
                    "role": "system",
                    "content": "{\"region\":\"华东\",\"channel\":\"online\",\"unit\":\"分\",\"anchorMonth\":\"2026-10\",\"facts\":[{\"month\":\"2026-10\",\"amountCents\":120000,\"rowIds\":[\"oct-new\"]}]}"
                  },
                  {
                    "role": "user",
                    "content": "那上个月呢？"
                  },
                  {
                    "type": "function_call",
                    "call_id": "sales_1",
                    "name": "query_sales",
                    "arguments": "{\"month\":\"2026-09\",\"region\":\"华东\",\"channel\":\"online\"}"
                  },
                  {
                    "type": "function_call_output",
                    "call_id": "sales_1",
                    "output": "{\"month\":\"2026-09\",\"amountCents\":0,\"rowIds\":[\"sep-new\"]}"
                  },
                  {
                    "type": "message",
                    "role": "assistant",
                    "content": "9月0元。"
                  },
                  {
                    "role": "user",
                    "content": "两个月相比增长多少？"
                  }
                ],
                "instructions": "仅依据课程数据回答，保留地区、渠道、绝对月份、单位与来源。",
                "max_output_tokens": 200
              },
              "min": 1,
              "max": 1
            },
            {
              "kind": "model-request",
              "min": 3,
              "max": 3
            },
            {
              "kind": "tool-call",
              "min": 2,
              "max": 2
            }
          ]
        }
      ],
      "budget": {
        "timeMs": 5000,
        "outputChars": 24000,
        "memoryBytes": 16777216,
        "maxSteps": 20,
        "maxRequests": 6,
        "maxOutputTokens": 6000
      },
      "sampleOutput": "{\n  \"rounds\": [\n    {\n      \"month\": \"2026-10\",\n      \"amountYuan\": 1200,\n      \"sourceIds\": [\n        \"s5\"\n      ]\n    },\n    {\n      \"month\": \"2026-09\",\n      \"amountYuan\": 1000,\n      \"sourceIds\": [\n        \"s1\"\n      ]\n    }\n  ],\n  \"differenceYuan\": 200,\n  \"growthPercent\": 20,\n  \"withinBudget\": true,\n  \"answer\": \"10月比9月增加200元，增长20%，依据s5/s1。\"\n}",
      "modelQuality": {
        "criteria": [
          "两个查询均为华东线上，金额分别来自对应月份数据。",
          "增加额用 10 月减 9 月，增长率以 9 月为基期；基期 0 明确不可算。",
          "同时给出两个月来源；只有 20%正确但金额错误仍不合格。",
          "模拟检查只验证程序如何处理给定输入；真实回答是否准确、是否符合条件、表达是否清楚，需要另外判断。"
        ],
        "examples": [
          {
            "answer": "2026-10华东线上1200元，比2026-09的1000元增加200元、20%，依据s5/s1。",
            "assessment": "线上范围、两个月金额、差额、增长率和来源记录都一致。"
          },
          {
            "answer": "1800比1500增长20%；百分比相同，但丢掉线上条件，所以回答错误。",
            "assessment": "增长率虽然一样，金额却来自全渠道数据，已经偏离用户要求的线上范围。"
          }
        ]
      },
      "simulation": {
        "modelResponses": [
          {
            "response": {
              "output_text": "10月1200元，依据s5。",
              "output": [
                {
                  "type": "message",
                  "role": "assistant",
                  "content": "10月1200元，依据s5。"
                }
              ]
            }
          },
          {
            "response": {
              "output_text": "9月1000元，依据s1。",
              "output": [
                {
                  "type": "message",
                  "role": "assistant",
                  "content": "9月1000元，依据s1。"
                }
              ]
            }
          },
          {
            "response": {
              "output_text": "10月比9月增加200元，增长20%，依据s5/s1。",
              "output": [
                {
                  "type": "message",
                  "role": "assistant",
                  "content": "10月比9月增加200元，增长20%，依据s5/s1。"
                }
              ]
            }
          }
        ],
        "tools": {
          "query_sales": {
            "kind": "query-sales"
          }
        }
      }
    }
  },
  {
    "id": "3.12",
    "chapterId": "3",
    "order": 12,
    "title": "阶段挑战：修复一次错误压缩导致的回答偏差",
    "objective": "根据原始条件重新查询，修复漏掉渠道的摘要，并检查后续请求和答案是否一起恢复正确。",
    "prerequisites": [
  "已完成 3.10、3.11，能对照原始依据检查摘要"
],
    "minutes": 20,
    "status": "published",
    "version": "1",
    "sections": [
  {
    "title": "独立故障：摘要把线上变成全渠道",
    "paragraphs": [
      "旧运行样本写着“10 月华东 1800 元，9 月 1500 元”，摘要没有 channel；原始问题却明确要求 online。**全渠道数据看起来合理，但范围已经扩大。**正确的 10 月应为 1200 元/s5，9 月为 1000 元/s1。",
      "起点保留了旧结果、原问题条件、查询、审核和后续请求。previous.id 与 current.id 只是课堂里区分前后结果的标签，网页执行器会另外生成实际运行的 runId 和代码快照。修复后会开始一次新运行，旧答案仍保留，并标明已经失效。"
    ]
  },
  {
    "title": "先找遗漏，再按原条件查询",
    "paragraphs": [
      "先用原条件查询 10 月，形成 sourceSummary；对照旧摘要得到 lost=channel，conflicts=amountCents/rowIds。**不能只给 180000 分旧摘要补 online 字段**，否则金额与来源仍来自全渠道。",
      "起点还在用 previous.summary，因此 9 月查询漏了渠道，得到 1500 元。先用重新查询的 sourceSummary 设置 repaired，再由它生成 9 月条件，才能同时修好摘要和后续请求。"
    ],
    "code": "const repaired = sourceSummary;\n// 修复后的摘要还要用于后续查询，不能只改最后显示的文字。\nconst filters = { month: targetMonth, region: repaired.region, channel: repaired.channel };"
  },
  {
    "title": "动手与预期现象",
    "paragraphs": [
      "先运行起点，展开 9 月 tool-call，确认 channel 缺失。修复后重新运行，9 月参数应含 online，模型请求中的摘要应为 120000 分/s5，并配有 9 月 100000 分/s1 结果。",
      "故障样例故意只把模型请求里的摘要换回旧值，最终显示金额仍正确。这种“只修显示”必须被检查拒绝。替换销售数据后，10 月会变 2200 元，不能直接把旧 1800 改成常量 1200。"
    ]
  },
  {
    "title": "完成条件与复盘",
    "paragraphs": [
      "旧结果要保留 stale 标记，新结果要明确线上条件，并列出两个月的来源。两次工具查询和之后的模型 input 都要修正。检查器会核对数组、金额、范围和调用配对，最后一句答对了也不能掩盖上下文仍然错误。",
      "回答要说明修正了渠道范围，旧结论已不适用。本节预计约 20 分钟，可以先定位丢失的条件，再修复并重新验证；实际用时仍需试学校准。一次样本修复不能说明所有历史摘要都已修好。",
      "本章让查询条件和数据依据在连续追问中保留下来。第 4 章会把诊断范围扩大到整个执行过程，找出请求、工具和上下文里的最初错误，并在无法完成时保留已有结果、正确结束。"
    ]
  }
],
    "exercise": {
      "version": "1.1",
      "checksVersion": "1",
      "reference": `type Summary = { region: string; channel?: string; unit: string; anchorMonth: string; amountCents: number; rowIds: string[] };
// 这是供核对的旧运行样本，不会自动读取浏览器里上一次的结果。
const previous = { id: "before-repair", summary: { region: "华东", unit: "分", anchorMonth: "2026-10", amountCents: 180000, rowIds: ["s5", "s6"] } as Summary, answer: "10月华东1800元；9月1500元。", status: "stale" };
const original = { month: "2026-10", region: "华东", channel: "online" };
const octRows: Sale[] = await course.tool("query_sales", original, "repair_oct");
const sourceSummary: Summary = { region: original.region, channel: original.channel, unit: "分", anchorMonth: original.month, amountCents: octRows.reduce((sum, row) => sum + row.amountCents, 0), rowIds: octRows.map(row => row.id) };
const lost = (["region", "channel", "unit", "anchorMonth"] as const).filter(key => previous.summary[key] !== sourceSummary[key]);
const conflicts = (["amountCents", "rowIds"] as const).filter(key => JSON.stringify(previous.summary[key]) !== JSON.stringify(sourceSummary[key]));
// 先按原始条件重新取得依据，不能只在错误金额旁补上 online。
const repaired = sourceSummary;
const [year, month] = repaired.anchorMonth.split("-").map(Number);
const targetMonth = month === 1 ? String(year - 1) + "-12" : String(year) + "-" + String(month - 1).padStart(2, "0");
// 修复后的摘要还要用于后续查询，不能只改最后显示的文字。
const filters = { month: targetMonth, region: repaired.region, channel: repaired.channel };
const sepRows: Sale[] = await course.tool("query_sales", filters, "repair_sep");
const result = { filters, amountCents: sepRows.reduce((sum, row) => sum + row.amountCents, 0), rowIds: sepRows.map(row => row.id), unit: "分" };
const response = await course.model({ input: [
  { role: "system", content: "修复后摘要：" + JSON.stringify(repaired) },
  { role: "user", content: "那上个月呢？请沿用线上条件。" },
  { type: "function_call", call_id: "repair_sep", name: "query_sales", arguments: JSON.stringify(filters) },
  { type: "function_call_output", call_id: "repair_sep", output: JSON.stringify(result) }
] });
return { previous, audit: { lost, conflicts }, current: { id: "after-repair", summary: repaired, septemberYuan: result.amountCents / 100, sourceIds: result.rowIds, answer: response.output_text } };`,
      "starter": `type Summary = { region: string; channel?: string; unit: string; anchorMonth: string; amountCents: number; rowIds: string[] };
// 这是供核对的旧运行样本，不会自动读取浏览器里上一次的结果。
const previous = { id: "before-repair", summary: { region: "华东", unit: "分", anchorMonth: "2026-10", amountCents: 180000, rowIds: ["s5", "s6"] } as Summary, answer: "10月华东1800元；9月1500元。", status: "stale" };
const original = { month: "2026-10", region: "华东", channel: "online" };
const octRows: Sale[] = await course.tool("query_sales", original, "repair_oct");
const sourceSummary: Summary = { region: original.region, channel: original.channel, unit: "分", anchorMonth: original.month, amountCents: octRows.reduce((sum, row) => sum + row.amountCents, 0), rowIds: octRows.map(row => row.id) };
const lost = (["region", "channel", "unit", "anchorMonth"] as const).filter(key => previous.summary[key] !== sourceSummary[key]);
const conflicts = (["amountCents", "rowIds"] as const).filter(key => JSON.stringify(previous.summary[key]) !== JSON.stringify(sourceSummary[key]));
// 先按原始条件重新取得依据，不能只在错误金额旁补上 online。
const repaired = previous.summary;
const [year, month] = repaired.anchorMonth.split("-").map(Number);
const targetMonth = month === 1 ? String(year - 1) + "-12" : String(year) + "-" + String(month - 1).padStart(2, "0");
// 修复后的摘要还要用于后续查询，不能只改最后显示的文字。
const filters = { month: targetMonth, region: repaired.region, channel: repaired.channel };
const sepRows: Sale[] = await course.tool("query_sales", filters, "repair_sep");
const result = { filters, amountCents: sepRows.reduce((sum, row) => sum + row.amountCents, 0), rowIds: sepRows.map(row => row.id), unit: "分" };
const response = await course.model({ input: [
  { role: "system", content: "修复后摘要：" + JSON.stringify(repaired) },
  { role: "user", content: "那上个月呢？请沿用线上条件。" },
  { type: "function_call", call_id: "repair_sep", name: "query_sales", arguments: JSON.stringify(filters) },
  { type: "function_call_output", call_id: "repair_sep", output: JSON.stringify(result) }
] });
return { previous, audit: { lost, conflicts }, current: { id: "after-repair", summary: repaired, septemberYuan: result.amountCents / 100, sourceIds: result.rowIds, answer: response.output_text } };`,
      "failureCode": `type Summary = { region: string; channel?: string; unit: string; anchorMonth: string; amountCents: number; rowIds: string[] };
// 这是供核对的旧运行样本，不会自动读取浏览器里上一次的结果。
const previous = { id: "before-repair", summary: { region: "华东", unit: "分", anchorMonth: "2026-10", amountCents: 180000, rowIds: ["s5", "s6"] } as Summary, answer: "10月华东1800元；9月1500元。", status: "stale" };
const original = { month: "2026-10", region: "华东", channel: "online" };
const octRows: Sale[] = await course.tool("query_sales", original, "repair_oct");
const sourceSummary: Summary = { region: original.region, channel: original.channel, unit: "分", anchorMonth: original.month, amountCents: octRows.reduce((sum, row) => sum + row.amountCents, 0), rowIds: octRows.map(row => row.id) };
const lost = (["region", "channel", "unit", "anchorMonth"] as const).filter(key => previous.summary[key] !== sourceSummary[key]);
const conflicts = (["amountCents", "rowIds"] as const).filter(key => JSON.stringify(previous.summary[key]) !== JSON.stringify(sourceSummary[key]));
// 先按原始条件重新取得依据，不能只在错误金额旁补上 online。
const repaired = sourceSummary;
const [year, month] = repaired.anchorMonth.split("-").map(Number);
const targetMonth = month === 1 ? String(year - 1) + "-12" : String(year) + "-" + String(month - 1).padStart(2, "0");
// 修复后的摘要还要用于后续查询，不能只改最后显示的文字。
const filters = { month: targetMonth, region: repaired.region, channel: repaired.channel };
const sepRows: Sale[] = await course.tool("query_sales", filters, "repair_sep");
const result = { filters, amountCents: sepRows.reduce((sum, row) => sum + row.amountCents, 0), rowIds: sepRows.map(row => row.id), unit: "分" };
const response = await course.model({ input: [
  { role: "system", content: "修复后摘要：" + JSON.stringify(previous.summary) },
  { role: "user", content: "那上个月呢？请沿用线上条件。" },
  { type: "function_call", call_id: "repair_sep", name: "query_sales", arguments: JSON.stringify(filters) },
  { type: "function_call_output", call_id: "repair_sep", output: JSON.stringify(result) }
] });
return { previous, audit: { lost, conflicts }, current: { id: "after-repair", summary: repaired, septemberYuan: result.amountCents / 100, sourceIds: result.rowIds, answer: response.output_text } };`,
      "hints": [
        "先看 9 月 tool-call 的 channel，再看 model-request 摘要中的金额与来源。",
        "用 original 重新查询，repaired=sourceSummary；后续 filters 由 repaired 产生。",
        "只修返回值不够：把坏摘要送入模型的故障样例仍应失败。"
      ],
      "data": salesData,
      "dataLabel": "课程销售数据（整数分）",
      "declarations": executionDeclarations.replace("data: any;", "data: Sale[];") + "type Sale = { id: string; month: string; region: string; channel: string; product: string; amountCents: number; quantity: number; description?: string };",
      "checks": [
        {
          "id": "repair-channel",
          "label": "恢复线上条件与 s5/s1 依据，旧运行仍可回看",
          "expected": {
            "previous": {
              "id": "before-repair",
              "summary": {
                "region": "华东",
                "unit": "分",
                "anchorMonth": "2026-10",
                "amountCents": 180000,
                "rowIds": [
                  "s5",
                  "s6"
                ]
              },
              "answer": "10月华东1800元；9月1500元。",
              "status": "stale"
            },
            "audit": {
              "lost": [
                "channel"
              ],
              "conflicts": [
                "amountCents",
                "rowIds"
              ]
            },
            "current": {
              "id": "after-repair",
              "summary": {
                "region": "华东",
                "channel": "online",
                "unit": "分",
                "anchorMonth": "2026-10",
                "amountCents": 120000,
                "rowIds": [
                  "s5"
                ]
              },
              "septemberYuan": 1000,
              "sourceIds": [
                "s1"
              ],
              "answer": "已恢复线上条件：10月1200元/s5，9月1000元/s1；旧答案失效。"
            }
          },
          "events": [
            {
              "kind": "tool-call",
              "label": "query_sales",
              "input": {
                "month": "2026-10",
                "region": "华东",
                "channel": "online"
              },
              "min": 1,
              "max": 1
            },
            {
              "kind": "tool-call",
              "label": "query_sales",
              "input": {
                "month": "2026-09",
                "region": "华东",
                "channel": "online"
              },
              "min": 1,
              "max": 1
            },
            {
              "kind": "model-request",
              "input": {
                "input": [
                  {
                    "role": "system",
                    "content": "修复后摘要：{\"region\":\"华东\",\"channel\":\"online\",\"unit\":\"分\",\"anchorMonth\":\"2026-10\",\"amountCents\":120000,\"rowIds\":[\"s5\"]}"
                  },
                  {
                    "role": "user",
                    "content": "那上个月呢？请沿用线上条件。"
                  },
                  {
                    "type": "function_call",
                    "call_id": "repair_sep",
                    "name": "query_sales",
                    "arguments": "{\"month\":\"2026-09\",\"region\":\"华东\",\"channel\":\"online\"}"
                  },
                  {
                    "type": "function_call_output",
                    "call_id": "repair_sep",
                    "output": "{\"filters\":{\"month\":\"2026-09\",\"region\":\"华东\",\"channel\":\"online\"},\"amountCents\":100000,\"rowIds\":[\"s1\"],\"unit\":\"分\"}"
                  }
                ]
              },
              "min": 1,
              "max": 1
            },
            {
              "kind": "model-request",
              "min": 1,
              "max": 1
            }
          ]
        },
        {
          "id": "requery-changed-data",
          "label": "替换数据后 10 月 2200 元，模型仍收到修复后的依据",
          "expected": {
            "previous": {
              "id": "before-repair",
              "summary": {
                "region": "华东",
                "unit": "分",
                "anchorMonth": "2026-10",
                "amountCents": 180000,
                "rowIds": [
                  "s5",
                  "s6"
                ]
              },
              "answer": "10月华东1800元；9月1500元。",
              "status": "stale"
            },
            "audit": {
              "lost": [
                "channel"
              ],
              "conflicts": [
                "amountCents",
                "rowIds"
              ]
            },
            "current": {
              "id": "after-repair",
              "summary": {
                "region": "华东",
                "channel": "online",
                "unit": "分",
                "anchorMonth": "2026-10",
                "amountCents": 220000,
                "rowIds": [
                  "oct-evidence"
                ]
              },
              "septemberYuan": 1000,
              "sourceIds": [
                "sep-evidence"
              ],
              "answer": "依据更新数据：10月2200元，9月1000元，均为华东线上。"
            }
          },
          "data": [
            {
              "id": "oct-evidence",
              "month": "2026-10",
              "region": "华东",
              "channel": "online",
              "product": "A",
              "amountCents": 220000,
              "quantity": 22
            },
            {
              "id": "sep-evidence",
              "month": "2026-09",
              "region": "华东",
              "channel": "online",
              "product": "A",
              "amountCents": 100000,
              "quantity": 10
            },
            {
              "id": "sep-offline",
              "month": "2026-09",
              "region": "华东",
              "channel": "offline",
              "product": "B",
              "amountCents": 900000,
              "quantity": 90
            }
          ],
          "simulation": {
            "modelResponses": [
              {
                "response": {
                  "output_text": "依据更新数据：10月2200元，9月1000元，均为华东线上。",
                  "output": [
                    {
                      "type": "message",
                      "role": "assistant",
                      "content": "依据更新数据：10月2200元，9月1000元，均为华东线上。"
                    }
                  ]
                }
              }
            ],
            "tools": {
              "query_sales": {
                "kind": "query-sales"
              }
            }
          },
          "events": [
            {
              "kind": "tool-call",
              "label": "query_sales",
              "input": {
                "month": "2026-10",
                "region": "华东",
                "channel": "online"
              },
              "min": 1,
              "max": 1
            },
            {
              "kind": "tool-call",
              "label": "query_sales",
              "input": {
                "month": "2026-09",
                "region": "华东",
                "channel": "online"
              },
              "min": 1,
              "max": 1
            },
            {
              "kind": "model-request",
              "input": {
                "input": [
                  {
                    "role": "system",
                    "content": "修复后摘要：{\"region\":\"华东\",\"channel\":\"online\",\"unit\":\"分\",\"anchorMonth\":\"2026-10\",\"amountCents\":220000,\"rowIds\":[\"oct-evidence\"]}"
                  },
                  {
                    "role": "user",
                    "content": "那上个月呢？请沿用线上条件。"
                  },
                  {
                    "type": "function_call",
                    "call_id": "repair_sep",
                    "name": "query_sales",
                    "arguments": "{\"month\":\"2026-09\",\"region\":\"华东\",\"channel\":\"online\"}"
                  },
                  {
                    "type": "function_call_output",
                    "call_id": "repair_sep",
                    "output": "{\"filters\":{\"month\":\"2026-09\",\"region\":\"华东\",\"channel\":\"online\"},\"amountCents\":100000,\"rowIds\":[\"sep-evidence\"],\"unit\":\"分\"}"
                  }
                ]
              },
              "min": 1,
              "max": 1
            },
            {
              "kind": "model-request",
              "min": 1,
              "max": 1
            }
          ]
        }
      ],
      "budget": {
        "timeMs": 5000,
        "outputChars": 24000,
        "memoryBytes": 16777216,
        "maxSteps": 20,
        "maxRequests": 6,
        "maxOutputTokens": 6000
      },
      "sampleOutput": "{\n  \"previous\": {\n    \"id\": \"before-repair\",\n    \"summary\": {\n      \"region\": \"华东\",\n      \"unit\": \"分\",\n      \"anchorMonth\": \"2026-10\",\n      \"amountCents\": 180000,\n      \"rowIds\": [\n        \"s5\",\n        \"s6\"\n      ]\n    },\n    \"answer\": \"10月华东1800元；9月1500元。\",\n    \"status\": \"stale\"\n  },\n  \"audit\": {\n    \"lost\": [\n      \"channel\"\n    ],\n    \"conflicts\": [\n      \"amountCents\",\n      \"rowIds\"\n    ]\n  },\n  \"current\": {\n    \"id\": \"after-repair\",\n    \"summary\": {\n      \"region\": \"华东\",\n      \"channel\": \"online\",\n      \"unit\": \"分\",\n      \"anchorMonth\": \"2026-10\",\n      \"amountCents\": 120000,\n      \"rowIds\": [\n        \"s5\"\n      ]\n    },\n    \"septemberYuan\": 1000,\n    \"sourceIds\": [\n      \"s1\"\n    ],\n    \"answer\": \"已恢复线上条件：10月1200元/s5，9月1000元/s1；旧答案失效。\"\n  }\n}",
      "modelQuality": {
        "criteria": [
          "明确说明丢失 channel 导致扩大范围，旧结论已失效。",
          "修复摘要与后续工具参数都恢复 online，并依据重新查询的记录。",
          "新答案引用两个月来源，不宣称所有历史会话已被自动修复。",
          "模拟检查只验证程序如何处理给定输入；真实回答是否准确、是否符合条件、表达是否清楚，需要另外判断。"
        ],
        "examples": [
          {
            "answer": "发现channel丢失，重新查询确认10月1200元/s5与9月1000元/s1；旧全渠道答案失效。",
            "assessment": "根据原条件重新查询后，两个具体月份的金额与来源都恢复正确，旧结论也被标为失效。"
          },
          {
            "answer": "只把页面1800改成1200，仍向模型发送无渠道的旧摘要。",
            "assessment": "页面数字改对了，但后续模型请求依然携带错误的摘要。"
          }
        ]
      },
      "simulation": {
        "modelResponses": [
          {
            "response": {
              "output_text": "已恢复线上条件：10月1200元/s5，9月1000元/s1；旧答案失效。",
              "output": [
                {
                  "type": "message",
                  "role": "assistant",
                  "content": "已恢复线上条件：10月1200元/s5，9月1000元/s1；旧答案失效。"
                }
              ]
            }
          }
        ],
        "tools": {
          "query_sales": {
            "kind": "query-sales"
          }
        }
      }
    }
  }
];
