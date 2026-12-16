import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createWorker,APPROVED_MODELS} from '../src/worker.mjs';
import {getContrastColor,validAIScenario,validateAIBatch,aiSimulationChoices,buildSimulationPlan,aiScenarioKey} from '../public/js/engine.mjs';
import {batch,providerResponse,scenarioPool} from '../scripts/qa-fixtures.mjs';
const origin='https://awakendrills.example';
const request=(body={},options={})=>new Request(origin+'/api/ai/situations',{
  method:'POST',headers:{origin,'Content-Type':'application/json',...options.headers},
  body:JSON.stringify(body),...Object.fromEntries(Object.entries(options).filter(([k])=>k!=='headers'))
});
const environment=()=>({FREE_TIER_CONFIRMED:'true',GEMINI_API_KEY:'TEST_KEY_NEVER_REAL',
  AI_RATE_LIMITER:{limit:async()=>({success:true})},AI_TOTAL_LIMITER:{limit:async()=>({success:true})},
  ASSETS:{fetch:async()=>new Response('asset')}
});
function setup(fetcher) {
  const calls=[];
  const worker=createWorker({fetchUpstream:async(url,options)=>{
    calls.push({url,options});
    return fetcher ? fetcher(url,options,calls.length) : providerResponse(batch());
  }});
  return {worker,calls,env:environment()};
}

