import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
test('built standalone UI handles demo, report, and clear with minimal DOM',()=>{
 class E{constructor(){this.children=[];this.style={};this.files=[];this.valueAsNumber=20;}append(n){this.children.push(n);}replaceChildren(){this.children=[];}click(){this.onclick?.();}}
 const elements=new Map();const get=id=>{if(!elements.has(id))elements.set(id,new E());return elements.get(id);};
 const doc={getElementById:get,createElement:()=>new E()};
 const html=readFileSync(new URL('./index.html',import.meta.url),'utf8');const js=html.match(/<script>([\s\S]+)<\/script>/)[1];
 let blob;const url={createObjectURL:b=>{blob=b;return 'blob:test'},revokeObjectURL:()=>{}};
 vm.runInNewContext(js,{document:doc,TextEncoder,Blob,URL:url,setTimeout:()=>{}});
 get('demo').click();assert.equal(get('results').hidden,false);assert.equal(get('rows').children.length,5);assert.match(get('status').textContent,/5 review finding/);
 get('export').click();assert.ok(blob.size>100);
 get('clear').click();assert.equal(get('results').hidden,true);assert.equal(get('export').disabled,true);
});
