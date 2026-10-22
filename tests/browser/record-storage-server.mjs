// Serve only test-owned exported records, never an existing browser profile.
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
const directory=resolve(process.argv[2]??'/tmp'),port=Number(process.env.PORT??4147);
const routes={
 '/app.js':'project-record-storage-browser.js',
 '/progress-before':'project-course-progress-quota-before.json',
 '/progress-after':'project-course-progress-quota-after.json',
 '/draft-after':'project-course-draft-quota-after.json',
 '/full-progress':'project-record-storage-full-progress.json',
 '/full-draft':'project-record-storage-full-draft.json',
};
createServer(async(request,response)=>{
 response.setHeader('cache-control','no-store');
 if(request.url==='/'){
  response.setHeader('content-type','text/html; charset=utf-8');
  response.end('<!doctype html><meta charset="utf-8"><title>Record storage public seam fixture</title><h1>工程记录公开存储夹具</h1><p>隔离测试origin，使用已导出的测试记录，不改原现场。</p><button>运行第33课保存与恢复</button><pre>ready</pre><script type="module" src="/app.js"></script>');return;
 }
 const path=routes[request.url];if(!path){response.writeHead(404).end();return;}
 try{response.setHeader('content-type',request.url.endsWith('.js')?'text/javascript':'application/json');response.end(await readFile(resolve(directory,path)));}
 catch{response.writeHead(404).end('Missing explicit fixture file.');}
}).listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+port));
