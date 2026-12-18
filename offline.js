// Only handle this site's own public static files. Personal content stays in IndexedDB.
const base=new URL(self.registration.scope)
const bucket='skylark-meeting-shell-v3'
const allow=['','index.html','logo.png','icon.svg','engine.js','voice3/worker.js','voice3/files.js','voice3/runtime.js','lib/transformers.min.js','lib/ort-wasm-simd.wasm','lib/ort-wasm.wasm']
self.addEventListener('install',event=>event.waitUntil((async()=>{
 try{
  const cache=await caches.open(bucket)
  await Promise.allSettled(allow.slice(0,8).map(path=>cache.add(new Request(new URL(path,base),{cache:'reload'}))))
 }catch{}
 await self.skipWaiting()
})()))
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()))
self.addEventListener('fetch',event=>{
 const req=event.request, url=new URL(req.url)
 if(req.method!=='GET'||url.origin!==base.origin||!url.pathname.startsWith(base.pathname))return
 const path=url.pathname.slice(base.pathname.length)
 if(!allow.includes(path))return
 const key=new URL(path,base).href
 const doc=path===''||path==='index.html'
 event.respondWith((async()=>{
  const cache=await caches.open(bucket).catch(()=>null)
  if(!cache)return fetch(req)
  const old=await cache.match(key)
  if(old&&!doc&&path.startsWith('lib/'))return old
  const fetchPage=async()=>{
   try{
    const r=await fetch(req)
    if(!r.ok||r.redirected)return old||r
    try{await cache.put(key,r.clone())}catch{}
    return r
   }catch(e){if(old)return old;throw e}
  }
  if(!old)return fetchPage()
  return Promise.race([fetchPage(),new Promise(resolve=>setTimeout(()=>resolve(old),3000))])
 })())
})

