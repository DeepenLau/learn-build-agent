import { taskContextSource } from './task-context-source';
import {taskProgressSource,taskEphemeralSource,taskSnapshotSource,taskJsonSource} from './task-progress-source';
import { taskApprovalSource } from './task-approval-source';
import type { ProjectSource } from '../execution/types';
import { approvedReportProject } from './report-projects';
import { taskContractSource,taskRunSource } from './task-source';
const providedReport=approvedReportProject.files['src/report.ts'];
export const durableTaskProject:ProjectSource={...approvedReportProject,version:'task-durable-v2',files:{...approvedReportProject.files,
 'src/task-context.ts':taskContextSource,'src/task-progress.ts':taskProgressSource,'src/task-snapshot.ts':taskSnapshotSource,'src/task-approval.ts':taskApprovalSource,'src/report-approval.ts':approvedReportProject.files['src/report-approval.ts'].replace('function checkStored','export function checkStored'),'src/task-contract.ts':taskContractSource,'src/task-run.ts':taskRunSource,'src/report.ts':providedReport,
 'src/contracts.ts':"import type { TaskAdapter } from './task-contract';\n"+approvedReportProject.files['src/contracts.ts'].replace('export interface Adapters {','export interface Adapters {\n  task?:TaskAdapter;'),
 'src/main.ts':"import { runTaskCommand } from './task-run';\n"+approvedReportProject.files['src/main.ts'].replace('export async function run(input: unknown, adapters: Adapters) {',`export async function run(input: unknown, adapters: Adapters) {
  if(input && typeof input==='object' && 'action' in input && typeof input.action==='string' && input.action.startsWith('task-')) {
    registerSales(adapters);
    return runTaskCommand(input,adapters,instructions);
  }`),
}};


export const taskSequenceProject:ProjectSource={...approvedReportProject,version:'task-sequence-v2',files:{...approvedReportProject.files,
 'src/report.ts':providedReport,'src/task-context.ts':taskContextSource,'src/task-progress.ts':taskProgressSource,'src/task-run.ts':taskEphemeralSource,'src/main.ts':durableTaskProject.files['src/main.ts'],
}};
export const taskSerializableProject:ProjectSource={...taskSequenceProject,version:'task-json-v2',files:{...taskSequenceProject.files,
 'src/task-contract.ts':taskContractSource,'src/task-snapshot.ts':taskSnapshotSource,'src/contracts.ts':durableTaskProject.files['src/contracts.ts'],'src/task-run.ts':taskJsonSource,
}};
const approvalStart=taskRunSource.indexOf("  }else if(['approval'");
const approvalEnd=taskRunSource.indexOf('  }else break;',approvalStart);
let checkpointRun=taskRunSource.slice(0,approvalStart)+'  }else break;'+taskRunSource.slice(approvalEnd+'  }else break;'.length);
checkpointRun=checkpointRun.replace("import { approvalSnapshot,ensureTaskReport,readTaskReport } from './task-approval';\n",'').replace("import { runReportCommand } from './report-approval';\n",'');
checkpointRun=checkpointRun.split('\n').filter(line=>!line.includes("z.literal('task-request')")).join('\n');
const requestStart=checkpointRun.indexOf(" if(command.action==='task-request')"),inspectEnd=checkpointRun.indexOf(' const requireModel=',requestStart);
checkpointRun=checkpointRun.slice(0,requestStart)+" if(command.action==='task-inspect')return {task:state,revision:envelope.revision,persisted:true};\n"+checkpointRun.slice(inspectEnd);
export const taskCheckpointProject:ProjectSource={...taskSerializableProject,version:'task-checkpoint-v2',files:{...taskSerializableProject.files,'src/task-run.ts':checkpointRun}};
export const taskRecoveryProject:ProjectSource={...taskCheckpointProject,version:'task-recovery-v2'};
export const taskApprovalProject:ProjectSource={...durableTaskProject,version:'task-approval-recovery-v2'};

export const taskSequenceStarter:ProjectSource={...approvedReportProject,version:'task-sequence-start-v2',files:{...approvedReportProject.files,
 'src/report.ts':providedReport,'src/task-run.ts':taskEphemeralSource,'src/task-context.ts':taskContextSource,'src/task-progress.ts':taskProgressSource.replace('step<2','step<1'),
}};
export const taskSerializableStarter:ProjectSource={...taskSequenceProject,version:'task-json-start-v2',files:{...taskSequenceProject.files,
 'src/task-contract.ts':taskContractSource,'src/task-snapshot.ts':taskSnapshotSource.replace(" const parsed=taskSchema.safeParse(value);\n if(!parsed.success||id!==undefined&&parsed.data.id!==id)throw new Error('task_invalid：检查点字段或执行位置无效，原记录未覆盖');\n return parsed.data;",' return value as TaskState;'),
}};
export const taskCheckpointStarter:ProjectSource={...taskSerializableProject,version:'task-checkpoint-start-v2',files:{...taskSerializableProject.files,
 'src/task-run.ts':checkpointRun.replace('envelope=await io.save(command.id,envelope.revision,state);','envelope={revision:envelope.revision+1,state};'),
}};
export const taskRecoveryStarter:ProjectSource={...taskCheckpointProject,version:'task-recovery-start-v2',files:{...taskCheckpointProject.files,
 'src/task-run.ts':checkpointRun.split('\n').filter(line=>!line.includes("if(JSON.stringify(state.project)!==JSON.stringify(project))")).join('\n').replace(/ const requireModel=.*?;\n/,' const requireModel=()=>{};\n'),
}};
export const taskRecoveryInitialProject:ProjectSource={...taskRecoveryProject,version:'task-recovery-v2-initial',files:{...taskRecoveryProject.files,
 'src/task-run.ts':checkpointRun.replace(/ const requireModel=.*?;\n/,' const requireModel=()=>{};\n'),
}};
export const taskApprovalStarter:ProjectSource={...taskRecoveryProject,version:'task-approval-start-v2',files:{...taskRecoveryProject.files,
 'src/task-approval.ts':taskApprovalSource.slice(0,taskApprovalSource.indexOf('export async function ensureTaskReport'))+"export async function ensureTaskReport(_state:TaskState,_adapters:Adapters):Promise<ReportRecord>{throw new Error('task_approval_unimplemented');}\n",
 'src/report-approval.ts':durableTaskProject.files['src/report-approval.ts'],
}};
export const taskRecoveryChallenge:ProjectSource={...durableTaskProject,version:'task-recovery-challenge-v2',files:{...durableTaskProject.files,
 'src/task-run.ts':taskRunSource.replace("['confirmed','requested','unknown'].includes(record.effect.status)","([] as string[]).includes(record.effect.status)"),
}};
