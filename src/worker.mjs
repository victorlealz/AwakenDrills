import {
  AI_BATCH_SIZE, AI_SCENARIO_SCHEMA, validAIScenario, validateAIBatch,
  simulationChoices, aiScenarioKey
} from '../public/js/engine.mjs';

// Standard generateContent only. No paid-only models, grounding, Batch API or auto-discovery.
// Free eligibility checked against Google pricing on 2026-12-16; project billing still matters.
export const APPROVED_MODELS = Object.freeze(['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite']);
const JSON_HEADERS = {
  'Content-Type':'application/json; charset=utf-8', 'Cache-Control':'no-store',
  'X-Content-Type-Options':'nosniff', 'Cross-Origin-Resource-Policy':'same-origin'
};
const json = (value, status = 200, extra = {}) => new Response(JSON.stringify(value), {status, headers:{...JSON_HEADERS,...extra}});
const fail = (code, status, extra) => json({error:code}, status, extra);

async function limitedText(body, maxBytes) {
  if (!body) return '';
  const reader = body.getReader();
  const chunks = []; let size = 0;
  try {
    while (true) {
      const {done, value} = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) { await reader.cancel(); throw new Error('TOO_LARGE'); }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  const bytes = new Uint8Array(size); let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return new TextDecoder().decode(bytes);
}

function generationRequest(exclude) {
  const prompt = [
    'Generate 24 different, concise, realistic sport Brazilian Jiu-Jitsu training situations.',
    'Use IBJJF score/advantage logic, but do NOT prescribe any technique, age, belt, gi, no-gi, duration, injury or rule exception.',
    'Only return the structured status, unit, margin and objective. No free-text instructions.',
    'Keep the format of the originals: scoreboard difference + objective. Do not repeat the originals or exclusions.',
    'Points are scoreboard differences, NOT the value awarded for a move. A difference of 1 can exist (for example 3 versus 2).',
    'A lead/trail in advantages presupposes equal points. A tie means equal points, advantages and penalties.',
    'No overtime, golden score, invented penalties, passivity, illegal moves or exaggerated score margins.',
    'Protect means actively maintain the lead while continuing to engage; never stall.',
    'With status leading use protect/extend/score/submit, never recover.',
    'With status trailing use recover/score/submit, never protect or extend.',
    'With status tied use unit points, margin 0 and objective score or submit.',
    'Otherwise margins: 1 through 10 for points, 1 or 2 for advantages.',
    'Prefer varied modest points differences and objectives; include both leading and trailing situations.',
    'Original situations: ' + JSON.stringify(simulationChoices().map(item => item.text)),
    'Excluded structured combinations: ' + JSON.stringify(exclude.map(aiScenarioKey)),
    'Vary each batch. Seed: ' + crypto.randomUUID()
  ].join('\n');
  return {
    systemInstruction:{parts:[{text:'You produce safe, generic sports-training scenario data. Follow the schema and constraints exactly.'}]},
    contents:[{role:'user',parts:[{text:prompt}]}],
    generationConfig:{temperature:0.9,maxOutputTokens:4096,responseMimeType:'application/json',responseJsonSchema:AI_SCENARIO_SCHEMA}
  };
}

export function createWorker({fetchUpstream = (...args) => fetch(...args), timeoutMs = 15000} = {}) {
  return {
    async fetch(request, env) {
      const url = new URL(request.url);
      if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
      if (url.pathname !== '/api/ai/situations') return fail('NOT_FOUND', 404);
      if (request.method !== 'POST') return fail('METHOD_NOT_ALLOWED', 405, {Allow:'POST'});
      if (request.headers.get('origin') !== url.origin || request.headers.get('sec-fetch-site') === 'cross-site') return fail('ORIGIN_REJECTED',403);
      if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type') || '')) return fail('JSON_REQUIRED',415);
      if (Number(request.headers.get('content-length')) > 4096) return fail('TOO_LARGE',413);
      let body;
      try { body = JSON.parse(await limitedText(request.body, 4096)); }
      catch (error) { return fail(error.message === 'TOO_LARGE' ? 'TOO_LARGE' : 'INVALID_REQUEST', error.message === 'TOO_LARGE' ? 413 : 400); }
      if (!body || typeof body !== 'object' || Array.isArray(body) || Object.keys(body).some(key => key !== 'exclude') ||
          (body.exclude !== undefined && (!Array.isArray(body.exclude) || body.exclude.length > AI_BATCH_SIZE || !body.exclude.every(validAIScenario)))) {
        return fail('INVALID_REQUEST',400);
      }
      if (env.FREE_TIER_CONFIRMED !== 'true') return fail('FREE_TIER_REQUIRED',503);
      if (typeof env.GEMINI_API_KEY !== 'string' || !env.GEMINI_API_KEY.trim()) return fail('NOT_CONFIGURED',503);
      // Fail closed when deployment bindings are missing; never silently remove abuse protection.
      if (!env.AI_RATE_LIMITER?.limit || !env.AI_TOTAL_LIMITER?.limit) return fail('NOT_CONFIGURED',503);
      try {
        const ip = request.headers.get('CF-Connecting-IP') || 'local';
        if (!(await env.AI_RATE_LIMITER.limit({key:ip})).success ||
            !(await env.AI_TOTAL_LIMITER.limit({key:'awakendrills-ai-batches'})).success) {
          return fail('RATE_LIMITED',429,{'Retry-After':'60'});
        }
      } catch { return fail('SERVICE_UNAVAILABLE',503); }
      const exclude = body.exclude || [];
      const payload = JSON.stringify(generationRequest(exclude));
      let quota = false;
      for (const model of APPROVED_MODELS) {
        if (request.signal.aborted) return fail('CANCELLED',499);
        const controller = new AbortController();
        const onAbort = () => controller.abort();
        request.signal.addEventListener('abort',onAbort,{once:true});
        const timeout = setTimeout(() => controller.abort(), timeoutMs);
        try {
          const response = await fetchUpstream(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
            method:'POST', headers:{'Content-Type':'application/json','x-goog-api-key':env.GEMINI_API_KEY.trim()},
            body:payload, signal:controller.signal
          });
          if (response.status === 401 || response.status === 403) { await response.body?.cancel(); return fail('INVALID_KEY',502); }
          if (!response.ok) {
            await response.body?.cancel();
            quota ||= response.status === 429;
            if (response.status === 429 || response.status === 404 || response.status >= 500) continue;
            return fail('PROVIDER_ERROR',502);
          }
          const data = JSON.parse(await limitedText(response.body, 65536));
          const candidate = data?.candidates?.[0];
          if (candidate?.finishReason && candidate.finishReason !== 'STOP') continue;
          const text = candidate?.content?.parts?.filter(part => !part.thought && typeof part.text === 'string').map(part => part.text).join('');
          const parsed = JSON.parse(text || 'null');
          const scenarios = validateAIBatch(parsed?.scenarios, exclude);
          if (scenarios.length === AI_BATCH_SIZE) return json({scenarios});
        } catch {
          // Never echo provider errors, headers, API keys or raw generated text to the browser.
        } finally {
          clearTimeout(timeout);
          request.signal.removeEventListener('abort',onAbort);
        }
      }
      return quota ? fail('QUOTA_EXHAUSTED',429,{'Retry-After':'60'}) : fail('GENERATION_FAILED',503);
    }
  };
}
export default createWorker();
