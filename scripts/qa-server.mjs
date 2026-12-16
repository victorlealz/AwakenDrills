// LOCAL TEST SERVER ONLY. Serves the actual app and Worker with a simulated Gemini.
// Does not read credentials, contact Google or publish anything.
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createWorker} from '../src/worker.mjs';
import {batch,providerResponse} from './qa-fixtures.mjs';
import {aiScenarioKey} from '../public/js/engine.mjs';
const root=fileURLToPath(new URL('../public/',import.meta.url));
const worker=createWorker({fetchUpstream:async(url,options)=>{
  const prompt=JSON.parse(options.body).contents[0].parts[0].text;
  const keys=JSON.parse(prompt.split('Excluded structured combinations: ')[1].split('\n')[0]);
  const previous=batch().filter(item=>keys.includes(aiScenarioKey(item)));
  return providerResponse(batch(previous));
}});
const mime={'.html':'text/html','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.ico':'image/x-icon'};
const env={FREE_TIER_CONFIRMED:'true',GEMINI_API_KEY:'LOCAL_MOCK_KEY',
  AI_RATE_LIMITER:{limit:async()=>({success:true})},AI_TOTAL_LIMITER:{limit:async()=>({success:true})},
  ASSETS:{fetch:async req=>{
    const url=new URL(req.url);const file=path.resolve(root,'.'+decodeURIComponent(url.pathname==='/'?'/index.html':url.pathname));
    if(!file.startsWith(root)) return new Response('Forbidden',{status:403});
    try {return new Response(await fs.readFile(file),{headers:{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-cache'}})}
    catch {return new Response('Not found',{status:404})}
  }}};
const server=http.createServer(async(req,res)=>{
  try {
    const chunks=[];for await(const chunk of req) chunks.push(chunk);
    const request=new Request('http://'+req.headers.host+req.url,{method:req.method,headers:req.headers,...(req.method==='GET'||req.method==='HEAD'?{}:{body:Buffer.concat(chunks)})});
    const response=await worker.fetch(request,env);res.writeHead(response.status,Object.fromEntries(response.headers));res.end(Buffer.from(await response.arrayBuffer()));
  } catch {res.writeHead(500);res.end('Test server error')}
});
server.listen(Number(process.env.QA_PORT||8765),'127.0.0.1',()=>console.log('QA_SERVER_READY'));
process.on('SIGTERM',()=>server.close(()=>process.exit()));
