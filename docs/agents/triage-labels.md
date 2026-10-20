# Triage Labels

| 标准角色 | 本地状态值 | 含义 |
| --- | --- | --- |
| needs-triage | needs-triage | 等待维护者评估 |
| needs-info | needs-info | 等待补充信息 |
| ready-for-agent | ready-for-agent | 描述完整，可由 Agent 自主实现 |
| ready-for-human | ready-for-human | 需要人工实现 |
| wontfix | wontfix | 不予处理 |

技能要求应用某个分诊标签时，将对应状态值写入任务文件的 `Status:` 行。
