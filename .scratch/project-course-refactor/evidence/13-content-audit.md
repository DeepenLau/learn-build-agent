# 13 四课文案与接线审读

父代理使用 humanizer 3.1.0 全文审读 project-course-13 工作树中的 context-lessons.ts，核对 context-project.ts、context-checks.ts、context-simulation.ts、ProjectConversations，以及模型代理 validateItem/normalize 当前支持的输出项。此时13尚未合入，12仍在独立分支；不作为正式最终两轴审查。

- context-lifecycle：先观察没有历史的追问，再读取/保存完整轮。已提供context-session/context-prompt与自己修改contracts/agent/main的范围清楚，个人输入守卫和指令继续保留。第一课先传items:[]、第二课再启用historyFor，与两个参考版本一致。
- context-output：只改main的历史接线，用户问题由runAgent唯一追加；完整output包括最终响应。保存8完整轮、发送3轮、16KB宿主限制与下一课14预算选择的分工已写明。下载源码包不带个人会话。
- context-pairing：故障起点明确标注移除function_call；自己的正确实现可保留直接检查。按完整turn校验，跨turn供应商ID重复不误判。审读时发现“call→过程message→receipt”误算完整轮，owner已用公共入口红绿修复，确保最后回执后仍需终答。
- context-followups：不把模拟问法解析放入真实核心；跨年、地区、渠道与新数据重新查询均核对实际工具。缺锚点允许模型澄清但不查询。owner同步修正模拟澄清措辞，地区/渠道可省略，不与12查询契约冲突。

没有发现需要重做教学拆分或整篇重写的问题。建议删除首课observe末句泛化总结（下一段已有具体说明），将“对话会话”改为“会话上下文”。owner另已新增context-prompt可编辑指令及接线说明，避免继承旧指令而没有明确追问/澄清规则。

最终仍需：合入12的查询/比较参考，实际核对前置课标题、默认金额和来源；完成所有四课检查、浏览器个人连续路径和导出。此审读没有重复这些行为验收，也没有改仓库文件。
