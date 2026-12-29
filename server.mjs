import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = fileURLToPath(new URL('./public/', import.meta.url));
const files = new Map([
  ['/', 'index.html'], ['/index.html', 'index.html'], ['/styles.css', 'styles.css'],
  ['/app.js', 'app.js'], ['/scene.js', 'scene.js'], ['/engine.js', 'engine.js'],
]);
const mime = { '.html':'text/html; charset=utf-8', '.css':'text/css; charset=utf-8', '.js':'text/javascript; charset=utf-8' };

export function createServer() {
  let users = [
    { id: 1, name: 'Avery Chen', role: 'Developer', active: true },
    { id: 2, name: 'Jordan Patel', role: 'QA Engineer', active: true },
    { id: 3, name: 'Morgan Lee', role: 'Designer', active: false },
  ];
  let nextId = 4;
  const json = (res, code, data, headers = {}) => {
    if (res.destroyed || res.writableEnded) return;
    res.writeHead(code, { 'Content-Type':'application/json; charset=utf-8', 'Cache-Control':'no-store', ...headers });
    res.end(JSON.stringify(data, null, 2));
  };
  const fail = (res, code, error, message, headers) => json(res, code, { error, message, status:code }, headers);
  async function readJson(req) {
    let body = ''; let size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      if (size > 65536) throw Object.assign(new Error('Request body exceeds 64 KB.'), { status: 413 });
      body += chunk.toString();
    }
    try { return JSON.parse(body || '{}'); }
    catch { throw Object.assign(new Error('Request body must be valid JSON.'), { status:400 }); }
  }
  return http.createServer(async (req,res) => {
    const url = new URL(req.url, 'http://localhost');
    const route = url.pathname;
    const method = req.method;
    res.setHeader('X-Content-Type-Options','nosniff');
    try {
      if (route === '/api/demo/health' && method === 'GET') return json(res,200,{status:'healthy', service:'API Pulse demo', environment:'local'});
      if (route === '/api/demo/users') {
        if (method === 'GET') return json(res,200,{data:users, count:users.length});
        if (method === 'POST') {
          const body = await readJson(req);
          if (!body || typeof body.name !== 'string' || !body.name.trim()) return fail(res,422,'VALIDATION_ERROR','A non-empty name is required.');
          const user = {id:nextId++, name:body.name.trim(), role:typeof body.role === 'string' ? body.role : 'Developer', active:true};
          users.push(user);
          return json(res,201,{data:user},{Location:'/api/demo/users/'+user.id});
        }
        return fail(res,405,'METHOD_NOT_ALLOWED','Use GET or POST.',{Allow:'GET, POST'});
      }
      const match = route.match(/^\/api\/demo\/users\/(\d+)$/);
      if (match) {
        const id = Number(match[1]); const user = users.find(u=>u.id === id);
        if (!user) return fail(res,404,'NOT_FOUND','User '+id+' does not exist.');
        if (method === 'GET') return json(res,200,{data:user});
        if (method === 'DELETE') { users = users.filter(u=>u.id !== id); res.writeHead(204); return res.end(); }
        if (method === 'PATCH' || method === 'PUT') {
          const body = await readJson(req);
          if (!body || typeof body !== 'object' || Array.isArray(body)) return fail(res,422,'VALIDATION_ERROR','Send a JSON object.');
          if ('name' in body && (typeof body.name !== 'string' || !body.name.trim())) return fail(res,422,'VALIDATION_ERROR','Name must be non-empty.');
          if (typeof body.name === 'string') user.name=body.name.trim();
          if (typeof body.role === 'string') user.role=body.role;
          if (typeof body.active === 'boolean') user.active=body.active;
          return json(res,200,{data:user});
        }
        return fail(res,405,'METHOD_NOT_ALLOWED','Use GET, PATCH, PUT or DELETE.',{Allow:'GET, PATCH, PUT, DELETE'});
      }
      if (route === '/api/demo/unauthorized') return fail(res,401,'UNAUTHORIZED','Authentication is required.');
      if (route === '/api/demo/forbidden') return fail(res,403,'FORBIDDEN','You do not have permission for this resource.');
      if (route === '/api/demo/rate-limit') return fail(res,429,'RATE_LIMITED','Too many requests. Retry later.',{'Retry-After':'5'});
      if (route === '/api/demo/server-error') return fail(res,500,'INTERNAL_ERROR','The demo service encountered a simulated server failure.');
      if (route === '/api/demo/slow') {
        const timer = setTimeout(()=>json(res,200,{status:'complete', delay_ms:3500}),3500);
        res.once('close',()=>clearTimeout(timer));
        return;
      }
      if (route.startsWith('/api/')) return fail(res,404,'NOT_FOUND','Endpoint not found.');
      if (!files.has(route)) return fail(res,404,'NOT_FOUND','Resource not found.');
      if (!['GET','HEAD'].includes(method)) return fail(res,405,'METHOD_NOT_ALLOWED','Use GET or HEAD.');
      const filename = files.get(route);
      const data = await readFile(path.join(root,filename));
      res.writeHead(200, {'Content-Type':mime[path.extname(filename)], 'Cache-Control':'no-cache'});
      res.end(method==='HEAD'?undefined:data);
    } catch (e) {
      if (e.status === 400 || e.status === 413) return fail(res,e.status,'INVALID_REQUEST',e.message);
      console.error(e.message); fail(res,500,'INTERNAL_ERROR','Unexpected server error.');
    }
  });
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT || 3000);
  createServer().listen(port,'0.0.0.0',()=>console.log('API Pulse running at http://localhost:'+port));
}
