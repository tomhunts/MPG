type Vision = typeof import('@mediapipe/tasks-vision')
type Detector=import("@mediapipe/tasks-vision").PoseLandmarker | import("@mediapipe/tasks-vision").HandLandmarker
let detector:Detector
const send=(data:unknown)=>self.postMessage(data)
self.onmessage=async ({data})=>{
  const bitmap:ImageBitmap|undefined=data.bitmap
  try{
    if(!bitmap){
      const url='/vision.mjs'
      const lib:Vision=await import(url)
      const files=await lib.FilesetResolver.forVisionTasks('/wasm')
      const baseOptions={modelAssetPath:'/'+data.kind+'.task',delegate:data.device}
      detector=data.kind==='pose'
        ? await lib.PoseLandmarker.createFromOptions(files,{baseOptions,runningMode:'VIDEO',numPoses:1})
        : await lib.HandLandmarker.createFromOptions(files,{baseOptions,runningMode:'VIDEO',numHands:2,minHandDetectionConfidence:.35})
      send({ready:true})
      return
    }
    const start=performance.now()
    const result=detector.detectForVideo(bitmap,data.time)
    const ms=performance.now()-start
    send({ms,time:data.time,result:'handedness' in result
      ? {landmarks:result.landmarks,handedness:result.handedness}
      : result.landmarks[0]??[]})
  }catch(error){send({error:String(error)})}
  finally{bitmap?.close()}
}
