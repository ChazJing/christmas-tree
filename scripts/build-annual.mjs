// Annual edition: patch the pinned, tested original build without copying its renderer.
import {spawnSync} from 'node:child_process';
import {readFileSync,writeFileSync,cpSync,rmSync,mkdirSync} from 'node:fs';
import {resolve,join} from 'node:path';
import assert from 'node:assert/strict';
const root=resolve(import.meta.dirname,'..');
const out=join(root,'public');
const base=spawnSync(process.execPath,['scripts/build.mjs'],{cwd:root,stdio:'inherit'});
if(base.status!==0)process.exit(base.status||1);
const path=join(out,'index.html');
let html=readFileSync(path,'utf8');
function patch(s,from,to){
  const xs=typeof from==='string'?s.split(from).length-1:[...s.matchAll(new RegExp(from.source,from.flags.includes('g')?from.flags:from.flags+'g'))].length;
  assert.equal(xs,1,'Unexpected upstream patch target: '+String(from).slice(0,110));
  return s.replace(from,typeof to==='string'?()=>to:to);
}
html=html.replaceAll('christmas-tree-71','annual-memory-2026');
html=html.replaceAll('Merry Christmas','2026 · 年度记忆').replaceAll('Christmas 2026','年度记忆').replaceAll('圣诞树','记忆树');
html=patch(html,'data-credit="71"','data-credit="齐一"');
html=patch(html,'aria-label="作者 71">71','aria-label="作者 齐一">齐一');
html=patch(html,'>Merry</span>','>2026 ·</span>');
html=patch(html,'>Christmas</span>','>年度记忆</span>');
html=patch(html,/<meta name="description" content="[^"]*">/,'<meta name="description" content="齐一 · 2026 年度记忆">');
html=patch(html,/<header class="top"[^]*?<\/header>/,'');
for(const target of ['upload','share','greeting','track','default-track','remove','greeting-done']){
  html=patch(html,new RegExp('<button[^>]*data-action="'+target+'"[^>]*>[^]*?<\\/button>'),'');
}
html=patch(html,/<button[^>]*data-theme-open[^>]*>[^]*?<\/button>/,'');
html=patch(html,/<div class="menu theme-panel"[^]*?data-theme-done[^]*?<\/button><\/div>/,'');
html=patch(html,/<input[^>]*data-upload-input[^>]*>/,'');
html=patch(html,/<input[^>]*data-music-input[^>]*>/,'');
html=patch(html,/<input[^>]*data-greeting-input[^>]*>/,'');
html=patch(html,/<input[^>]*data-caption-input[^>]*>/,'');
html=patch(html,/<div class="drop"[^]*?<\/div>/,'');
html=patch(html,'<xmas-tree class="stage"','<xmas-tree data-theme="galaxy" class="stage"');
html=patch(html,'</xmas-tree>',`<div class="annual-nav" aria-label="记忆浏览"><button type="button" id="annual-out" title="缩小" aria-label="缩小">−</button><span id="annual-count" role="status">加载记忆…</span><button type="button" id="annual-in" title="放大" aria-label="放大">+</button><div id="annual-pages" hidden><button type="button" id="annual-prev" aria-label="上一组">‹</button><span id="annual-page"></span><button type="button" id="annual-next" aria-label="下一组">›</button></div></div>
<footer class="annual-footer" aria-label="网站页脚"><button type="button" id="annual-credits">致谢</button><a class="annual-icp" href="https://beian.miit.gov.cn/" target="_blank" rel="noopener noreferrer">粤ICP备2026065690号-2</a><a href="/admin">管理</a></footer>
<dialog id="annual-view" aria-label="记忆详情"><button class="annual-close" type="button" aria-label="关闭">×</button><div id="annual-detail"></div></dialog>
<dialog id="annual-thanks" aria-labelledby="annual-thanks-title"><button class="annual-close" type="button" aria-label="关闭">×</button><article><h2 id="annual-thanks-title">致谢</h2>
<p>特别感谢 <a href="https://github.com/Octy-10/xmas" target="_blank" rel="noopener noreferrer">十月（Octy-10）</a> 开源的粒子树、动画和交互（MIT License）。</p><p>烟花与管理设计参考 <a href="https://github.com/ChazJing/yn2606-template" target="_blank" rel="noopener noreferrer">yn2606-template</a>；庆典光标灵感来自 React Bits Pro · Celebration Cursor，独立实现，未使用 Pro 代码。</p><p>MediaPipe Tasks Vision / Hand Landmarker（Apache 2.0）；Long Cang、Pinyon Script、Archivo、Noto Sans SC（SIL OFL 1.1）。烟花楷体后备字体：<a href="https://github.com/lxgw/LxgwWenKai-Screen" target="_blank" rel="noopener noreferrer">霞鹜文楷屏幕阅读版</a>（SIL OFL 1.1），<a href="https://github.com/chawyehsu/lxgw-wenkai-webfont" target="_blank" rel="noopener noreferrer">网页字体分包</a>（MIT）。</p><p>背景音乐：HOYO-MiX《华灯星聚 Myriad of Lights》，版权归权利人所有。仅在好友之间分享，不进行任何商用。</p><p><a href="/LICENSE.txt">原项目许可</a> · <a href="https://github.com/ChazJing/christmas-tree/tree/annual-2026" target="_blank" rel="noopener noreferrer">源代码及完整致谢</a></p></article></dialog>
</xmas-tree>`);
html=patch(html,'</head>','<link rel="stylesheet" href="./fonts/wenkai/style.css"><link rel="stylesheet" href="./annual.css"></head>');
html=patch(html,'<script id="xmas-gift-runtime">','<script src="./annual.js"></script><script id="xmas-gift-runtime">');
// The original runtime previously fetched all preset pictures into IndexedDB. The annual
// catalogue uses server-backed cards and only fetches visible thumbnails; music remains local.
html=patch(html,/  \/\/ Static gift: seed bundled media into the browser[^]*?  globalThis\.__xmasGiftReady = ready;/,`  const ready = (async () => {
    const db=await open();
    try {
      if(recall('annual-memory-track')!==CONFIG.revision) {
        const response=await fetch('./content/'+CONFIG.music);
        if(!response.ok)throw Error('音乐加载失败');
        const blob=await response.blob();
        const tx=db.transaction([PHOTOS,MUSIC],'readwrite');
        tx.objectStore(PHOTOS).clear();
        tx.objectStore(MUSIC).put(blob,TRACK);
        await new Promise((ok,fail)=>{tx.oncomplete=ok;tx.onerror=tx.onabort=()=>fail(tx.error)});
        remember('annual-memory-track',CONFIG.revision);
      }
    } finally {db.close()}
    return {music:true};
  })().catch(error=>{console.warn('音乐加载失败',error);return {music:false}});
  globalThis.__xmasGiftReady=ready;`);
