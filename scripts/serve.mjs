import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
const root = resolve(import.meta.dirname, '../public');
const port = Number(process.env.PORT || 8080);
const types = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.woff2':'font/woff2','.woff':'font/woff','.lzma':'application/octet-stream','.wasm':'application/wasm','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.mp3':'audio/mpeg','.m4a':'audio/mp4','.mp4':'video/mp4','.webp':'image/webp'};
createServer(async (req,res)=>{
  try {
    const url = new URL(req.url,'http://localhost');
    const pathname=decodeURIComponent(url.pathname).replace(/^\/christmas-tree(?=\/|$)/,'') || '/';
    let path = resolve(root,'.'+pathname);
    if(path!==root && !path.startsWith(root+sep)) throw new Error('Invalid path');
    if ((await stat(path)).isDirectory()) path=resolve(path,'index.html');
    const data=await readFile(path);
    res.writeHead(200,{'Content-Type':types[extname(path)]||'application/octet-stream','Cache-Control':'no-store'});
    res.end(data);
  } catch {res.writeHead(404);res.end('Not found');}
}).listen(port,'0.0.0.0',()=>console.log('http://localhost:'+port));
