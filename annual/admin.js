'use strict';
const $=s=>document.querySelector(s), status=$('#status'), grid=$('#photo-grid'), list=$('#text-list');
let state={photos:[],texts:[]},kind='wish',photoPage=0,textPage=0,logged=false,uploading=false;
const size=24;
function message(s,isError=false){status.textContent=s;status.toggleAttribute('data-error',isError)}
async function api(path,method='GET',data){
  const headers={'X-Annual-Request':'1'};let body;
  if(data instanceof Blob){body=data;headers['Content-Type']=data.type||'application/octet-stream'}
  else if(data!==undefined){body=JSON.stringify(data);headers['Content-Type']='application/json'}
  const r=await fetch('/api'+path,{method,headers,body,credentials:'same-origin',cache:'no-store'});
  const result=await r.json().catch(()=>({error:'服务器响应异常'}));
  if(!r.ok){if(r.status===401&&path!=='/login')show(false);throw Error(result.error||'请求失败')}
  return result;
}
function show(auth){
  logged=auth;$('#login').hidden=auth;$('#workspace').hidden=!auth;$('#logout').hidden=!auth;
  if(!auth){state={photos:[],texts:[]};grid.replaceChildren();list.replaceChildren()}
}
async function refresh(){
  state=await api('/content');renderPhotos();renderTexts();
}
function el(tag,text,cls){
  const node=document.createElement(tag);if(text!==undefined)node.textContent=text;if(cls)node.className=cls;return node
}
function action(text,fn,cls){
  const b=el('button',text,cls);b.type='button';b.addEventListener('click',async()=>{b.disabled=true;try{await fn()}catch(e){message(e.message,true)}finally{b.disabled=false}});return b
}
function pages(type,total,page){
  const max=Math.max(1,Math.ceil(total/size)),p=Math.min(page,max-1);
  $('#'+type+'-pages').hidden=max<=1;$('#'+type+'-prev').disabled=p<=0;$('#'+type+'-next').disabled=p>=max-1;
  $('#'+type+'-page').textContent=(p+1)+' / '+max;return p
}
function preview(p){
  const dlg=$('#photo-preview');dlg.querySelector('img').src=p.full;dlg.querySelector('p').textContent=p.description;dlg.showModal()
}
$('#preview-close').addEventListener('click',()=>$('#photo-preview').close());
$('#photo-preview').addEventListener('click',e=>{if(e.target===e.currentTarget)e.currentTarget.close()});
$('#photo-preview').addEventListener('close',()=>$('#photo-preview img').removeAttribute('src'));
function renderPhotos(){
  $('#photo-total').textContent=state.photos.length+' 张';
  photoPage=pages('photo',state.photos.length,photoPage);grid.replaceChildren();
  for(const p of state.photos.slice(photoPage*size,(photoPage+1)*size)){
    const card=el('article',undefined,'card');card.toggleAttribute('data-featured',p.featured);
    const thumb=action('',()=>preview(p),'thumb'),image=el('img');image.src=p.thumb;image.alt='预览图片';image.loading='lazy';thumb.append(image);
    const desc=el('textarea');desc.placeholder='一句话描述（可选）';desc.setAttribute('aria-label','图片描述');desc.maxLength=160;desc.rows=2;desc.value=p.description;
    const row=el('div',undefined,'row'),label=el('label'),checkbox=el('input');checkbox.type='checkbox';checkbox.checked=p.featured;label.append(checkbox,'精选');
    const save=action('保存',async()=>{const item=await api('/photos/'+p.id,'PATCH',{description:desc.value,featured:checkbox.checked});Object.assign(p,item);card.toggleAttribute('data-featured',item.featured);message('已保存')});
    const del=action('删除',async()=>{if(!confirm('删除这张照片？'))return;await api('/photos/'+p.id,'DELETE');state.photos=state.photos.filter(i=>i.id!==p.id);renderPhotos();message('已删除')},'danger');
    row.append(label,save,del);card.append(thumb,desc,row);grid.append(card);
  }
  if(!state.photos.length)grid.append(el('p','还没有照片，点击批量上传。'));
}
function renderTexts(){
  const rows=state.texts.filter(t=>t.kind===kind);textPage=pages('text',rows.length,textPage);list.replaceChildren();
  for(const t of rows.slice(textPage*size,(textPage+1)*size)){
    const card=el('article',undefined,'text-card'),input=el('textarea');input.value=t.text;input.rows=kind==='wish'?2:5;input.maxLength=kind==='wish'?60:600;input.setAttribute('aria-label','编辑'+(kind==='wish'?'烟花祝语':'信笺摘抄'));
    const row=el('div',undefined,'row');row.append(action('保存',async()=>{const newText=await api('/texts/'+t.id,'PATCH',{text:input.value});Object.assign(t,newText);message('已保存')}),action('删除',async()=>{if(!confirm('删除这段文字？'))return;await api('/texts/'+t.id,'DELETE');state.texts=state.texts.filter(i=>i.id!==t.id);renderTexts();message('已删除')},'danger'));card.append(input,row);list.append(card)
  }
  if(!rows.length)list.append(el('p','暂无内容。'));
}
for(const [type,render,get,set] of [['photo',renderPhotos,()=>photoPage,v=>photoPage=v],['text',renderTexts,()=>textPage,v=>textPage=v]]){
  $('#'+type+'-prev').addEventListener('click',()=>{set(Math.max(0,get()-1));render()});
  $('#'+type+'-next').addEventListener('click',()=>{set(get()+1);render()})
}
function tab(photos){
  $('#photos-tab').setAttribute('aria-pressed',String(photos));$('#texts-tab').setAttribute('aria-pressed',String(!photos));$('#photos').hidden=!photos;$('#texts').hidden=photos
}
$('#photos-tab').addEventListener('click',()=>tab(true));$('#texts-tab').addEventListener('click',()=>tab(false));
function textTab(newKind){
  kind=newKind;textPage=0;$('#wish-tab').setAttribute('aria-pressed',String(kind==='wish'));$('#letter-tab').setAttribute('aria-pressed',String(kind==='letter'));
  const limit=kind==='wish'?60:600;$('#text-label').textContent='新增'+(kind==='wish'?'烟花祝语':'信笺摘抄')+'（最多 '+limit+' 字）';
  $('#new-text').maxLength=limit;$('#new-text').rows=kind==='wish'?3:7;$('#new-text').value='';renderTexts()
}
$('#wish-tab').addEventListener('click',()=>textTab('wish'));$('#letter-tab').addEventListener('click',()=>textTab('letter'));
$('#text-form').addEventListener('submit',async e=>{
  e.preventDefault();const b=e.target.querySelector('button');b.disabled=true;
  try{const t=await api('/texts','POST',{kind,text:$('#new-text').value});state.texts.unshift(t);$('#new-text').value='';textPage=0;renderTexts();message('已添加')}catch(err){message(err.message,true)}finally{b.disabled=false}
});
$('#login-form').addEventListener('submit',async e=>{
  e.preventDefault();const b=e.target.querySelector('button');b.disabled=true;
  try{await api('/login','POST',{password:$('#password').value});$('#password').value='';show(true);await refresh();message('已登录')}catch(err){message(err.message,true)}finally{b.disabled=false}
});
$('#logout').addEventListener('click',async()=>{try{await api('/logout','POST');show(false);message('已退出')}catch(e){message(e.message,true)}});
async function compress(file){
  // Resize on user's device before upload; server verifies and creates both WebP variants.
  let bitmap;
  try{
    bitmap=await createImageBitmap(file,{imageOrientation:'from-image'});
    const scale=Math.min(1,1600/Math.max(bitmap.width,bitmap.height)),canvas=document.createElement('canvas');
    canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
    canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);
    const blob=await new Promise(ok=>canvas.toBlob(ok,'image/webp',.88));
    if(blob?.type==='image/webp')return blob;
  }catch{}finally{bitmap?.close()}
  if(file.size>8*1024*1024)throw Error('浏览器不能压缩此格式，请先转换为 JPG 或 PNG');
  return file;
}
$('#upload').addEventListener('change',async e=>{
  if(uploading)return;
  const files=[...e.target.files];e.target.value='';if(!files.length)return;
  uploading=true;e.target.disabled=true;$('#logout').disabled=true;
  const progress=$('#upload-progress'),errors=[];let successes=0;
  try{
    for(let i=0;i<files.length;i++){
      progress.textContent='处理 '+(i+1)+' / '+files.length+'：'+files[i].name;
      try{
        const blob=await compress(files[i]);const p=await api('/photos','POST',blob);state.photos.unshift(p);successes++;
      }catch(err){errors.push(files[i].name+'：'+err.message);if(!logged)break}
    }
    if(logged){photoPage=0;renderPhotos()}
    progress.textContent='成功 '+successes+' / '+files.length+(errors.length?'\n'+errors.join('\n'):'');
    message(errors.length?'部分图片未上传，请查看详情':'图片已转为 WebP 并保存',!!errors.length)
  }finally{uploading=false;e.target.disabled=false;$('#logout').disabled=false}
});
(async()=>{try{const s=await api('/session');show(s.authenticated);if(s.authenticated)await refresh();message('')}catch(e){show(false);message(e.message,true)}})();
