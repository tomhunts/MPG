import {FilesetResolver, PoseLandmarker, HandLandmarker} from '@mediapipe/tasks-vision'

export async function createPose(){
  const files = await FilesetResolver.forVisionTasks('/wasm')
  const model = await PoseLandmarker.createFromOptions(files,{
    baseOptions:{modelAssetPath:'/pose.task'},runningMode:'VIDEO',numPoses:1
  })
  const hands = await HandLandmarker.createFromOptions(files,{
    baseOptions:{modelAssetPath:'/hand.task'},runningMode:'VIDEO',numHands:2,
    minHandDetectionConfidence:.35
  }).catch(error=>{model.close(); throw error})
  let last = -1
  function latest(video:HTMLVideoElement,time:number){
    // Synchronous pull: no queued frames. Read only the latest decoded image after each inference.
    if(video.readyState < 2 || video.currentTime === last) return
    last = video.currentTime
    return {body:model.detectForVideo(video,time).landmarks[0] ?? [],hands:hands.detectForVideo(video,time)}
  }
  return {latest,close:()=>{hands.close();model.close()}}
}
