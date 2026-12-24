type Position={x:number,y:number}
type Hands={landmarks:Position[][],handedness:{categoryName:string,score:number}[][]}
export type Aim={point?:Position,palm?:Position,side?:string,hint:string}
const clamp=(x:number)=>Math.min(1,Math.max(0,x))
const ids=[0,5,9,13,17]
export function aiming(){
  let locked='',candidate='',samples=0,last=-Infinity
  let filtered:Position|undefined
  let current:Aim={hint:'请举起一只手'}
  function pause(hint:string){
    samples=0
    filtered=undefined
    current={hint,side:locked}
    return current
  }
  function update(raw:Hands,time:number,range:number,smoothing:number){
    if(time<=last) return current
    const dt=time-last
    last=time
    if(dt>400) pause('请重新举手')
    if(!raw.landmarks.length) return pause('请将手掌移入画面')
    if(raw.landmarks.length>1) return pause('请只保留一只手')
    const hand=raw.landmarks[0],label=raw.handedness[0]?.[0]
    if(hand.length!==21 || !label || !['Left','Right'].includes(label.categoryName) || label.score<.65 ||
       !ids.every(i=>hand[i].x>=0 && hand[i].x<=1 && hand[i].y>=0 && hand[i].y<=1))
      return pause('请正对镜头张开手掌')
    if(locked && locked!==label.categoryName) return pause('请换回原手，或点「重新选手」')
    if(candidate!==label.categoryName){candidate=label.categoryName;samples=0}
    if(++samples<3) return current={hint:'保持张手，正在确认'}
    locked=candidate
    const palm={x:1-ids.reduce((s,i)=>s+hand[i].x,0)/5,y:ids.reduce((s,i)=>s+hand[i].y,0)/5}
    const target={x:clamp(.5+(palm.x-.5)/range),y:clamp(.5+(palm.y-.5)/range)}
    if(filtered && smoothing){
      const d=Math.hypot(target.x-filtered.x,target.y-filtered.y)
      const alpha=1-Math.exp(-dt*(1+Math.min(6,d*24))/smoothing)
      filtered={x:filtered.x+alpha*(target.x-filtered.x),y:filtered.y+alpha*(target.y-filtered.y)}
    }else filtered=target
    return current={hint:'移动掌心控制准星',point:filtered,palm,side:locked}
  }
  return {update,pause,read(now:number){
    if(now-last>400 && samples) pause('跟踪中断，请重新举手')
    return current
  }}
}
