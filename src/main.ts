import {capture} from './capture'
import {createPose} from './pose'
import {handTracker} from './mapping'
import {draw,clear} from './view'
import './style.css'

const button=document.querySelector('button')!
const debug=document.querySelector('input')!
const info=document.querySelector('output')!
const status=document.querySelector('strong')!
const fps=document.querySelector('b')!
const empty=document.querySelector('section')!
const failure='未能打开相机。请检查系统和浏览器相机权限，关闭占用相机的应用，然后重试。'
let camera:ReturnType<typeof capture>|undefined
let pose:Awaited<ReturnType<typeof createPose>>|undefined
let frame=0
function stop(message='相机已关闭'){
  cancelAnimationFrame(frame)
  camera?.stop()
  camera=undefined
  pose?.close()
  pose=undefined
  clear()
  empty.hidden=false
  status.textContent='—'
  fps.textContent='—'
  info.textContent=message
  button.textContent=message==='相机已关闭'?'开启摄像头':'重试'
}
async function start(){
  const session=capture(()=>{if(camera===session) stop(failure)})
  camera=session
  button.textContent='关闭摄像头'
  info.textContent='等待相机授权…'
  try{await session.start()}catch{
    if(camera===session) stop(failure)
    return
  }
  if(camera!==session) return
  empty.hidden=true
  info.textContent='正在加载人体与手部模型…'
  const track=handTracker()
  let current=track([],{landmarks:[],handedness:[]}), count=0, since=performance.now()
  function tick(time:number){
    if(camera!==session) return
    try{
      const raw=pose?.latest(session.video,time)
      if(raw){
        current=track(raw.body,raw.hands)
        status.textContent=current.tracking
        count++
      }
      if(time-since>=1000){
        fps.textContent=String(Math.round(count*1000/(time-since)))
        count=0
        since=time
      }
      draw(session.video,current,debug.checked)
      frame=requestAnimationFrame(tick)
    }catch(error){
      console.error(error)
      stop('识别中断，请重试。')
    }
  }
  frame=requestAnimationFrame(tick)
  try{
    const model=await createPose()
    if(camera!==session) return model.close()
    pose=model
    since=performance.now()
    info.textContent='镜像预览中 · 举手高过肩膀，观察拳套亮起'
  }catch(error){
    console.error(error)
    if(camera===session) stop('模型加载失败，请检查本地模型资源后重试。')
  }
}
button.onclick=()=>camera?stop():start()
debug.onchange=()=>document.querySelector('aside')!.hidden=!debug.checked
window.addEventListener('pagehide',()=>stop())
if(import.meta.hot) import.meta.hot.dispose(()=>stop())
