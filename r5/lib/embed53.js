'use strict'
// On-device CAM++ embeddings. Audio and features are never persisted here.
importScripts('ort53.js','timeline53.js')
ort.env.wasm.numThreads=1
ort.env.wasm.proxy=false
ort.env.wasm.wasmPaths=new URL('./',location.href).href
const model=ort.InferenceSession.create(new URL('speaker53.onnx',location.href).href,{executionProviders:['wasm']})
const N=512,win=Float64Array.from({length:400},(_,i)=>(.5-.5*Math.cos(2*Math.PI*i/399))**.85)
const cos=Float64Array.from({length:256},(_,i)=>Math.cos(Math.PI*i/256))
const sin=Float64Array.from({length:256},(_,i)=>Math.sin(Math.PI*i/256))
const mel=hz=>1127*Math.log1p(hz/700)
const filters=Array.from({length:80},(_,b)=>{
 const a=[]
 for(let j=1;j<256;j++){
  const w=1-Math.abs(81*(mel(j*16000/N)-mel(20))/(mel(8000)-mel(20))-b-1)
  if(w>0)a.push([j,w])
 }
 return a
})
function fbank(x){
 const count=1+Math.floor((x.length-400)/160),a=new Float64Array(N),b=new Float64Array(N)
 const out=new Float32Array(count*80),sums=new Float64Array(80)
 for(let t=0;t<count;t++){
  a.fill(0);b.fill(0)
  const start=160*t
  let dc=0
  for(let j=0;j<400;j++)dc+=x[start+j]/400
  for(let j=0;j<400;j++)a[j]=(x[start+j]-dc-.97*(x[start+Math.max(0,j-1)]-dc))*win[j]
  for(let j=1,r=0;j<N;j++){
   let h=256;while(r&h){r^=h;h>>=1}r^=h
   if(j<r){const tmp=a[j];a[j]=a[r];a[r]=tmp}
  }
  for(let n=1;n<N;n*=2)for(let j=0;j<n;j++){
   const c=cos[256*j/n],s=-sin[256*j/n]
   for(let k=j;k<N;k+=2*n){
    const l=k+n,re=c*a[l]-s*b[l],im=c*b[l]+s*a[l]
    a[l]=a[k]-re;b[l]=b[k]-im;a[k]+=re;b[k]+=im
   }
  }
  for(let k=0;k<256;k++)a[k]=a[k]**2+b[k]**2
  for(let j=0;j<80;j++){
   let value=0
   for(const [k,w] of filters[j])value+=w*a[k]
   out[t*80+j]=Math.log(Math.max(1.192e-7,value))
   sums[j]+=out[t*80+j]
  }
 }
 for(let i=0;i<out.length;i++)out[i]-=sums[i%80]/count
 return new ort.Tensor('float32',out,[1,count,80])
}
async function embedding(pcm){
 const session=await model
 const results=await session.run({[session.inputNames[0]]:fbank(pcm)})
 const v=results[session.outputNames[0]].data
 const norm=Math.hypot(...v)
 if(!Number.isFinite(norm)||norm<1e-7||v.length!==192)throw Error('invalid speaker output')
 return Array.from(v,x=>x/norm)
}
// The seven powerset scores represent silence, three solo voices, then three pairs.
// Analyse the entire ASR turn. The last window is aligned to the end to cover tail interruptions.
let detector53
async function overlapping53(samples){
 const path=new URL('overlap53.onnx',location.href).href
 const detector=await (detector53??=ort.InferenceSession.create(path,{executionProviders:['wasm']}))
 const ranges=[]
 const size=160000
 for(let start=0;;start=Math.min(start+128000,samples.length-size)){
  const chunk=samples.subarray(start,start+size)
  const pad=(size-chunk.length)>>1
  const x=new Float32Array(size)
  for(let i=0;i<chunk.length;i++)x[i+pad]=chunk[i]/32768
  const out=await detector.run({[detector.inputNames[0]]:new ort.Tensor('float32',x,[1,1,size])})
  const y=out[detector.outputNames[0]]
  if(y.dims.join(',')!=='1,589,7')throw Error('unexpected overlap model output')
  // Require sustained evidence for a long passage, but keep short responses sensitive.
  const sustained=Math.max(7,Math.min(20,Math.ceil(chunk.length*.12/270)))
  let run=0,strong=0
  for(let f=0;f<589;f++){
   const pos=f*270+495-pad
   if(pos<0||pos>=chunk.length)continue
   const k=7*f
   let total=0,pair=0
   for(let i=0;i<7;i++){
    const p=Math.exp(y.data[k+i])
    total+=p
    if(i>=4)pair+=p
   }
   if(!Number.isFinite(total)||total<=0)throw Error('invalid overlap probability')
   run=pair/total>=.30?run+1:0
   strong=pair/total>=.70?strong+1:0
   if(run>=sustained||strong>=10){
    // Include a small safety margin on either side of the acoustic transition.
    ranges.push([Math.max(0,start+pos-run*270-1600),Math.min(samples.length,start+pos+1600)])
   }
  }
  if(start+size>=samples.length)break
 }
 const merged=[]
 for(const [a,b] of ranges.sort((x,y)=>x[0]-y[0])){
  const prev=merged.at(-1)
  if(prev&&a-prev[1]<4800)prev[1]=Math.max(prev[1],b)
  else merged.push([a,b])
 }
 return merged
}
async function single53(pcm){
 if(pcm.length<14400)return null
 pcm=pcm.subarray(0,96000)
 let voiced=0
 for(let i=0;i+320<=pcm.length&&voiced<15;i+=320){
  let sum=0,square=0
  for(let j=i;j<i+320;j++){const x=pcm[j];sum+=x;square+=x*x}
  if(square-sum*sum/320>=320*80*80)voiced++
 }
 if(voiced<15)return null
 if(pcm.length<51200)return embedding(pcm)
 const mid=pcm.length>>1
 const a=await embedding(pcm.subarray(0,mid)),b=await embedding(pcm.subarray(mid))
 const dot=a.reduce((sum,x,i)=>sum+x*b[i],0)
 return dot>=.23?a.map((x,i)=>(x+b[i])/Math.sqrt(2+2*dot)):null
}
let queue=Promise.resolve()
onmessage=({data:{id,pcm,range}})=>{
 queue=queue.then(async()=>{
  try{
   if(range){
    const turns=await acousticTurns53(pcm,range.first,range.count)
    postMessage({id,turns})
    return
   }
   const ranges=await overlapping53(pcm)
   if(!ranges.length){postMessage({id,v:await single53(pcm)});return}
   const spans=[]
   let at=0
   for(const [a,b] of ranges){
    if(a>at)spans.push({at,end:a,v:await single53(pcm.subarray(at,a))})
    spans.push({at:a,end:b,overlap:true,v:null})
    at=b
   }
   if(at<pcm.length)spans.push({at,end:pcm.length,v:await single53(pcm.subarray(at))})
   postMessage({id,v:null,overlap:true,spans})
  }catch(e){postMessage({id,error:String(e.message||e)})}
 })
}
