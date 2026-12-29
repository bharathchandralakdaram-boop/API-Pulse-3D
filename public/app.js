import {scenarios,prepareRequest,executeRequest,summarize} from './engine.js';
import {makeScene} from './scene.js';

const $=id=>document.getElementById(id);
const list=$('scenario-list'), form=$('request-form'), method=$('method'), endpoint=$('endpoint'), body=$('body-editor'), headers=$('headers-editor'), timeout=$('timeout');
let activeScenario='users',history=[],response=null,responseTab='body',requestTab='body',controller=null,busy=false,toastTimer;
const scene=makeScene($('network'),node=>{ $('node-info').replaceChildren(el('strong',node.name),el('span',node.desc)); });
const el=(tag,text,cls)=>{const item=document.createElement(tag);if(text!=null)item.textContent=text;if(cls)item.className=cls;return item;};
const toast=message=>{$('toast').textContent=message;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,2700);};
function renderScenarios(){
 list.replaceChildren();
 let group;
 for(const s of scenarios){
  if(s.group!==group){group=s.group;list.append(el('div',group,'scenario-group'));}
  const b=el('button',null,'scenario');b.dataset.scenario=s.id;
  b.append(el('span',s.method,'method-tag '+s.method.toLowerCase()),el('span',s.name),el('span',s.expected,'scenario-status '+(Number(s.expected)>=400||s.expected==='TIMEOUT'?'error':'')));
  list.append(b);
 }
}
function updateSelected(){
 document.querySelectorAll('[data-scenario]').forEach(b=>{b.classList.toggle('selected',b.dataset.scenario===activeScenario);b.setAttribute('aria-pressed',String(b.dataset.scenario===activeScenario));});
}
function requestEditor(){
 const noBody=['GET','HEAD'].includes(method.value);body.disabled=busy||noBody;
 $('editor-hint').textContent=requestTab==='headers'?'One header per line · Name: value':noBody?method.value+' requests do not send a body.':'JSON or plain text according to Content-Type.';
 $('format-body').hidden=requestTab==='headers'||noBody;
 method.style.color=method.value==='GET'?'#64e9b5':method.value==='POST'?'#f9c46c':'#a7b9ff';
}
function changeScenario(id,scroll=false){
 if(busy){toast('Cancel the current request before selecting another scenario.');return;}
 const s=scenarios.find(s=>s.id===id);if(!s)return;
 activeScenario=id;method.value=s.method;endpoint.value=s.path;body.value=s.body||'';headers.value='Accept: application/json'+(s.body?'\nContent-Type: application/json':'');timeout.value=s.timeout||5000;
 $('expected-pill').textContent='EXPECTED '+s.expected;$('scenario-description').textContent=s.description;$('validation-error').hidden=true;setRequestTab('body');updateSelected();
 if(scroll) $('request').scrollIntoView({behavior:'smooth',block:'start'});
}
function custom(){
 activeScenario=null;updateSelected();$('expected-pill').textContent='CUSTOM REQUEST';$('scenario-description').textContent='Send a real browser-based HTTP request.';$('validation-error').hidden=true;requestEditor();
}
function setRequestTab(tab){
 requestTab=tab;
 for(const b of document.querySelectorAll('[data-request-tab]')){const on=b.dataset.requestTab===tab;b.classList.toggle('active',on);b.setAttribute('aria-selected',String(on));}
 body.hidden=tab!=='body';headers.hidden=tab!=='headers';requestEditor();
}
function setResponseTab(tab){
 responseTab=tab;
 for(const b of document.querySelectorAll('[data-response-tab]')){const on=b.dataset.responseTab===tab;b.classList.toggle('active',on);b.setAttribute('aria-selected',String(on));}renderResponse();
}
function currentConfig(){return {url:endpoint.value,method:method.value,headers:headers.value,body:body.value,timeout:Number(timeout.value)};}
function setBusy(on){
 busy=on;$('send').textContent=on?'Cancel ×':'Send ↗';$('intro-run').disabled=on;
 for(const elem of [method,endpoint,headers,timeout,body]) elem.disabled=on;
 if(!on)requestEditor();
}
const statusNames={200:'OK',201:'Created',204:'No Content',400:'Bad Request',401:'Unauthorized',403:'Forbidden',404:'Not Found',405:'Method Not Allowed',413:'Payload Too Large',422:'Unprocessable Content',429:'Too Many Requests',500:'Internal Server Error'};
function badge(r){return typeof r.status==='number'?r.status+' '+(statusNames[r.status]||r.label):r.status;}
function diagnostic(r){
 const s=r.status;
 let summary,action;
 if(r.kind==='success'){summary='Request completed successfully.';action='Validate the response schema and data against your requirements.';}
 else if(r.kind==='timeout'){summary='The client aborted the request when its time limit elapsed.';action='Check server latency or increase the timeout for intentionally slow operations.';}
 else if(r.kind==='network-error'){summary='The browser could not obtain an HTTP response.';action='Verify connectivity, HTTPS and CORS headers. The browser cannot bypass a server’s cross-origin restrictions.';}
 else if(r.kind==='cancelled'){summary='The request was cancelled by the user.';action='Send the request again when ready.';}
 else if(s===401){summary='The service requires authentication.';action='Check authorization credentials or token validity.';}
 else if(s===403){summary='The service denied access.';action='Review your permissions and the endpoint access policy.';}
 else if(s===404){summary='The requested resource does not exist.';action='Verify the route and resource identifier.';}
 else if(s===400||s===422){summary='The request payload failed validation.';action='Check the JSON syntax, required fields and accepted types.';}
 else if(s===429){summary='The server is rate limiting requests.';action='Respect Retry-After where provided and retry with backoff.';}
 else if(s>=500){summary='The server failed to complete the request.';action='Inspect server logs and avoid repeatedly retrying non-idempotent requests.';}
 else {summary='The server returned a non-success HTTP status.';action='Inspect the status, headers and response body.';}
 return {summary,recommended_action:action,status:r.status,duration_ms:r.duration};
}
function visibleResponse(){
 if(!response)return '';
 if(responseTab==='headers')return response.headers.length?response.headers.map(([k,v])=>k+': '+v).join('\n'):'No response headers available.';
 if(responseTab==='diagnostics')return JSON.stringify(diagnostic(response),null,2);
 return response.body||'(Empty response body)';
}
function syntaxHighlight(pre,text){
 pre.replaceChildren();
 const regex=/"(?:[^"\\]|\\.)*"\s*:?|\b(?:true|false|null)\b|-?\b\d+(?:\.\d+)?(?:[eE][+\-]?\d+)?\b/g;
 let at=0;for(const match of text.matchAll(regex)){if(match.index>at)pre.append(document.createTextNode(text.slice(at,match.index)));const token=match[0];const cls=token.startsWith('"')?(token.endsWith(':')?'json-key':'json-string'):/^(true|false|null)$/.test(token)?'json-literal':'json-number';pre.append(el('span',token,cls));at=match.index+token.length;}
 pre.append(document.createTextNode(text.slice(at)));
}
function emptyResponse(title,subtitle){const container=el('span',null,'empty-response');container.append(el('span','〈 / 〉','empty-glyph'),el('strong',title),el('small',subtitle));$('response-code').replaceChildren(container);}
function renderResponse(){
 const b=$('status-badge');
 if(busy){b.className='response-badge pending';b.replaceChildren(el('i'),' Sending request…');$('response-duration').textContent='— ms';$('response-size').textContent='— B';emptyResponse('Request in flight','Waiting for the server to respond.');$('copy-response').disabled=true;return;}
 if(!response){b.className='response-badge idle';b.replaceChildren(el('i'),' Awaiting request');$('response-duration').textContent='— ms';$('response-size').textContent='— B';emptyResponse('No response yet','Send a request to inspect its response here.');$('copy-response').disabled=true;$('response-footer').firstElementChild.textContent='Ready to receive a response';return;}
 b.className='response-badge '+(response.kind==='success'?'success':['timeout','cancelled'].includes(response.kind)?'warning':'error');b.replaceChildren(el('i'),' '+badge(response));
 $('response-duration').textContent=response.duration+' ms';$('response-size').textContent=response.bytes<1024?response.bytes+' B':(response.bytes/1024).toFixed(1)+' KB';
 const visible=visibleResponse();if(responseTab==='headers')$('response-code').textContent=visible;else syntaxHighlight($('response-code'),visible);
 $('copy-response').disabled=false;
 $('response-footer').firstElementChild.textContent=response.expected?('Expected '+response.expected+' · '+(String(response.status)===response.expected?'Matched ✓':'Mismatch')):diagnostic(response).summary;
}
function drawLatency(){
 const c=$('latency-chart'),r=c.getBoundingClientRect(),w=r.width,h=r.height,dpr=Math.min(devicePixelRatio||1,2);if(!w||!h)return;
 c.width=w*dpr;c.height=h*dpr;const ctx=c.getContext('2d');ctx.scale(dpr,dpr);
 const data=history.slice(0,12).reverse();const max=Math.max(100,...data.map(i=>i.duration))*1.15;
 for(let i=0;i<4;i++){const y=8+(h-22)*i/3;ctx.strokeStyle='#2b3a51';ctx.setLineDash([3,4]);ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke();}
 ctx.setLineDash([]);
 if(!data.length){ctx.fillStyle='#7188a9';ctx.font='11px system-ui';ctx.textAlign='center';ctx.fillText('Run a request to see latency',w/2,h/2+4);return;}
 const points=data.map((v,i)=>({x:data.length===1?w/2:9+i*(w-18)/(data.length-1),y:8+(h-22)*(1-v.duration/max),v}));
 const grad=ctx.createLinearGradient(0,0,0,h);grad.addColorStop(0,'#76b7ff5c');grad.addColorStop(1,'#76b7ff00');ctx.fillStyle=grad;ctx.beginPath();ctx.moveTo(points[0].x,h);for(const p of points)ctx.lineTo(p.x,p.y);ctx.lineTo(points.at(-1).x,h);ctx.fill();
 ctx.beginPath();ctx.moveTo(points[0].x,points[0].y);for(const p of points)ctx.lineTo(p.x,p.y);ctx.strokeStyle='#79b8ff';ctx.lineWidth=2;ctx.stroke();
 for(const p of points){ctx.fillStyle=p.v.kind==='success'?'#57e7b9':'#ff8297';ctx.beginPath();ctx.arc(p.x,p.y,3.5,0,Math.PI*2);ctx.fill();}
}
function endpointLabel(value){try{const u=new URL(value,location.origin);return u.origin===location.origin?u.pathname:u.origin+u.pathname;}catch{return value.split('?')[0].slice(0,160);}}
function updateHistory(){
 const m=summarize(history);$('metric-total').textContent=m.total;$('metric-success').textContent=m.success;$('metric-errors').textContent=m.errors;$('metric-latency').textContent=m.total?m.avg+' ms':'—';
 const th=$('history-body');th.replaceChildren();
 if(!history.length){const tr=el('tr'),td=el('td','No requests in this session. Run a scenario to get started.','empty-history');td.colSpan=6;tr.append(td);th.append(tr);}
 else for(const entry of history.slice(0,50)){
  const tr=el('tr');const methodCell=el('td',entry.method,'status-text');const status=el('td',String(entry.status),'status-text '+(entry.kind==='success'?'':entry.kind==='timeout'||entry.kind==='cancelled'?'warning':'error'));
  tr.append(methodCell,el('td',entry.endpoint),status,el('td',entry.duration+' ms'),el('td',entry.time));const cell=el('td'),b=el('button','Inspect','history-button');b.addEventListener('click',()=>{if(busy)return toast('Wait for the active request to finish.');response=entry;setResponseTab('body');$('request').scrollIntoView({behavior:'smooth'});});cell.append(b);tr.append(cell);th.append(tr);
 }drawLatency();
}
async function sendRequest(){
 if(busy){controller.abort();return;}
 const config=currentConfig();
 try{prepareRequest(config);}catch(e){$('validation-error').hidden=false;$('validation-error').textContent=e.message;return;}
 $('validation-error').hidden=true;const scenario=scenarios.find(s=>s.id===activeScenario);controller=new AbortController();setBusy(true);scene.status('sending');$('scene-status').textContent='Transmitting request';setResponseTab('body');
 try{
  const result=await executeRequest(config,controller);response={...result,method:config.method,endpoint:endpointLabel(config.url),expected:scenario?.expected,time:new Date().toLocaleTimeString([], {hour:'2-digit',minute:'2-digit',second:'2-digit'})};
  history.unshift(response);if(history.length>200)history.pop();
  scene.status(result.kind==='success'?'success':result.kind==='timeout'?'timeout':result.kind==='cancelled'?'idle':'error');
  $('scene-status').textContent=result.kind==='success'?'Response received · '+result.status:result.kind==='cancelled'?'Request cancelled':result.kind==='timeout'?'Client timed out':'Request failed · '+result.status;
 }catch(e){$('validation-error').hidden=false;$('validation-error').textContent=e.message;scene.status('error');}
 finally{setBusy(false);controller=null;renderResponse();updateHistory();}
}
renderScenarios();changeScenario('users');updateHistory();
document.addEventListener('click',event=>{
 const s=event.target.closest('[data-scenario]');if(s){changeScenario(s.dataset.scenario,s.classList.contains('quick'));$('sidebar').classList.remove('open');}
 const t=event.target.closest('[data-request-tab]');if(t)setRequestTab(t.dataset.requestTab);
 const r=event.target.closest('[data-response-tab]');if(r)setResponseTab(r.dataset.responseTab);
 const n=event.target.closest('[data-scroll]');if(n){document.querySelectorAll('.nav').forEach(b=>b.classList.toggle('active',b===n));$(n.dataset.scroll).scrollIntoView({behavior:'smooth'});$('sidebar').classList.remove('open');}
});
form.addEventListener('submit',e=>{e.preventDefault();sendRequest();});
for(const input of [method,endpoint,body,headers,timeout])input.addEventListener('input',custom);
$('intro-run').addEventListener('click',()=>{changeScenario('users');sendRequest();});
$('reset-view').addEventListener('click',()=>scene.reset());
$('mobile-menu').addEventListener('click',()=>{$('sidebar').classList.toggle('open');$('mobile-menu').setAttribute('aria-expanded',String($('sidebar').classList.contains('open')));});
$('format-body').addEventListener('click',()=>{try{body.value=JSON.stringify(JSON.parse(body.value),null,2);$('validation-error').hidden=true;toast('JSON formatted');}catch{$('validation-error').hidden=false;$('validation-error').textContent='Enter valid JSON before formatting.';}});
$('copy-response').addEventListener('click',async()=>{try{await navigator.clipboard.writeText(visibleResponse());toast('Response copied');}catch{toast('Clipboard access unavailable. Select and copy the response manually.');}});
function clear(){if(busy)return toast('Cancel the active request before clearing the session.');history=[];response=null;scene.status('idle');$('scene-status').textContent='Ready to transmit';updateHistory();renderResponse();toast('Session cleared.');}
$('clear-session').addEventListener('click',clear);$('clear-history').addEventListener('click',clear);
new ResizeObserver(drawLatency).observe($('latency-chart'));
fetch('/api/demo/health',{cache:'no-store'}).then(r=>{if(!r.ok)throw new Error();$('service-status').textContent='Operational';}).catch(()=>{$('service-status').textContent='Demo service unavailable';document.querySelector('.sidebar-footer .status-dot').classList.add('offline');});
