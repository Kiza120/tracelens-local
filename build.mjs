import {readFileSync,writeFileSync} from 'node:fs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const core=read('./core.mjs').replace(/^export /gm,'');
const demos=['baseline','candidate'].map(n=>JSON.stringify(JSON.parse(read('./'+n+'.json'))).replaceAll('<','\\u003c'));
writeFileSync(new URL('./index.html',import.meta.url),read('./web.template.html').replace('/*__CORE__*/',()=>core).replace('/*__EXAMPLES__*/',()=>`const DEMO_A=${demos[0]},DEMO_B=${demos[1]};`));
