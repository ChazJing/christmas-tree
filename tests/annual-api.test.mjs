import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp,rm,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {createRequire} from 'node:module';
const require=createRequire(resolve('annual/server.mjs')),sharp=require('sharp');
const password='test-only-annual-12345';
test('annual API: authentication, conversion, CRUD, and persistence', {timeout:90000},async()=>{
 const data=await mkdtemp(join(tmpdir(),'annual-api-'));const port=18882;
 let child;
 async function start(){
  child=spawn(process.execPath,['annual/server.mjs'],{env:{...process.env,DATA_DIR:data,PORT:String(port),HOST:'127.0.0.1',ADMIN_PASSWORD:password,COOKIE_SECURE:'false'},stdio:['ignore','pipe','pipe']});
  let logs='';child.stdout.on('data',c=>logs+=c);child.stderr.on('data',c=>logs+=c);
  for(let i=0;i<250;i++){if(child.exitCode!==null)throw Error(logs);try{if((await fetch('http://127.0.0.1:'+port+'/api/health')).ok)return}catch{}await new Promise(r=>setTimeout(r,100))}
  throw Error('Startup timeout: '+logs);
 }
 async function stop(){if(child?.exitCode===null){child.kill('SIGTERM');await new Promise(r=>child.once('exit',r))}}
 let cookie='';
 async function api(path,method='GET',body,auth=true,header=true){
  const headers=header?{'X-Annual-Request':'1'}:{};
  if(auth&&cookie)headers.Cookie=cookie;
  if(body&&!(body instanceof Buffer)){headers['Content-Type']='application/json';body=JSON.stringify(body)}
  return fetch('http://127.0.0.1:'+port+path,{method,headers,body});
 }
 try{
  await start();
  let r=await api('/api/content');const original=await r.json();assert.equal(original.photos.length,17);
  assert.equal((await api('/api/texts','POST',{kind:'wish',text:'no'},false)).status,401);
  assert.equal((await api('/api/login','POST',{password:'wrong'})).status,401);
  r=await api('/api/login','POST',{password});assert.equal(r.status,200);cookie=r.headers.get('set-cookie').split(';')[0];assert.match(r.headers.get('set-cookie'),/HttpOnly; SameSite=Strict/);
  assert.equal((await api('/api/session')).status,200);assert.equal((await (await api('/api/session')).json()).authenticated,true);
  assert.equal((await api('/api/texts','POST',{kind:'wish',text:'no'},true,false)).status,403);
  const fixture=await sharp({create:{width:2000,height:1200,channels:3,background:'#9876ab'}}).jpeg().toBuffer();
  r=await api('/api/photos','POST',fixture);assert.equal(r.status,201);const photo=await r.json();
  for(const [key,max] of [['thumb',480],['full',1600]]){
   const file=await api(photo[key]);assert.equal(file.headers.get('content-type'),'image/webp');const meta=await sharp(Buffer.from(await file.arrayBuffer())).metadata();assert.equal(meta.format,'webp');assert.equal(meta.width,max);assert.equal(meta.exif,undefined);
  }
  r=await api('/api/photos/'+photo.id,'PATCH',{description:'春日记忆',featured:true});assert.equal(r.status,200);
  assert.equal((await api('/api/photos','POST',Buffer.from('invalid'))).status,400);
  r=await api('/api/texts','POST',{kind:'wish',text:'烟花测试'});assert.equal(r.status,201);const wish=await r.json();
  r=await api('/api/texts','POST',{kind:'letter',text:'信笺测试\n第二行'});assert.equal(r.status,201);const letter=await r.json();
  assert.equal((await api('/api/texts/'+letter.id,'PATCH',{text:'更新信笺'})).status,200);
  assert.equal((await api('/api/texts','POST',{kind:'wish',text:'长'.repeat(61)})).status,400);
  assert.equal((await api('/api/photos/'+original.photos[0].id,'DELETE')).status,200);
  await stop();await start();
  r=await api('/api/content');let content=await r.json();assert.equal(content.photos.length,17);assert.equal(content.photos[0].id,photo.id);assert.equal(content.photos[0].description,'春日记忆');assert.equal(content.texts.find(t=>t.id===letter.id).text,'更新信笺');
  assert.equal((await api('/api/texts/'+wish.id,'DELETE')).status,401);
  r=await api('/api/login','POST',{password});cookie=r.headers.get('set-cookie').split(';')[0];
  assert.equal((await api('/api/texts/'+wish.id,'DELETE')).status,200);
  assert.equal((await api('/api/photos/'+photo.id,'DELETE')).status,200);
  assert.equal((await api(photo.full)).status,404);
  assert.equal((await api('/api/logout','POST')).status,200);
  assert.equal((await api('/api/photos/'+photo.id,'DELETE')).status,401);
  assert.equal((await api('/')).status,200);
  assert.equal((await api('/admin')).status,200);
  assert.equal((await api('/content/media/photo-01.webp')).status,404);
  console.log('Auth, seed, CRUD, WebP, thumbnail, featured priority, and restart verified.');
 }finally{await stop();await rm(data,{recursive:true,force:true})}
});
