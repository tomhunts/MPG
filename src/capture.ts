export function capture(onEnd:()=>void,preferredFps?:number) {
  const video = document.createElement('video')
  video.muted = video.playsInline = true
  let closed = false
  let stream: MediaStream | undefined
  function stop(){
    closed = true
    stream?.getTracks().forEach(t=>t.stop())
    video.pause()
    video.srcObject = null
  }
  async function start(){
    stream = await navigator.mediaDevices.getUserMedia({
      audio:false, video:{frameRate:preferredFps?{ideal:preferredFps}:undefined,facingMode:'user',width:{ideal:1280},height:{ideal:720}}
    })
    if(closed) return stop()
    stream.getVideoTracks()[0].addEventListener('ended',onEnd,{once:true})
    video.srcObject = stream
    await video.play()
  }
  return {video,start,stop}
}
