// TraceLens: pure data transforms. No network, execution, or storage.
export const MAX_BYTES = 5 * 1024 * 1024;
const MAX_SPANS = 20000;
const integer = (v) => typeof v === 'string' && /^\d+$/.test(v) ? Number(v) : v;
function count(v) { v = integer(v); return Number.isSafeInteger(v) && v >= 0 ? v : null; }
function duration(s) {
  try {
    if (!/^\d{1,24}$/.test(String(s.startTimeUnixNano)) || !/^\d{1,24}$/.test(String(s.endTimeUnixNano))) return null;
    const d = BigInt(s.endTimeUnixNano) - BigInt(s.startTimeUnixNano);
    return d >= 0n && d <= 31536000000000000n ? Number(d)/1e6 : null;
  } catch { return null; }
}
const CONTENT = /^(gen_ai\.(input\.messages|output\.messages|system_instructions|tool\.call\.arguments|tool\.call\.result|prompt|completion)(\.|$)|llm\.(prompts|completions)(\.|$))/i;
const SECRET = /(?:^|[._-])(api[_-]?key|authorization|access[_-]?token|refresh[_-]?token|password|client[_-]?secret|cookie)(?:$|[._-])/i;
function attrArray(s) {
  if (!Array.isArray(s.attributes)) return [];
  return s.attributes.filter(a=>a && typeof a.key==='string').slice(0,1000);
}
function getAttr(arr, key) {
  const a=arr.find(x=>x.key===key)?.value;
  return a && (a.intValue ?? a.stringValue ?? a.doubleValue);
}
function span(s, index) {
  if (!s || typeof s!=='object' || Array.isArray(s)) throw Error('Invalid span at index '+index);
  const a=attrArray(s);
  const op=getAttr(a,'gen_ai.operation.name');
  const tool=op==='execute_tool' || a.some(x=>x.key==='gen_ai.tool.name');
  const input=count(getAttr(a,'gen_ai.usage.input_tokens'));
  const output=count(getAttr(a,'gen_ai.usage.output_tokens'));
  const error=s.status?.code===2 || s.status?.code==='STATUS_CODE_ERROR';
  const content=a.some(x=>CONTENT.test(x.key)) || (Array.isArray(s.events)&&s.events.some(e=>attrArray(e||{}).some(x=>CONTENT.test(x.key))));
  const secret=a.some(x=>SECRET.test(x.key)) || (Array.isArray(s.events)&&s.events.some(e=>attrArray(e||{}).some(x=>SECRET.test(x.key))));
  return {index,kind:tool?'Tool':input!==null||output!==null||['chat','text_completion','generate_content','embeddings'].includes(op)?'Model':'Other',durationMs:duration(s),input,output,error:Boolean(error),content:Boolean(content),secret:Boolean(secret)};
}
export function parse(text) {
  if (typeof text!=='string' || new TextEncoder().encode(text).length>MAX_BYTES) throw Error('Input exceeds 5 MiB limit');
  let root; try {root=JSON.parse(text);} catch {throw Error('Invalid JSON. Export OTLP JSON or a flat array of spans.');}
  let spans=[];
  if(Array.isArray(root)) spans=root;
  else if(root && Array.isArray(root.resourceSpans)) {
    for(const r of root.resourceSpans) for(const sc of (Array.isArray(r?.scopeSpans)?r.scopeSpans:[])) {
      if(!Array.isArray(sc?.spans)) continue;
      for(const s of sc.spans) {spans.push(s);if(spans.length>MAX_SPANS) throw Error('More than 20,000 spans');}
    }
  } else throw Error('Expected OTLP resourceSpans or array of spans');
  if(!spans.length||spans.length>MAX_SPANS) throw Error('Expected 1–20,000 spans');
  return spans.map(span);
}
function quantile(values,p) {
  if(!values.length)return null;
  const s=[...values].sort((a,b)=>a-b); return s[Math.max(0,Math.ceil(p*s.length)-1)];
}
function total(values) {
 const sum=values.reduce((a,b)=>a+b,0); if(!Number.isSafeInteger(sum)) throw Error('Token total exceeds safe integer range');return sum;
}
export function summarize(spans) {
  const times=spans.map(s=>s.durationMs).filter(v=>v!==null);
  const models=spans.filter(s=>s.kind==='Model');
  const inputs=models.map(s=>s.input).filter(v=>v!==null);
  const outputs=models.map(s=>s.output).filter(v=>v!==null);
  return {spans:spans.length,models:models.length,tools:spans.filter(s=>s.kind==='Tool').length,
    errors:spans.filter(s=>s.error).length,timed:times.length,p50Ms:quantile(times,.5),p95Ms:quantile(times,.95),
    inputTokens:inputs.length?total(inputs):null,outputTokens:outputs.length?total(outputs):null,
    inputCoverage:inputs.length,outputCoverage:outputs.length,
    contentFlags:spans.filter(s=>s.content).length,credentialFieldFlags:spans.filter(s=>s.secret).length};
}
export function compare(before,after,limits={latency:20,tokens:20}) {
  const baseline=summarize(before),candidate=summarize(after),findings=[];
  const flag=(metric,old,value,reason)=>findings.push({metric,baseline:old,candidate:value,reason});
  for(const [key,limit] of [['p95Ms',limits.latency],['inputTokens',limits.tokens],['outputTokens',limits.tokens]]) {
    if(!Number.isFinite(limit)||limit<0||limit>10000) throw Error('Thresholds must be between 0 and 10000 percent');
    const cov=key==='p95Ms'?baseline.timed===baseline.spans&&candidate.timed===candidate.spans:key==='inputTokens'?baseline.inputCoverage===baseline.models&&candidate.inputCoverage===candidate.models:baseline.outputCoverage===baseline.models&&candidate.outputCoverage===candidate.models;
    const old=baseline[key],value=candidate[key];
    if(!cov||old===null||value===null){flag(key,old,value,'incomplete coverage; not evaluated');continue;}
    if(value>old*(1+limit/100)) flag(key,old,value,'above configured threshold');
  }
  for(const key of ['errors','contentFlags','credentialFieldFlags']) if(candidate[key]>baseline[key]) flag(key,baseline[key],candidate[key],'count increased');
  const comparable=baseline.spans===candidate.spans&&baseline.models===candidate.models&&baseline.tools===candidate.tools;
  if(!comparable) flag('span mix',baseline.spans,candidate.spans,'different span mix; totals may not be comparable');
  return {schemaVersion:1,baseline,candidate,findings};
}
