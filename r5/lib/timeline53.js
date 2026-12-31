// Offline review uses overlapping 10-second windows. Speaker channels are local
// to each window. Only the middle five seconds contribute to the final clock.
async function acousticTurns53(pcm,first,count){
 const detector=await (detector53??=ort.InferenceSession.create(new URL('overlap53.onnx',location.href).href,{executionProviders:['wasm']}))
 const turns=[]
 for(let base=first;base<first+count;base+=80000){
  const left=base-40000,stop=Math.min(first+count,base+80000)
  const x=new Float32Array(160000)
  for(let i=Math.max(0,left);i<Math.min(pcm.length,left+x.length);i++)x[i-left]=pcm[i]/32768
  const out=await detector.run({[detector.inputNames[0]]:new ort.Tensor('float32',x,[1,1,160000])})
  const y=out[detector.outputNames[0]]
  if(y.dims.join(',')!=='1,589,7')throw Error('invalid segmentation shape')
  const score=[],center=i=>left+i*270+495
  for(let i=0;i<589;i++){
   const k=i*7,p=Array.from(y.data.subarray(k,k+7),a=>Math.exp(a))
   const pair=p[4]+p[5]+p[6]
   if(!Number.isFinite(pair))throw Error('invalid segmentation')
   score.push([p[1],p[2],p[3],pair])
  }
  const labels=new Int8Array(589).fill(-1)
  for(let i=0;i<589;i++){
   const sum=[0,0,0,0]
   for(let j=Math.max(0,i-3);j<=Math.min(588,i+3);j++)
    for(let k=0;k<4;k++)sum[k]+=score[j][k]
   const best=Math.max(sum[0],sum[1],sum[2])
   if(sum[3]>=1.45)labels[i]=3
   else if(best>1.7)labels[i]=sum.indexOf(best)
  }
  // Fill very short gaps between two detections of the same voice.
  for(let i=0;i<589;){
   if(labels[i]!==-1){i++;continue}
   let j=i+1
   while(j<589&&labels[j]===-1)j++
   if(i>0&&j<589&&j-i<26&&labels[i-1]===labels[j])labels.fill(labels[j],i,j)
   i=j
  }
  const vectors=new Map()
  for(let i=0;i<589;){
   const id=labels[i]
   let j=i+1
   while(j<589&&labels[j]===id)j++
   const at=Math.max(base,center(i)-135),end=Math.min(stop,center(j)-135)
   if(at<end){
    if(id>=0&&id<3&&!vectors.has(id)){
     // Pool only clean frames of the same local voice, including the context
     // outside the ASR row. Keep brief turns apart from speech over them.
     const clean=new Int16Array(96000)
     let n=0
     for(let k=0;k<589&&n+270<=clean.length;k++){
      const pos=center(k)-135
      if(pos<0||pos+270>pcm.length||labels[k]!==id||score[k][id]<.57||score[k][3]>.12)continue
      clean.set(pcm.subarray(pos,pos+270),n);n+=270
     }
     vectors.set(id,{n,v:n>=10800?await embedding(clean.subarray(0,n)):null})
    }
    const item=vectors.get(id)
    turns.push({at,end,overlap53:id===3,silent:id<0,item})
   }
   i=j
  }
 }
 return turns
}
