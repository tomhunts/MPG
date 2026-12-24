import './range.css'
import {capture} from './capture'
import {pipeline} from './pose'
import {aiming} from './aim'
import {paint,mirror} from './rangeView'

const el=(id:string)=>document.getElementById(id)!
const button=(id:string)=>el(id) as HTMLButtonElement
const start=button('start'),unlock=button('unlock'),hide=button('hide')
const range=el('range') as HTMLInputElement
const device=el('device') as HTMLSelectElement
const preview=document.querySelector<HTMLElement>('.camera')!
const idle={hint:'开启摄像头后，举起一只手'}
let cam:ReturnType<typeof capture>|undefined
let job:ReturnType<typeof pipeline>|undefined
let aim=aiming(),frame=0,backend='',after=0
const failure='未能打开相机。请检查系统与浏览器权限，关闭占用相机的应用后重试。'
function reset(){
  after=performance.now()
  aim=aiming()
}
function stop(message=''){
  cancelAnimationFrame(frame)
  job?.close();job=undefined
  cam?.stop();cam=undefined
  reset()
  unlock.disabled=hide.disabled=true
  preview.hidden=false
  hide.textContent='隐藏预览'
  el('hand').style.display=''
  el('signal').textContent=message?'需要重试':'等待开启'
  el('cue').textContent=message||idle.hint
  el('side').textContent='未锁定'
  el('metrics').textContent='等待相机'
  document.querySelector('article')!.classList.remove('live')
  start.textContent=message?'重试':'开启摄像头'
  paint(idle,true);mirror(null,idle,0)
}
function run(){
  if(!cam || !cam.video.videoWidth) return
  cancelAnimationFrame(frame)
  job?.close()
  reset()
  const video=cam.video
  const width=Math.min(640,video.videoWidth),height=Math.round(width*video.videoHeight/video.videoWidth)
  let last=-1,count=0,total=0,age=0,renders=0,since=performance.now()
  el('metrics').textContent='加载手部模型…'
  job=pipeline('hand',device.value,s=>{
    backend=s
    if(s.includes('失败')) queueMicrotask(()=>stop('手部识别失败，请检查模型或切换设备后重试。'))
  },({result,time,ms})=>{
    const now=performance.now()
    if(time<after||document.hidden) return
    count++;total+=ms;age+=now-time
    if(now-time<=400) aim.update(result,time,+range.value/100,+(el('smooth') as HTMLSelectElement).value)
  })
  function tick(){
    const now=performance.now()
    const a=aim.read(now)
    const update=(id:string,s:string)=>{if(el(id).textContent!==s)el(id).textContent=s}
    update('cue',backend.includes('加载')?'正在加载手部模型…':a.hint)
    update('signal',a.point?'跟踪中':a.side?'跟踪暂停':'等待手掌')
    update('side',a.side?(a.side==='Left'?'左手':'右手'):'未锁定')
    document.querySelector('article')!.classList.toggle('live',!!a.point)
    if(video.readyState>=2 && video.currentTime!==last){
      last=video.currentTime
      void job?.offer(video,now,width,height,30)
      if(!preview.hidden) mirror(video,a,+range.value/100)
    }
    paint(a)
    renders++
    if(now-since>=1000){
      const fps=(n:number)=>Math.round(n*1000/(now-since))
      el('metrics').textContent=[backend+' · '+width+' × '+height,
        '渲染 '+fps(renders)+' FPS   手部 '+fps(count)+' FPS',
        count?'推理 '+Math.round(total/count)+' ms   取帧至结果 '+Math.round(age/count)+' ms':'等待推理结果'].join('\n')
      renders=count=age=total=0;since=now
    }
    frame=requestAnimationFrame(tick)
  }
  tick()
}
start.onclick=async()=>{
  if(cam) return stop()
  const session=capture(()=>{if(cam===session)stop(failure)})
  cam=session
  start.textContent='关闭摄像头'
  el('cue').textContent='请允许浏览器使用摄像头'
  try{await session.start()}catch{if(cam===session)stop(failure);return}
  if(cam!==session)return
  unlock.disabled=hide.disabled=false
  el('hand').style.display='none'
  run()
}
unlock.onclick=reset
hide.onclick=()=>{
  preview.hidden=!preview.hidden
  hide.textContent=preview.hidden?'显示预览':'隐藏预览'
}
device.onchange=run
range.oninput=()=>{el('amount').textContent=range.value+'%'}
el('perf').onchange=()=>{el('metrics').hidden=!(el('perf') as HTMLInputElement).checked}
window.addEventListener('pagehide',()=>stop())
window.addEventListener('resize',()=>{if(!cam)paint(idle,true)})
document.addEventListener('visibilitychange',()=>{after=performance.now();aim.pause('请重新举手')})
if(import.meta.hot)import.meta.hot.dispose(()=>stop())
stop()
