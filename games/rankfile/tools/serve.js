// Serves dist/ over http for the browser tests. (Chrome sometimes reads empty localStorage after a quick reload of a file:// page.)
const http=require('http'), fs=require('fs'), path=require('path'); const D=path.join(__dirname,'..','dist');
module.exports=()=>new Promise(res=>{ const s=http.createServer((q,r)=>{ fs.readFile(path.join(D,decodeURIComponent(q.url.split(/[?#]/)[0])),(e,b)=>{ r.writeHead(e?404:200,{'content-type':q.url.includes('.css')?'text/css':'text/html'}); r.end(e?'':b); }); });
  s.listen(0,()=>res({url:`http://localhost:${s.address().port}/`,close:()=>s.close()})); });
