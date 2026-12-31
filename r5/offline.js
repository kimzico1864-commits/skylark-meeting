const pageHash='425993fbb171f1dc13d1903d4f260ea0ee8dfbd3eca4bd5d717f3566fb27446a'
const previous52='skylark-r5-none',shared52=[]
async function unpack52(res){
 if(!res||res.headers.get('x-skylark-pack')!=='gzip')return res
 const headers=new Headers(res.headers)
 headers.delete('x-skylark-pack')
 headers.delete('content-length')
 return new Response(res.body.pipeThrough(new DecompressionStream('gzip')),{headers})
}
async function pack52(path,response){
 if(!/\.wasm$|\/runtime-\d+\.bin$|\/tokenizer\.json$/.test(path)||typeof CompressionStream==='undefined'||typeof DecompressionStream==='undefined')return response
 const headers=new Headers(response.headers)
 headers.set('x-skylark-pack','gzip')
 headers.delete('content-length')
 return new Response(response.body.pipeThrough(new CompressionStream('gzip')),{headers})
}
// Only assets with identical content hashes are shared with the previously installed build.
async function match52(cache,path){
 const hit=await cache.match(path)
 if(hit)return unpack52(hit)
 if(!shared52.includes(path))return
 return unpack52(await caches.match(path,{cacheName:previous52}))
}