html=patch(html,/<script type="module">(import\{a as e,i as t,r as n,t as r\}[^]*?)<\/script>/,(_,engine)=>{
  let code=engine;
  const p=(a,b)=>code=patch(code,a,b);
  // Stable, distributed card positions when more slots become visible.
  p('let n=.14+.62*((e+.5)/t),r=e*a+.9','let n=.14+.62*((e*.61803398875+.37)%1),r=e*a+.9');
  p('get count(){return this.#N.length}','get count(){return this.#N.length}get annualZoom(){return this.#p}');
  p('async restore(){let e=[];try{e=await we()}catch{}for(let t of e.slice(0,24))await this.#u({kind:t.kind,media:t}).catch(()=>void 0);this.#a.length||await this.#d()}',
    `async restore(){await globalThis.annual.ready}
    annualAt(index){return this.#a[index]?.media?.annual}
    async annualSync(items){
      let keep=0;
      while(keep<this.#a.length&&keep<items.length&&this.#a[keep].media?.annual?.id===items[keep].id)keep++;
      for(let i=this.#a.length-1;i>=keep;i--){let old=this.#a.pop();this.#e.remove(i);this.#n.remove(old.layer)}
      for(let item of items.slice(keep)){
        try{
          let blob=await globalThis.annual.card(item);
          await this.#u({kind:'photo',media:{id:item.id,kind:'photo',blob,caption:item.kind==='letter'?'信笺':item.featured?'★ 精选':'',annual:item}})
        }catch(error){console.warn('记忆卡片加载失败',error)}
      }
      return this.#a.length
    }`);
  p('retheme(){this.enqueue(async()=>{this.#c()||(this.#f(),await this.#d())})}','retheme(){}');
  p('this.#a?.draw(this.#n.frame(e.width,e.height,t))',
    'globalThis.annual.update(this.#n.annualZoom,this.#n.focused,items=>new Promise((ok,fail)=>this.#o.enqueue(()=>this.#o.annualSync(items).then(ok,fail))));this.#a?.draw(this.#n.frame(e.width,e.height,t))');
  p('disconnectedCallback(){','annualZoom(factor){this.#n.zoom(factor)}annualRelease(){this.#ee()}disconnectedCallback(){');
  p('if(!t||!n)return;this.dataset.focus=n;','if(!t||!n)return;let item=t.annualAt(e);if(!item)return;this.dataset.focus=n;globalThis.annual.open(item);');
  p('e.target instanceof HTMLInputElement||','(e.target instanceof HTMLInputElement||document.querySelector("dialog[open]"))||');
  // Public view cannot upload, edit or delete content, even via drag and drop.
  p(/this\.addEventListener\(`dragover`[^]*?this\.addEventListener\(`drop`[^]*?\{signal:t\}\)/,'this.addEventListener(`dragover`,e=>{if(e.dataTransfer?.types.includes(`Files`))e.preventDefault()},{signal:t}),this.addEventListener(`drop`,e=>e.preventDefault(),{signal:t})');
  // Replace the original gift arrangement with a smaller selection and three rounded meshes.
  p('function ut(){let e=new rt;for(let t of ct){', 'function ut(){let e=new rt;Be.annualGold=11;Be.annualBlue=12;Be.annualLilac=13;for(let t of ct.filter((_,i)=>[0,1,3,5,7].includes(i))){');
  p('for(let t of lt)H(e,t),at(e,...t.size,t.paper,t.ribbon);return H(e,{angle:1.85,radius:3.15,turn:-.25}),ot(e),H(e,{angle:3.95,radius:3.2,turn:.2}),st(e),new Float32Array(e.data)}',
    'for(let [angle,radius,turn,size,material] of [[1.85,3.25,-.2,.74,"annualGold"],[3.95,3.1,.15,.59,"annualBlue"],[.37,3.05,-.35,.52,"annualLilac"]]){H(e,{angle,radius,turn});e.annualStar(size,material)}return new Float32Array(e.data)}');
  p('ellipsoid(e,[t,n,r],a,o=tt){',`annualStar(size,material){
    const pts=Array.from({length:10},(_,i)=>{const q=Math.PI/2+i*Math.PI/5,r=i%2?.59:1;return [Math.cos(q)*r,Math.sin(q)*r]});
    // Rounded five-point contour (quadratic corner cuts) and a convex, pillowy extrusion.
    const outline=t=>{
      const f=((t%1+1)%1)*10,j=Math.floor(f),u=f-j,
        A=pts[(j+9)%10],B=pts[j],C=pts[(j+1)%10],
        P=[B[0]*.68+A[0]*.32,B[1]*.68+A[1]*.32],Q=[B[0]*.68+C[0]*.32,B[1]*.68+C[1]*.32],
        N=[C[0]*.68+B[0]*.32,C[1]*.68+B[1]*.32];
      if(u<.5){const z=u*2;return P.map((x,i)=>(1-z)**2*x+2*z*(1-z)*B[i]+z*z*Q[i])}
      return Q.map((x,i)=>x+(N[i]-x)*(u-.5)*2)
    };
    const point=(t,u)=>{const q=outline(t),phi=Math.PI*u,r=Math.pow(Math.max(0,Math.sin(phi)),.9);return [size*q[0]*r,size*(.94+q[1]*r),size*.50*Math.cos(phi)]};
    this.#r(100,18,(t,u)=>{
      let c=point(t,u),j=Math.min(.9999,Math.max(.0001,u)),a=m(point(t+.0001,j),point(t-.0001,j)),b=m(point(t,Math.min(1,j+.0001)),point(t,Math.max(0,j-.0001)));
      return [c,y(v(b,a),[0,0,u<.5?1:-1])]
    },material)
  }ellipsoid(e,[t,n,r],a,o=tt){`);
  p('uniform float uPresence;','uniform float uPresence;\nuniform float uTime;');
  p('vNormal = spinY(aNormal, uYaw);','vNormal = spinY(aNormal, uYaw);\n  if (vMaterial >= 11) vWorld.y += .035*(1.0+sin(uTime*1.35+float(vMaterial)*1.7))*uPresence;');
  p('vec4 surface = SURFACE[vMaterial];\n  vec2 finish = FINISH[vMaterial];',
    'vec4 surface = vMaterial < 11 ? SURFACE[vMaterial] : vMaterial == 11 ? vec4(.96,.67,.33,.64) : vMaterial == 12 ? vec4(.37,.72,.94,.66) : vec4(.71,.52,.96,.64);\n  vec2 finish = vMaterial < 11 ? FINISH[vMaterial] : vec2(.08,.30);');
  p('outColor = vec4(max(color, 0.0) * uDim * uDim, 1.0);','if (vMaterial >= 11) {\n    vec3 key = normalize(vec3(-.5,.85,.95));\n    float diffuseLight = max(dot(n,key),0.0);\n    float softHighlight = pow(max(dot(n,normalize(key+v)),0.0),16.0);\n    float rim = pow(1.0-facing,2.5);\n    color = surface.rgb*(.37+.69*diffuseLight)+vec3(1.0,.91,.79)*(.33*softHighlight+.14*rim);\n  }\n  outColor = vec4(max(color, 0.0) * uDim * uDim, 1.0);');
  p('decor:e(t,n.decor,[`uViewProj`,`uYaw`,`uPresence`,`uEye`,`uIgnite`,`uDim`])','decor:e(t,n.decor,[`uViewProj`,`uYaw`,`uPresence`,`uEye`,`uIgnite`,`uDim`,`uTime`])');
  p('t.uniform1f(n.uPresence,e.presence),','t.uniform1f(n.uPresence,e.presence),t.uniform1f(n.uTime,e.time),');
  // Composite the fireworks *inside* the engine's background, before 3D geometry.
  p('$e=`#version 300 es\nprecision highp float;','$e=`#version 300 es\nprecision highp float;\nuniform sampler2D uAnnualFireworks;');
  p('outColor = vec4(max(c, 0.0) * uDim, 1.0);',
    'c += pow(texture(uAnnualFireworks,vec2(vUv.x,1.0-vUv.y)).rgb,vec3(1.8))*.95;\n  outColor = vec4(max(c, 0.0) * uDim, 1.0);');
  p('background:e(t,n.background,[`uAspect`','background:e(t,n.background,[`uAnnualFireworks`,`uAspect`');
  p('gt=class e{#palette;','gt=class e{#annualTex;#annualVersion=-1;#annualWidth=1;#annualHeight=1;#palette;');
  p('this.#e=e,this.#t=t;let i=r.first+r.count;','this.#e=e,this.#t=t;this.#annualTex=e.createTexture();e.bindTexture(e.TEXTURE_2D,this.#annualTex);e.texImage2D(e.TEXTURE_2D,0,e.RGBA,1,1,0,e.RGBA,e.UNSIGNED_BYTE,new Uint8Array([0,0,0,255]));e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,e.LINEAR);e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MAG_FILTER,e.LINEAR);e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_S,e.CLAMP_TO_EDGE);e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_T,e.CLAMP_TO_EDGE);let i=r.first+r.count;');
  p('t.useProgram(this.#t.background),t.uniform1f(a.uAspect,r/i)','t.useProgram(this.#t.background),t.activeTexture(t.TEXTURE0),t.bindTexture(t.TEXTURE_2D,this.#annualTex),globalThis.annual.fire.version!==this.#annualVersion&&(this.#annualVersion=globalThis.annual.fire.version,(this.#annualWidth===globalThis.annual.fire.canvas.width&&this.#annualHeight===globalThis.annual.fire.canvas.height?t.texSubImage2D(t.TEXTURE_2D,0,0,0,t.RGBA,t.UNSIGNED_BYTE,globalThis.annual.fire.canvas):(this.#annualWidth=globalThis.annual.fire.canvas.width,this.#annualHeight=globalThis.annual.fire.canvas.height,t.texImage2D(t.TEXTURE_2D,0,t.RGBA,t.RGBA,t.UNSIGNED_BYTE,globalThis.annual.fire.canvas)))),t.uniform1i(a.uAnnualFireworks,0),t.uniform1f(a.uAspect,r/i)');
  return '<script type="module">'+code+'</script>';
});
writeFileSync(path,html);
for(const f of ['annual.js','annual.css','admin.html','admin.js','admin.css'])cpSync(join(root,'annual',f),join(out,f));
// Self-host the Simplified Chinese screen Kai fallback, copying only its one weight's
// unicode-range subsets. No external font requests during browsing.
const fontPackage=join(root,'annual','node_modules','lxgw-wenkai-screen-webfont');
const fontOut=join(out,'fonts','wenkai');
const kaiCss=readFileSync(join(fontPackage,'lxgwwenkaigbscreen.css'),'utf8');
const kaiFiles=[...kaiCss.matchAll(/url\('\.\/(files\/lxgwwenkaigbscreen-subset-\d+\.woff2)'\)/g)].map(m=>m[1]);
assert(kaiFiles.length>0,'Missing Kai webfont subsets');
mkdirSync(join(fontOut,'files'),{recursive:true});
for(const f of kaiFiles)cpSync(join(fontPackage,f),join(fontOut,f));
writeFileSync(join(fontOut,'style.css'),kaiCss);
cpSync(join(fontPackage,'OFL.txt'),join(fontOut,'OFL.txt'));
cpSync(join(fontPackage,'LICENSE'),join(fontOut,'LICENSE.txt'));

// Photos are served only through the database-controlled route; keep the unchanged soundtrack.
for(const f of JSON.parse(readFileSync(join(root,'content/config.json'),'utf8')).photos)rmSync(join(out,'content',f.file),{force:true});
console.log('Built 2026 annual edition.');
