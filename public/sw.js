const CACHE='pp-dev';
const SHELL=['./','./index.html','./style.css','./app.js','./core.js','./manifest.webmanifest','./icon-192.png','./icon-512.png','./icon-maskable.png'];
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(SHELL))));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('pp-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('message',event=>{if(event.data==='ACTIVATE')self.skipWaiting();});
self.addEventListener('fetch',event=>{
 const url=new URL(event.request.url);
 if(event.request.method!=='GET'||url.origin!==self.location.origin)return;
 if(url.pathname.endsWith('/clinics.json')){
  event.respondWith((async()=>{try{const response=await fetch(event.request);if(!response.ok)throw Error('HTTP '+response.status);return response;}catch{const cache=await caches.open('przychodnie-data');const saved=await cache.match(event.request);return saved||Response.error();}})());return;
 }
 event.respondWith(caches.match(event.request).then(saved=>saved||fetch(event.request)));
});
