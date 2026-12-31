'use strict'
// Keep all inference in a dedicated worker. The input is 16 kHz mono signed PCM.
importScripts('./files.js','./runtime.js')
const rate=16000
let engine,recognizer,stream,loaded,offset,partStart,oldRaw,committed,lastUpdated,lastStamp
let completed=0,total=0,downloadCache
async function chunk(spec){
 const url=new URL(spec.name,self.location.href).href
 for(let i=0;i<3;i++){
  try{
   const cached= i===0 && await downloadCache?.match(url).catch(()=>null)
   const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),60000)
   let bytes
   try{
    const r=cached||await fetch(url,{signal:abort.signal,cache:i?'reload':'default',credentials:'omit'})
    if(!r.ok)throw Error('HTTP '+r.status)
    bytes=new Uint8Array(await r.arrayBuffer())
   }finally{clearTimeout(timer)}
   if(bytes.length!==spec.len||Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('')!==spec.hash){
    await downloadCache?.delete(url).catch(()=>{})
    throw Error('Incomplete model')
   }
   if(!cached&&downloadCache)await downloadCache.put(url,new Response(bytes)).catch(()=>{})
   completed+=bytes.length
   postMessage({progress:Math.floor(97*completed/total)})
   return bytes
  }catch(e){if(i===2)throw e;await new Promise(r=>setTimeout(r,600*(i+1)))}
 }
}
async function joinParts(parts){
 const out=new Uint8Array(parts.reduce((a,b)=>a+b.len,0))
 let pos=0
 for(let i=0;i<parts.length;i+=3){
  const data=await Promise.all(parts.slice(i,i+3).map(chunk))
  for(const segment of data){out.set(segment,pos);pos+=segment.length}
 }
 return out
}
async function init(lang,terms=[]){
 if(loaded===lang&&recognizer)return
 // The site service worker owns the single verified model cache.
 completed=0
 // The en asset is bilingual. Keep the meeting language separate from the acoustic model.
 const draft=lang==='draft'
 const small=draft||lang==='lite'
 const parts=small?files.zh:files.en
 total=[...files.wasm,...Object.values(parts).flat()].reduce((n,x)=>n+x.len,0)
 const runtime=joinParts(files.wasm).then(wasmBinary=>Module({wasmBinary}))
 const weights=Object.entries(parts)
 const [wasm,models]=await Promise.all([runtime,(async()=>{const result=[];for(const [f,p] of weights)result.push([f,await joinParts(p)]);return result})()])
 engine=wasm
 postMessage({progress:98})
 // Preserve token IDs. CJK hotwords need a single character per symbol.
 let hints=''
 if(lang==='zh'&&terms.length){
  const entry=models.find(([name])=>name==='tokens.txt')
  if(entry){
   const tokens=new TextDecoder().decode(entry[1])
   const plain=tokens.replace(/^▁([一-龥])(?= [0-9]+$)/gm,'$1')
   const chars=new Set(Array.from(plain.matchAll(/^([一-龥]) [0-9]+$/gm),m=>m[1]))
   hints=terms.filter(w=>/^[一-龥]{2,12}$/.test(w)&&Array.from(w).every(c=>chars.has(c))).join('\n')
   if(hints)entry[1]=new TextEncoder().encode(plain)
  }
 }
 for(const [f,b] of models)engine.FS.writeFile('/'+f,b,{canOwn:true})
 const model=small?{zipformer2Ctc:{model:'./model.int8.onnx'}}:{transducer:{encoder:'./encoder.int8.onnx',decoder:'./decoder.onnx',joiner:'./joiner.int8.onnx'}}
 recognizer=createOnlineRecognizer(engine,{
  featConfig:{sampleRate:rate,featureDim:80},
  modelConfig:{...model,tokens:'./tokens.txt',provider:'cpu',numThreads:1,debug:0,modelType:'',modelingUnit:'cjkchar',bpeVocab:''},
  // Keep six Mandarin hypotheses for homophones and four for English. Preview CTC remains greedy.
  hotwordsBuf:hints,hotwordsBufSize:new TextEncoder().encode(hints).length,hotwordsScore:1.3,
  blankPenalty:lang==='zh'?0.6:lang==='en'?0.9:0,
  decodingMethod:small?'greedy_search':'modified_beam_search',maxActivePaths:lang==='zh'?6:4,enableEndpoint:1,rule1MinTrailingSilence:3.0,rule2MinTrailingSilence:1.8,rule3MinUtteranceLength:180
 })
 for(const [f] of models)engine.FS.unlink('/'+f)
 loaded=lang
 // Run an isolated silent warm-up so first speech does not pay the initial kernel cost.
 if(lang==='en'){
  const warm=recognizer.createStream()
  try{
   warm.acceptWaveform(rate,new Float32Array(7680))
   while(recognizer.isReady(warm))recognizer.decode(warm)
  }finally{warm.free()}
 }
}
// The CTC preview has a 640 ms encoder stride. Compute its left context
// while speech is still arriving. Only this disposable stream sees right padding.
let opening53=null
function endProbe53(){
 if(opening53)opening53.scratch.free()
 opening53=null
}
function probe53(pcm){
 const probe=opening53
 if(!probe)return ''
 const {scratch}=probe
 const n=Math.min(pcm.length,12800-probe.sent)
 scratch.acceptWaveform(rate,Float32Array.from(pcm.subarray(0,n),x=>x/32768))
 probe.sent+=n
 const ready=probe.sent===12800
 if(ready)scratch.acceptWaveform(rate,new Float32Array(6400))
 while(recognizer.isReady(scratch))recognizer.decode(scratch)
 if(!ready)return ''
 try{return clean(recognizer.getResult(scratch).text)}
 finally{endProbe53()}
}
function start(at){
 endProbe53()
 if(loaded==='draft'){
  opening53={scratch:recognizer.createStream(),sent:0}
  opening53.scratch.acceptWaveform(rate,new Float32Array(5120))
 }
 if(stream)stream.free()
 stream=recognizer.createStream()
 // Preview only: give the CTC encoder left context without changing saved positions.
 if(loaded==='draft')stream.acceptWaveform(rate,new Float32Array(5120))
 // Left context affects only the recognizer. Keep original sample coordinates.
 if(at===0&&(loaded==='zh'||loaded==='en'))stream.acceptWaveform(rate,new Float32Array(loaded==='en'?3840:640))
 partStart=lastUpdated=offset=at
 oldRaw=committed=''
 lastStamp=-1
}
function clean(s){
 return s.replace(/(?:<?unk>|<blk>|<sos\/eos>)/gi,'').replace(/[\uFFFD]/g,'').replace(/([\u3400-\u9fff])\s+(?=[\u3400-\u9fff])/g,'$1').replace(/([，。！？])\s*/g,'$1').trim()
}
function processAudio({at,pcm,flush,reset}){
 if(reset||!stream||offset!==at)start(at)
 const rows=[]
 let through=partStart
 // A beam can revise a word near a boundary. Avoid splicing through a changed prefix.
 const tail=()=>oldRaw.slice(committed.length).trim().replace(/^[，。！？、；]+/,'')
 function commit(end){
  end=Math.max(partStart,Math.min(offset,end))
  const text=tail().replace(/，(?=改成|改为)/g,'')
  if(text)rows.push({at:partStart,text,lang:loaded==='lite'?'zh':loaded})
  committed=oldRaw
  partStart=through=end
 }
 const decode=()=>{
  while(recognizer.isReady(stream)){
   recognizer.decode(stream)
   const d=recognizer.getResult(stream)
   const raw=clean(d.text)
   const stamps=d.timestamps||[]
   const end=stamps.at(-1)??-1
   const next=stamps.find(x=>x>lastStamp+.001)
   const changed=raw!==oldRaw
   const duration=(offset-partStart)/rate
   // Segment text without resetting the acoustic model between adjacent phrases.
   const english=loaded==='en'
   const added=raw.slice(oldRaw.length)
   const boundary=english?/^\s/.test(added):!/^[，。！？、；]/.test(added)
   const clause=english&&tail().split(/\s+/).length>=4&&!/\b(a|an|the|and|or|but|of|to|from|on|by|for|not|will|with|in|at|is|are)$/i.test(tail())
   // Prefer sentence boundaries over elapsed time to avoid splitting a word.
   const sentence=!english&&/[。！？]$/.test(tail())
   if(boundary&&changed&&tail()&&oldRaw&&raw.startsWith(oldRaw)&&lastStamp>=0&&next!==undefined&&
      (sentence||(clause&&next-lastStamp>=.64)||next-lastStamp>=1.05||(duration>11&&next-lastStamp>.54)||(duration>19&&(english||/[，；]$/.test(tail()))))){
    commit(sentence?lastUpdated:Math.min(lastUpdated,offset-Math.round(rate*.55)))
   }
   if(changed){
    if(committed&&!raw.startsWith(committed)){
     const anchor=committed.slice(-6)
     const index=raw.lastIndexOf(anchor,committed.length+3)
     if(index>=0)committed=raw.slice(0,index+anchor.length)
    }
    oldRaw=raw;lastUpdated=offset
   }
   lastStamp=end
   if(tail()&&((!changed&&offset-lastUpdated>=rate*1.18)||
       (english&&/[.!?。？！]$/.test(tail())&&!/(?:\d|\b(?:mr|dr|ms|mrs|prof|[a-z]))\.$/i.test(tail())&&tail().length>3)))commit(offset)
   if(recognizer.isEndpoint(stream)){
    commit(offset)
    recognizer.reset(stream)
    lastStamp=-1;committed=oldRaw=''
   }
  }
 }
 for(let i=0;i<pcm.length;i+=2560){
  const x=pcm.subarray(i,i+2560)
  offset+=x.length
  stream.acceptWaveform(rate,Float32Array.from(x,v=>v/32768));decode()
 }
 if(flush){
  stream.acceptWaveform(rate,new Float32Array(20800));stream.inputFinished();decode()
  commit(offset);stream.free();stream=null
 }
 if((flush||tail())&&opening53)endProbe53()
 const preview=tail()||(opening53?probe53(pcm):'')
 return {rows,through,preview,previewAt:partStart,position:offset}
}
let serial=Promise.resolve()
self.onmessage=({data})=>{
 serial=serial.then(async()=>{
  try{
   if(data.type==='init'){await init(data.lang,data.terms);postMessage({id:data.id,ready:true})}
   else postMessage({id:data.id,result:processAudio(data)})
  }catch(e){postMessage({id:data.id,error:data.type==='init'?'无法加载语音模型，请检查网络或浏览器可用内存。':'转写中断，录音仍保存在本机，可暂停后补转写。'})}
 })
}


