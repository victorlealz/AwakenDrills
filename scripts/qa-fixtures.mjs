// Test-only fixture data. Never used to impersonate live AI in the application.
import {validateAIBatch} from '../public/js/engine.mjs';
export const scenarioPool = [];
for (const status of ['leading','trailing','tied']) for (const unit of ['points','advantages'])
  for (let margin=0;margin<=10;margin++) for (const objective of ['score','extend','protect','recover','submit'])
    scenarioPool.push({status,unit,margin,objective});
export const batch = (exclude = []) => {
  const result=[];
  for (const item of scenarioPool) {
    result.push(...validateAIBatch([item],[...exclude,...result],1));
    if(result.length===12) break;
  }
  return result;
};
export const providerResponse = scenarios => new Response(JSON.stringify({candidates:[{
  finishReason:'STOP',content:{parts:[{text:JSON.stringify({scenarios})}]}
}]}),{headers:{'Content-Type':'application/json'}});
