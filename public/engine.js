export const scenarios = [
  { id:'users', group:'Success', name:'List users', method:'GET', path:'/api/demo/users', expected:'200', description:'Retrieve a collection of users.' },
  { id:'create', group:'Success', name:'Create user', method:'POST', path:'/api/demo/users', expected:'201', body:'{\n  "name": "Alex Morgan",\n  "role": "Developer"\n}', description:'Create a resource with JSON.' },
  { id:'missing', group:'Client errors', name:'Not found', method:'GET', path:'/api/demo/users/999', expected:'404', description:'Request a missing resource.' },
  { id:'validation', group:'Client errors', name:'Invalid payload', method:'POST', path:'/api/demo/users', expected:'422', body:'{\n  "role": "Developer"\n}', description:'Trigger a validation failure.' },
  { id:'auth', group:'Client errors', name:'Unauthorized', method:'GET', path:'/api/demo/unauthorized', expected:'401', description:'Test authentication errors.' },
  { id:'forbidden', group:'Client errors', name:'Forbidden', method:'GET', path:'/api/demo/forbidden', expected:'403', description:'Test permission failures.' },
  { id:'rate', group:'Client errors', name:'Rate limited', method:'GET', path:'/api/demo/rate-limit', expected:'429', description:'Inspect rate-limit headers.' },
  { id:'server', group:'Server errors', name:'Server failure', method:'GET', path:'/api/demo/server-error', expected:'500', description:'Simulate an internal server error.' },
  { id:'timeout', group:'Server errors', name:'Request timeout', method:'GET', path:'/api/demo/slow', expected:'TIMEOUT', timeout:1000, description:'Abort a slow response.' },
];

export function parseHeaders(raw) {
  const result = new Headers();
  for (const line of raw.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const i = line.indexOf(':');
    if (i <= 0) throw new Error('Headers must use Name: value format.');
    try { result.append(line.slice(0,i).trim(),line.slice(i+1).trim()); }
    catch { throw new Error('Invalid HTTP header: '+line.slice(0,i)); }
  }
  return result;
}

export function prepareRequest({ url, method, headers, body, timeout }) {
  const target = url.trim();
  if (!target) throw new Error('Enter an endpoint URL.');
  if (!target.startsWith('/') && !/^https?:\/\//i.test(target)) throw new Error('Use an absolute HTTP(S) URL or a same-origin path.');
  if (target.startsWith('//')) throw new Error('Use a full HTTP(S) URL instead of a protocol-relative URL.');
  const destination = new URL(target,globalThis.location?.origin || 'http://localhost');
  if (destination.username || destination.password) throw new Error('Do not include credentials in the URL.');
  if (!['http:','https:'].includes(destination.protocol)) throw new Error('Only HTTP and HTTPS are supported.');
  const h = parseHeaders(headers);
  const settings = { method, headers:h, credentials:'omit', cache:'no-store' };
  if (!['GET','HEAD'].includes(method) && body.trim()) {
    if (!h.has('content-type')) h.set('Content-Type','application/json');
    if (h.get('content-type')?.includes('json')) {
      try { JSON.parse(body); } catch { throw new Error('Request body contains invalid JSON.'); }
    }
    settings.body = body;
  }
  const duration=Number(timeout);
  if (!Number.isFinite(duration) || duration<100 || duration>60000) throw new Error('Timeout must be between 100 and 60,000 ms.');
  return {url:destination.href, settings, timeout:duration};
}

export async function executeRequest(config, controller = new AbortController(), fetcher = fetch) {
  const {url,settings,timeout}=prepareRequest(config);
  const start = performance.now();
  let expired = false;
  const timer = setTimeout(()=>{expired=true; controller.abort();},timeout);
  try {
    const response=await fetcher(url,{...settings,signal:controller.signal});
    const raw=await response.text();
    let formatted=raw;
    try { formatted=JSON.stringify(JSON.parse(raw),null,2); } catch {}
    return {kind:response.ok?'success':'http-error',status:response.status,label:response.statusText||'',duration:Math.round(performance.now()-start),body:formatted,bytes:new TextEncoder().encode(raw).length,headers:[...response.headers.entries()]};
  } catch (error) {
    const kind=expired?'timeout':controller.signal.aborted?'cancelled':'network-error';
    return {kind,status:expired?'TIMEOUT':kind==='cancelled'?'CANCELLED':'NETWORK',label:expired?'Request timed out':kind==='cancelled'?'Request cancelled':'Network / CORS error',duration:Math.round(performance.now()-start),body:JSON.stringify({error:kind,message:expired?'The request exceeded its configured timeout.':kind==='cancelled'?'The request was cancelled.':'The browser could not complete the request. Check the endpoint, connection and CORS policy.'},null,2),bytes:0,headers:[]};
  } finally { clearTimeout(timer); }
}

export function summarize(history) {
  return { total:history.length, success:history.filter(r=>r.kind==='success').length, errors:history.filter(r=>r.kind!=='success'&&r.kind!=='cancelled').length, avg:history.length?Math.round(history.reduce((n,r)=>n+r.duration,0)/history.length):0 };
}
