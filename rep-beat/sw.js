// Offline-Betrieb: App-Dateien zuerst aus dem Netz, große Modelldateien zuerst aus dem Speicher
const V='rep-beat-5',CORE=['./','engine.js','audio.js','tracker.js','config.js','app.js','manifest.webmanifest','icon-192.png'];
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(V).then(c=>c.addAll(CORE)))});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('rep-beat-')&&n!=V).map(n=>caches.delete(n)))).then(()=>clients.claim())));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!='GET'||u.origin!=location.origin)return;
 e.respondWith(caches.open(V).then(async c=>{const hit=await c.match(e.request);if(hit&&u.pathname.includes('/pose/'))return hit;try{const r=await fetch(e.request);if(r.status==200)c.put(e.request,r.clone());return r}catch(x){if(hit)return hit;throw x}}))});
