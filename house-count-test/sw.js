/* Electric Boyes House Count: cache only public app shell, never private API/image responses */
const CACHE='eb-house-count-shell-v1';
const SHELL=['./','./index.html'];
self.addEventListener('install',event=>{
 event.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',event=>{
 event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('eb-house-count-shell-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch',event=>{
 const req=event.request,url=new URL(req.url);
 if(req.method!=='GET'||url.origin!==self.location.origin||!url.pathname.includes('/house-count-test/'))return;
 if(req.mode==='navigate'||url.pathname.endsWith('/index.html')){
  event.respondWith(fetch(req).then(async res=>{
   if(res.ok){const c=await caches.open(CACHE);await c.put('./index.html',res.clone())}
   return res;
  }).catch(async()=> (await caches.match('./index.html'))||Response.error()));
 }
});
