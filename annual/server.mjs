// Private editing API; public read-only content. Node 24 (built-in SQLite).
import {createServer} from 'node:http';
import {randomBytes, randomUUID, scryptSync, timingSafeEqual, createHash} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {mkdir, readFile, writeFile, rename, rm, stat, readdir} from 'node:fs/promises';
import {createReadStream} from 'node:fs';
import {resolve, join, extname, sep} from 'node:path';
import {createRequire} from 'node:module';
const require = createRequire(import.meta.url);
const sharp = require('sharp');
sharp.concurrency(1);
sharp.cache({memory:32,files:0,items:64});

const ROOT=resolve(import.meta.dirname,'..'), PUBLIC=resolve(ROOT,'public');
const DATA=resolve(process.env.DATA_DIR||join(ROOT,'annual-data')), MEDIA=join(DATA,'media');
const port=Number(process.env.PORT||8082), password=process.env.ADMIN_PASSWORD||'';
const secure=process.env.COOKIE_SECURE!=='false', MAX_SESSIONS=32, TTL=8*3600*1000;
if(password.length<12) throw Error('Set ADMIN_PASSWORD to a private password of at least 12 characters.');
if(password.length>256) throw Error('ADMIN_PASSWORD exceeds 256 characters.');
const salt=randomBytes(32), passwordHash=scryptSync(password,salt,32);
await mkdir(MEDIA,{recursive:true,mode:0o700});
const db=new DatabaseSync(join(DATA,'memory.sqlite'));
db.exec(`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS photos (id TEXT PRIMARY KEY, description TEXT NOT NULL DEFAULT '', featured INTEGER NOT NULL DEFAULT 0 CHECK(featured IN (0,1)), created INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS texts (id TEXT PRIMARY KEY, kind TEXT NOT NULL CHECK(kind IN ('wish','letter')), text TEXT NOT NULL, created INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY,value TEXT NOT NULL);`);
const getPhoto=db.prepare('SELECT * FROM photos WHERE id=?');
const photoRow=p=>({...p,featured:!!p.featured,thumb:'/media/'+p.id+'/thumb.webp',full:'/media/'+p.id+'/full.webp'});
const error=(message,status=400)=>Object.assign(new Error(message),{status});
function tidy(value,max,required=false){
  if(typeof value!=='string')throw error('内容格式错误');
  const s=value.trim();if(s.length>max||(required&&!s))throw error('请输入'+(required?'1–':'不超过 ')+max+' 字的内容');
  return s;
}
const imgOptions={limitInputPixels:25000000,failOn:'error',animated:false};
async function storePhoto(input,id){
  const image=sharp(input,imgOptions);
  const info=await image.metadata();
  if(!['jpeg','png','webp','heif','avif','gif','tiff'].includes(info.format)||!info.width||!info.height)throw error('不支持的图片格式');
  const folder=join(MEDIA,id),tmp=folder+'.tmp';
  await mkdir(tmp,{recursive:true,mode:0o700});
  try{
    // rotate uses EXIF orientation; default Sharp output strips metadata; no originals persist.
    await image.clone().rotate().resize({width:1600,height:1600,fit:'inside',withoutEnlargement:true}).webp({quality:84}).toFile(join(tmp,'full.webp'));
    await image.clone().rotate().resize({width:480,height:480,fit:'inside',withoutEnlargement:true}).webp({quality:77}).toFile(join(tmp,'thumb.webp'));
    await rename(tmp,folder);
  }catch(e){await rm(tmp,{recursive:true,force:true});throw e}
}
// Import the current tree photos once, preserving their original source in the Git branch.
if(!db.prepare("SELECT value FROM meta WHERE key='seeded'").get()){
  const config=JSON.parse(await readFile(join(ROOT,'content/config.json'),'utf8'));
  for(const [index,item] of config.photos.entries()){
    const id='seed-'+String(index+1).padStart(2,'0');
    if(getPhoto.get(id))continue;
    await rm(join(MEDIA,id),{recursive:true,force:true});
    await storePhoto(await readFile(join(ROOT,'content',item.file)),id);
    db.prepare('INSERT INTO photos VALUES(?,?,?,?)').run(id,item.caption||'',0,index);
  }
  db.prepare("INSERT INTO meta VALUES('seeded','yes')").run();
}
const sessions=new Map(),failures=new Map();
const hash=t=>createHash('sha256').update(t).digest('hex');
const cookieName='annual_session';
const cookie=(token,age)=>`${cookieName}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${age}${secure?'; Secure':''}`;
function session(req){
  const raw=(req.headers.cookie||'').split(';').map(s=>s.trim()).find(s=>s.startsWith(cookieName+'='))?.slice(cookieName.length+1);
  if(!raw||!/^\w{64}$/.test(raw))return null;
  const key=hash(raw),expires=sessions.get(key);
  if(expires&&expires>Date.now())return key;
  sessions.delete(key);return null;
}
function sweep(){const now=Date.now();for(const [k,v] of sessions)if(v<now)sessions.delete(k);for(const [k,v] of failures)if(v.until<now)failures.delete(k)}
setInterval(sweep,60000).unref();
function json(res,status,data,headers={}){
  res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store',...headers});
  res.end(JSON.stringify(data));
}
async function body(req,limit){
  const length=Number(req.headers['content-length']||0);
  if(length>limit)throw error('文件过大',413);
  const parts=[];let size=0;
  for await(const part of req){size+=part.length;if(size>limit){req.resume();throw error('文件过大',413)}parts.push(part)}
  return Buffer.concat(parts);
}
async function input(req){try{return JSON.parse((await body(req,65536)).toString('utf8'))}catch(e){if(e.status)throw e;throw error('无效的 JSON')}}
function mutation(req){
  // Non-simple request header + same-origin cookie. No CORS headers are provided.
  if(req.headers['x-annual-request']!=='1'||req.headers['sec-fetch-site']==='cross-site')throw error('无效请求',403);
  if(req.headers.origin){
    let origin;try{origin=new URL(req.headers.origin)}catch{throw error('无效来源',403)}
    if(origin.host!==req.headers.host)throw error('无效来源',403);
  }
}
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.woff2':'font/woff2','.woff':'font/woff','.lzma':'application/octet-stream','.wasm':'application/wasm','.m4a':'audio/mp4','.webp':'image/webp','.txt':'text/plain; charset=utf-8'};
async function serve(req,res,path,cache){
  const st=await stat(path);if(!st.isFile())throw error('未找到',404);
  const headers={'Content-Type':types[extname(path)]||'application/octet-stream','Cache-Control':cache,'Accept-Ranges':'bytes'};
  let start=0,end=st.size-1,status=200;
  if(req.headers.range){
    const match=/^bytes=(\d*)-(\d*)$/.exec(req.headers.range);
    if(!match||(!match[1]&&!match[2])){res.writeHead(416,{'Content-Range':'bytes */'+st.size});return res.end()}
    start=match[1]?Number(match[1]):Math.max(0,st.size-Number(match[2]));end=match[1]&&match[2]?Math.min(end,Number(match[2])):end;
    if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<0||start>end||start>=st.size){res.writeHead(416,{'Content-Range':'bytes */'+st.size});return res.end()}
    status=206;headers['Content-Range']=`bytes ${start}-${end}/${st.size}`;
  }
  headers['Content-Length']=end-start+1;res.writeHead(status,headers);
  if(req.method==='HEAD'||!st.size)return res.end();
  const stream=createReadStream(path,{start,end});stream.on('error',()=>res.destroy());res.on('close',()=>stream.destroy());stream.pipe(res);
}
let uploadBusy=false;
const server=createServer(async(req,res)=>{
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Referrer-Policy','same-origin');
  res.setHeader('X-Frame-Options','DENY');
  res.setHeader('Permissions-Policy','camera=(self), microphone=()');
  try{
    const url=new URL(req.url,'http://localhost'),path=decodeURIComponent(url.pathname),method=req.method;
    if(path==='/api/health'&&method==='GET')return json(res,200,{ok:true});
    if(path==='/api/content'&&method==='GET'){
      return json(res,200,{
        photos:db.prepare('SELECT * FROM photos ORDER BY featured DESC,created DESC,id').all().map(photoRow),
        texts:db.prepare('SELECT * FROM texts ORDER BY created DESC,id').all()
      });
    }
    if(path==='/api/session'&&method==='GET')return json(res,200,{authenticated:!!session(req)});
    if(path.startsWith('/api/')){
      if(!['POST','PATCH','DELETE'].includes(method))throw error('未找到',404);
      mutation(req);
      if(path==='/api/login'&&method==='POST'){
        sweep();const key=req.socket.remoteAddress||'unknown',now=Date.now(),previous=failures.get(key);
        if(previous?.count>=6&&previous.until>now)throw error('尝试次数过多，请15分钟后再试',429);
        const data=await input(req),attempt=typeof data.password==='string'&&data.password.length<=256?data.password:'';
        if(!timingSafeEqual(scryptSync(attempt,salt,32),passwordHash)){
          failures.set(key,{count:(previous?.count||0)+1,until:previous?.until||now+900000});
          throw error('密码错误',401);
        }
        failures.delete(key);
        const old=session(req);if(old)sessions.delete(old);
        while(sessions.size>=MAX_SESSIONS)sessions.delete(sessions.keys().next().value);
        const token=randomBytes(32).toString('hex');sessions.set(hash(token),now+TTL);
        return json(res,200,{ok:true},{'Set-Cookie':cookie(token,TTL/1000)});
      }
      const sid=session(req);if(!sid)throw error('请先登录',401);
      if(path==='/api/logout'&&method==='POST'){sessions.delete(sid);return json(res,200,{ok:true},{'Set-Cookie':cookie('',0)})}
      if(path==='/api/photos'&&method==='POST'){
        if(uploadBusy)throw error('有图片正在处理，请稍后重试',429);
        if(db.prepare('SELECT count(*) AS n FROM photos').get().n>=2000)throw error('已达到 2000 张图片的管理上限',409);
        uploadBusy=true;
        const id=randomUUID();
        try{
          const raw=await body(req,8*1024*1024);
          if(!raw.length)throw error('没有图片');
          try{await storePhoto(raw,id)}catch(e){throw e.status?e:error('图片读取失败或格式不受支持')}
          try{db.prepare('INSERT INTO photos VALUES(?,?,?,?)').run(id,'',0,Date.now())}catch(e){await rm(join(MEDIA,id),{recursive:true,force:true});throw e}
          return json(res,201,photoRow(getPhoto.get(id)));
        }finally{uploadBusy=false}
      }
      const photo=/^\/api\/photos\/([\w-]+)$/.exec(path);
      if(photo){
        const id=photo[1];if(!getPhoto.get(id))throw error('照片不存在',404);
        if(method==='PATCH'){
          const data=await input(req),description=tidy(data.description,160);
          if(typeof data.featured!=='boolean')throw error('精选状态错误');
          db.prepare('UPDATE photos SET description=?,featured=? WHERE id=?').run(description,+data.featured,id);
          return json(res,200,photoRow(getPhoto.get(id)));
        }
        if(method==='DELETE'){
          db.prepare('DELETE FROM photos WHERE id=?').run(id);await rm(join(MEDIA,id),{recursive:true,force:true});
          return json(res,200,{ok:true});
        }
      }
      if(path==='/api/texts'&&method==='POST'){
        if(db.prepare('SELECT count(*) AS n FROM texts').get().n>=2000)throw error('已达到 2000 条文字的管理上限',409);
        const data=await input(req);if(!['wish','letter'].includes(data.kind))throw error('类型错误');
        const item={id:randomUUID(),kind:data.kind,text:tidy(data.text,data.kind==='wish'?60:600,true),created:Date.now()};
        db.prepare('INSERT INTO texts VALUES(?,?,?,?)').run(item.id,item.kind,item.text,item.created);return json(res,201,item);
      }
      const text=/^\/api\/texts\/([\w-]+)$/.exec(path);
      if(text){
        const item=db.prepare('SELECT * FROM texts WHERE id=?').get(text[1]);if(!item)throw error('文字不存在',404);
        if(method==='PATCH'){const data=await input(req);item.text=tidy(data.text,item.kind==='wish'?60:600,true);db.prepare('UPDATE texts SET text=? WHERE id=?').run(item.text,item.id);return json(res,200,item)}
        if(method==='DELETE'){db.prepare('DELETE FROM texts WHERE id=?').run(item.id);return json(res,200,{ok:true})}
      }
      throw error('未找到',404);
    }
    if(!['GET','HEAD'].includes(method))throw error('不允许的方法',405);
    const media=/^\/media\/([\w-]+)\/(thumb|full)\.webp$/.exec(path);
    if(media){
      if(!getPhoto.get(media[1]))throw error('照片不存在',404);
      return await serve(req,res,join(MEDIA,media[1],media[2]+'.webp'),'public, max-age=3600');
    }
    if(path.startsWith('/media/')||path.startsWith('/content/media/photo-'))throw error('未找到',404);
    const target=resolve(PUBLIC,'.'+(path==='/'?'/index.html':path==='/admin'||path==='/admin/'?'/admin.html':path));
    if(!target.startsWith(PUBLIC+sep))throw error('未找到',404);
    return await serve(req,res,target,path.startsWith('/assets/')?'public,max-age=31536000,immutable':'no-cache');
  }catch(e){
    if(res.headersSent){res.destroy();return}
    if(!e.status&&e.code!=='ENOENT')console.error(e);
    const n=e.status||(e.code==='ENOENT'?404:500);
    json(res,n,{error:n===500?'服务器处理失败':e.status?e.message:'未找到'});
  }
});
server.requestTimeout=30000;server.headersTimeout=15000;server.listen(port,process.env.HOST||'127.0.0.1',()=>console.log('Annual memory listening on '+port));
for(const signal of ['SIGTERM','SIGINT'])process.on(signal,()=>server.close(()=>{db.close();process.exit(0)}));
