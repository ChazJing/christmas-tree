/* Annual memory display: a server-backed, bounded collection of actual 3D cards.
   Firework motion adapted from the user's yn2606-template/web/site.js. */
(()=>{
  'use strict';
  const $=s=>document.querySelector(s),tree=$('xmas-tree');
  const count=$('#annual-count'),pages=$('#annual-pages'),view=$('#annual-view'),detail=$('#annual-detail');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)'), small=matchMedia('(max-width: 640px)');
  const C=()=>small.matches?18:24;
  let items=[],wishes=[],loaded=false,loading=false,page=0,level=-1,key='',pending=false,visible=0,failed=false;
  // Keep featured photos at the head, then weave in one letter every three photos.
  function arrange(data){
    const photos=data.photos.map(p=>({...p,kind:'photo'})),letters=data.texts.filter(t=>t.kind==='letter');
    const photo=[...photos.filter(p=>p.featured),...photos.filter(p=>!p.featured)];
    const ordered=[];
    while(photo.length||letters.length){ordered.push(...photo.splice(0,3));if(letters.length)ordered.push(letters.shift())}
    return ordered;
  }
  async function load(){
    if(loading)return;loading=true;
    try{
      const response=await fetch('/api/content',{cache:'no-store'});
      if(!response.ok)throw Error('读取失败');
      const data=await response.json();items=arrange(data);wishes=data.texts.filter(t=>t.kind==='wish');
      loaded=true;failed=false;key='';page=0;level=-1;
      count.textContent=items.length?'加载记忆…':'暂无记忆';
    }catch(error){failed=true;count.textContent='读取失败 · 刷新重试';console.warn(error)}
    finally{loading=false}
  }
  const ready=load();
  function controls(){
    const max=Math.max(1,Math.ceil(items.length/C()));
    pages.hidden=!(level===2&&max>1);
    $('#annual-prev').disabled=page===0;$('#annual-next').disabled=page>=max-1;
    $('#annual-page').textContent=(page+1)+' / '+max;
  }
  function update(zoom,focused,sync){
    if(!loaded||focused>=0||view.open||pending)return;
    // Hysteresis keeps cards from thrashing close to a threshold.
    let next=level<0?(zoom>.84?0:zoom>.62?1:2):level;
    if(next===0&&zoom<.82)next=1;else if(next===1&&zoom>.89)next=0;
    if(next===1&&zoom<.60)next=2;else if(next===2&&zoom>.68)next=1;
    level=next;
    if(level!==2)page=0;
    page=Math.max(0,Math.min(page,Math.ceil(items.length/C())-1));
    const limit=[small.matches?6:8,small.matches?12:16,C()][level];
    const selection=items.slice(page*C(),page*C()+limit);
    const nextKey=selection.map(i=>i.id).join(',');
    controls();
    if(nextKey===key)return;
    key=nextKey;pending=true;count.textContent='加载 '+selection.length+' / '+items.length;
    Promise.resolve(sync(selection)).then(n=>{
      visible=n;count.textContent=visible+' / '+items.length+(visible<selection.length?' · 部分加载失败':'');
      tree.dataset.annualCards=String(n);
      tree.dataset.annualLevel=String(level);
    },error=>{console.warn(error);count.textContent='读取失败 · 刷新重试'}).finally(()=>pending=false);
  }
  $('#annual-in').addEventListener('click',()=>tree.annualZoom?.(.73));
  $('#annual-out').addEventListener('click',()=>tree.annualZoom?.(1.37));
  $('#annual-prev').addEventListener('click',()=>{page=Math.max(0,page-1);key='';controls()});
  $('#annual-next').addEventListener('click',()=>{page=Math.min(Math.ceil(items.length/C())-1,page+1);key='';controls()});
  async function card(item){
    if(item.kind==='photo'){
      const response=await fetch(item.thumb);
      if(!response.ok)throw Error('图片读取失败');
      return response.blob();
    }
    const cv=document.createElement('canvas');cv.width=480;cv.height=488;const ctx=cv.getContext('2d');
    const text=item.text;
    try{await document.fonts.load('400 30px "Long Cang"',text.slice(0,120))}catch{}
    const g=ctx.createLinearGradient(0,0,480,488);g.addColorStop(0,'#f9ebcd');g.addColorStop(.55,'#eee1c2');g.addColorStop(1,'#d8c3a0');ctx.fillStyle=g;ctx.fillRect(0,0,480,488);
    ctx.strokeStyle='#a18a66';ctx.lineWidth=2;ctx.strokeRect(18,18,444,452);
    ctx.fillStyle='#916e47';ctx.textAlign='center';ctx.font='29px "Long Cang",serif';ctx.fillText('信 笺',240,60);
    ctx.fillStyle='#49392e';ctx.font='33px "Long Cang","KaiTi",serif';ctx.textAlign='left';ctx.textBaseline='top';
    const lines=wrap(ctx,text,376,8);
    lines.forEach((s,i)=>ctx.fillText(s,51,94+i*42));
    ctx.textAlign='right';ctx.fillStyle='#927451';ctx.font='27px "Long Cang",serif';ctx.fillText('齐一',424,432);
    return new Promise((ok,fail)=>cv.toBlob(b=>b?ok(b):fail(Error('无法生成信笺')),'image/png'));
  }
  function wrap(ctx,text,width,max){
    let line='',lines=[],remaining=false;
    for(const ch of Array.from(text)){
      if(ch==='\n'||(line&&ctx.measureText(line+ch).width>width)){
        lines.push(line);line=ch==='\n'?'':ch;
        if(lines.length===max){remaining=true;break}
      }else line+=ch;
    }
    if(lines.length<max&&line)lines.push(line);
    if(remaining){let s=lines[max-1];while(ctx.measureText(s+'…').width>width)s=s.slice(0,-1);lines[max-1]=s+'…'}
    return lines;
  }
  function open(item){
    if(view.open||!item)return;
    detail.replaceChildren();
    if(item.kind==='photo'){
      const img=document.createElement('img');img.src=item.full;img.alt=item.description||'年度照片';img.decoding='async';detail.append(img);
      const caption=document.createElement('p');caption.className='annual-caption';caption.textContent=item.description||'';if(item.description)detail.append(caption);
    }else{
      const paper=document.createElement('article');paper.className='annual-letter';
      const h=document.createElement('h2');h.textContent='信笺';const p=document.createElement('p');p.textContent=item.text;paper.append(h,p);detail.append(paper);
    }
    view.showModal();
  }
  view.addEventListener('close',()=>{tree.annualRelease?.();detail.replaceChildren()});
  $('#annual-credits').addEventListener('click',()=>$('#annual-thanks').showModal());
  for(const dialog of document.querySelectorAll('dialog')){
    dialog.querySelector('.annual-close').addEventListener('click',()=>dialog.close());
    dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()});
  }
  // A small opaque canvas is uploaded to the WebGL background shader only when updated.
  // The normal depth pass then naturally occludes fireworks with the real 3D objects.
  const cv=document.createElement('canvas'),ctx=cv.getContext('2d',{alpha:false});
  const fire={canvas:cv,version:0,labelCount:0},rockets=[],particles=[],labels=[];
  const wishFamily='"KaiTi","STKaiti","Kaiti SC","AR PL UKai CN","LXGW WenKai Screen",serif';
  const warmWish=text=>document.fonts.load('400 20px "LXGW WenKai Screen"',text).catch(()=>{});
  const colors=['#ffd59b','#ff9fba','#a7d9ff','#b8a9ff','#ffa95c','#9de8ca','#fff6c9'];
  let W=1,H=1,lane=0,wishIndex=0,elapsed=0,previous=0;
  const rand=(a,b)=>a+Math.random()*(b-a),clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
  function resize(){
    const w=Math.max(1,tree.clientWidth),h=Math.max(1,tree.clientHeight),scale=Math.min(1,small.matches?480/w:960/w,small.matches?850/h:650/h);
    // Preserve the original particle coordinates/size; modest supersampling keeps the wish
    // glyph edges more defined when the texture is composited behind the tree.
    W=Math.max(1,Math.round(w*scale));H=Math.max(1,Math.round(h*scale));
    const resolution=small.matches?1.25:1.4;
    cv.width=Math.max(1,Math.round(W*resolution));cv.height=Math.max(1,Math.round(H*resolution));
    ctx.setTransform(cv.width/W,0,0,cv.height/H,0,0);
    rockets.length=particles.length=labels.length=0;fire.labelCount=0;
    ctx.fillStyle='#000';ctx.fillRect(0,0,W,H);fire.version++;
  }
  resize();addEventListener('resize',resize);
  function launch(){
    const idx=lane++,left=idx%2===0,x=W*(left?rand(.12,.32):rand(.68,.88)),y=H*rand(.20,.60);
    if(wishes.length&&idx%2===0)warmWish(wishes[wishIndex%wishes.length].text);
    rockets.push({x0:x+rand(-15,15),x,y0:H+10,y,t:0,life:rand(.8,1.45),color:colors[idx%colors.length],idx});
  }
  function explode(r){
    const amount=small.matches?45:85, speedMax=Math.min(W,H)*.27,style=r.idx%3;
    for(let i=0;i<amount;i++){
      const angle=style===0?i/amount*Math.PI*2+rand(-.07,.07):rand(0,Math.PI*2);
      const speed=rand(speedMax*.25,speedMax)*(style===2?(.6+.4*Math.abs(Math.sin(angle*5))):1);
      particles.push({x:r.x,y:r.y,px:r.x,py:r.y,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,life:rand(1.3,2.55),age:0,color:Math.random()<.16?'#fff2d2':r.color,size:rand(.65,1.7)});
    }
    if(wishes.length&&r.idx%2===0){
      const text=wishes[wishIndex++%wishes.length].text;
      labels.push({text,x:r.x,y:r.y+Math.min(40,H*.05),age:0,life:4.7});
      warmWish(text);
    }
  }
  function frame(now){
    requestAnimationFrame(frame);
    if(document.hidden||reduced.matches||tree.hasAttribute('data-opening')){previous=now;return}
    if(now-previous<45)return;
    const dt=Math.min(.20,(now-previous)/1000);previous=now;
    elapsed+=dt;
    if(elapsed>(small.matches?3.6:2.4)){elapsed=0;launch()}
    ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';ctx.fillStyle='#000';ctx.fillRect(0,0,W,H);
    ctx.globalCompositeOperation='screen';
    for(let i=rockets.length-1;i>=0;i--){
      const r=rockets[i];r.t+=dt;const a=Math.min(1,r.t/r.life),y=r.y0+(r.y-r.y0)*(1-(1-a)**2),x=r.x0+(r.x-r.x0)*a;
      ctx.strokeStyle=r.color;ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x,y+14);ctx.stroke();ctx.fillStyle='#fff5ce';ctx.fillRect(x-1,y-1,2,2);
      if(a===1){explode(r);rockets.splice(i,1)}
    }
    for(let i=particles.length-1;i>=0;i--){
      const p=particles[i];p.age+=dt;if(p.age>=p.life){particles.splice(i,1);continue}
      p.px=p.x;p.py=p.y;p.vx*=Math.exp(-.65*dt);p.vy=p.vy*Math.exp(-.65*dt)+H*.055*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;
      ctx.globalAlpha=(1-p.age/p.life)**.65;ctx.strokeStyle=p.color;ctx.lineWidth=p.size;ctx.beginPath();ctx.moveTo(p.px,p.py);ctx.lineTo(p.x,p.y);ctx.stroke();ctx.fillStyle=p.color;ctx.fillRect(p.x,p.y,p.size,p.size)
    }
    ctx.globalCompositeOperation='source-over';ctx.textAlign='center';ctx.textBaseline='top';
    const size=Math.max(12,Math.min(23,W*.035));ctx.font='400 '+size+'px '+wishFamily;
    for(let i=labels.length-1;i>=0;i--){
      const l=labels[i];l.age+=dt;if(l.age>=l.life){labels.splice(i,1);continue}
      const w=Math.min(W*.40,240),x=clamp(l.x,w/2+5,W-w/2-5);
      ctx.globalAlpha=Math.min(1,l.age*2,(l.life-l.age)*1.2);
      // A softer, smaller halo plus a lightly reinforced glyph edge retains the luminous
      // look without blurring the strokes of the calligraphy.
      ctx.fillStyle='#fff0cf';ctx.strokeStyle='#fff0cf';ctx.lineWidth=.30;
      ctx.shadowColor='rgba(235,192,139,.45)';ctx.shadowBlur=2.5;
      wrap(ctx,l.text,w,7).forEach((line,i)=>{
        const y=l.y+i*size*1.2;
        ctx.shadowBlur=2.5;ctx.fillText(line,x,y);
        ctx.shadowBlur=0;ctx.strokeText(line,x,y);
      });
    }
    fire.labelCount=labels.length;
    ctx.shadowBlur=0;ctx.globalAlpha=1;fire.version++;
  }
  requestAnimationFrame(frame);
  globalThis.annual={ready,update,card,open,fire};
})();
