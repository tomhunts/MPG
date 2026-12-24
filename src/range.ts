import log from './recorder'
import {settings} from './diagnostics'
import {measure} from './trigger'
import {guidance} from './guidance'
import {enableSound,playShot} from "./shot"
import './range.css'
import {capture} from './capture'
import {pipeline} from './pose'
import {aiming} from './aim'
import {paint,mirror} from './rangeView'

const el=(id:string)=>document.getElementById(id)!
const button=(id:string)=>el(id) as HTMLButtonElement
const start=button('start'),unlock=button('unlock'),hide=button('hide')
const level=el('level') as HTMLProgressElement
const range=el('range') as HTMLInputElement
const device=el('device') as HTMLSelectElement
const preview=document.querySelector<HTMLElement>('.camera')!
const idle={hint:'开启摄像头后，举起一只手'}
let cue=guidance()
const limit=el('limit') as HTMLSelectElement
const playWidth=el('playWidth') as HTMLSelectElement
const smooth=el('smooth') as HTMLSelectElement
let shots=0,round=0
let cancelFrames=()=>{}
let flash:{at:number,x:number,y:number}|undefined
let cam:ReturnType<typeof capture>|undefined
let job:ReturnType<typeof pipeline>|undefined
let aim=aiming(),frame=0,backend='',after=0
const failure='未能打开相机。请检查系统与浏览器权限，关闭占用相机的应用后重试。'
function reset(){
  flash=undefined
  after=performance.now()
  aim=aiming()
  cue=guidance()
}
function stop(message=''){
  if(cam)log.add({time:performance.now(),type:'stop',round,message})
  cancelFrames()
  cancelAnimationFrame(frame)
  job?.close();job=undefined
  cam?.stop();cam=undefined
  reset()
  level.value=0
  el('bend').textContent='—'
  unlock.disabled=hide.disabled=true
  preview.hidden=false
  hide.textContent='隐藏预览'
  el('hand').style.display=''
  el('signal').textContent=message?'需要重试':'等待开启'
  el('cue').textContent=message||idle.hint
  el('side').textContent='未锁定'
  el('metrics').textContent='等待相机'
  document.querySelector('article')!.classList.remove('live','warning')
  start.textContent=message?'重试':'开启摄像头'
  paint(idle,true);mirror(null,idle,0)
}
function run(){
  if(!cam || !cam.video.videoWidth) return
  cancelFrames()
  cancelAnimationFrame(frame)
  job?.close()
  after=performance.now()
  aim.pause('等待手部识别')
  const video=cam.video
  const options=()=>settings(video.videoWidth,video.videoHeight,+playWidth.value,+limit.value)
  let input=options()
  let decoded=0,submitted=-1,previewed=-1,callback=0,received=0
  let lastPresented=0,decodedAt=0,sentAt=0
  const hasCallback=typeof video.requestVideoFrameCallback==='function'
  // One job at a time. On completion consume the latest waiting frame
  // immediately, without waiting for the next Canvas repaint.
  function submit(now:number){
    if(document.hidden || video.readyState<2 || decoded===submitted || !job?.canAccept(now))return
    input=options()
    submitted=decoded
    sentAt=decodedAt
    void job.offer(video,now,input.width,input.height,input.hz)
  }
  function onFrame(_:number,meta:VideoFrameCallbackMetadata){
    received+=lastPresented?meta.presentedFrames-lastPresented:1
    lastPresented=meta.presentedFrames
    decoded++
    decodedAt=performance.now()
    submit(decodedAt)
    callback=video.requestVideoFrameCallback(onFrame)
  }
  if(hasCallback) callback=video.requestVideoFrameCallback(onFrame)
  cancelFrames=()=>{if(hasCallback) video.cancelVideoFrameCallback(callback)}
  let frames=0,drops=0,reason='无'
  let count=0,total=0,age=0,renders=0,since=performance.now()
  el('metrics').textContent='加载手部模型…'
  job=pipeline('hand',device.value,s=>{
    backend=s
    if(s.includes('失败')) queueMicrotask(()=>stop('手部识别失败，请检查模型或切换设备后重试。'))
  },({result,time,ms})=>{
    const now=performance.now()
    if(time<after||document.hidden) return
    count++;total+=ms;age+=now-time
    frames++
    const stale=now-time>400
    const a=stale?aim.pause('识别延迟过高'):
      aim.update(result,time,+range.value/100,+smooth.value,input.width/input.height,now)
    if(a.reason && a.reason!=='正在确认回框'){drops++;reason=a.reason}
    if(log.enabled){
      log.add({type:'frame',round,time,decodedAt:sentAt,receivedAt:now,inferenceMs:ms,stale,
        ...input,backend,camera:[video.videoWidth,video.videoHeight],
        range:+range.value/100,smoothing:+smooth.value,
        hands:result.landmarks.map((points:Parameters<typeof measure>[0],i:number)=>({
          label:result.handedness[i]?.[0]?.categoryName,score:result.handedness[i]?.[0]?.score,
          points:points.map(p=>[p.x,p.y,p.z??null]),thumb:measure(points,input.width/input.height)
        })),
        aim:a,trigger:aim.diagnostics(),shot:!!a.trigger?.shot})
    }
    if(a.trigger?.shot && a.point){
      flash={at:now,...a.point}
      playShot()
      el('shots').textContent=String(++shots)
    }
    submit(performance.now())
  })
  function tick(){
    const now=performance.now()
    const a=aim.read(now)
    const update=(id:string,s:string)=>{if(el(id).textContent!==s)el(id).textContent=s}
    document.querySelector('article')!.classList.toggle('warning',!!a.warning)
    if(!a.point) flash=undefined
    level.value=a.trigger?.progress??0
    update('bend',a.trigger?.progress===undefined?'—':level.value+'% · '+a.trigger.angle?.toFixed(1)+'°')
    const warning=!!a.warning
    const hint=warning?'请将原手移回活动框内并保持稳定':backend.includes('加载')?'正在加载手部模型…':a.hint
    update('cue',a.point?hint:cue(hint,now,warning))
    const state=a.warning?'请回到框内':a.ghost?'跟踪不稳 · 已停火':a.point?(a.trigger?.armed?'待发':'瞄准中'):a.side?'跟踪暂停':'等待手掌'
    update('signal',state)
    update('side',a.side?(a.side==='Left'?'左手':'右手'):'未锁定')
    document.querySelector('article')!.classList.toggle('live',!!a.point)
    if(video.readyState>=2){
      if(!hasCallback && video.currentTime!==decoded){
        decoded=video.currentTime
        decodedAt=now
        received++
      }
      if(decoded)submit(now)
      if(!preview.hidden && decoded!==previewed){
        previewed=decoded
        mirror(video,a,+range.value/100)
      }
    }
    if(flash && now-flash.at>280) flash=undefined
    paint(a,false,flash)
    renders++
    if(now-since>=1000){
      const fps=(n:number)=>Math.round(n*1000/(now-since))
      el('metrics').textContent=[input.phase+' · 上限 '+input.hz+' FPS · '+backend+' · '+input.width+' × '+input.height,
        '相机 '+fps(received)+' FPS',
        '渲染 '+fps(renders)+' FPS   手部 '+fps(count)+' FPS',
        '跟踪异常帧 '+drops+'/'+frames+' · '+(frames?Math.round(100*drops/frames):0)+'%',
        '最近原因 '+reason,
        count?'推理 '+Math.round(total/count)+' ms   取帧至结果 '+Math.round(age/count)+' ms':'等待推理结果'].join('\n')
      received=renders=count=age=total=0;since=now
    }
    frame=requestAnimationFrame(tick)
  }
  tick()
}
start.onclick=async()=>{
  if(cam) return stop()
  log.add({type:'round',round:++round,time:performance.now()})
  shots=0
  el('shots').textContent='0'
  void enableSound()
  const session=capture(()=>{if(cam===session)stop(failure)},60)
  cam=session
  start.textContent='关闭摄像头'
  el('cue').textContent='请允许浏览器使用摄像头'
  try{await session.start()}catch{if(cam===session)stop(failure);return}
  if(cam!==session)return
  unlock.disabled=hide.disabled=false
  el('hand').style.display='none'
  run()
}
unlock.onclick=()=>{
  reset()
  log.add({type:'round',round:++round,time:performance.now()})
  shots=0
  el('shots').textContent='0'
}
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
