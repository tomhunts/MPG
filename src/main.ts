import {capture} from './capture'
import {pipeline} from './pose'
import {combine} from './mapping'
import {draw,clear} from './view'
import './style.css'
import {lab} from './motionDebug'

const button=document.querySelector('button')!
const debug=document.querySelector('input')!
const info=document.querySelector('output')!
const status=document.querySelector('strong')!
const fps=document.querySelector('b')!
const empty=document.querySelector('section')!
const failure='未能打开相机。请检查系统和浏览器相机权限，关闭占用相机的应用，然后重试。'
let camera:ReturnType<typeof capture>|undefined
let dispose=()=>{}
let frame=0
function stop(message='相机已关闭'){
  cancelAnimationFrame(frame)
  camera?.stop()
  camera=undefined
  dispose()
  lab.reset(false)
  reset()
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
  info.textContent='镜像预览中 · 可随时调整识别设置'
  configure()
}
button.onclick=()=>camera?stop():start()
debug.onchange=()=>document.querySelector('aside')!.hidden=!debug.checked
window.addEventListener('pagehide',()=>stop())
if(import.meta.hot) import.meta.hot.dispose(()=>stop())

const select=(id:string)=>document.getElementById(id) as HTMLSelectElement
const mode=select('mode'), device=select('device'), width=select('width')
const kinds=['pose','hand'] as const
const labels=['预览 / 输入','摄像头','渲染 / 绘制','人体设备','人体推理','双手设备','双手推理','输入到结果']
const fields=labels.map(label=>{
  const row=document.createElement('div')
  row.className='metric'
  row.textContent=label
  const value=document.createElement('span')
  row.append(value)
  document.getElementById('metrics')!.append(row)
  return value
})
function reset(){fields.forEach(f=>f.textContent='—')}
function configure(){
  const selected=mode.value
  const active=kinds.filter(k=>selected==='both'||selected===k)
  for(const k of kinds) select(k).disabled=!active.includes(k)
  device.disabled=width.disabled=!active.length
  if(!camera || empty.hidden===false) return
  dispose()
  reset()
  cancelAnimationFrame(frame)
  const video=camera.video
  lab.reset(selected==='both')
  const state=combine()
  const w=Math.min(+width.value,video.videoWidth),h=Math.round(w*video.videoHeight/video.videoWidth)
  fields[0].textContent=video.videoWidth+'×'+video.videoHeight+' / '+(active.length?w+'×'+h:'—')
  const metric=()=>({count:0,total:0,age:0})
  const stats={pose:metric(),hand:metric(),render:metric()}
  const jobs=active.map(k=>{
    const job=pipeline(k,device.value,s=>fields[k==='pose'?3:5].textContent=s,
      ({result,time,ms})=>{
        state[k](result,time)
        const m=stats[k]
        m.total+=ms
        m.count++
        m.age+=performance.now()-time
      })
    return {k,job}
  })
  let callback=0,frames=0,last=-1,since=performance.now()
  function offer(){
    const time=performance.now()
    for(const {job,k} of jobs) void job.offer(video,time,w,h,+select(k).value)
  }
  function decoded(_:number,meta:VideoFrameCallbackMetadata){
    frames+=last<0?1:meta.presentedFrames-last
    last=meta.presentedFrames
    offer()
    callback=video.requestVideoFrameCallback(decoded)
  }
  const useVideo='requestVideoFrameCallback' in HTMLVideoElement.prototype
  if(useVideo) callback=video.requestVideoFrameCallback(decoded)
  dispose=()=>{
    if(useVideo) video.cancelVideoFrameCallback(callback)
    jobs.forEach(({job})=>job.close())
  }
  function tick(){
    const time=performance.now()
    if(!useVideo && last!==video.currentTime){frames++;last=video.currentTime;offer()}
    const current=state.read(selected,time)
    if(status.textContent!==current.tracking) status.textContent=current.tracking
    const begin=performance.now()
    draw(video,current,debug.checked)
    if(selected==='both') lab.render(current,time,debug.checked)
    stats.render.total+=performance.now()-begin
    stats.render.count++
    if(time-since>=1000){
      const rate=(n:number)=>String(Math.round(n*1000/(time-since)))
      const format=(m:ReturnType<typeof metric>)=>rate(m.count)+' FPS / '+(m.count?(m.total/m.count).toFixed(1)+' ms':'—')
      fps.textContent=rate(stats.render.count)
      fields[1].textContent=rate(frames)+' FPS'
      fields[2].textContent=format(stats.render)
      for(const k of active) fields[k==='pose'?4:6].textContent=format(stats[k])
      const count=stats.pose.count+stats.hand.count
      fields[7].textContent=count?Math.round((stats.pose.age+stats.hand.age)/count)+' ms':'—'
      frames=0
      since=time
      for(const m of Object.values(stats)) Object.assign(m,metric())
    }
    frame=requestAnimationFrame(tick)
  }
  tick()
}
for(const control of [mode,device,width]) control.onchange=configure
reset()
configure()
