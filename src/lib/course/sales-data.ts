/** Course fixture, not live business data. Amounts are integer cents. */
export const salesData = [
  {id:'s1',month:'2026-09',region:'华东',channel:'online',product:'A',amountCents:100000,quantity:10},
  {id:'s2',month:'2026-09',region:'华东',channel:'offline',product:'B',amountCents:50000,quantity:5},
  {id:'s3',month:'2026-09',region:'华南',channel:'online',product:'A',amountCents:80000,quantity:8},
  {id:'s4',month:'2026-09',region:'华北',channel:'online',product:'C',amountCents:60000,quantity:6},
  {id:'s5',month:'2026-10',region:'华东',channel:'online',product:'A',amountCents:120000,quantity:12},
  {id:'s6',month:'2026-10',region:'华东',channel:'offline',product:'B',amountCents:60000,quantity:6},
  {id:'s7',month:'2026-10',region:'华南',channel:'online',product:'A',amountCents:90000,quantity:9},
  {id:'s8',month:'2026-10',region:'华南',channel:'offline',product:'C',amountCents:30000,quantity:3},
  {id:'s9',month:'2026-10',region:'华北',channel:'online',product:'B',amountCents:70000,quantity:7},
  {id:'s10',month:'2026-10',region:'华北',channel:'offline',product:'C',amountCents:20000,quantity:2},
  {id:'s11',month:'2026-11',region:'华东',channel:'online',product:'A',amountCents:150000,quantity:15},
  {id:'s12',month:'2026-11',region:'华南',channel:'online',product:'B',amountCents:110000,quantity:11},
];

export const executionDeclarations = `
declare const course: {
 data: any; mode: "simulated" | "real";
 model(request: { input: string | unknown[]; instructions?: string; tools?: unknown[]; max_output_tokens?: number; stream?: boolean; model?: string }): Promise<{output_text:string;output:Array<{type:string;call_id?:string;name?:string;arguments?:string}>;usage?:{output_tokens:number}}>;
 stream(request: {input:string | unknown[];instructions?:string;max_output_tokens?:number}): AsyncIterable<string>;
 tool(name:string,args:unknown,callId?:string):Promise<any>;
};`;
