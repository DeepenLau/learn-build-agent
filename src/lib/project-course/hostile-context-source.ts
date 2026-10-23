import type { ProjectSource } from '../execution/types';

export function withHostileHistory(files: ProjectSource['files']): ProjectSource['files'] {
  const imports = "import { isBoundaryRefusal } from './task-scope';\n";
  const summary = imports + "import { isExternalDataItem } from './external-data';\n" + files['src/context-summary.ts']
    .replace('const evidence: Evidence[] = analysis.evidence.map(checkedEvidence), unresolved: string[] = [];', 'const evidence: Evidence[] = analysis.evidence.map(checkedEvidence), unresolved: string[] = [];\n  let blocking = false;')
    .replace("unresolved.push('invalid_receipt'); continue;", "unresolved.push('invalid_receipt'); blocking = true; continue;")
    .replace("unresolved.push(String(receipt?.code ?? 'unconfirmed')); continue;", "unresolved.push(String(receipt?.code ?? 'unconfirmed')); if (!isBoundaryRefusal(call, receipt, items)) blocking = true; continue;")
    .replace('analysis.latestUnresolved || unresolved.length > 0', 'analysis.latestUnresolved || blocking')
    .replace("return JSON.parse(item.content)?.kind === 'retrieved_memory';", "return JSON.parse(item.content)?.kind === 'retrieved_memory' || isExternalDataItem(item);");
  const compact = imports + files['src/context-compact.ts'].replace("    if (result.ok === true)", "    if (isBoundaryRefusal(items.find(item => item && typeof item === 'object' && 'type' in item && item.type === 'function_call' && 'call_id' in item && 'call_id' in value && item.call_id === value.call_id), result, items)) return value;\n    if (result.ok === true)");
  const history = imports + files['src/analysis-history.ts'].replace("unresolved.push(String(result?.code ?? 'unconfirmed')); failures.add(call.call_id);", "unresolved.push(String(result?.code ?? 'unconfirmed')); if (!isBoundaryRefusal(call, result, turn.items)) failures.add(call.call_id);");
  const outcome = imports + files['src/query-outcome.ts'].replace('  return errors.filter(error=>!repaired.has(error.callId));', "  const itemsById=items as {type?:string;call_id?:string;output?:string}[];\n  const refused=new Set(itemsById.filter(item=>item.type==='function_call_output').filter(item=>{try{return isBoundaryRefusal(itemsById.find(call=>call.type==='function_call'&&call.call_id===item.call_id),JSON.parse(item.output??''),items);}catch{return false;}}).map(item=>item.call_id));\n  return errors.filter(error=>!repaired.has(error.callId)&&!refused.has(error.callId));");
  return { ...files, 'src/context-summary.ts': summary, 'src/context-compact.ts': compact, 'src/analysis-history.ts': history, 'src/query-outcome.ts': outcome };
}
