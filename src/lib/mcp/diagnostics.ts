/** A trace is a diagnostic view, not a copy of a peer's private exception. */
export function mcpTraceMessage(value:unknown,correlatedId?:string|number):unknown {
 if(!value||typeof value!=='object')return value;
 if('result' in value)return {...value,result:safeMcpToolResult(value.result)};
 if(!('error' in value))return value;
 const error=value.error&&typeof value.error==='object'?value.error as Record<string,unknown>:{};
 return {jsonrpc:'2.0',id:correlatedId??null,error:{code:typeof error.code==='number'&&Number.isFinite(error.code)?error.code:-32603,message:'协议错误；外部异常详情未写入执行记录。'},redacted:['error.message','error.data']};
}

/** Tool failures are diagnostics too. Successful business content stays unchanged. */
export function safeMcpToolResult(value:unknown):unknown {
 if(!value||typeof value!=='object'||!('isError' in value)||value.isError!==true)return value;
 let code='data_unavailable';
 if('content' in value&&Array.isArray(value.content))for(const item of value.content){
  if(!item||typeof item!=='object'||item.type!=='text'||typeof item.text!=='string')continue;
  try{const error=JSON.parse(item.text);if(error&&['invalid_arguments','data_unavailable','unknown_tool'].includes(error.code))code=error.code;}catch{}
 }
 return {isError:true,content:[{type:'text',text:JSON.stringify({ok:false,code})}]};
}
