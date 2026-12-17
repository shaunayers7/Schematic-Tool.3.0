/* Pilot SW uses its own cache namespace and only handles requests inside its scope. */
const CACHE='eb-inventory-pilot-v18';
const CORE=['./index.html','./inventory-core.js','./inventory-pilot.js','./inventory-visual.js','./inventory-visual.css','./inventory-simple.css','./inventory-pilot.css','./html5-qrcode.min.js','./manifest.webmanifest','./icon.svg'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(CORE)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('eb-inventory-pilot-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  const url=new URL(e.request.url);
  if(e.request.method!=='GET'||url.origin!==location.origin||!url.pathname.startsWith(new URL(self.registration.scope).pathname))return;
  // Prefer fresh code while online. Fall back to last cached copy when offline.
  e.respondWith(fetch(e.request).then(res=>{
    if(res.ok){const copy=res.clone();e.waitUntil(caches.open(CACHE).then(c=>c.put(e.request,copy)));}
    return res;
  }).catch(async()=>{const hit=await caches.match(e.request);if(hit)return hit;throw Error('Offline and no cached asset');}));
});
