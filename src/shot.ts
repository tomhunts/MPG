import clip from './assets/shot.wav?url'

let context:AudioContext|undefined
let buffer:AudioBuffer|undefined
const sound=document.querySelector<HTMLInputElement>('#sound')!

// Unlock on a user click. Never queue shots during loading or while muted.
export async function enableSound(){
  if(!sound.checked) return
  try{
    const ctx=context??=new AudioContext()
    await ctx.resume()
    if(!buffer){
      const response=await fetch(clip)
      buffer=await ctx.decodeAudioData(await response.arrayBuffer())
    }
  }catch{
    sound.checked=false
    sound.title='音效加载失败，点击重试'
  }
}
sound.onchange=enableSound

export function playShot(){
  if(!sound.checked || !buffer || context?.state!=='running') return
  const source=context.createBufferSource()
  const volume=context.createGain()
  volume.gain.value=.45
  source.buffer=buffer
  source.connect(volume).connect(context.destination)
  source.start()
}
