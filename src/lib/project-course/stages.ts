const titles:Record<string,string>={
  S1:'跑通最小助理',S2:'用工具回答销售问题',S3:'连续追问与偏好',S4:'生成并批准报告',S5:'中断后继续任务',
  S6:'接入外部工具服务',S7:'增加受限分析工具',S8:'处理失败与控制成本',S9:'比较不同工程版本',S10:'独立交付与毕业挑战',
};
export function projectStageTitle(stage:string){return Object.hasOwn(titles,stage)?titles[stage]:'阶段名称待补充';}