const rootR5=new URL('./',location.href).pathname
const assets49=Object.fromEntries(Object.entries({"/engine.js":[2106,"deda59e68da6b89372eaef67e49393803ab52ca5fcb642250533e240a9bdab82"],"/lib/embed53.js":[5557,"b7a81ee2460fa0646e9c637c613771a776f44d6af776762e8b81ac4632fcf860"],"/lib/ort-wasm-simd.wasm":[10014674,"9bd07bababc65f53d061f457233eeae501be7ceb8a2adb9eef52d87fe776d865"],"/lib/ort-wasm.wasm":[9223228,"bbdcb6b3c7d294577d806077630460be4e13ca35a345acb5e81188e9649fa74a"],"/lib/ort53.js":[559484,"bf72399ee0e749222bc7c0dd1cf3da41b66fc7ef89f437127944199d605ecffe"],"/lib/overlap53.onnx":[5992887,"fe6a48ceb26a31e77fa6680f7153814ba57771b2835fe1b919e04443892c8deb"],"/lib/speaker53.onnx":[28281164,"aa3cfc16963a10586a9393f5035d6d6b57e98d358b347f80c2a30bf4f00ceba2"],"/lib/timeline53.js":[2570,"f1a06844f0fb928274567115a5f008f14bde2961f98110f585e746782ddefab6"],"/lib/transformers.min.js":[897938,"bcf7cf304e51f470ed59409622b9d6ffbad80dfcf5baf6a40c919e4b9c4ff812"],"/models/Xenova/opus-mt-en-zh/config.json":[1503,"4727d1229a04f95bf6f39abf949d8080615433d99d6ebd85f81c09edd247d5fa"],"/models/Xenova/opus-mt-en-zh/generation_config.json":[293,"b743baabb7da4c1a2f19fe558bd6b4c0c7c3b0762fcb5ca7a48fe5a2c2219803"],"/models/Xenova/opus-mt-en-zh/onnx/decoder_model_merged_quantized.onnx":[60212804,"023be4f841f4c47cd65fffcbaa81c0d99d7f7e0138f7ba0e03fa220a4e688aff"],"/models/Xenova/opus-mt-en-zh/onnx/encoder_model_quantized.onnx":[52899742,"d3b7912bf6a9bd27e4c074c2df91d4ff3d5b4bc5f7f6c8d7cc9c805c98fbafee"],"/models/Xenova/opus-mt-en-zh/tokenizer.json":[6380952,"d0c7da27056e8f42adce9e76d8e792e5daa64e15f5acd2e7aabf0121877dd4c1"],"/models/Xenova/opus-mt-en-zh/tokenizer_config.json":[282,"a914596e6bff113a8428d4793b586da87cd0b95697a0e72aba90cc1d95858481"],"/models/Xenova/whisper-tiny/config.json":[2248,"2b2e4e519084e0ea028b19b153f95202735a971870d6844aa26e559edd292e94"],"/models/Xenova/whisper-tiny/generation_config.json":[3716,"68ac791fcb4999461a313472125042934656240ba1cba7d1c2627fcbb19ac24c"],"/models/Xenova/whisper-tiny/onnx/decoder_model_merged_quantized.onnx":[30727765,"6c0c125986b007d2e3734bec84c18bda0152071b90b87fadac6d7764499927a0"],"/models/Xenova/whisper-tiny/onnx/encoder_model_quantized.onnx":[10124910,"fd9d995b9dcb0520f0dbf6cf68651af639fc385f594d9d876e69ca2802dc438e"],"/models/Xenova/whisper-tiny/preprocessor_config.json":[339,"a6a76d28c93edb273669eb9e0b0636a2bddbb1272c3261e47b7ca6dfdbac1b8d"],"/models/Xenova/whisper-tiny/tokenizer.json":[2480466,"27fc476bfe7f17299480be2273fc0608e4d5a99aba2ab5dec5374b4482d1a566"],"/models/Xenova/whisper-tiny/tokenizer_config.json":[282683,"2a4c4281cf9f51ac6ccc406fdc711a087afe6530f671fa7b80953edc498275ce"],"/voice3/characters-0.bin":[13366,"6fed8c6c248516f38e7faa19404b57413e8ce259f1cbc1fa4aebc86eac32fdfd"],"/voice3/chinese-0.bin":[8388608,"06e8cf8eca24ea4abf2db0ebaa59dcdc48d608013913350675e03a75e2bfed2f"],"/voice3/chinese-1.bin":[8388608,"3dab1806d2c15d88dca6eb07440a8b76b378706a8046202a25721691df9b3e51"],"/voice3/chinese-2.bin":[8388608,"5946da99b871b6ee8f4fc34c09797606f0778698b3e46d51ffd45ceafb068153"],"/voice3/chinese-3.bin":[1176516,"cc6648c81458d4db96e5b0c8cecfaff9f795090b6b5ae61580d85367d6725619"],"/voice3/files.js":[3681,"fac819b204654ead326309adf7c3b49518d59a442af50f1c6f3c111e05ca056d"],"/voice3/multi-decoder-0.bin":[8388608,"2a61f8e2ef67145255a72bc8af5f3ffe7b85e6af2b1e6a7302b8499363bc0836"],"/voice3/multi-decoder-1.bin":[2920476,"f7c4a9544354efc2374494db856dc688adec6e8d6f9de908246c9e514a743a0b"],"/voice3/multi-encoder-0.bin":[8388608,"785cc6bd159e6a8a92ee37e9b28d920d66aaafd0b18d88a10a944cd1c12cd7f6"],"/voice3/multi-encoder-1.bin":[8388608,"94170b9b1cba32a3d5a883a8211d3f10ea77c4a156a4d3f205179cb1c499be22"],"/voice3/multi-encoder-10.bin":[8388608,"b8069b92dcb1669d9788f344984dd3c94410005179749a44f831ea98f050f2f8"],"/voice3/multi-encoder-11.bin":[8388608,"c1d6d32d5e2e4a8365ef5eb30ad41f8b290d671bba5010b4a04ba001ba6cd5d3"],"/voice3/multi-encoder-12.bin":[8388608,"2ccf76b11baa3b011c6c533cca18af30d51f4f772c33b573a5251522b57cfffb"],"/voice3/multi-encoder-13.bin":[8388608,"ede312c6ba826bce7cc2ee41391983c89002ea7707775d46d707fafa4f02a126"],"/voice3/multi-encoder-14.bin":[8388608,"4f4f3fbd5af101ed8ffb393e1f5bf6d58b6182f386fd5dc2c37260843ee68e52"],"/voice3/multi-encoder-15.bin":[8388608,"758e50a4b35d99e7a24a1644d4b0d126ccdff0f40ef88bef239590a27dcebe91"],"/voice3/multi-encoder-16.bin":[8388608,"bc03781ac31134c5b81361302cce346a7ae0964ef95392231bae14585b362aaa"],"/voice3/multi-encoder-17.bin":[8388608,"ffeef6b0ca977e05790214adf9573be70b8c5de4ba46dd7b0b9fdebae447bd88"],"/voice3/multi-encoder-18.bin":[4283697,"8890e67ba3a0c16443f25bbb123639a75a792817c9c6a0e40a252465a079b1c4"],"/voice3/multi-encoder-2.bin":[8388608,"675cbaf08bec198e3b5bd9fe2767929fc714acd1da9575af9fb2727a6681896b"],"/voice3/multi-encoder-3.bin":[8388608,"b067648b332fbc5cea2157d04e57ecaa348f4b63eb667bb2a32011f87af2928c"],"/voice3/multi-encoder-4.bin":[8388608,"262e6ef6ae893790decf9764a36dda4aa0136dd348a67452a49b2e90d9d61871"],"/voice3/multi-encoder-5.bin":[8388608,"2c111ddcefc88061305728ade10bb0265fd430df6fc1853ae44efbc2bcd6d126"],"/voice3/multi-encoder-6.bin":[8388608,"3170880652d3ce5b4e54a47472a645b259e3a38ce556abd14841e8bddf28277f"],"/voice3/multi-encoder-7.bin":[8388608,"7c04f8bfc2cb4c29dfe59e283b7678ae2f1456e053e6d4ba2e6b950354a29064"],"/voice3/multi-encoder-8.bin":[8388608,"0defd138d52ad37ba067955a6d09f37ee4f404ba23309ac09dd61dfdbba9d27d"],"/voice3/multi-encoder-9.bin":[8388608,"746ddb041b0445173c53ff6d71d5abc8e1c0366b3dcb7cdc0beb646c47562d57"],"/voice3/multi-joiner-0.bin":[2581422,"aedb7fa697b2ab43f20499826fff7c997eea7d67db77be97769aeeeb726e63b3"],"/voice3/multi-tokens-0.bin":[58806,"b818a60878b9aae978cbb8ad594acbd403d76d1af2e31ef4197c84e2dbdba27c"],"/voice3/runtime-0.bin":[8388608,"250d747af9ddbd14f0e05bd3991a7b28c2b98fa705f85febe76f6eb0a459d353"],"/voice3/runtime-1.bin":[8165052,"c2b4b6279e97ac16853ab191f169faa0d31d1eac99c92b9ba840c136efdc33f9"],"/voice3/runtime.js":[161325,"9fd5000e8d91dfc79a81d27cf0a1332c9d19271dc8dbef7e6398b30c728f4722"],"/voice3/worker.js":[9246,"3e8870d35279f8254a297e75656850e89a2bc21afcb2d2bb961234a820b2fc7e"]}).map(([p,v])=>[rootR5+p.slice(1),v])),cache49='skylark-r5-320bbba49cb5827f'
// The builder supplies an exact digest of the encrypted page and the original
// model manifest. Paths are relative to this worker's scope, never the old site.
const scope = self.registration.scope
const prefix = new URL(scope).pathname
const shell = 'skylark-r5-shell-' + pageHash.slice(0, 20)
const decor = ['logo.webp', 'whale51.webp', 'inflate.js', 'icon.svg']
async function matches(bytes, hash) {
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(digest), n => n.toString(16).padStart(2, '0')).join('') === hash
}
async function loadPage() {
  for (const warm of [true, false]) {
    const controller = new AbortController()
    // A stalled navigation can hold the ordinary HTTP cache entry open.
    // Reuse a complete response only, then try the revision URL independently.
    const timer = setTimeout(() => controller.abort(), warm ? 1800 : 18000)
    try {
      const r = await fetch(warm ? scope : scope + '?build=' + pageHash.slice(0, 20),
        {mode:'same-origin',cache: warm ? 'only-if-cached' : 'reload', redirect:'error',signal:controller.signal})
      if (r.status === 200 && await matches(await r.clone().arrayBuffer(), pageHash)) return r
    } catch {} finally { clearTimeout(timer) }
  }
  throw new Error('无法校验本版入口，保留旧缓存')
}
self.addEventListener('install', e => e.waitUntil((async () => {
  const page = await loadPage()
  const c = await caches.open(shell)
  await c.put(scope, page)
  // No skipWaiting. An ongoing meeting stays on its original version.
})()))
self.addEventListener('activate', e => e.waitUntil((async () => {
  await self.clients.claim()
  for (const key of await caches.keys()) {
    if (key.startsWith('skylark-r5-shell-') && key !== shell) await caches.delete(key)
  }
})()))
self.addEventListener('message', e => {
  if (e.data !== 'cacheImagesR5') return
  e.waitUntil((async () => {
    const cache = await caches.open(shell)
    await Promise.allSettled(decor.map(async name => {
      const url = scope + name
      if (await cache.match(url)) return
      const res = await fetch(url, {cache:'force-cache', redirect:'error'})
      if (res.status === 200) await cache.put(url, res)
    }))
  })())
})
async function model(req, path) {
  const c = await caches.open(cache49).catch(() => null)
  if (c && req.cache !== 'reload') {
    const saved = await match52(c, path).catch(() => null)
    if (saved) return saved
  }
  const result = await fetch(req)
  if (result.status !== 200) return result
  const [size, hash] = assets49[path]
  const bytes = await result.clone().arrayBuffer()
  if (bytes.byteLength !== size || !(await matches(bytes, hash))) {
    return new Response('资源校验失败，请联网重试', {status:503})
  }
  if (c) await c.put(path, await pack52(path, result.clone())).catch(() => {})
  return result
}
self.addEventListener('fetch', e => {
  const req = e.request, u = new URL(req.url)
  if (req.method !== 'GET' || u.origin !== location.origin || !u.pathname.startsWith(prefix)) return
  const name = u.pathname.slice(prefix.length)
  if (name === '' || name === 'index.html') {
    e.respondWith((async () => {
      const cached = await caches.match(scope, {cacheName:shell}).catch(() => null)
      if (cached) return cached
      const page = await loadPage()
      await (await caches.open(shell)).put(scope, page.clone()).catch(() => {})
      return page
    })())
  } else if (assets49[u.pathname]) {
    if (req.headers.get('X-Skylark-Prepare') === '52') return
    e.respondWith(model(req, u.pathname))
  } else if (decor.includes(name) || name.startsWith('media46/')) {
    e.respondWith((async () => {
      const c = await caches.open(shell).catch(() => null)
      const hit = await c?.match(u.pathname)
      if (hit) return hit
      const res = await fetch(req)
      if (res.status === 200 && !res.redirected && c) await c.put(u.pathname, res.clone()).catch(() => {})
      return res
    })())
  }
})
