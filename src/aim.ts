import {measure,trigger,type Trigger} from './trigger.ts'
type Position={x:number,y:number}
type Hands={landmarks:Position[][],handedness:{categoryName:string,score:number}[][]}
export type Aim={reason?:string,ghost?:Position,warning?:boolean,trigger?:Trigger,point?:Position,palm?:Position,side?:string,hint:string}
const clamp=(x:number)=>Math.min(1,Math.max(0,x))
const ids=[0,5,9,13,17]
export function aiming(){
  const gun=trigger()
  let locked='',candidate='',samples=0,last=-Infinity
  let arrived=-Infinity
  let filtered:Position|undefined
  let current:Aim={hint:'请举起一只手'}
  let hold:Position|undefined,holdUntil=-Infinity
  let edge='',outside=false,missingSince:number|undefined
  let velocity={x:0,y:0}
  function warning(reason:string,palm?:Position):Aim{
    outside=true
    hold=filtered=undefined
    return current={side:locked,palm,warning:true,reason,hint:'请将原手移回活动框内并保持稳定'}
  }
  function pause(hint:string,allowHold=false){
    gun.reset()
    samples=0
    edge=''
    missingSince=undefined
    if(outside) return warning(hint)
    if(allowHold && current.point){
      // Brief visual prediction only. Never feed predicted coordinates to the trigger.
      const ahead=Math.min(60, .035/(Math.hypot(velocity.x,velocity.y)||1))
      hold={x:clamp(current.point.x+velocity.x*ahead),y:clamp(current.point.y+velocity.y*ahead)}
      holdUntil=arrived+220
    }
    if(!allowHold || arrived>holdUntil) hold=undefined
    filtered=undefined
    velocity={x:0,y:0}
    current={hint,side:locked,ghost:hold,reason:hint}
    return current
  }
  function lost(hint:string){return pause(hint,true)}
  function missing(){
    const since=missingSince??arrived
    const leaving=!!edge
    const state=lost('未检测到手 · 请保持手部入镜')
    missingSince=since
    if(leaving || (locked && arrived-since>=600)) return warning('未检测到手')
    return state
  }
  function update(raw:Hands,time:number,range:number,smoothing:number,aspect=16/9,receivedAt=time){
    if(time<=last) return {...current,trigger:undefined}
    // Capture timestamps drive gesture physics. The UI watchdog measures
    // silence since delivery, never the sum of two inference durations.
    if(receivedAt-time>400) return pause('识别延迟过高')
    const gap=receivedAt-arrived
    arrived=receivedAt
    const dt=time-last
    last=time
    if(gap>400 && missingSince===undefined) pause('请重新举手')
    if(!raw.landmarks.length) return missing()
    missingSince=undefined
    if(raw.landmarks.length>1){
      // Two overlapping detections of the locked side can guide the display
      // only. Never infer a trigger from ambiguous hands.
      const [p,q]=raw.landmarks
      const duplicate=locked && !outside && raw.landmarks.length===2 &&
        [0,1].every(i=>raw.handedness?.[i]?.[0]?.categoryName===locked &&
          raw.handedness[i][0].score>=.65 && raw.landmarks[i].length===21) &&
        ids.every(i=>Math.hypot(p[i].x-q[i].x,(p[i].y-q[i].y)/aspect)<.065)
      const state=lost(duplicate?'同侧重叠检测 · 暂停射击':'检测到多只手 · 请只保留一只手')
      if(duplicate && hold){
        const x=1-ids.reduce((n,i)=>n+p[i].x+q[i].x,0)/10
        const y=ids.reduce((n,i)=>n+p[i].y+q[i].y,0)/10
        if(Math.max(Math.abs(x-.5),Math.abs(y-.5))<=range/2){
          const ghost={x:.5+(x-.5)/range,y:.5+(y-.5)/range}
          if(Math.hypot(ghost.x-hold.x,ghost.y-hold.y)<.18)
            return current={...state,ghost}
        }
      }
      return state
    }
    const hand=raw.landmarks[0],label=raw.handedness[0]?.[0]
    if(hand.length!==21 || !ids.every(i=>hand[i]?.x>=0 && hand[i].x<=1 && hand[i].y>=0 && hand[i].y<=1))
      return lost('掌心关键点不完整')
    if(!label || !['Left','Right'].includes(label.categoryName) || !(label.score>=.65))
      return lost('左右手识别不稳')
    if(locked && locked!==label.categoryName) return lost('手别不一致 · 请保持原手入镜')
    const palm={x:1-ids.reduce((s,i)=>s+hand[i].x,0)/5,y:ids.reduce((s,i)=>s+hand[i].y,0)/5}
    const dx=palm.x-.5,dy=palm.y-.5
    const excess=Math.max(Math.abs(dx),Math.abs(dy))-range/2
    // Confirm marginal exits twice. Keep the warning until three reliable in-frame samples.
    if(excess>1e-9 || (outside && excess>-.008)){
      const side=Math.abs(dx)>Math.abs(dy)?(dx>0?'右':'左'):(dy>0?'下':'上')
      outside=outside || !!edge || excess>.04
      edge=side
      gun.reset()
      samples=0
      hold=filtered=undefined
      return current={side:locked,palm,warning:outside,hint:outside?
        '掌心越界 · 请移回活动框内':'接近边界 · 暂停射击'}
    }
    edge=''
    if(candidate!==label.categoryName){candidate=label.categoryName;samples=0}
    // Reuse the same locked hand after a brief dropout. Trigger reset still
    // requires a fresh release before a new shot.
    if(locked && hold && arrived<=holdUntil) samples=2
    hold=undefined
    if(++samples<3){
      if(outside) return warning('正在确认回框',palm)
      return current={hint:'保持手势，正在确认',side:locked}
    }
    outside=false
    locked=candidate
    const target={x:clamp(.5+(palm.x-.5)/range),y:clamp(.5+(palm.y-.5)/range)}
    if(filtered && smoothing){
      const d=Math.hypot(target.x-filtered.x,target.y-filtered.y)
      // Keep a stationary anchor even at low frame rates. Motion accumulates
      // relative to the anchor, so deliberate slow movement still breaks free.
      const radius=smoothing>55?.009:.005
      const gain=Math.min(1,Math.max(0,(d-radius)/(radius*2)))
      const alpha=gain*(1-Math.exp(-dt*(1+Math.min(6,d*24))/smoothing))
      filtered={x:filtered.x+alpha*(target.x-filtered.x),y:filtered.y+alpha*(target.y-filtered.y)}
    }else filtered=target
    if(current.point && dt>0 && dt<220){
      velocity={x:(filtered.x-current.point.x)/dt,y:(filtered.y-current.point.y)/dt}
    }else velocity={x:0,y:0}
    const action=gun.sample(measure(hand,aspect),time)
    return current={hint:action.hint,trigger:action,point:filtered,palm,side:locked}
  }
  return {update,pause,diagnostics:gun.diagnostics,read(now:number){
    if(locked && missingSince!==undefined && now-missingSince>=600 && !outside) warning('未检测到手')
    if(edge && now-arrived>400 && !outside) warning('越界后跟踪中断')
    if(now-arrived>400 && (samples || current.ghost)) pause('跟踪中断，请重新举手')
    if(current.ghost && now>holdUntil) current={...current,ghost:undefined}
    return current
  }}
}
