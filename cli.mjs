#!/usr/bin/env node
import {open} from 'node:fs/promises';
import {MAX_BYTES,parse,compare} from './core.mjs';
async function read(path) {const f=await open(path,'r');try{const st=await f.stat();if(!st.isFile()||st.size>MAX_BYTES)throw Error('Expected a regular file no larger than 5 MiB');const b=Buffer.alloc(MAX_BYTES+1);let n=0;while(n<b.length){const r=await f.read(b,n,b.length-n,null);if(!r.bytesRead)break;n+=r.bytesRead;}if(n>MAX_BYTES)throw Error('File exceeds limit');return new TextDecoder('utf-8',{fatal:true}).decode(b.subarray(0,n));}finally{await f.close();}}
try {
 const args=process.argv.slice(2);
 if(args.length!==2&&!(args.length===3&&args[2]==='--gate'))throw Error('Usage: node cli.mjs baseline.json candidate.json [--gate]');
 const report=compare(parse(await read(args[0])),parse(await read(args[1])));
 console.log(JSON.stringify(report,null,2));
 if(args[2]==='--gate'&&report.findings.length)process.exitCode=2;
} catch(e) {console.error(e.message);process.exitCode=1;}
