import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { analyze, validateQuery, AnalysisError } from './src/analyze.js';

const root = path.dirname(fileURLToPath(import.meta.url));
const types = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8'};
const limit = 8192;
const hits = new Map();
export function createServer({ analyzer = analyze } = {}) {
  return http.createServer(async (req,res) => {
    const send = (status,data) => {res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(data));};
    if(req.url === '/health' && req.method === 'GET') return send(200,{status:'ok'});
    if(req.url === '/api/analyze' && req.method === 'POST') {
      const ip = req.socket.remoteAddress || 'unknown', now=Date.now();
      const recent=(hits.get(ip)||[]).filter(t=>now-t<60000);
      if(recent.length>=15) return send(429,{error:'Rate limit exceeded. Try again shortly.'});
      recent.push(now);hits.set(ip,recent);
      let raw='';
      try {
        for await(const chunk of req) {raw+=chunk;if(Buffer.byteLength(raw)>limit)return send(413,{error:'Request too large'});}
        let input;
        try { input = JSON.parse(raw); }
        catch { return send(400, { error: 'Invalid request JSON' }); }
        const query=validateQuery(input?.query);
        const result=await analyzer(query);
        return send(200,result);
      } catch(e) {
        if (e instanceof AnalysisError) return send(e.status, { error: e.message });
        return send(502, { error: 'Analysis service unavailable' });
      }
    }
    if(req.method!=='GET') return send(405,{error:'Method not allowed'});
    const allowed={'/':'index.html','/app.js':'app.js','/styles.css':'styles.css'};
    const name=allowed[req.url];
    if(!name) return send(404,{error:'Not found'});
    try {
      const file=await readFile(path.join(root,'public',name));
      res.writeHead(200,{'Content-Type':types[path.extname(name)],'X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'"});
      res.end(file);
    } catch {send(500,{error:'Static asset unavailable'});}
  });
}
if(process.argv[1] && path.resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  createServer().listen(Number(process.env.PORT)||3000,()=>console.log('IntelProbe 2.0 listening'));
}
