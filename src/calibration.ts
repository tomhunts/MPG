export type XY={x:number,y:number}
export type Sample={center:number,span:number,shoulder:number,hip:number,wrists:XY[]}
export type Range=Sample & {left:number,right:number,top:number,bottom:number}
export const steps=['自然站立，双手放在腰侧','双臂向两侧舒适展开','双手举过肩膀，保持入镜']
export function calibrator(){
  let step=0,anchor:Sample|undefined,start=0,n=0
  let base:Sample,left=0,right=1
  function interrupt(){anchor=undefined;n=0}
  function accept(s:Sample,time:number,aspect:number){
    const {span,center,shoulder,hip,wrists:[l,r]}=s
    let hint=''
    if(span>.36 || hip>.96 || shoulder<.14) hint='请往后退一点'
    else if(span<.105 || hip-shoulder<.14) hint='请靠近一点，正对相机'
    else if(Math.abs(center-.5)>.1) hint='请移到画面中央'
    else if(step && (Math.abs(center-base.center)>base.span*.3 || Math.abs(span-base.span)>base.span*.35))
      hint='回到原站位，或重新校准'
    else if(step===0 && (Math.min(l.y,r.y)<shoulder+.05 || l.x>=r.x)) hint=steps[0]
    else if(step===1 && (l.x>center-span || r.x<center+span || Math.max(l.y,r.y)>shoulder+.14)) hint=steps[1]
    else if(step===2 && Math.max(l.y,r.y)>shoulder-.06) hint=steps[2]
    if(hint){interrupt();return {step,hint,progress:0}}
    if(!anchor || Math.abs(anchor.center-center)>span*.15 ||
       anchor.wrists.some((p,i)=>Math.hypot(p.x-s.wrists[i].x,(p.y-s.wrists[i].y)/aspect)>span*.28)){
      anchor=s;start=time;n=0
    }
    n++
    const progress=Math.min(1,(time-start)/650,n/3)
    let range:Range|undefined
    if(progress>=1){
      if(step===0) base=s
      if(step===1){left=l.x;right=r.x}
      if(step===2){
        range={...base,left,right,top:Math.max(l.y,r.y),bottom:Math.max(base.hip,...base.wrists.map(p=>p.y))}
      }
      interrupt()
      step++
    }
    return {step,progress:progress===1?0:progress,hint:steps[step]??'放下双手，回到中央',range}
  }
  return {accept,interrupt}
}
const clamp=(v:number)=>Math.min(1,Math.max(0,v))
export function project(p:XY,c:Range){
  const dx=p.x-c.center
  return {x:clamp(.5+.5*dx/(dx<0?c.center-c.left:c.right-c.center)),y:clamp((p.y-c.top)/(c.bottom-c.top))}
}
