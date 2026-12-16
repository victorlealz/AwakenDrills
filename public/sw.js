const VERSION = '5.6.0';
const CACHE = 'awaken-drills-v5.6.0';
const CORE = [
  '/', '/index.html', `/css/app.css?v=${VERSION}`, `/js/engine.mjs?v=${VERSION}`, `/js/app.mjs?v=${VERSION}`,
  '/manifest.webmanifest', '/assets/icon-192.png', '/assets/icon-512.png', '/assets/icon-maskable-192.png', '/assets/icon-maskable-512.png',
  '/assets/apple-touch-icon.png', '/assets/logo.png', '/assets/logo-awaken.png', '/assets/favicon-32.png', '/assets/favicon.ico'
];
const LOCAL_AUDIO = [
  '/assets/audio/boxing-bell.mp3', '/assets/audio/im-gonna-smash-your-boy.mp3', '/assets/audio/faaah.mp3', '/assets/audio/dry-fart_3.mp3'
];
const audioResponse = response => response.ok && /^audio\//i.test(response.headers.get('content-type') || '');
const isAppVersion = async response => response.ok && (await response.clone().text()).includes(`<meta name="app-version" content="${VERSION}">`);

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // Use fresh bytes for this release; keep the old worker active until a safe update.
    await cache.addAll(CORE.map(url => new Request(url, { cache:'reload' })));
    const shell = await cache.match('/index.html');
    if (!shell || !await isAppVersion(shell)) throw new Error('App version mismatch');
    await Promise.allSettled(LOCAL_AUDIO.map(async url => {
      const response = await fetch(url, { cache:'reload' });
      if (audioResponse(response)) await cache.put(url, response);
    }));
  })());
});

self.addEventListener('message', event => {
  if (event.data?.type !== 'APPLY_UPDATE') return;
  event.waitUntil((async () => {
    try {
      const windows = await self.clients.matchAll({ type:'window', includeUncontrolled:true });
      const appWindows = windows.filter(client => client.url.startsWith(self.registration.scope));
      // An older or paused tab may be training. Do not force activation over it.
      if (!event.source || appWindows.some(client => client.id !== event.source.id)) {
        event.source?.postMessage({ type:'UPDATE_CLOSE_TABS' });
        return;
      }
      await self.skipWaiting();
    } catch { event.source?.postMessage({ type:'UPDATE_FAILED' }); }
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith('awaken-drills-v') && key !== CACHE).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

async function navigation(request, cache) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3000);
  try {
    const response = await fetch(request, { cache:'no-store', signal:controller.signal });
    // Never mix the new shell with JS from the previously activated release.
    if (await isAppVersion(response)) return response;
  } catch {} finally { clearTimeout(timer); }
  return (await cache.match('/index.html')) || Response.error();
}

async function rangeResponse(request, response) {
  const buffer = await response.arrayBuffer();
  const length = buffer.byteLength;
  const match = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get('range') || '');
  if (!match || (!match[1] && !match[2])) return new Response(null, { status:416, headers:{ 'Content-Range':`bytes */${length}` } });
  const start = match[1] ? Number(match[1]) : Math.max(0, length - Number(match[2]));
  const end = match[1] && match[2] ? Math.min(length - 1, Number(match[2])) : length - 1;
  if (start >= length || start > end || !Number.isSafeInteger(start) || !Number.isSafeInteger(end)) return new Response(null, { status:416, headers:{ 'Content-Range':`bytes */${length}` } });
  return new Response(buffer.slice(start, end + 1), { status:206, headers:{ 'Content-Type':response.headers.get('content-type') || 'audio/mpeg', 'Accept-Ranges':'bytes', 'Content-Range':`bytes ${start}-${end}/${length}`, 'Content-Length':String(end-start+1) } });
}

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (url.pathname.startsWith('/api/')) return; // AI responses are never cached.
  if (url.origin !== self.location.origin) return; // Never serve opaque MP3 responses as full-range audio.
  if (!['GET', 'HEAD'].includes(request.method)) return;
  if (request.method === 'HEAD' && !LOCAL_AUDIO.includes(url.pathname)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    if (request.mode === 'navigate') return navigation(request, cache);
    if (LOCAL_AUDIO.includes(url.pathname)) {
      const cached = await cache.match(url.pathname);
      if (cached) {
        if (request.method === 'HEAD') return new Response(null, { status:200, headers:cached.headers });
        if (request.headers.has('range')) return rangeResponse(request, cached);
        return cached;
      }
      try {
        const response = await fetch(request);
        if (request.method === 'GET' && response.status === 200 && audioResponse(response)) await cache.put(url.pathname, response.clone());
        return response;
      } catch { return Response.error(); }
    }
    const cached = await cache.match(request);
    if (cached) return cached;
    try { return await fetch(request); } catch { return Response.error(); }
  })());
});
