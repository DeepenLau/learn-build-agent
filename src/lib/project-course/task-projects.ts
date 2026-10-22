import {taskProgressSource,taskEphemeralSource,taskSnapshotSource,taskJsonSource} from './task-progress-source';
import { taskApprovalSource } from './task-approval-source';
import type { ProjectSource } from '../execution/types';
import { approvedReportProject } from './report-projects';
import { taskContractSource,taskRunSource } from './task-source';
const previousReport=approvedReportProject.files['src/report.ts'];
const separatedReport=previousReport.replace("  const input = JSON.stringify({ task: 'compose-report', question, facts: result.facts });", "  return composeReport(question,result.facts,adapters);\n}\n\nexport async function composeReport(question:string,facts:Fact[],adapters:Adapters){\n  const input = JSON.stringify({ task: 'compose-report', question, facts });").replace('parseReport(response.output_text, result.facts)','parseReport(response.output_text, facts)').replace('expected: result.facts','expected: facts');
export const durableTaskProject:ProjectSource={...approvedReportProject,version:'task-durable-v1',files:{...approvedReportProject.files,
 'src/task-progress.ts':taskProgressSource,'src/task-snapshot.ts':taskSnapshotSource,'src/task-approval.ts':taskApprovalSource,'src/report-approval.ts':approvedReportProject.files['src/report-approval.ts'].replace('function checkStored','export function checkStored'),'src/task-contract.ts':taskContractSource,'src/task-run.ts':taskRunSource,'src/report.ts':separatedReport,
 'src/contracts.ts':"import type { TaskAdapter } from './task-contract';\n"+approvedReportProject.files['src/contracts.ts'].replace('export interface Adapters {','export interface Adapters {\n  task?:TaskAdapter;'),
 'src/main.ts':"import { runTaskCommand } from './task-run';\n"+approvedReportProject.files['src/main.ts'].replace("  if (typeof input !== 'string')", "  if(input&&typeof input==='object'&&'action' in input&&typeof input.action==='string'&&input.action.startsWith('task-'))return runTaskCommand(input,adapters,instructions);\n  if (typeof input !== 'string')"),
}};


export const taskSequenceProject:ProjectSource={...approvedReportProject,version:'task-sequence-v1',files:{...approvedReportProject.files,
 'src/report.ts':separatedReport,'src/task-progress.ts':taskProgressSource,'src/task-run.ts':taskEphemeralSource,'src/main.ts':durableTaskProject.files['src/main.ts'],
}};
export const taskSerializableProject:ProjectSource={...taskSequenceProject,version:'task-json-v1',files:{...taskSequenceProject.files,
 'src/task-contract.ts':taskContractSource,'src/task-snapshot.ts':taskSnapshotSource,'src/contracts.ts':durableTaskProject.files['src/contracts.ts'],'src/task-run.ts':taskJsonSource,
}};
const approvalStart=taskRunSource.indexOf("  }else if(['approval'");
const approvalEnd=taskRunSource.indexOf('  }else break;',approvalStart);
let checkpointRun=taskRunSource.slice(0,approvalStart)+'  }else break;'+taskRunSource.slice(approvalEnd+'  }else break;'.length);
checkpointRun=checkpointRun.replace("import { approvalSnapshot,ensureTaskReport,readTaskReport } from './task-approval';\n",'').replace("import { runReportCommand } from './report-approval';\n",'');
checkpointRun=checkpointRun.split('\n').filter(line=>!line.includes("z.literal('task-request')")).join('\n');
const requestStart=checkpointRun.indexOf(" if(command.action==='task-request')"),inspectEnd=checkpointRun.indexOf(' const requireModel=',requestStart);
checkpointRun=checkpointRun.slice(0,requestStart)+" if(command.action==='task-inspect')return {task:state,revision:envelope.revision,persisted:true};\n"+checkpointRun.slice(inspectEnd);
export const taskCheckpointProject:ProjectSource={...taskSerializableProject,version:'task-checkpoint-v1',files:{...taskSerializableProject.files,'src/task-run.ts':checkpointRun}};
export const taskRecoveryProject:ProjectSource={...taskCheckpointProject,version:'task-recovery-v1'};
export const taskApprovalProject:ProjectSource={...durableTaskProject,version:'task-approval-recovery-v1'};

export const taskSequenceStarter:ProjectSource={...approvedReportProject,version:'task-sequence-start-v1',files:{...approvedReportProject.files,
 'src/report.ts':separatedReport,'src/task-run.ts':taskEphemeralSource,'src/task-progress.ts':taskProgressSource.replace('step<2','step<1'),
}};
export const taskSerializableStarter:ProjectSource={...taskSequenceProject,version:'task-json-start-v1',files:{...taskSequenceProject.files,
 'src/task-contract.ts':taskContractSource,'src/task-snapshot.ts':taskSnapshotSource.replace(" const parsed=taskSchema.safeParse(value);\n if(!parsed.success||id!==undefined&&parsed.data.id!==id)throw new Error('task_invalid：检查点字段或执行位置无效，原记录未覆盖');\n return parsed.data;",' return value as TaskState;'),
}};
export const taskCheckpointStarter:ProjectSource={...taskSerializableProject,version:'task-checkpoint-start-v1',files:{...taskSerializableProject.files,
 'src/task-run.ts':checkpointRun.replace('envelope=await io.save(command.id,envelope.revision,state);','envelope={revision:envelope.revision+1,state};'),
}};
export const taskRecoveryStarter:ProjectSource={...taskCheckpointProject,version:'task-recovery-start-v1',files:{...taskCheckpointProject.files,
 'src/task-run.ts':checkpointRun.split('\n').filter(line=>!line.includes("if(JSON.stringify(state.project)!==JSON.stringify(project))")).join('\n').replace(/ const requireModel=.*?;\n/,' const requireModel=()=>{};\n'),
}};
export const taskApprovalStarter:ProjectSource={...taskRecoveryProject,version:'task-approval-start-v1',files:{...taskRecoveryProject.files,
 'src/task-approval.ts':taskApprovalSource.slice(0,taskApprovalSource.indexOf('export async function ensureTaskReport'))+"export async function ensureTaskReport(_state:TaskState,_adapters:Adapters):Promise<ReportRecord>{throw new Error('task_approval_unimplemented');}\n",
 'src/report-approval.ts':durableTaskProject.files['src/report-approval.ts'],
}};
export const taskRecoveryChallenge:ProjectSource={...durableTaskProject,version:'task-recovery-challenge-v1',files:{...durableTaskProject.files,
 'src/task-run.ts':taskRunSource.replace("['confirmed','requested','unknown'].includes(record.effect.status)","([] as string[]).includes(record.effect.status)"),
}};
