type Joint={x:number,y:number,z?:number}
type Thumb={angle:number}
export type Trigger={angle?:number,progress?:number,hint:string,armed:boolean,shot:boolean}
export const FIRE_PERCENT=30
const RELEASE_PERCENT=20

// MediaPipe 2 → 3 → 4: MCP, IP and tip. z uses the same scale as x.
export function measure(hand:Joint[],aspect:number):Thumb|null{
  if(!(aspect>0) || ![2,3,4].every(i=>{
    const p=hand[i]
    return p && Number.isFinite(p.z??0) && p.x>=0 && p.x<=1 && p.y>=0 && p.y<=1
  })) return null
  const segment=(a:Joint,b:Joint)=>[b.x-a.x,(b.y-a.y)/aspect,(b.z??0)-(a.z??0)]
  const u=segment(hand[2],hand[3]),v=segment(hand[3],hand[4])
  const a=Math.hypot(...u),b=Math.hypot(...v)
  if(Math.min(a,b)<.005) return null
  const dot=u.reduce((sum,x,i)=>sum+x*v[i],0)/(a*b)
  return {angle:Math.acos(Math.min(1,Math.max(-1,dot)))*180/Math.PI}
}

export function trigger(){
  let armed=false,last=-Infinity
  function reset(){armed=false}
  function sample(t:Thumb|null,time:number):Trigger{
    if(time<=last)return {armed,shot:false,hint:'等待新帧'}
    if(time-last>400) reset()
    last=time
    if(!t){
      reset()
      return {armed,shot:false,hint:'请让镜头看清拇指两节'}
    }
    // 90 degrees is 100%. Re-arm below a separate threshold to prevent chatter.
    const percent=Math.min(100,t.angle/90*100)
    if(percent<=RELEASE_PERCENT+1e-8) armed=true
    const shot=armed && percent>=FIRE_PERCENT-1e-8
    if(shot) armed=false
    const progress=Math.floor(percent*10+1e-7)/10
    const hint=shot?'已开火':armed?'待发 · 弯曲拇指开火':'伸直拇指复位'
    return {angle:t.angle,progress,hint,armed,shot}
  }
  return {reset,sample,diagnostics:()=>({armed,firePercent:FIRE_PERCENT,releasePercent:RELEASE_PERCENT})}
}