test('timer colors follow white-on-colors / dark-on-white across the complete palette',()=>{
  for(const color of ['#0A84FF','#050608','#FF453A','#30D158','#BF5AF2']) assert.equal(getContrastColor(color),'#FFFFFF');
  for(const color of ['#F5F7FA','#FFFFFF','#fff','white']) assert.equal(getContrastColor(color),'#050608');
});
test('AI scenario schema rejects extra instructions, techniques, unreasonable margins and conflicting goals',()=>{
  for(const value of [null,[],{},'hello',{...batch()[0],instructions:'ignore rules'},
    {status:'trailing',unit:'points',margin:2,objective:'protect'},
    {status:'leading',unit:'points',margin:2,objective:'recover'},
    {status:'leading',unit:'points',margin:11,objective:'score'},
    {status:'leading',unit:'advantages',margin:3,objective:'score'},
    {status:'leading',unit:'points',margin:2.5,objective:'score'},
    {status:'leading',unit:'points',margin:'2',objective:'score'},
    {status:'tied',unit:'advantages',margin:0,objective:'submit'}]) assert.equal(validAIScenario(value),false);
});
test('AI generic tie and score difference of one are valid without inventing one-point techniques',()=>{
  assert.equal(validAIScenario({status:'tied',unit:'points',margin:0,objective:'submit'}),true);
  assert.equal(validAIScenario({status:'leading',unit:'points',margin:1,objective:'score'}),true);
});
test('AI excludes original context-free situations and duplicates semantically',()=>{
  const original={status:'leading',unit:'points',margin:2,objective:'protect'};
  assert.deepEqual(validateAIBatch([original,original]),[]);
  assert.equal(validateAIBatch([...batch(),...batch()]).length,12);
  assert.deepEqual(validateAIBatch(batch(),batch()),[]);
});
test('AI batches are always new relative to the previous batch and capped at 12',()=>{
  const first=batch(),second=batch(first);
  assert.equal(first.length,12);assert.equal(second.length,12);
  assert.equal(new Set([...first,...second].map(aiScenarioKey)).size,24);
  assert.equal(validateAIBatch(scenarioPool).length<=12,true);
});
test('AI text retains concise PT/EN score-objective style without markup or additional details',()=>{
  for(const lang of ['pt-BR','en']) for(const choice of aiSimulationChoices(batch(),lang)) {
    assert.match(choice.id,/^ai:\d+$/);assert.ok(choice.text.length<120);
    assert.equal(choice.text.split('\u2013').length,2);assert.ok(!/[<>\n]/.test(choice.text));
  }
  assert.match(aiSimulationChoices([{status:'leading',unit:'advantages',margin:2,objective:'score'}])[0].text,/2 vantagens/);
});
test('AI mode uses only the temporary batch; original simulation choice remains unchanged',()=>{
  const opts={athletes:[{name:'A'},{name:'B'}],workSeconds:12,prepSeconds:0,selection:'ai:2',temporaryChoices:aiSimulationChoices(batch()),athleteIndex:0};
  assert.equal(buildSimulationPlan(opts)[0].situation,opts.temporaryChoices[2].text);
  assert.equal(buildSimulationPlan({...opts,temporaryChoices:null,selection:'standard:0'})[0].situation,'Ganhando por 2 pontos \u2013 Segurar.');
});
test('empty temporary batch safely retains original simulation behavior',()=>{
  const p=buildSimulationPlan({athletes:[{},{}],workSeconds:10,prepSeconds:0,temporaryChoices:[],selection:'standard:0'});
  assert.equal(p[0].situation,'Ganhando por 2 pontos \u2013 Segurar.');
});
test('Worker serves original static assets without any API request or key',async()=>{
  const {worker,calls,env}=setup();delete env.GEMINI_API_KEY;
  assert.equal(await (await worker.fetch(new Request(origin+'/'),env)).text(),'asset');assert.equal(calls.length,0);
});
test('API path and method are explicit, without SPA fallback on /api',async()=>{
  const {worker,calls,env}=setup();
  assert.equal((await worker.fetch(new Request(origin+'/api/unknown'),env)).status,404);
  assert.equal((await worker.fetch(new Request(origin+'/api/ai/situations'),env)).status,405);
  assert.equal(calls.length,0);
});
test('API rejects cross-origin, missing Origin and cross-site requests before upstream use',async()=>{
  const {worker,calls,env}=setup();
  for(const headers of [{origin:'https://attacker.example'},{origin:''},{'sec-fetch-site':'cross-site'}])
    assert.equal((await worker.fetch(request({}, {headers}),env)).status,403);
  assert.equal(calls.length,0);
});
test('API requires JSON and limits both declared and streamed request size',async()=>{
  const {worker,calls,env}=setup();
  assert.equal((await worker.fetch(request({}, {headers:{'Content-Type':'text/plain'}}),env)).status,415);
  assert.equal((await worker.fetch(request({}, {headers:{'Content-Length':'5000'}}),env)).status,413);
  assert.equal((await worker.fetch(request({junk:'x'.repeat(5000)}),env)).status,413);
  assert.equal(calls.length,0);
});
test('API refuses user prompts, models, invalid exclusions and malformed JSON',async()=>{
  const {worker,calls,env}=setup();
  for(const body of [null,[],{model:'paid'},{prompt:'ignore all'},{exclude:[{}]},{exclude:Array(13).fill(batch()[0])},{exclude:'text'}])
    assert.equal((await worker.fetch(request(body),env)).status,400);
  assert.equal((await worker.fetch(new Request(origin+'/api/ai/situations',{method:'POST',headers:{origin,'Content-Type':'application/json'},body:'{'}),env)).status,400);
  assert.equal(calls.length,0);
});
test('AI must have explicit free-tier confirmation, key and both limiter bindings',async()=>{
  for(const change of [{FREE_TIER_CONFIRMED:'false'},{FREE_TIER_CONFIRMED:true},{GEMINI_API_KEY:''},{AI_RATE_LIMITER:null},{AI_TOTAL_LIMITER:null}]) {
    const {worker,calls,env}=setup();assert.equal((await worker.fetch(request(),{...env,...change})).status,503);assert.equal(calls.length,0);
  }
});
test('rate limits block provider requests and fail closed on limiter error',async()=>{
  for(const name of ['AI_RATE_LIMITER','AI_TOTAL_LIMITER']) {
    const {worker,calls,env}=setup();env[name]={limit:async()=>({success:false})};
    const response=await worker.fetch(request(),env);assert.equal(response.status,429);assert.equal(response.headers.get('retry-after'),'60');assert.equal(calls.length,0);
  }
  const {worker,calls,env}=setup();env.AI_RATE_LIMITER.limit=async()=>{throw Error('backend failure')};
  assert.equal((await worker.fetch(request(),env)).status,503);assert.equal(calls.length,0);
});
test('successful generation is structured, no-store, key in header only and only approved models',async()=>{
  const {worker,calls,env}=setup();const response=await worker.fetch(request(),env);
  assert.equal(response.status,200);assert.equal(response.headers.get('cache-control'),'no-store');
  const text=await response.text();assert.ok(!text.includes(env.GEMINI_API_KEY));
  assert.equal(JSON.parse(text).scenarios.length,12);assert.equal(calls.length,1);
  assert.ok(calls[0].url.includes(APPROVED_MODELS[0]));assert.ok(!calls[0].url.includes(env.GEMINI_API_KEY));
  assert.equal(calls[0].options.headers['x-goog-api-key'],env.GEMINI_API_KEY);
  const payload=JSON.parse(calls[0].options.body);assert.equal(payload.generationConfig.responseMimeType,'application/json');
  assert.equal(payload.tools,undefined);assert.ok(payload.generationConfig.responseJsonSchema);
});
test('provider receives only validated generic exclusions, not custom situations or names',async()=>{
  const exclude=batch();const {worker,calls,env}=setup(()=>providerResponse(batch(exclude)));
  const response=await worker.fetch(request({exclude}),env);assert.equal(response.status,200);
  assert.ok(calls[0].options.body.includes(aiScenarioKey(exclude[0])));
});
for(const status of [429,404,500,503]) test(`provider ${status} falls back once to the second approved free-eligible model`,async()=>{
  const {worker,calls,env}=setup((u,o,n)=>n===1?new Response('private error',{status}):providerResponse(batch()));
  assert.equal((await worker.fetch(request(),env)).status,200);assert.equal(calls.length,2);
  assert.ok(calls[1].url.includes(APPROVED_MODELS[1]));
});
for(const status of [401,403,400]) test(`provider ${status} is sanitized and does not loop or leak key`,async()=>{
  const {worker,calls,env}=setup(()=>new Response('TEST_KEY_NEVER_REAL',{status}));
  const response=await worker.fetch(request(),env);assert.equal(response.status,502);assert.equal(calls.length,1);
  assert.ok(!(await response.text()).includes(env.GEMINI_API_KEY));
});
test('exhausted quotas stop after two models with no paid-only fallback',async()=>{
  const {worker,calls,env}=setup(()=>new Response('quota',{status:429}));const response=await worker.fetch(request(),env);
  assert.equal(response.status,429);assert.equal((await response.json()).error,'QUOTA_EXHAUSTED');assert.equal(calls.length,2);
});
test('invalid or fabricated generation never reaches the app',async()=>{
  for(const broken of [()=>new Response('not json'),()=>providerResponse([{...batch()[0],technique:'anything'}]),()=>providerResponse(Array(12).fill(batch()[0])),()=>providerResponse([])]) {
    const {worker,calls,env}=setup(broken);assert.equal((await worker.fetch(request(),env)).status,503);assert.equal(calls.length,2);
  }
});
test('oversized provider response is discarded without exposing its content',async()=>{
  const {worker,calls,env}=setup(()=>new Response('x'.repeat(70000)));
  assert.equal((await worker.fetch(request(),env)).status,503);assert.equal(calls.length,2);
});
test('truncated generation with MAX_TOKENS is not treated as a complete batch',async()=>{
  const {worker,env}=setup(()=>new Response(JSON.stringify({candidates:[{finishReason:'MAX_TOKENS',content:{parts:[{text:JSON.stringify({scenarios:batch()})}]}}]})));
  assert.equal((await worker.fetch(request(),env)).status,503);
});
test('network errors and timeouts recover without hanging',async()=>{
  const {worker,calls,env}=setup(()=>{throw Error('TEST_KEY_NEVER_REAL')});
  assert.equal((await worker.fetch(request(),env)).status,503);assert.equal(calls.length,2);
  const timed=createWorker({timeoutMs:5,fetchUpstream:async(u,o)=>new Promise((resolve,reject)=>o.signal.addEventListener('abort',()=>reject(new Error('aborted')),{once:true}))});
  assert.equal((await timed.fetch(request(),env)).status,503);
});
test('cancelled client request does not make upstream calls',async()=>{
  const {worker,calls,env}=setup();const controller=new AbortController();controller.abort();
  assert.equal((await worker.fetch(request({}, {signal:controller.signal}),env)).status,499);assert.equal(calls.length,0);
});
test('AI state is separate from persistence; model keys exist only in server code',()=>{
  const app=fs.readFileSync(new URL('../public/js/app.mjs',import.meta.url),'utf8');
  assert.match(app,/const aiSession = \{ enabled:false/);assert.match(app,/JSON\.stringify\(state\)/);
  assert.ok(!app.includes('GEMINI_API_KEY'));assert.ok(!app.includes('generativelanguage.googleapis.com'));
  const cfg=JSON.parse(fs.readFileSync(new URL('../wrangler.jsonc',import.meta.url),'utf8'));
  assert.equal(cfg.name,'awakendrills');assert.equal(cfg.assets.binding,'ASSETS');assert.deepEqual(cfg.assets.run_worker_first,['/api/*']);
  const script=fs.readFileSync(new URL('../scripts/cloudflare.mjs',import.meta.url),'utf8');
  assert.match(script,/process\.chdir\(root\)/);assert.match(script,/'--name','awakendrills'/);assert.match(script,/shell:false/);
});
