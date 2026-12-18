import {env,pipeline} from './lib/transformers.min.js'
env.allowRemoteModels=false
env.localModelPath=new URL('./models/',self.location.href).pathname
env.useBrowserCache=true
env.backends.onnx.wasm.numThreads=1
env.backends.onnx.wasm.proxy=false
env.backends.onnx.wasm.wasmPaths=new URL('./lib/',self.location.href).href
const remoteFetch=self.fetch.bind(self)
self.fetch=async (input,options)=>{
 const url=new URL(input.url||input,self.location.href)
 if(url.origin!==self.location.origin)throw Error('External download disabled')
 for(let i=0;;i++){
  try{const r=await remoteFetch(input,options);if(r.status<500||i>=2)return r}
  catch(err){if(i>=2||options?.signal?.aborted)throw err}
  await new Promise(ok=>setTimeout(ok,900*(i+1)))
 }
}
let asr,translator
async function load(kind){
 const options={quantized:true,progress_callback:p=>{if(p.status==='progress'&&p.total>1000000&&Number.isFinite(p.progress))self.postMessage({progress:'正在下载'+(kind==='asr'?'识别':'翻译')+'文件 · '+(p.loaded/1e6).toFixed(1)+' / '+(p.total/1e6).toFixed(1)+' MB'})}}
 if(kind==='asr'){
   if(!asr)asr=await pipeline('automatic-speech-recognition','Xenova/whisper-tiny',options)
   return asr
 }
 if(!translator)translator=await pipeline('translation','Xenova/opus-mt-en-zh',options)
 return translator
}
let work=Promise.resolve()
self.onmessage=({data})=>{
 work=work.then(async()=>{
   const {id,kind,pcm,en,text,prepare}=data
   try {
     const pipe=await load(kind)
     let result=''
     if(!prepare&&kind==='asr'){
       const samples=Float32Array.from(pcm,x=>x/32768)
       const out=await pipe(samples,{language:en?'english':'chinese',task:'transcribe',max_new_tokens:160,do_sample:false})
       result=out.text.trim()
     }else if(!prepare){
       const out=await pipe(text,{max_new_tokens:196,do_sample:false})
       result=out[0].translation_text?.trim()||''
       if(!result)throw Error('empty translation')
     }
     self.postMessage({id,result})
   }catch(e){self.postMessage({id,error:'模型加载或处理失败。请检查网络和剩余内存，再试一次。'})}
 })
}
