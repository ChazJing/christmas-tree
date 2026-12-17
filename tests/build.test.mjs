import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync,mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {spawnSync} from 'node:child_process';
const dir=resolve(import.meta.dirname,'../public'),html=readFileSync(join(dir,'index.html'),'utf8');
test('Pages output is static, relative, and contains every locally hosted asset',()=>{
  assert(existsSync(join(dir,'.nojekyll')));
  assert(!existsSync(join(dir,'offline.html')));
  assert(!html.includes('data-action="export"'));
  assert(!html.includes('data-countdown data-astro'));
  assert(!html.includes('/api/share'));
  assert(!html.includes('data:font/'));
  for(const match of html.matchAll(/\.\/assets\/[a-zA-Z0-9_.-]+/g)) assert(existsSync(join(dir,match[0])),match[0]);
  assert(!html.includes('"/assets/'));
});
test('adaptations and JS syntax',()=>{
  assert(html.includes('signature-71'));
  assert(html.includes('data-theme-pick="galaxy"'));
  assert(html.includes('uBubblePass'));
  assert(html.includes('celebration.js'));
  assert(html.includes('data-action="gesture"'));
  const tmp=mkdtempSync(join(tmpdir(),'xmas-test-'));
  try {
    let i=0;
    for(const m of html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)){
      if(m[1].includes('importmap')||!m[2])continue;
      const dst=join(tmp,++i+'.mjs');writeFileSync(dst,m[2]);
      const r=spawnSync(process.execPath,['--check',dst],{encoding:'utf8'});
      assert.equal(r.status,0,r.stderr);
    }
  } finally {rmSync(tmp,{recursive:true,force:true})}
});

test('configured default photos and music are included in the Pages output',()=>{
  const cfg=JSON.parse(readFileSync(join(dir,'content/config.json'),'utf8'));
  const inline=JSON.parse(html.match(/globalThis\.__XMAS_CONFIG=([^<]+);<\/script>/)[1]);
  assert.deepEqual(inline.photos,cfg.photos);
  assert.equal(inline.music,cfg.music);
  for(const f of [...cfg.photos.map(p=>p.file),...(cfg.music?[cfg.music]:[])]) {
    assert(existsSync(join(dir,'content',f)),f);
    assert(readFileSync(join(dir,'content',f)).length>0,f);
  }
});
