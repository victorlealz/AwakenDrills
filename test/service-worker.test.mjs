import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source = fs.readFileSync(new URL('../public/sw.js',import.meta.url),'utf8');
const origin = 'https://awaken.test';
const version = JSON.parse(fs.readFileSync(new URL('../package.json',import.meta.url),'utf8')).version;
const shell = `<!doctype html><meta name="app-version" content="${version}"><main>Awaken</main>`;
function environment({network, clients = []} = {}) {
  const handlers = {}, stores = new Map(), events = [];
  const key = request => new URL(typeof request==='string'?request:request.url,origin).href;
  let fetcher = network || (async request => new Response(shell,{headers:{'Content-Type':'text/html'}}));
  const fetch = request => fetcher(request);
  const caches = { async open(name) {
    if(!stores.has(name)) stores.set(name,new Map()); const store=stores.get(name);
    return {match:async request=>store.get(key(request))?.clone(), put:async(request,response)=>{store.set(key(request),response.clone())}, addAll:async requests=>{for(const request of requests)store.set(key(request),await fetch(request))}};
  }, keys:async()=>[...stores.keys()],delete:async name=>stores.delete(name)};
  const self = { location:{origin}, registration:{scope:origin+'/'}, addEventListener:(name,fn)=>{handlers[name]=fn}, skipWaiting:async()=>{events.push('skipWaiting')}, clients:{claim:async()=>events.push('claim'),matchAll:async()=>clients} };
  const RelativeRequest = class extends Request { constructor(url,options){super(typeof url==='string'?new URL(url,origin):url,options)} };
  vm.runInNewContext(source,{self,caches,fetch,Request:RelativeRequest,Response,URL,AbortController,setTimeout,clearTimeout,Promise,Number});
  return {events, stores, caches, setNetwork(fn){fetcher=fn}, async dispatch(name, extra={}) {
    let promise; handlers[name]({ ...extra, waitUntil:p=>{promise=p},respondWith:p=>{promise=p}}); return promise;
  }};
}
const request=(path,options={})=>new Request(origin+path,options);
const navigate=path=>({url:origin+path,method:'GET',mode:'navigate',headers:new Headers()});

test('SW install caches versioned shell/assets but does not auto-skip waiting',async()=>{
  const e=environment(); await e.dispatch('install'); const c=await e.caches.open(`awaken-drills-v${version}`);
  assert.ok(await c.match('/index.html'));assert.ok(await c.match(`/js/app.mjs?v=${version}`));assert.ok(await c.match('/assets/icon-maskable-512.png'));
  assert.equal(await c.match('/assets/audio/boxing-bell.mp3'),undefined);assert.deepEqual(e.events,[]);
});
test('SW rejects mismatched release shell',async()=>{
  const e=environment({network:async()=>new Response('<html>wrong release</html>')}); await assert.rejects(e.dispatch('install'),/version mismatch/);
});
test('offline query navigation falls back to canonical cached HTML',async()=>{
  const e=environment();await e.dispatch('install');e.setNetwork(async()=>{throw Error('offline')});
  const response=await e.dispatch('fetch',{request:navigate('/?source=pwa')});assert.equal(await response.text(),shell);
});
test('navigation does not expose newer shell before SW activation',async()=>{
  const e=environment();await e.dispatch('install');e.setNetwork(async()=>new Response('<meta name="app-version" content="9.0.0">'));
  const response=await e.dispatch('fetch',{request:navigate('/')});assert.equal(await response.text(),shell);
});
test('local authorized MP3 caches as complete audio, supports HEAD and Safari byte ranges',async()=>{
  const bytes=Uint8Array.from([0,1,2,3,4,5,6,7]);
  const e=environment({network:async r=>String(r?.url||r).includes('/assets/audio/')?new Response(bytes,{headers:{'Content-Type':'audio/mpeg'}}):new Response(shell)});
  await e.dispatch('install');e.setNetwork(async()=>{throw Error('offline')});const url='/assets/audio/boxing-bell.mp3';
  const head=await e.dispatch('fetch',{request:request(url,{method:'HEAD'})});assert.equal(head.headers.get('content-type'),'audio/mpeg');
  const partial=await e.dispatch('fetch',{request:request(url,{headers:{Range:'bytes=2-5'}})});assert.equal(partial.status,206);assert.equal(partial.headers.get('Content-Range'),'bytes 2-5/8');assert.deepEqual([...new Uint8Array(await partial.arrayBuffer())],[2,3,4,5]);
  const suffix=await e.dispatch('fetch',{request:request(url,{headers:{Range:'bytes=-3'}})});assert.deepEqual([...new Uint8Array(await suffix.arrayBuffer())],[5,6,7]);
  const invalid=await e.dispatch('fetch',{request:request(url,{headers:{Range:'bytes=20-30'}})});assert.equal(invalid.status,416);
});
test('SW does not intercept or cache opaque third-party audio',async()=>{
  const e=environment();assert.equal(await e.dispatch('fetch',{request:new Request('https://www.myinstants.com/media/sounds/boxing-bell.mp3')}),undefined);
});
test('waiting SW refuses forced activation if another app tab is open',async()=>{
  const messages=[];const source={id:'a',url:origin+'/',postMessage:value=>messages.push(value.type)};const other={id:'b',url:origin+'/'};const e=environment({clients:[source,other]});
  await e.dispatch('message',{source,data:{type:'APPLY_UPDATE'}});assert.deepEqual(messages,['UPDATE_CLOSE_TABS']);assert.deepEqual(e.events,[]);
});
test('waiting SW can apply update only after explicit request by sole tab',async()=>{
  const source={id:'a',url:origin+'/',postMessage(){}};const e=environment({clients:[source]});await e.dispatch('message',{source,data:{type:'APPLY_UPDATE'}});assert.deepEqual(e.events,['skipWaiting']);
  await e.caches.open('awaken-drills-v5.5.0');await e.caches.open('other-app-cache');await e.caches.open(`awaken-drills-v${version}`);await e.dispatch('activate');assert.deepEqual(e.events,['skipWaiting','claim']);assert.ok(e.stores.has('other-app-cache'));assert.ok(!e.stores.has('awaken-drills-v5.5.0'));
});
