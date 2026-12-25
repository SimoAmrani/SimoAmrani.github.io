// Fresh copy when online, saved copy when not. Only this app's own files are cached.
const C='masrouf-v1',F=['./','manifest.webmanifest','icon-192.png','icon-512.png'];
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(C).then(c=>c.addAll(F)))});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('masrouf-')&&n!==C).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=='GET'||!u.href.startsWith(self.registration.scope))return;
  const key=e.request.mode==='navigate'?'./':e.request;
  const net=fetch(e.request).then(r=>{if(r.ok){const k=r.clone();e.waitUntil(caches.open(C).then(c=>c.put(key,k)))}return r});
  const slow=new Promise(r=>setTimeout(r,3000)).then(()=>caches.match(key)).then(r=>r||net);
  e.respondWith(Promise.race([net,slow]).catch(()=>caches.match(key)).then(r=>r||Response.error()));
});
