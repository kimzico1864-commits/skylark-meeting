import {env,pipeline} from './lib/transformers.min.js'
env.allowRemoteModels=false
env.localModelPath=new URL('./models/',self.location.href).pathname
env.useBrowserCache=false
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
let translator
async function load(kind){
 const options={quantized:true,progress_callback:p=>{if(p.status==='progress'&&p.total>1000000&&Number.isFinite(p.progress))self.postMessage({progress:'正在下载'+(kind==='asr'?'识别':'翻译')+'文件 · '+(p.loaded/1e6).toFixed(1)+' / '+(p.total/1e6).toFixed(1)+' MB'})}}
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
     if(!prepare){
       const out=await pipe(text,{max_new_tokens:Math.min(196,Math.max(32,text.length+12)),num_beams:data.beams||1,do_sample:false,callback_function:beams=>{
        if(data.beams===4)return
        const tokens=beams[0]?.output_token_ids
        if(!tokens||tokens.length<3||tokens.length%2===0)return
        const partial=pipe.tokenizer.decode(tokens,{skip_special_tokens:true}).trim()
        if(partial)self.postMessage({id,partial})
       }})
       result=out[0].translation_text?.trim()||''
       if(!result)throw Error('empty translation')
     }
     self.postMessage({id,result})
   }catch(e){self.postMessage({id,error:'模型加载或处理失败。请检查网络和剩余内存，再试一次。'})}
 })
}

