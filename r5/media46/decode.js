import {isSilk,decode} from './silk.js'
self.onmessage=async({data})=>{
 try{
  const bytes=new Uint8Array(data)
  let pcm
  if(isSilk(bytes)){
   if(bytes.byteLength>16*1024*1024)throw Error('SILK 文件过大，请先分段。')
   pcm=(await decode(bytes,16000)).data
  }else{
   const {default:create}=await import('./ffmpeg-core.js')
   const core=await create({mainScriptUrlOrBlob:import.meta.url+'#'+btoa(JSON.stringify({wasmURL:new URL('ffmpeg-core.wasm',import.meta.url).href}))})
   core.FS.writeFile('source',bytes)
   core.setTimeout(150000)
   const code=core.exec('-v','error','-protocol_whitelist','file','-i','source','-map','0:a:0','-vn','-sn','-dn','-ac','1','-ar','16000','-c:a','pcm_s16le','-f','s16le','track.pcm')
   if(code!==0)throw Error('未能读取音轨，请检查文件是否损坏、加密、无音轨或使用了不支持的编码。')
   pcm=core.FS.readFile('track.pcm')
  }
  if(!pcm?.byteLength||pcm.byteLength%2)throw Error('没有可读取的声音数据。')
  self.postMessage({pcm},[pcm.buffer])
 }catch(e){self.postMessage({error:/[\u4e00-\u9fff]/.test(e.message)?e.message:'无法解码。请检查文件内容，或转换成 WAV 后重试。'})}
}
