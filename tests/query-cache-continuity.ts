import type {ProjectSource} from '../src/lib/execution/types';
import {salesComparisonProject} from '../src/lib/project-course/sales-query-projects';
import {queryCacheProvided,queryCacheProject,queryCancelProject} from '../src/lib/project-course/query-cache-projects';
export const queryCachePersonalBefore:ProjectSource={...salesComparisonProject,version:'my-query-cache-v1',files:{...salesComparisonProject.files,
 'src/main.ts':salesComparisonProject.files['src/main.ts'].replace('  registerSales(adapters);',"  input = input.trim();\n  if (!input) throw new Error('my_query_input_required');\n  registerSales(adapters);"),
 'src/prompt.ts':salesComparisonProject.files['src/prompt.ts']+'\n// 我的查询继续保留自己的业务指令。\n',
 'src/sales-query.ts':salesComparisonProject.files['src/sales-query.ts']+'\n// 这份个人查询模块继续参与实际执行。\n',
 'src/sales-data.ts':salesComparisonProject.files['src/sales-data.ts'].replace('course-sales-v1','my-cache-data').replace('120000','127000'),
}};
const files={...queryCachePersonalBefore.files};
for(const [file,source] of Object.entries(queryCacheProvided.files))if(!Object.hasOwn(files,file))files[file]=source;
for(const file of ['src/contracts.ts','src/tools.ts','src/query-cache.ts'])files[file]=queryCacheProject.files[file];
files['src/main.ts']=queryCacheProject.files['src/main.ts'].replace('  registerQueryRead(adapters);',"  input = input.trim();\n  if (!input) throw new Error('my_query_input_required');\n  registerQueryRead(adapters);");
export const queryCachePersonalConnected:ProjectSource={...queryCachePersonalBefore,files:{...files}};
for(const [file,source] of Object.entries(queryCancelProject.files))if(!Object.hasOwn(files,file))files[file]=source;
for(const file of ['src/query-cache.ts','src/query-pool.ts','src/agent.ts','src/tools.ts'])files[file]=queryCancelProject.files[file];
files['src/main.ts']=files['src/main.ts'].replace('set: next => { source = next; }','set: next => { source = next; }, cancelQueued: () => query.cancelQueued()');
export const queryCachePersonalAfter:ProjectSource={...queryCachePersonalBefore,files};
