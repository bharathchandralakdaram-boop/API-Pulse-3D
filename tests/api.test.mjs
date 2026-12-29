import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from '../server.mjs';
import {prepareRequest,executeRequest,summarize,parseHeaders,scenarios} from '../public/engine.js';
let server,base;
before(async()=>{server=createServer();await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));base='http://127.0.0.1:'+server.address().port;});
after(async()=>{server.closeAllConnections();await new Promise(resolve=>server.close(resolve));});
const request=(s)=>executeRequest({url:base+s.path,method:s.method,headers:'Accept: application/json',body:s.body||'',timeout:s.timeout||5000});
test('all nine scenario status codes including timeout',async()=>{
 for(const s of scenarios){const r=await request(s);assert.equal(String(r.status),s.expected,s.id);assert.ok(r.duration>=0);assert.equal(r.kind,s.expected==='TIMEOUT'?'timeout':Number(s.expected)<300?'success':'http-error');}
});
test('serves UI and client assets',async()=>{for(const path of ['/','/app.js','/scene.js','/styles.css','/engine.js'])assert.equal((await fetch(base+path)).status,200);assert.match(await (await fetch(base)).text(),/API Pulse/);});
test('invalid JSON and unsupported methods',async()=>{
 assert.equal((await fetch(base+'/api/demo/users',{method:'POST',headers:{'Content-Type':'application/json'},body:'{bad'})).status,400);
 assert.equal((await fetch(base+'/api/demo/users',{method:'PUT'})).status,405);
});
test('create, edit and delete a demo user',async()=>{
 const created=await fetch(base+'/api/demo/users',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'Test User'})});
 assert.equal(created.status,201);const id=(await created.json()).data.id;
 const edit=await fetch(base+'/api/demo/users/'+id,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'Updated'})});assert.equal((await edit.json()).data.name,'Updated');
 assert.equal((await fetch(base+'/api/demo/users/'+id,{method:'DELETE'})).status,204);
 assert.equal((await fetch(base+'/api/demo/users/'+id)).status,404);
});
test('rate limit header is exposed',async()=>{assert.equal((await fetch(base+'/api/demo/rate-limit')).headers.get('retry-after'),'5');});
test('validates bad headers, body, timeout and URL',()=>{
 assert.throws(()=>parseHeaders('invalid'),/Name: value/);
 const c={url:base,method:'POST',headers:'',body:'{',timeout:500};
 assert.throws(()=>prepareRequest(c),/invalid JSON/);
 assert.throws(()=>prepareRequest({...c,body:'{}',timeout:0}),/Timeout/);
 assert.throws(()=>prepareRequest({...c,url:'file:///tmp'}),/HTTP/);
 assert.throws(()=>prepareRequest({...c,url:'https://secret:secret@example.org',body:'{}'}),/credentials/);
 assert.equal(prepareRequest({...c,method:'GET'}).settings.body,undefined);
});
test('request cancellation and network failures',async()=>{
 const controller=new AbortController();const promise=executeRequest({url:base+'/api/demo/slow',method:'GET',headers:'',body:'',timeout:5000},controller);controller.abort();assert.equal((await promise).kind,'cancelled');
 const failed=await executeRequest({url:base,method:'GET',headers:'',body:'',timeout:500},new AbortController(),async()=>{throw new TypeError('offline')});assert.equal(failed.kind,'network-error');
});
test('session summary is calculated from actual results',()=>assert.deepEqual(summarize([{kind:'success',duration:20},{kind:'timeout',duration:30},{kind:'cancelled',duration:10}]),{total:3,success:1,errors:1,avg:20}));
