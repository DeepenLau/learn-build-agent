import assert from 'node:assert/strict';
import {spawn,execFileSync} from 'node:child_process';
import {readFile,writeFile} from 'node:fs/promises';
const root=process.env.COURSE_ROOT??'/Users/deepen/.codex/worktrees/project-course-integration/learn-build-agent';
const prefix=process.env.COURSE_EVIDENCE_PREFIX??'/tmp/project-course-26-alternative-';
const processes=[];
for(const phase of ['save','replay','verify-reload']){
 const child=spawn(process.execPath,['--import',root+'/node_modules/tsx/dist/loader.mjs','/tmp/project-course-26-alternative-worker.ts',phase],{cwd:root,stdio:['ignore','pipe','pipe']});
 let stdout='',stderr='';child.stdout.on('data',data=>stdout+=data);child.stderr.on('data',data=>stderr+=data);
 const exit=await new Promise(resolve=>child.once('exit',(code,signal)=>resolve({code,signal})));
 await writeFile(prefix+phase+'.txt',stdout+stderr);
 processes.push({phase,pid:child.pid,...exit});assert.equal(exit.code,0,stdout+stderr);
 assert.throws(()=>process.kill(child.pid,0),{code:'ESRCH'});
 console.log(phase,child.pid,'exited',exit.code);
}
assert.equal(new Set(processes.map(p=>p.pid)).size,3);
const saved=JSON.parse(await readFile(prefix+'save-summary.json','utf8'));
const replay=JSON.parse(await readFile(prefix+'replay-summary.json','utf8'));
const reload=JSON.parse(await readFile(prefix+'verify-reload-summary.json','utf8'));
assert.equal(saved.historySha256,replay.loadedHistorySha256);assert.equal(replay.savedHistorySha256,reload.historySha256);
const report={head:execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim(),processes,saved,replay,reload};
await writeFile(prefix+'result.json',JSON.stringify(report,null,2));console.log(JSON.stringify({processes,personal:saved.personal.passed,replay:replay.replay.passed,cancelled:replay.cancelled,persistedReports:reload.reports}));
