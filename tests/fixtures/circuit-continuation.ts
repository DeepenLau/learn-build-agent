import {queryCachePersonalAfter} from '../query-cache-continuity';
import {circuitProject} from '../../src/lib/project-course/circuit-projects';
import {withCircuitTasks} from '../../src/lib/project-course/circuit-task-project';
export const personalBeforeCircuit=()=>structuredClone(queryCachePersonalAfter);
export function continuedCircuitProject(){
 const project=personalBeforeCircuit();
 // The add-files control supplies only missing modules; the established core is retained.
 for(const [file,source]of Object.entries(circuitProject.files))if(!Object.hasOwn(project.files,file))project.files[file]=source;
 project.files['src/mcp-errors.ts']=circuitProject.files['src/mcp-errors.ts'];
 const typed=(source:string)=>source.replace(/new Error\('(invalid_result|invalid_arguments|mcp_not_discovered)[^']*'\)/g,"Object.assign(new Error('$1'),{code:'$1'})");
 for(const file of ['src/mcp-client.ts','src/mcp-result.ts','src/mcp-scope.ts'])project.files[file]=typed(project.files[file]);
 project.files['src/mcp-service.ts']="import {resolveSources} from './circuit-sources';\n"+project.files['src/mcp-service.ts'].replace('context.hasData ? context.data : salesFixture','resolveSources(context.hasData,context.data).primary');
 // These are the documented query/context/progress/report edits applied to personal modules.
 return {...withCircuitTasks(project),version:project.version};
}
