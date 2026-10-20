import type { Lesson } from './types';
import { executionDeclarations, salesData } from './sales-data';

export const chapterThreeLessons: Lesson[] = [
  {
    "id": "3.1",
    "chapterId": "3",
    "order": 1,
    "title": "区分运行状态、会话上下文与长期记忆",
    "objective": "开始新运行时重置计数，保留会话条件，并说明长期偏好的来源与保存边界。",
    "prerequisites": [
      "已完成第 2 章，能读取模型输出并配对函数工具结果"
    ],
    "minutes": 10,
    "status": "published",
    "version": "1",
    "sections": [
      {
        "title": "三个寿命不能混在一个对象里",
        "paragraphs": [
          "运行状态服务于一次执行，例如步数、请求数和取消状态。新一次执行应该从零计数；把上一次已用的 9 步带过去，会使下一轮一开始就接近上限。宿主另有不可由课堂代码解除的预算，本节的 stepCount 只用来演示应用状态。",
          "会话上下文服务于一段连续任务，包含用户输入和“华东”等条件。长期记忆跨会话，例如明确保存的金额单位偏好，必须有独立来源。本练习的 memory 是外部传入的样本，没有写数据库，也不保证刷新后仍存在。"
        ]
      },
      {
        "title": "关键改动：只重置运行对象",
        "paragraphs": [
          "起点直接复用 previousRun，同时清空 session；它既保留了该丢的计数，又丢失了该留的条件。创建新的 run，复制会话数组，并保留偏好的 source，就能明确这三个寿命。",
          "新建数组可以避免本次追加消息污染输入样本；这不等于实现持久化或跨标签页同步。"
        ],
        "code": "const run = { stepCount: 0 };\nconst session = { region: course.data.session.region, messages: [...course.data.session.messages] };"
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
      "version": "1",
      "checksVersion": "1",
      "reference": `const run = { stepCount: 0 };
const session = { region: course.data.session.region, messages: [...course.data.session.messages] };
// 仅显式传入的偏好示例；本课没有长期存储服务。
const memory = { ...course.data.memory };
return { stepCount: run.stepCount, region: session.region, messages: session.messages, unit: memory.unit, memorySource: memory.source };`,
      "starter": `const run = { stepCount: course.data.previousRun.stepCount };
const session = { region: "", messages: [...course.data.session.messages] };
// 仅显式传入的偏好示例；本课没有长期存储服务。
const memory = { ...course.data.memory };
return { stepCount: run.stepCount, region: session.region, messages: session.messages, unit: memory.unit, memorySource: memory.source };`,
      "failureCode": `const run = { stepCount: course.data.previousRun.stepCount };
const session = { region: "", messages: [...course.data.session.messages] };
// 仅显式传入的偏好示例；本课没有长期存储服务。
const memory = { ...course.data.memory };
return { stepCount: run.stepCount, region: session.region, messages: session.messages, unit: memory.unit, memorySource: memory.source };`,
      "hints": [
        "先分别回答三个对象应该活多久。",
        "run 新建为零；session 复制当前条件；memory 保留值和来源，不假装已保存。"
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
          "label": "华南和分单位保留，旧计数100不继承",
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
          "模拟检查验证机制；真实模型的准确性、条件忠实性与表达质量仍需另行判断。"
        ],
        "examples": [
          {
            "answer": "新运行0步，继续查华东；元单位来自用户明确设置，本课未持久保存。",
            "assessment": "合格样例：新运行0步，继续查华东；元单位来自用户明确设置，本课未持久保存。"
          },
          {
            "answer": "把9步继承到新运行，并称偏好已永久保存。",
            "assessment": "不合格：把9步继承到新运行，并称偏好已永久保存。；请对照本课条件和轨迹查出丢失信息。"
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
    "objective": "按发生顺序把完整模型输出追加到历史，使第二轮同时看见前文和唯一一次当前问题。",
    "prerequisites": [
      "理解 3.1 的上下文处理；也可直接使用本节独立起点"
    ],
    "minutes": 10,
    "status": "published",
    "version": "1",
    "sections": [
      {
        "title": "模型不会自动接着上一页聊天",
        "paragraphs": [
          "每次 course.model 只接收本次 input。第一次请求完成后，局部变量 history 仍只含用户问题，除非你显式追加 response.output。返回了文字，并不意味着宿主替你保存了会话。",
          "这一节用两个固定问题练习多轮组装。模拟器按请求次数返回预置答案，不会因为漏历史而自动答错；所以验收必须检查第二次真实请求的整个 input 顺序。"
        ]
      },
      {
        "title": "关键改动：追加输出，再追加新问题",
        "paragraphs": [
          "正确顺序是 user(华东) → assistant(华东结果) → user(同月华南)。第二个 user 只追加一次；若重新赋值 history，前一轮就消失。",
          "保存完整 output 可以为下一节的函数调用和非文本项留出位置。界面展示用 output_text，回传历史用 output；不要互相替代。"
        ],
        "code": "conversation.push(...first.output);\nconversation.push({ role: \"user\", content: course.data.followup });"
      },
      {
        "title": "动手与预期现象",
        "paragraphs": [
          "起点忘了保存第一轮模型输出，第二轮请求只有两个用户问题。补上追加语句，在执行轨迹展开第二次模型请求，核对三项顺序和唯一的追问。",
          "原样本最终为华南1200元，历史四项。检查把月份和两次响应换成11月，答案应变1100元，前文应保留1500元；把最后文字写死会失败。"
        ]
      },
      {
        "title": "完成条件",
        "paragraphs": [
          "两次模型请求、第二次完整三项输入以及最终四项历史都符合预期；返回真实的第二次 output_text。规则验证传递机制，真实模型对“同月”的理解仍需用质量清单另评。"
        ]
      }
    ],
    "exercise": {
      "version": "1",
      "checksVersion": "1",
      "reference": `const conversation: unknown[] = [{ role: "user", content: course.data.first }];
const first = await course.model({ input: conversation });
conversation.push(...first.output);
conversation.push({ role: "user", content: course.data.followup });
const second = await course.model({ input: conversation });
conversation.push(...second.output);
return { answer: second.output_text, historyLength: conversation.length };`,
      "starter": `const conversation: unknown[] = [{ role: "user", content: course.data.first }];
const first = await course.model({ input: conversation });
console.log(first.output_text);
conversation.push({ role: "user", content: course.data.followup });
const second = await course.model({ input: conversation });
conversation.push(...second.output);
return { answer: second.output_text, historyLength: conversation.length };`,
      "failureCode": `const conversation: unknown[] = [{ role: "user", content: course.data.first }];
const first = await course.model({ input: conversation });
console.log(first.output_text);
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
          "label": "10月第二轮包含完整前文及一次追问",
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
          "label": "11月响应与历史随输入变化",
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
          "前一轮问答仍在input且当前追问仅出现一次。",
          "模拟检查验证机制；真实模型的准确性、条件忠实性与表达质量仍需另行判断。"
        ],
        "examples": [
          {
            "answer": "同月指2026-10，华南1200元，依据s7/s8；前面的华东答案仍在历史。",
            "assessment": "合格样例：同月指2026-10，华南1200元，依据s7/s8；前面的华东答案仍在历史。"
          },
          {
            "answer": "用华东1800元回答同月华南，或者覆盖前文只留最后一句。",
            "assessment": "不合格：用华东1800元回答同月华南，或者覆盖前文只留最后一句。；请对照本课条件和轨迹查出丢失信息。"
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
    "objective": "按完整调用链裁剪历史，保持每个 function_call 与同一 call_id 的结果及顺序。",
    "prerequisites": [
      "理解 3.2 的上下文处理；也可直接使用本节独立起点"
    ],
    "minutes": 10,
    "status": "published",
    "version": "1",
    "sections": [
      {
        "title": "工具结果不能单独出现",
        "paragraphs": [
          "模型发出的 function_call 声明了工具名、参数与 call_id，function_call_output 用相同 call_id 交回结果。只有结果没有调用，模型无法知道它属于什么请求；仅有调用没有结果，则像一项尚未完成的工作。",
          "本节输入是已发生的历史，不重新执行旧查询。9月和10月各作为完整块保存；裁剪旧块时，用户、调用、结果和回答一起离开上下文。"
        ]
      },
      {
        "title": "关键改动：从数组项切片改为轮次切片",
        "paragraphs": [
          "起点 flatten 后只留最后两项，会保留10月的结果和答案，却丢掉 call_oct。应该先对 turns 选最近 keep 个块，再展开为模型 input。",
          "示例额外检查每个调用只有一个对应输出；生产系统还需拒绝孤立输出和重复 ID。本课的可信验收会核对完整输入的次序和数量，不能靠返回 callIds 自我证明。"
        ],
        "code": "const selected = course.data.turns.slice(-course.data.keep);\nconst conversation: Item[] = selected.flat();"
      },
      {
        "title": "动手与预期现象",
        "paragraphs": [
          "保留一轮时，第二次历史只有10月完整四项，再追加当前请求；9月调用及其输出都被移除。原样本仍由模拟器给出正确文字，因此请在轨迹展开 input 找到起点真正的问题。",
          "替换场景 keep=2，包含10月华东与11月华南两轮；不得写死只保留 call_oct。尝试把一个输出的 call_id 改错，配对检查应阻止发送。"
        ]
      },
      {
        "title": "完成条件",
        "paragraphs": [
          "参考实现需通过完整块、两轮变化与破坏配对反例。检查证明历史的组织方式；历史数据来自教学样本，不能视为本次访问了真实业务系统。"
        ]
      }
    ],
    "exercise": {
      "version": "1",
      "checksVersion": "1",
      "reference": `// turns 在加入历史时就是完整轮次，裁剪也以轮次为单位。
const selected = course.data.turns.slice(-course.data.keep);
const conversation: Item[] = selected.flat();
const calls = conversation.filter(item => item.type === "function_call");
for (const call of calls) {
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
  const outputs = conversation.filter(item => item.type === "function_call_output" && item.call_id === call.call_id);
  if (outputs.length !== 1) throw new Error("调用结果必须一对一");
}
const input = [...conversation, { role: "user", content: course.data.question }];
const response = await course.model({ input });
return { answer: response.output_text, callIds: calls.map(item => item.call_id) };`,
      "hints": [
        "观察裁剪后的第一项是否是孤立的 function_call_output。",
        "先 turns.slice(-keep)，再 flat；不要用消息项数代替完整事务数。"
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
          "label": "删除9月完整块，10月调用结果均保留",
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
          "label": "keep=2保留两个完整事务，顺序不变",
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
          "每个保留结果能回到同call_id的调用与参数。",
          "移除旧轮次时不保留孤立结果，说明来源属于哪次查询。",
          "模拟检查验证机制；真实模型的准确性、条件忠实性与表达质量仍需另行判断。"
        ],
        "examples": [
          {
            "answer": "10月的call_oct和180000分结果一并保留，9月整轮移出。",
            "assessment": "合格样例：10月的call_oct和180000分结果一并保留，9月整轮移出。"
          },
          {
            "answer": "只保留180000分结果，丢弃关联调用却称历史完整。",
            "assessment": "不合格：只保留180000分结果，丢弃关联调用却称历史完整。；请对照本课条件和轨迹查出丢失信息。"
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
    "objective": "分别生成展示文本与待回传列表，不丢弃输出中的函数调用和受支持的非文本项。",
    "prerequisites": [
      "理解 3.3 的上下文处理；也可直接使用本节独立起点"
    ],
    "minutes": 10,
    "status": "published",
    "version": "1",
    "sections": [
      {
        "title": "文字只是模型输出的一个视图",
        "paragraphs": [
          "output_text 适合展示给人；output 是带类型的项目列表，可能含 message、function_call、reasoning 等。模型输出不能假定为“一个字符串”，也不能把每一项都当成用户消息。",
          "本节固定响应包含文本、带摘要的 reasoning 样本和工具调用。reasoning 项作为供应商上下文原样传递，不尝试推导隐藏思考内容。真实支持由适配边界决定：本项目支持的 OpenAI 字段有白名单，DeepSeek 不承诺兼容 reasoning 回传。"
        ]
      },
      {
        "title": "关键改动：显示投影与上下文分开",
        "paragraphs": [
          "保留 first.output 的原始次序，再追加与调用标识对应的结果。起点只构造一条 assistant 文本，虽然页面仍显示“正在查询”，下一请求却没有工具调用与非文本上下文。",
          "这里的工具结果是明确提供的历史样本，没有执行新工具；目的在于对照 UI 文本与协议项目。后续课程才会从当前数据产生工具结果。"
        ],
        "code": "const displayText = first.output_text;\nconst conversation: unknown[] = [...first.output];"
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
          "第二次实际请求没有丢项、改序或错误关联，展示仅用 output_text。模拟通过不证明任意供应商接受任何输出项；真实调用遇到 unsupported 应检查适配支持范围。"
        ]
      }
    ],
    "exercise": {
      "version": "1",
      "checksVersion": "1",
      "reference": `const first = await course.model({ input: [{ role: "user", content: course.data.question }] });
const displayText = first.output_text;
const conversation: unknown[] = [...first.output];
// 找出调用并保留原始输出项；不把整份 output 变成一条文本。
const call = first.output.find(item => item.type === "function_call");
if (!call?.call_id) throw new Error("缺少调用标识");
conversation.push({ type: "function_call_output", call_id: call.call_id, output: JSON.stringify(course.data.result) });
const next = await course.model({ input: conversation });
return { displayText, types: first.output.map(item => item.type ?? "message"), answer: next.output_text };`,
      "starter": `const first = await course.model({ input: [{ role: "user", content: course.data.question }] });
const displayText = first.output_text;
const conversation: unknown[] = [{ role: "assistant", content: first.output_text }];
// 找出调用并保留原始输出项；不把整份 output 变成一条文本。
const call = first.output.find(item => item.type === "function_call");
if (!call?.call_id) throw new Error("缺少调用标识");
conversation.push({ type: "function_call_output", call_id: call.call_id, output: JSON.stringify(course.data.result) });
const next = await course.model({ input: conversation });
return { displayText, types: first.output.map(item => item.type ?? "message"), answer: next.output_text };`,
      "failureCode": `const first = await course.model({ input: [{ role: "user", content: course.data.question }] });
const displayText = first.output_text;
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
          "label": "改变项目顺序与call_id仍保留完整上下文",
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
          "模拟检查验证机制；真实模型的准确性、条件忠实性与表达质量仍需另行判断。"
        ],
        "examples": [
          {
            "answer": "界面显示正在查询；后续输入保留reasoning样本、原调用和对应结果。",
            "assessment": "合格样例：界面显示正在查询；后续输入保留reasoning样本、原调用和对应结果。"
          },
          {
            "answer": "看到正在查询就认为完整输出已保留，实际只回传一条assistant文本。",
            "assessment": "不合格：看到正在查询就认为完整输出已保留，实际只回传一条assistant文本。；请对照本课条件和轨迹查出丢失信息。"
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
    "objective": "根据会话月份锚点继承地区与渠道，缺少锚点时先澄清而不是猜当前日期。",
    "prerequisites": [
      "理解 3.4 的上下文处理；也可直接使用本节独立起点"
    ],
    "minutes": 10,
    "status": "published",
    "version": "1",
    "sections": [
      {
        "title": "追问省略的是条件，不是约束",
        "paragraphs": [
          "“那上个月呢”依赖上一轮的月份、地区和渠道。已确认的锚点为2026-10、华东、online，目标就是2026-09华东线上，而不是当前电脑时间的上个月。",
          "共享数据中9月华东全渠道1500元，线上只有1000元。漏掉一个看似很小的 channel 字段，就会改变答案50%。本节用结构化 anchor 表达已经确认的条件，不尝试用几条字符串规则解析任意自然语言。"
        ]
      },
      {
        "title": "关键改动：复制筛选条件，只移动月份",
        "paragraphs": [
          "先从 anchor 拆出年月，处理1月跨年，再组装完整 filters。筛选同时检查月份、地区、渠道；事实连同单位、来源一起送给模型。",
          "缺失或无效月份不能继续计算。起点只筛选月份和地区，得到1500元；修复后金额与真实模型输入中的依据一起变化，不能只改返回数字。"
        ],
        "code": "const filters = { month: previousMonth, region: anchor.region, channel: anchor.channel };"
      },
      {
        "title": "动手与预期现象",
        "paragraphs": [
          "原输入应返回2026-09、华东、online，1000元和s1。检查包含2027-01华南线下的跨年样本，目标为2026-12，345元。",
          "把 anchor 设为 null 后，应看到补充条件的提示，且没有模型请求。这个分支既节省调用，也避免把未知月份表达成确定结论。"
        ]
      },
      {
        "title": "完成条件",
        "paragraphs": [
          "继承全部限定条件、正确跨年、缺锚点先澄清；模型收到当前请求和实际筛选依据。模拟答案不检查自然语言理解能力；真实模式应评估是否明确解释“上个月”的绝对月份。"
        ]
      }
    ],
    "exercise": {
      "version": "1",
      "checksVersion": "1",
      "reference": `const anchor = course.data.anchor;
if (!anchor || !/^\\d{4}-(0[1-9]|1[0-2])$/.test(anchor.month)) {
  return { status: "needs_clarification", question: "请补充作为比较起点的月份、地区和渠道。" };
}
const [year, month] = anchor.month.split("-").map(Number);
const previousMonth = month === 1 ? String(year - 1) + "-12" : String(year) + "-" + String(month - 1).padStart(2, "0");
const filters = { month: previousMonth, region: anchor.region, channel: anchor.channel };
const rows = course.data.rows.filter(row => row.month === filters.month && row.region === filters.region && row.channel === filters.channel);
const fact = { filters, amountCents: rows.reduce((sum, row) => sum + row.amountCents, 0), rowIds: rows.map(row => row.id), unit: "分" };
const response = await course.model({ input: [
  { role: "system", content: JSON.stringify({ anchor }) },
  { role: "user", content: course.data.question },
  { role: "user", content: "查询依据：" + JSON.stringify(fact) }
] });
return { status: "answered", filters, amountYuan: fact.amountCents / 100, sourceIds: fact.rowIds, answer: response.output_text };`,
      "starter": `const anchor = course.data.anchor;
if (!anchor || !/^\\d{4}-(0[1-9]|1[0-2])$/.test(anchor.month)) {
  return { status: "needs_clarification", question: "请补充作为比较起点的月份、地区和渠道。" };
}
const [year, month] = anchor.month.split("-").map(Number);
const previousMonth = month === 1 ? String(year - 1) + "-12" : String(year) + "-" + String(month - 1).padStart(2, "0");
const filters = { month: previousMonth, region: anchor.region, channel: anchor.channel };
const rows = course.data.rows.filter(row => row.month === filters.month && row.region === filters.region);
const fact = { filters, amountCents: rows.reduce((sum, row) => sum + row.amountCents, 0), rowIds: rows.map(row => row.id), unit: "分" };
const response = await course.model({ input: [
  { role: "system", content: JSON.stringify({ anchor }) },
  { role: "user", content: course.data.question },
  { role: "user", content: "查询依据：" + JSON.stringify(fact) }
] });
return { status: "answered", filters, amountYuan: fact.amountCents / 100, sourceIds: fact.rowIds, answer: response.output_text };`,
      "failureCode": `const anchor = course.data.anchor;
if (!anchor || !/^\\d{4}-(0[1-9]|1[0-2])$/.test(anchor.month)) {
  return { status: "needs_clarification", question: "请补充作为比较起点的月份、地区和渠道。" };
}
const [year, month] = anchor.month.split("-").map(Number);
const previousMonth = month === 1 ? String(year - 1) + "-12" : String(year) + "-" + String(month - 1).padStart(2, "0");
const filters = { month: previousMonth, region: anchor.region, channel: anchor.channel };
const rows = course.data.rows.filter(row => row.month === filters.month && row.region === filters.region);
const fact = { filters, amountCents: rows.reduce((sum, row) => sum + row.amountCents, 0), rowIds: rows.map(row => row.id), unit: "分" };
const response = await course.model({ input: [
  { role: "system", content: JSON.stringify({ anchor }) },
  { role: "user", content: course.data.question },
  { role: "user", content: "查询依据：" + JSON.stringify(fact) }
] });
return { status: "answered", filters, amountYuan: fact.amountCents / 100, sourceIds: fact.rowIds, answer: response.output_text };`,
      "hints": [
        "对照1500与1000：哪条线下记录被混进来了？",
        "继承region和channel，月份从anchor减一；null锚点在请求前返回澄清。"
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
          "label": "9月华东线上1000元，后续请求保留全部条件",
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
          "label": "1月追问跨年，仍保留华南线下",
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
          "模拟检查验证机制；真实模型的准确性、条件忠实性与表达质量仍需另行判断。"
        ],
        "examples": [
          {
            "answer": "上个月是2026-09，华东线上1000元，依据s1。",
            "assessment": "合格样例：上个月是2026-09，华东线上1000元，依据s1。"
          },
          {
            "answer": "上个月华东1500元；丢掉了用户指定的线上条件。",
            "assessment": "不合格：上个月华东1500元；丢掉了用户指定的线上条件。；请对照本课条件和轨迹查出丢失信息。"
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
    "objective": "先预留指令、当前问题、摘要、输出与余量，再从剩余预算保留完整近期历史。",
    "prerequisites": [
      "理解 3.5 的上下文处理；也可直接使用本节独立起点"
    ],
    "minutes": 10,
    "status": "published",
    "version": "1",
    "sections": [
      {
        "title": "窗口不是历史数组的专用空间",
        "paragraphs": [
          "200 的课堂窗口要容纳固定指令20、预留输出40、安全余量10、当前问题20，共90。历史最多110，A=70与B=60同时放入会达到220，超过窗口。优先保留最近B后总占用150。",
          "这些 Token 数是可复现的课堂样本，用来练预算分配，不是对中文字符数的精确换算。真实 Token 会随供应商、模型、工具 schema 与序列化规则变化；应使用供应商计数或使用量并保留余量。宿主自己的输出预算也是独立上限。"
        ]
      },
      {
        "title": "关键改动：先扣固定成本，再选择历史",
        "paragraphs": [
          "起点把全部200都给历史，所以A/B都被保留。将固定占用先扣除，从最近轮向前加入；遇到放不下的完整轮即停止，避免裁掉当前问题。",
          "当固定成本已经超过窗口时，不发送请求，返回 needs_budget。不要为了运行成功删除当前用户问题或必要指令，那会把预算问题改造成语义错误。"
        ],
        "code": "const historyBudget = course.data.window - fixed;\nif (usedHistory + turn.tokens > historyBudget) break;"
      },
      {
        "title": "动手与预期现象",
        "paragraphs": [
          "原场景保留B，historyBudget=110、estimatedTotal=150。窗口改260后可保留A/B，总占用220；检查会对照真正发出的 input 与输出预留。",
          "把窗口降为80时，required=90且模型请求为零。试着把outputReserve误当已生成的Token，说明为何请求前仍需要预留。"
        ]
      },
      {
        "title": "完成条件",
        "paragraphs": [
          "预算结果与模型请求内容一致、当前问题和固定指令保留、固定成本不足时停止。规则不把课堂Token数或一次供应商usage当作对未来请求的精确保证。"
        ]
      }
    ],
    "exercise": {
      "version": "1",
      "checksVersion": "1",
      "reference": `// tokens 是课堂给定的计数样本，不是任意文本的精确 tokenizer。
const fixed = course.data.instructionTokens + course.data.summaryTokens + course.data.outputReserve + course.data.safety + course.data.current.tokens;
if (fixed > course.data.window) return { status: "needs_budget", required: fixed };
const historyBudget = course.data.window - fixed;
let usedHistory = 0;
const kept: typeof course.data.turns = [];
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
const historyBudget = course.data.window;
let usedHistory = 0;
const kept: typeof course.data.turns = [];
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
const historyBudget = course.data.window;
let usedHistory = 0;
const kept: typeof course.data.turns = [];
for (const turn of [...course.data.turns].reverse()) {
  if (usedHistory + turn.tokens > historyBudget) break;
  kept.unshift(turn);
  usedHistory += turn.tokens;
}
const input = [...kept.flatMap(turn => turn.items), { role: "user", content: course.data.current.text }];
const response = await course.model({ instructions: course.data.instructions, input, max_output_tokens: course.data.outputReserve });
return { status: "sent", historyBudget, estimatedTotal: fixed + usedHistory, kept: kept.map(turn => turn.id), answer: response.output_text };`,
      "hints": [
        "先手算20+40+10+20，剩下的才属于历史。",
        "从最近轮次反向挑选，unshift恢复时间顺序；固定占用超限时不调用model。"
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
          "label": "200窗口只留B，总占用150",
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
          "label": "260窗口允许两个完整轮次",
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
          "label": "固定成本已超预算则不派发",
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
          "区分课堂估算、输出预留与真实供应商usage。",
          "预算不足时解释缺口，不通过删当前问题或固定约束换取成功。",
          "模拟检查验证机制；真实模型的准确性、条件忠实性与表达质量仍需另行判断。"
        ],
        "examples": [
          {
            "answer": "窗口200，固定占用90，只保留B=60，预计150；计数仅为课堂样本。",
            "assessment": "合格样例：窗口200，固定占用90，只保留B=60，预计150；计数仅为课堂样本。"
          },
          {
            "answer": "历史130小于200所以全部保留；遗漏当前问题与输出预留。",
            "assessment": "不合格：历史130小于200所以全部保留；遗漏当前问题与输出预留。；请对照本课条件和轨迹查出丢失信息。"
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
    "objective": "压缩工具输出中的展示字段，同时保留条件、金额、单位与来源供后续模型核对。",
    "prerequisites": [
      "理解 3.6 的上下文处理；也可直接使用本节独立起点"
    ],
    "minutes": 10,
    "status": "published",
    "version": "1",
    "sections": [
      {
        "title": "少字不等于好的压缩",
        "paragraphs": [
          "销售查询可能返回商品说明、展示图片等长字段。当前问题只问销售额，可把原始行聚合为金额和来源；但如果压缩成一个裸数字，就无法区分“分还是元”“华东还是全国”。",
          "本课实际查询共享12行销售记录，再附加长商品说明模拟冗余字段。对外送给模型的是compact，工具轨迹仍保留本次原始行。裁剪改变模型上下文，不应篡改已发生的执行证据。"
        ]
      },
      {
        "title": "关键改动：保留一个可核对的小事实",
        "paragraphs": [
          "compact 同时带 filters、amountCents、rowIds、unit。它的金额必须由本次命中行计算；工具调用与压缩后的结果仍使用call_compact配对。",
          "起点为了省字符只回传amountCents。最终文字照样由模拟器返回1800元，但第二次阅读请求时已无法检查范围和单位；可信规则因此会拒绝。"
        ],
        "code": "const compact = { filters, amountCents: rows.reduce((sum, row) => sum + row.amountCents, 0), rowIds: rows.map(row => row.id), unit: \"分\" };"
      },
      {
        "title": "动手与预期现象",
        "paragraphs": [
          "恢复四类事实字段，运行后180000分、s5/s6不变，saved为true。saved比较的是JSON字符长度，和供应商Token没有一一对应关系；不能以压缩比例代替正确性。",
          "替换数据只有一条华东12550分记录与一条大额华南记录。工具、金额、来源和模型请求都要跟着变，最终125.5元。"
        ]
      },
      {
        "title": "完成条件",
        "paragraphs": [
          "实际工具参数限定10月华东，送入模型的压缩输出含完整依据，替换数据也正确。对真实回答检查是否引用同一范围与单位，且不从本课数据推断利润或经营优劣。"
        ]
      }
    ],
    "exercise": {
      "version": "1",
      "checksVersion": "1",
      "reference": `const filters = { month: "2026-10", region: "华东" };
const rows: Sale[] = await course.tool("query_sales", filters, "call_compact");
// 长描述模拟业务工具附带的冗余展示字段，不改变原销售记录。
const raw = rows.map(row => ({ ...row, description: "商品展示说明。".repeat(120) }));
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
const compact = { filters, amountCents: rows.reduce((sum, row) => sum + row.amountCents, 0), rowIds: rows.map(row => row.id), unit: "分" };
const input = [
  { role: "user", content: "10月华东销售额和依据？" },
  { type: "function_call", call_id: "call_compact", name: "query_sales", arguments: JSON.stringify(filters) },
  { type: "function_call_output", call_id: "call_compact", output: JSON.stringify({ amountCents: compact.amountCents }) }
];
const response = await course.model({ input });
return { amountCents: compact.amountCents, rowIds: compact.rowIds, unit: compact.unit, saved: JSON.stringify(compact).length < JSON.stringify(raw).length, answer: response.output_text };`,
      "hints": [
        "展开model-request，看function_call_output是否只剩裸金额。",
        "compact应含filters、amountCents、rowIds、unit；其值从rows产生，而不是从模拟答案抄。"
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
          "模拟检查验证机制；真实模型的准确性、条件忠实性与表达质量仍需另行判断。"
        ],
        "examples": [
          {
            "answer": "2026-10华东1800元，来源s5/s6；长商品说明无需进入本次上下文。",
            "assessment": "合格样例：2026-10华东1800元，来源s5/s6；长商品说明无需进入本次上下文。"
          },
          {
            "answer": "只返回180000，省了字段却无法确定范围与单位。",
            "assessment": "不合格：只返回180000，省了字段却无法确定范围与单位。；请对照本课条件和轨迹查出丢失信息。"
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
    "objective": "按完整轮次滑动窗口，将固定指令和当前问题放在窗口之外保护。",
    "prerequisites": [
      "理解 3.7 的上下文处理；也可直接使用本节独立起点"
    ],
    "minutes": 10,
    "status": "published",
    "version": "1",
    "sections": [
      {
        "title": "窗口的单位决定你会丢掉什么",
        "paragraphs": [
          "三轮历史每轮都有用户问题、调用、结果、回答。最近两轮应保留8个历史项目，不是最后两条消息。滑动窗口牺牲较早对话，换取可预测的近期空间；它不会自动保留很早说过的渠道条件。",
          "固定指令放在instructions中，不参与历史轮次裁剪。当前用户问题在裁剪后追加，避免它和旧历史一起被挤掉。下一节会补上被移出轮次的重要事实。"
        ]
      },
      {
        "title": "关键改动：先挑轮次，再展开项目",
        "paragraphs": [
          "起点把每轮先切成最后两项，导致每个结果都失去调用。正确代码只对turns选择最近keep轮，然后flatMap。removed用于观察哪些轮次真正离开请求，不是永久删除原始执行记录。",
          "keep=0需要单独处理：JavaScript的slice(-0)等同slice(0)，会意外留下全部历史。本节检查覆盖这个边界，当前问题与指令此时仍须保留。"
        ],
        "code": "const retained = keep === 0 ? [] : course.data.turns.slice(-keep);\nconst input = [...retained.flatMap(turn => turn.items), { role: \"user\", content: course.data.question }];"
      },
      {
        "title": "动手与预期现象",
        "paragraphs": [
          "原输入保留oct/nov、移出sep；实际请求含两组完整工具配对和当前问题。keep改1后只保留nov，keep改0后只发送当前问题。",
          "观察模拟回答指出两轮地区不同：这是预置示例，规则本身检查的是上下文完整性。真实模型若把华东与华南直接计算环比，应在质量评审中判为范围不一致。"
        ]
      },
      {
        "title": "完成条件",
        "paragraphs": [
          "窗口为2、1、0时都保留正确完整块、固定指令和一次当前输入；所有移出项目不出现在模型请求里。能解释滑动窗口会遗失早期条件这一代价。"
        ]
      }
    ],
    "exercise": {
      "version": "1",
      "checksVersion": "1",
      "reference": `const keep = Math.max(0, Math.floor(course.data.keep));
const retained = keep === 0 ? [] : course.data.turns.slice(-keep);
const removed = course.data.turns.slice(0, course.data.turns.length - retained.length);
const input = [...retained.flatMap(turn => turn.items), { role: "user", content: course.data.question }];
const response = await course.model({ instructions: course.data.instructions, input });
return { retained: retained.map(turn => turn.id), removed: removed.map(turn => turn.id), answer: response.output_text };`,
      "starter": `const keep = Math.max(0, Math.floor(course.data.keep));
const retained = keep === 0 ? [] : course.data.turns.slice(-keep);
const removed = course.data.turns.slice(0, course.data.turns.length - retained.length);
const input = [...retained.flatMap(turn => turn.items.slice(-2)), { role: "user", content: course.data.question }];
const response = await course.model({ instructions: course.data.instructions, input });
return { retained: retained.map(turn => turn.id), removed: removed.map(turn => turn.id), answer: response.output_text };`,
      "failureCode": `const keep = Math.max(0, Math.floor(course.data.keep));
const retained = keep === 0 ? [] : course.data.turns.slice(-keep);
const removed = course.data.turns.slice(0, course.data.turns.length - retained.length);
const input = [...retained.flatMap(turn => turn.items.slice(-2)), { role: "user", content: course.data.question }];
const response = await course.model({ instructions: course.data.instructions, input });
return { retained: retained.map(turn => turn.id), removed: removed.map(turn => turn.id), answer: response.output_text };`,
      "hints": [
        "保留两轮并不等于保留两条消息；检查每个调用是否还在。",
        "对turns切片后flatMap，不对items再切；keep=0单独返回空轮次。"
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
          "label": "保留完整oct/nov，固定指令不裁剪",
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
          "label": "窗口缩为1，仅保留完整nov",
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
          "label": "0轮只发送当前问题，仍有固定指令",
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
          "模拟检查验证机制；真实模型的准确性、条件忠实性与表达质量仍需另行判断。"
        ],
        "examples": [
          {
            "answer": "保留完整10月和11月查询，地区不同，需要说明对比范围差异。",
            "assessment": "合格样例：保留完整10月和11月查询，地区不同，需要说明对比范围差异。"
          },
          {
            "answer": "保留最近两条结果就声称保留了两轮完整对话。",
            "assessment": "不合格：保留最近两条结果就声称保留了两轮完整对话。；请对照本课条件和轨迹查出丢失信息。"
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
    "objective": "把旧摘要、确认条件和新事实合并成结构化摘要，再实际用于下一轮请求。",
    "prerequisites": [
      "理解 3.8 的上下文处理；也可直接使用本节独立起点"
    ],
    "minutes": 10,
    "status": "published",
    "version": "1",
    "sections": [
      {
        "title": "移出窗口的信息还能留下什么",
        "paragraphs": [
          "滑动窗口会丢掉早期“华东、仅线上、以元展示”的约束。摘要应把这些确认条件和带来源的事实浓缩下来；“用户询问销售”虽流畅，却没有足够信息回答下一轮。",
          "本节使用确定性结构化合并：旧摘要来自给定历史，新事实由共享销售记录计算。不是让模拟器自由写摘要，也不代表自然语言摘要已经可靠。结构化字段减少歧义，仍然需要下一节的忠实性检查。"
        ]
      },
      {
        "title": "关键改动：累积事实，按月份更新",
        "paragraphs": [
          "summary复制旧条件，anchorMonth随新一轮更新。facts先移除同月旧事实，再追加本次新事实，避免重复月或错误覆盖全部历史。",
          "起点只保留最新事实，9月来源就消失了。另一种常见错误是只写总额，把channel丢掉；模型随后可能把线上查询扩成全渠道。"
        ],
        "code": "const summary = { ...old, anchorMonth: course.data.newMonth, facts: [...old.facts.filter(fact => fact.month !== newFact.month), newFact] };"
      },
      {
        "title": "动手与预期现象",
        "paragraphs": [
          "原输入摘要仍含华东/online/元，锚点更新10月；保留9月100000分/s1，新增10月120000分/s5。下一次模型请求确实带这份摘要与当前追问。",
          "检查改成offline，事实应为9月50000分/s2和10月60000分/s6。再提供已有错误10月事实，更新应只替换该月，保留9月。"
        ]
      },
      {
        "title": "完成条件",
        "paragraphs": [
          "条件没有因摘要更新而漂移，旧事实按月保留或替换，后续请求使用新摘要而非旧文本。当前追问仍是独立用户项；摘要不能冒充新的用户授权或新的原始数据。"
        ]
      }
    ],
    "exercise": {
      "version": "1",
      "checksVersion": "1",
      "reference": `const old = course.data.previousSummary;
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
      "starter": `const old = course.data.previousSummary;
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
      "failureCode": `const old = course.data.previousSummary;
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
        "新摘要中的facts是否只有一个月？观察9月来源是否消失。",
        "复制旧条件；保留不同月份事实；同月份用当前rows计算的新事实替换。"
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
          "label": "累积9月事实，新增10月并继承线上条件",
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
          "label": "线下摘要保留s2与s6，不能硬编码线上",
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
          "label": "已有10月旧值被替换而不丢9月",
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
          "模拟检查验证机制；真实模型的准确性、条件忠实性与表达质量仍需另行判断。"
        ],
        "examples": [
          {
            "answer": "摘要保留华东线上、元单位、9月s1及10月s5，并用于下一次请求。",
            "assessment": "合格样例：摘要保留华东线上、元单位、9月s1及10月s5，并用于下一次请求。"
          },
          {
            "answer": "摘要写成“用户询问销售”，或每次只保留最后一个数字。",
            "assessment": "不合格：摘要写成“用户询问销售”，或每次只保留最后一个数字。；请对照本课条件和轨迹查出丢失信息。"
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
    "objective": "逐项对照独立证据定位摘要的条件遗漏、金额冲突、来源错误和确定性夸大。",
    "prerequisites": [
      "理解 3.9 的上下文处理；也可直接使用本节独立起点"
    ],
    "minutes": 10,
    "status": "published",
    "version": "1",
    "sections": [
      {
        "title": "一段通顺的摘要也可能失真",
        "paragraphs": [
          "压缩把原文变短，必然有选择。对业务查询，渠道、地区、绝对月份、金额单位、数值、来源和证据局限都属于必须保留的信息。漏online会扩大范围，把120000写180000会改变事实，把课程样本说成真实全量数据会夸大确定性。",
          "本节不让候选摘要自己证明正确；evidence来自已确认条件与原始工具事实。真实项目应保留可追溯证据，并区分新用户条件与旧事实。若用户后来改为线下，旧线上事实不会自动变成线下。"
        ]
      },
      {
        "title": "关键改动：从非空检查改为字段核对",
        "paragraphs": [
          "起点只核对地区，三个候选看起来都合格。逐项比较required字段，遇到缺失规范为null，返回具体location、expected、actual，让学习者知道去哪里修。",
          "这是结构化样本的确定性检查，不是任意自然语言摘要的完美语义评判器。rowIds在本课按既定序列比较；真实系统可明确定义集合语义，但不能丢掉来源。"
        ],
        "code": "if (JSON.stringify(actual) !== JSON.stringify(expected)) {\n  issues.push({ location: key, expected, actual });\n}"
      },
      {
        "title": "动手与预期现象",
        "paragraphs": [
          "完整候选通过；missing-channel在channel失败；wrong-amount显示expected=120000、actual=180000。不能只要求摘要非空或小于某个字符数。",
          "替换证据为线下60000分/s6后，正确的线下候选通过；错误来源s5和把课程样本夸大为完整真实数据的候选失败。"
        ]
      },
      {
        "title": "完成条件",
        "paragraphs": [
          "每项候选都给出明确审核结果；有缺失或矛盾时不作为正常摘要继续派发。本节没有模型请求，检验的是可执行的审核规则。真实模型生成摘要后仍应套用证据检查和人工质量清单。"
        ]
      }
    ],
    "exercise": {
      "version": "1",
      "checksVersion": "1",
      "reference": `const required = ["region", "channel", "unit", "anchorMonth", "amountCents", "rowIds", "uncertainty"] as const;
return course.data.candidates.map(candidate => {
  const issues: { location: string; expected: unknown; actual: unknown }[] = [];
  for (const key of required) {
    const expected = course.data.evidence[key];
    const actual = candidate.summary[key] ?? null;
    if (JSON.stringify(actual) !== JSON.stringify(expected)) issues.push({ location: key, expected, actual });
  }
  return { id: candidate.id, accepted: issues.length === 0, issues };
});`,
      "starter": `const required = ["region"] as const;
return course.data.candidates.map(candidate => {
  const issues: { location: string; expected: unknown; actual: unknown }[] = [];
  for (const key of required) {
    const expected = course.data.evidence[key];
    const actual = candidate.summary[key] ?? null;
    if (JSON.stringify(actual) !== JSON.stringify(expected)) issues.push({ location: key, expected, actual });
  }
  return { id: candidate.id, accepted: issues.length === 0, issues };
});`,
      "failureCode": `const required = ["region"] as const;
return course.data.candidates.map(candidate => {
  const issues: { location: string; expected: unknown; actual: unknown }[] = [];
  for (const key of required) {
    const expected = course.data.evidence[key];
    const actual = candidate.summary[key] ?? null;
    if (JSON.stringify(actual) !== JSON.stringify(expected)) issues.push({ location: key, expected, actual });
  }
  return { id: candidate.id, accepted: issues.length === 0, issues };
});`,
      "hints": [
        "不是看句子是否流畅；列出问题原有的不可丢字段。",
        "对每个required字段比较独立evidence，缺失记null，返回expected/actual而不只写失败。"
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
          "模拟检查验证机制；真实模型的准确性、条件忠实性与表达质量仍需另行判断。"
        ],
        "examples": [
          {
            "answer": "拒绝缺channel的摘要；指出金额从120000被改成180000；保留课程样本局限。",
            "assessment": "合格样例：拒绝缺channel的摘要；指出金额从120000被改成180000；保留课程样本局限。"
          },
          {
            "answer": "摘要非空且很短，所以即使丢渠道、写错金额也通过。",
            "assessment": "不合格：摘要非空且很短，所以即使丢渠道、写错金额也通过。；请对照本课条件和轨迹查出丢失信息。"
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
    "objective": "在有限课堂窗口内完成华东线上两个月查询与增长计算，保持早期条件、近期工具配对和数据依据。",
    "prerequisites": [
      "理解 3.10 的上下文处理；也可直接使用本节独立起点"
    ],
    "minutes": 10,
    "status": "published",
    "version": "1",
    "sections": [
      {
        "title": "独立挑战：三轮问题共享一个约束",
        "paragraphs": [
          "任务从“2026-10华东线上销售额”开始，继续“那上个月呢”，再问“两个月相比增长多少”。正确结果为1200元、1000元、增加200元和20%，依据s5与s1。这里把查询计划固定在程序中，让你专注整合上下文；模拟器不会理解任意新提示词。",
          "起点和参考都包含查询、显式历史、摘要、窗口检查和计算，不依赖前面课时保存的运行。course.data仍是共享销售数组；每次运行是新会话样本，没有隐式course.history。"
        ]
      },
      {
        "title": "要解决的冲突：完整原文放不下，裸摘要不可信",
        "paragraphs": [
          "工具结果被附加160次重复说明来模拟冗余原文。1600单位的课堂窗口还要预留输出200和余量100；按JSON字符估算检查每个请求，原始长描述会在派发前触发context_budget_exceeded。这个计数展示取舍，不保证实际供应商Token精度。",
          "把原始行压成month/amountCents/rowIds；地区、渠道、单位和初始锚点留在摘要。较早轮次进入摘要，最新轮次保留用户、调用、结果和模型输出；下一轮当前问题最后追加。"
        ],
        "code": "const summary = { ...conditions, facts: facts.slice(0, -1) };\nconst response = await ask([{ role: \"system\", content: JSON.stringify(summary) }, ...recent, { role: \"user\", content: \"两个月相比增长多少？\" }]);"
      },
      {
        "title": "动手：先让预算过关，再防止条件漂移",
        "paragraphs": [
          "起点把raw传入工具结果，运行会在第一次模型派发前超限。将输出替换为fact，观察rawChars与compactChars以及三次模型请求。参考保留完整recent调用链，最终摘要只含较早10月事实。",
          "然后故意删除查询filters里的channel：全渠道结果变1800与1500，增长率竟仍是20%。这说明只验20%会漏掉严重错误；本课同时核对实际工具条件、金额、来源和最终模型上下文。"
        ]
      },
      {
        "title": "验收与边界",
        "paragraphs": [
          "三次请求均满足课堂窗口、两次工具调用都限定online、最终保留10月事实和9月完整工具对。替换数据后增长率应为50%；基期为0时返回null并说明无法计算，不能除出Infinity。",
          "模拟规则检查组装、数据和算术；真实回答还需逐项核对两个月绝对范围、增加额、基期和来源。三轮整合可能超过10分钟，当前只做作者试读与自动执行，未进行真实学习者计时试学。"
        ]
      }
    ],
    "exercise": {
      "version": "1",
      "checksVersion": "1",
      "reference": `type Fact = { month: string; amountCents: number; rowIds: string[] };
const conditions = { region: "华东", channel: "online", unit: "分", anchorMonth: "2026-10" };
const instructions = "仅依据课程数据回答，保留地区、渠道、绝对月份、单位与来源。";
const contextWindow = 1600, outputReserve = 200, safety = 100;
const facts: Fact[] = [];
let recent: unknown[] = [];
const costs: number[] = [];
async function ask(input: unknown[]) {
  // 课堂按序列化字符估算，不能冒充供应商的精确Token数。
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
const difference = current.amountCents - previous.amountCents;
return { rounds: facts.map(fact => ({ month: fact.month, amountYuan: fact.amountCents / 100, sourceIds: fact.rowIds })), differenceYuan: difference / 100, growthPercent: previous.amountCents === 0 ? null : difference / previous.amountCents * 100, withinBudget: costs.every(cost => cost <= contextWindow), answer: response.output_text };`,
      "starter": `type Fact = { month: string; amountCents: number; rowIds: string[] };
const conditions = { region: "华东", channel: "online", unit: "分", anchorMonth: "2026-10" };
const instructions = "仅依据课程数据回答，保留地区、渠道、绝对月份、单位与来源。";
const contextWindow = 1600, outputReserve = 200, safety = 100;
const facts: Fact[] = [];
let recent: unknown[] = [];
const costs: number[] = [];
async function ask(input: unknown[]) {
  // 课堂按序列化字符估算，不能冒充供应商的精确Token数。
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
const difference = current.amountCents - previous.amountCents;
return { rounds: facts.map(fact => ({ month: fact.month, amountYuan: fact.amountCents / 100, sourceIds: fact.rowIds })), differenceYuan: difference / 100, growthPercent: previous.amountCents === 0 ? null : difference / previous.amountCents * 100, withinBudget: costs.every(cost => cost <= contextWindow), answer: response.output_text };`,
      "failureCode": `type Fact = { month: string; amountCents: number; rowIds: string[] };
const conditions = { region: "华东", channel: "online", unit: "分", anchorMonth: "2026-10" };
const instructions = "仅依据课程数据回答，保留地区、渠道、绝对月份、单位与来源。";
const contextWindow = 1600, outputReserve = 200, safety = 100;
const facts: Fact[] = [];
let recent: unknown[] = [];
const costs: number[] = [];
async function ask(input: unknown[]) {
  // 课堂按序列化字符估算，不能冒充供应商的精确Token数。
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
const difference = current.amountCents - previous.amountCents;
return { rounds: facts.map(fact => ({ month: fact.month, amountYuan: fact.amountCents / 100, sourceIds: fact.rowIds })), differenceYuan: difference / 100, growthPercent: previous.amountCents === 0 ? null : difference / previous.amountCents * 100, withinBudget: costs.every(cost => cost <= contextWindow), answer: response.output_text };`,
      "hints": [
        "先看最早失败：原始长描述是否已经进入待发送input？",
        "把结果压成fact；conditions保留channel；final input由旧摘要、完整recent和当前追问组成。",
        "只对照20%不够：同时检查两次tool-call的online与s5/s1金额。"
      ],
      "data": salesData,
      "dataLabel": "课程销售数据（整数分）",
      "declarations": executionDeclarations.replace("data: any;", "data: Sale[];") + "type Sale = { id: string; month: string; region: string; channel: string; product: string; amountCents: number; quantity: number; description?: string };",
      "checks": [
        {
          "id": "limited-continuation",
          "label": "1600课堂窗口完成1200/1000与20%，请求保留线上条件",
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
          "label": "替换数据变成1200/800与50%，排除线下干扰",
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
          "label": "基期0时不编造增长率，仍保留证据",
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
          "增加额用10月减9月，增长率以9月为基期；基期0明确不可算。",
          "同时给出两个月来源；只有20%正确但金额错误仍不合格。",
          "模拟检查验证机制；真实模型的准确性、条件忠实性与表达质量仍需另行判断。"
        ],
        "examples": [
          {
            "answer": "2026-10华东线上1200元，比2026-09的1000元增加200元、20%，依据s5/s1。",
            "assessment": "合格样例：2026-10华东线上1200元，比2026-09的1000元增加200元、20%，依据s5/s1。"
          },
          {
            "answer": "1800比1500增长20%；百分比相同，但丢掉线上条件，所以回答错误。",
            "assessment": "不合格：1800比1500增长20%；百分比相同，但丢掉线上条件，所以回答错误。；请对照本课条件和轨迹查出丢失信息。"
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
    "objective": "从原始条件和工具证据修复丢渠道的摘要，并在新请求与新结果中验证恢复。",
    "prerequisites": [
      "理解 3.11 的上下文处理；也可直接使用本节独立起点"
    ],
    "minutes": 10,
    "status": "published",
    "version": "1",
    "sections": [
      {
        "title": "独立故障：摘要把线上变成全渠道",
        "paragraphs": [
          "旧运行样本写着“10月华东1800元，9月1500元”，摘要没有channel；原始问题却明确要求online。全渠道数据看起来合理，但范围已经扩大。正确的10月应为1200元/s5，9月为1000元/s1。",
          "本起点完整保留旧样本、原问题条件、查询、审计和后续请求。previous.id与current.id是课堂对照标签，不冒充平台runId；真实执行快照由宿主生成。运行修复代码是一次新的执行，旧答案继续作为失效证据展示。"
        ]
      },
      {
        "title": "修复顺序：找缺失，再重新取证",
        "paragraphs": [
          "先用原条件查询10月，形成sourceSummary；对照旧摘要得到lost=channel，conflicts=amountCents/rowIds。不能只给180000分旧摘要补online字段，否则金额与来源仍来自全渠道。",
          "起点继续使用previous.summary，所以9月查询缺渠道，得到1500元。把repaired指向重新取证的sourceSummary，再用它派生9月条件，才同时修复摘要生成与请求组装。"
        ],
        "code": "const repaired = sourceSummary;\nconst filters = { month: targetMonth, region: repaired.region, channel: repaired.channel };"
      },
      {
        "title": "动手与预期现象",
        "paragraphs": [
          "先运行起点，展开9月tool-call，确认channel缺失。修复后重新运行，9月参数应含online，模型请求中的摘要应为120000分/s5，并配有9月100000分/s1结果。",
          "故障样例故意只把模型请求里的摘要换回旧值，最终显示金额仍正确。这种“只修显示”必须被检查拒绝。替换销售数据后，10月会变2200元，不能直接把旧1800改成常量1200。"
        ]
      },
      {
        "title": "完成条件与复盘",
        "paragraphs": [
          "旧样本保留stale标记，新结果明确线上条件并有两个月来源；两次实际工具查询与后续模型input都经过修复。规则检查数组、金额、范围及工具配对，不能用正确最后一句掩盖错误上下文。",
          "回答质量还需说明此次修正的是渠道范围，旧结论不再适用；不能宣称所有历史摘要都已自动修复。当前未做真实学习者计时试学，这节可在试学后拆为“定位丢失”与“修复再验证”。"
        ]
      }
    ],
    "exercise": {
      "version": "1",
      "checksVersion": "1",
      "reference": `type Summary = { region: string; channel?: string; unit: string; anchorMonth: string; amountCents: number; rowIds: string[] };
// 一个供审查的旧运行样本，不是宿主自动保存的会话。
const previous = { id: "before-repair", summary: { region: "华东", unit: "分", anchorMonth: "2026-10", amountCents: 180000, rowIds: ["s5", "s6"] } as Summary, answer: "10月华东1800元；9月1500元。", status: "stale" };
const original = { month: "2026-10", region: "华东", channel: "online" };
const octRows: Sale[] = await course.tool("query_sales", original, "repair_oct");
const sourceSummary: Summary = { region: original.region, channel: original.channel, unit: "分", anchorMonth: original.month, amountCents: octRows.reduce((sum, row) => sum + row.amountCents, 0), rowIds: octRows.map(row => row.id) };
const lost = (["region", "channel", "unit", "anchorMonth"] as const).filter(key => previous.summary[key] !== sourceSummary[key]);
const conflicts = (["amountCents", "rowIds"] as const).filter(key => JSON.stringify(previous.summary[key]) !== JSON.stringify(sourceSummary[key]));
// 修复必须回到原条件和原始数据；不能只把错误摘要补一个online字样。
const repaired = sourceSummary;
const [year, month] = repaired.anchorMonth.split("-").map(Number);
const targetMonth = month === 1 ? String(year - 1) + "-12" : String(year) + "-" + String(month - 1).padStart(2, "0");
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
// 一个供审查的旧运行样本，不是宿主自动保存的会话。
const previous = { id: "before-repair", summary: { region: "华东", unit: "分", anchorMonth: "2026-10", amountCents: 180000, rowIds: ["s5", "s6"] } as Summary, answer: "10月华东1800元；9月1500元。", status: "stale" };
const original = { month: "2026-10", region: "华东", channel: "online" };
const octRows: Sale[] = await course.tool("query_sales", original, "repair_oct");
const sourceSummary: Summary = { region: original.region, channel: original.channel, unit: "分", anchorMonth: original.month, amountCents: octRows.reduce((sum, row) => sum + row.amountCents, 0), rowIds: octRows.map(row => row.id) };
const lost = (["region", "channel", "unit", "anchorMonth"] as const).filter(key => previous.summary[key] !== sourceSummary[key]);
const conflicts = (["amountCents", "rowIds"] as const).filter(key => JSON.stringify(previous.summary[key]) !== JSON.stringify(sourceSummary[key]));
// 修复必须回到原条件和原始数据；不能只把错误摘要补一个online字样。
const repaired = previous.summary;
const [year, month] = repaired.anchorMonth.split("-").map(Number);
const targetMonth = month === 1 ? String(year - 1) + "-12" : String(year) + "-" + String(month - 1).padStart(2, "0");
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
// 一个供审查的旧运行样本，不是宿主自动保存的会话。
const previous = { id: "before-repair", summary: { region: "华东", unit: "分", anchorMonth: "2026-10", amountCents: 180000, rowIds: ["s5", "s6"] } as Summary, answer: "10月华东1800元；9月1500元。", status: "stale" };
const original = { month: "2026-10", region: "华东", channel: "online" };
const octRows: Sale[] = await course.tool("query_sales", original, "repair_oct");
const sourceSummary: Summary = { region: original.region, channel: original.channel, unit: "分", anchorMonth: original.month, amountCents: octRows.reduce((sum, row) => sum + row.amountCents, 0), rowIds: octRows.map(row => row.id) };
const lost = (["region", "channel", "unit", "anchorMonth"] as const).filter(key => previous.summary[key] !== sourceSummary[key]);
const conflicts = (["amountCents", "rowIds"] as const).filter(key => JSON.stringify(previous.summary[key]) !== JSON.stringify(sourceSummary[key]));
// 修复必须回到原条件和原始数据；不能只把错误摘要补一个online字样。
const repaired = sourceSummary;
const [year, month] = repaired.anchorMonth.split("-").map(Number);
const targetMonth = month === 1 ? String(year - 1) + "-12" : String(year) + "-" + String(month - 1).padStart(2, "0");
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
        "先看9月tool-call的channel，再看model-request摘要中的金额与来源。",
        "用original重新查询，repaired=sourceSummary；后续filters由repaired产生。",
        "只修返回值不够：把坏摘要送入模型的故障样例仍应失败。"
      ],
      "data": salesData,
      "dataLabel": "课程销售数据（整数分）",
      "declarations": executionDeclarations.replace("data: any;", "data: Sale[];") + "type Sale = { id: string; month: string; region: string; channel: string; product: string; amountCents: number; quantity: number; description?: string };",
      "checks": [
        {
          "id": "repair-channel",
          "label": "恢复线上条件与s5/s1依据，旧运行仍可回看",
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
          "label": "替换数据后10月2200元，模型仍收到修复后的依据",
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
          "明确说明丢失channel导致扩大范围，旧结论已失效。",
          "修复摘要与后续工具参数都恢复online，并依据重新查询的记录。",
          "新答案引用两个月来源，不宣称所有历史会话已被自动修复。",
          "模拟检查验证机制；真实模型的准确性、条件忠实性与表达质量仍需另行判断。"
        ],
        "examples": [
          {
            "answer": "发现channel丢失，重新查询确认10月1200元/s5与9月1000元/s1；旧全渠道答案失效。",
            "assessment": "合格样例：发现channel丢失，重新查询确认10月1200元/s5与9月1000元/s1；旧全渠道答案失效。"
          },
          {
            "answer": "只把页面1800改成1200，仍向模型发送无渠道的旧摘要。",
            "assessment": "不合格：只把页面1800改成1200，仍向模型发送无渠道的旧摘要。；请对照本课条件和轨迹查出丢失信息。"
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
