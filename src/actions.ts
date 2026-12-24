import {calibrator,steps,type XY,type Range} from './calibration.ts'
import type {combine} from './mapping.ts'
type Frame=ReturnType<ReturnType<typeof combine>['read']>
export const names=['左挥','右挥','左移','右移','下蹲','左举','右举','双挥','双举']
type Mark=XY & {time:number}
function arm(){
  return {path:[] as Mark[],ready:true,raised:false,speed:0,direction:'',hit:-Infinity}
}
export function engine(){
  const cal=calibrator()
  const data={
    step:0,hint:steps[0],progress:0,range:undefined as Range|undefined,live:false,
    arms:[arm(),arm()],offset:0,center:undefined as XY|undefined,
    counts:names.map(()=>0),history:[] as {id:number,time:number}[]
  }
  let bt=-Infinity,ht=-Infinity,stable=-1,shift=false,squat=false
  function pause(hint:string){
    cal.interrupt()
    stable=-1
    shift=squat=data.live=false
    data.arms=[arm(),arm()]
    data.hint=hint
    data.progress=data.offset=0
    data.center=undefined
  }
  function event(id:number,time:number){
    data.counts[id]++
    data.history.unshift({id,time})
    data.history.length=Math.min(6,data.history.length)
  }
  function update(f:Frame,now:number,aspect:number){
    const [a,b,,,l,r,u,v]=f.points
    if(!a||!b||!u||!v||!l||!r||now-Math.min(f.ht,f.bt)>450||Math.abs(f.ht-f.bt)>350){
      if(data.center || data.live) pause('跟踪中断')
      data.hint=!a||!b?'请让双肩入镜':!u||!v?'后退一点，让髋部入镜':!l||!r?'请露出双手，手掌朝向镜头':'等待同步画面'
      return
    }
    if(f.ht===ht && f.bt===bt) return
    const freshBody=f.bt>bt,freshHand=f.ht>ht
    const dt=f.ht-ht
    if(dt>450 || f.bt-bt>450) pause('重新跟踪')
    ht=f.ht;bt=f.bt
    const center=(u.x+v.x)/2,hip=(u.y+v.y)/2,shoulder=(a.y+b.y)/2
    const span=Math.abs(b.x-a.x),wrists=[l,r]
    data.center={x:center,y:hip}
    const c=data.range
    if(!c){
      if(freshHand) Object.assign(data,cal.accept({center,span,hip,shoulder,wrists},Math.min(bt,ht),aspect))
      return
    }
    const scale=c.span
    data.offset=(center-c.center)/scale
    const drop=Math.min(hip-c.hip,shoulder-c.shoulder)/(aspect*scale)
    const resuming=!data.live
    if(!data.live){
      if(Math.abs(data.offset)>.23 || drop>.22 || Math.min(l.y,r.y)<shoulder){
        stable=-1;data.hint='站直回中，放下双手';return
      }
      if(stable<0) stable=Math.min(bt,ht)
      data.hint='保持站姿，准备识别'
      if(Math.min(bt,ht)-stable<400) return
      data.live=true
      data.hint='识别中 · 试试挥手、侧移或下蹲'
    }
    if(freshBody){
      if(Math.abs(data.offset)<.2) shift=false
      if(!shift && Math.abs(data.offset)>.45){event(data.offset<0?2:3,bt);shift=true}
      if(drop<.16) squat=false
      if(!squat && drop>.38){event(4,bt);squat=true}
    }
    if(!freshHand && !resuming) return
    const bothUp=data.arms.every(x=>x.raised)
    wrists.forEach((p,i)=>{
      const hand=data.arms[i],path=hand.path
      const y=i?b.y:a.y
      if(p.y>y+.03) hand.raised=false
      if(!hand.raised && p.y<y-.04){hand.raised=true;event(5+i,ht)}
      const prev=path.at(-1)
      path.push({...p,time:ht})
      while(path[0].time<ht-400) path.shift()
      if(!prev || dt<=0) return
      const dx=p.x-prev.x,dy=(p.y-prev.y)/aspect
      hand.speed=Math.hypot(dx,dy)/scale*1000/dt
      hand.direction=hand.speed<.6?'·':Math.abs(dx)>Math.abs(dy)?(dx>0?'→':'←'):(dy>0?'↓':'↑')
      if(!hand.ready && hand.speed<.7 && ht-hand.hit>300){
        hand.ready=true;path.splice(0,path.length-1)
      }
      // A sparse frame may span the entire stroke. Reject implausible jumps by distance.
      const moved=path.some(q=>ht-q.time<=260 && Math.hypot(p.x-q.x,(p.y-q.y)/aspect)>.48*scale)
      if(hand.ready && moved && hand.speed>2.6 && Math.hypot(dx,dy)<1.6*scale){
        event(i,ht);hand.ready=false;hand.hit=ht
        if(ht-data.arms[1-i].hit<=140) event(7,ht)
      }
    })
    if(!bothUp && data.arms.every(x=>x.raised)) event(8,ht)
  }
  return {data,update,pause,clear(){data.counts.fill(0);data.history=[]}}
}
