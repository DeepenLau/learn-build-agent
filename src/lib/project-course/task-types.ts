export type TaskOperation='context'|'lock'|'load'|'save'|'list';
export type TaskHandler=((operation:TaskOperation,args:unknown)=>Promise<unknown>) & {close?:()=>Promise<void>|void};
