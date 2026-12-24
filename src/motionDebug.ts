import {engine,names} from './actions'
import {project} from './calibration'

const el=(id:string)=>document.getElementById(id)!
const main=document.querySelector('canvas')!
const ctx=main.getContext('2d')!
const map=(el('map') as HTMLCanvasElement).getContext('2d')!
const bar=document.querySelector('progress')!
const recal=el('recal') as HTMLButtonElement,zero=el('zero') as HTMLButtonElement
const counters=names.map(()=>{
  const box=document.createElement('div')
  el('counts').append(box)
  return box
})
let motion=engine(),last=0
function text(node:HTMLElement,s:string){if(node.textContent!==s) node.textContent=s}
function panel(){
  const d=motion.data
  counters.forEach((node,i)=>text(node,names[i]+' '+d.counts[i]))
  text(el('history'),d.history.map(e=>new Date(performance.timeOrigin+e.time).toTimeString().slice(0,8)+' '+names[e.id]).join('\n')||'暂无动作')
  text(el('speed'),d.arms.map((a,i)=>(i?'R ':'L ')+a.speed.toFixed(1)+a.direction).join('  ')+' · 偏移 '+Math.round(d.offset*100)+'%')
  map.clearRect(0,0,320,160)
  map.strokeStyle='#344b69'
  map.beginPath()
  map.moveTo(160,0);map.lineTo(160,160);map.moveTo(0,80);map.lineTo(320,80);map.stroke()
  const c=d.range
  if(!c || !d.live) return
  d.arms.forEach((arm,i)=>{
    const p=arm.path.at(-1)
    if(!p) return
    const q=project(p,c)
    map.fillStyle=i?'#ff9269':'#58f5dc'
    map.beginPath();map.arc(14+292*q.x,14+132*q.y,13,0,2*Math.PI);map.fill()
    map.fillStyle='#081220';map.font='bold 16px system-ui'
    map.fillText(i?'R':'L',8+292*q.x,20+132*q.y)
  })
}
function reset(active:boolean){
  motion=engine()
  last=0
  recal.disabled=zero.disabled=!active
  el('cue').hidden=!active
  text(el('phase'),active?'校准 1 / 3':document.querySelector('section')!.hidden?'请选择人体 + 双手':'等待开启')
  bar.value=0
  panel()
}
recal.onclick=()=>reset(true)
zero.onclick=()=>{motion.clear();panel()}
document.addEventListener('visibilitychange',()=>motion.pause('回到中央'))
function render(frame:Parameters<typeof motion.update>[0],time:number,debug:boolean){
  const w=main.width,h=main.height
  motion.update(frame,time,w/h)
  const d=motion.data,c=d.range
  const recent=d.history[0]
  text(el('cue'),d.live && recent && time-recent.time<700?names[recent.id]:d.hint)
  text(el('phase'),c?(d.live?'已校准 · 识别中':'暂停判定'):'校准 '+(d.step+1)+' / 3')
  bar.value=c?1:(d.step+d.progress)/3
  if(time-last>100){panel();last=time}
  ctx.save()
  ctx.strokeStyle='#b7f9fcaa'
  ctx.lineWidth=Math.max(2,h*.004)
  ctx.setLineDash([10,8])
  if(!c){
    ctx.beginPath()
    ctx.arc(w/2,h*.21,h*.085,0,Math.PI*2)
    ctx.stroke()
    ctx.beginPath()
    ctx.roundRect(w*.39,h*.32,w*.22,h*.43,h*.06)
    ctx.stroke()
  }else if(debug){
    ctx.strokeRect(c.left*w,c.top*h,(c.right-c.left)*w,(c.bottom-c.top)*h)
    ctx.beginPath();ctx.moveTo(c.center*w,0);ctx.lineTo(c.center*w,h);ctx.stroke()
    ctx.setLineDash([])
    if(d.center){
      ctx.fillStyle='#fff'
      ctx.beginPath();ctx.arc(d.center.x*w,d.center.y*h,6,0,2*Math.PI);ctx.fill()
    }
    d.arms.forEach((a,i)=>{
      ctx.beginPath()
      ctx.strokeStyle=i?'#ff9269':'#58f5dc'
      for(const p of a.path) ctx.lineTo(p.x*w,p.y*h)
      ctx.stroke()
    })
  }
  ctx.restore()
}
export const lab={render,reset}
