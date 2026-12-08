const CACHE='nutricost-shell-20261209-calorie';
const ASSETS=['./','./index.html','./features-20261102.css?v=20261103-1','./features-20261102.js?v=20261208-catalog-filter-fix','./manifest.webmanifest?v=calorie-20261209','./nutricost-calorie-180.png','./nutricost-calorie-192.png','./nutricost-calorie-512.png'];
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(ASSETS)).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('nutricost-shell-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{
 const req=event.request,url=new URL(req.url);
 if(req.method!=='GET'||url.origin!==self.location.origin||!url.href.startsWith(self.registration.scope))return;
 if(req.mode==='navigate'){
 if(!['','index.html'].includes(url.pathname.slice(new URL(self.registration.scope).pathname.length)))return;
 event.respondWith(caches.open(CACHE).then(async cache=>{
 const cached=await cache.match('./index.html');
 const fresh=fetch(req,{cache:'no-cache'}).then(async res=>{if(res.ok)await cache.put('./index.html',res.clone());return res});
 return fresh.catch(()=>cached||Response.error());
 }));return;
 }
 if(!ASSETS.some(p=>new URL(p,self.registration.scope).href===url.href))return;
 event.respondWith(fetch(req).then(async res=>{if(res.ok){const cache=await caches.open(CACHE);await cache.put(req,res.clone())}return res}).catch(()=>caches.match(req)));
});