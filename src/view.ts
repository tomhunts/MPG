import {previewTransform, type handTracker} from './mapping'
const canvas = document.querySelector('canvas')!
const ctx = canvas.getContext('2d')!
const edges = [[0,1],[0,2],[2,4],[1,3],[3,5],[0,6],[1,7],[6,7]]
export function clear(){
  ctx.clearRect(0,0,canvas.width,canvas.height)
}
export function draw(video:HTMLVideoElement,{points,fingers}:ReturnType<ReturnType<typeof handTracker>>,debug:boolean){
  const w=video.videoWidth,h=video.videoHeight
  if(!w || !h) return
  if(canvas.width!==w || canvas.height!==h){
    canvas.width=w
    canvas.height=h
  }
  ctx.save()
  ctx.setTransform(...previewTransform(w))
  ctx.drawImage(video,0,0,w,h)
  ctx.restore()
  const r=Math.min(w,h)*.052
  ctx.save()
  ctx.lineWidth=r*.09
  ctx.strokeStyle='white'
  ctx.shadowColor='#071324'
  ctx.shadowBlur=5
  if(debug){
    for(const [i,j] of edges){
      const a=points[i],b=points[j]
      if(!a || !b) continue
      ctx.beginPath()
      ctx.moveTo(a.x*w,a.y*h)
      ctx.lineTo(b.x*w,b.y*h)
      ctx.stroke()
    }
    points.forEach((p,i)=>{
      if(!p || ((i===4 || i===5) && fingers[i-4])) return
      ctx.beginPath()
      ctx.arc(p.x*w,p.y*h,r*.17,0,2*Math.PI)
      ctx.fillStyle='#142134'
      ctx.fill()
      ctx.stroke()
      ctx.fillStyle='white'
      ctx.font='bold '+r*.45+'px monospace'
      ctx.fillText(Math.round(p.confidence*100)+'%',p.x*w+r*.25,p.y*h-(i===4||i===5?1.3:.3)*r)
    })
  }
  for(const side of [0,1]){
    const wrist=points[4+side], shoulder=points[side]
    if(!wrist || !fingers[side]) continue
    const raised=shoulder && wrist.y<shoulder.y
    const color=side?'#ff9269':'#58f5dc'
    ctx.save()
    const joints=fingers[side]
    if(debug && joints){
      ctx.strokeStyle=color
      ctx.lineWidth=Math.max(2,r*.1)
      ctx.beginPath()
      for(const chain of [[0,1,2,3,4],[0,5,6,7,8],[5,9,10,11,12],[9,13,14,15,16],[13,17,18,19,20],[17,0]]){
        const start=joints[chain[0]]
        ctx.moveTo(start.x*w,start.y*h)
        for(const i of chain.slice(1)) ctx.lineTo(joints[i].x*w,joints[i].y*h)
      }
      ctx.stroke()
      ctx.fillStyle='white'
      for(const p of joints){
        ctx.beginPath()
        ctx.arc(p.x*w,p.y*h,r*.105,0,Math.PI*2)
        ctx.fill()
      }
      ctx.strokeStyle='white'
    }
    ctx.translate(wrist.x*w,wrist.y*h)
    if(debug) ctx.scale(.66,.66)
    ctx.fillStyle=color
    ctx.shadowColor=color
    ctx.shadowBlur=raised?r*.9:0
    ctx.globalAlpha=raised?1:.82
    ctx.beginPath()
    if(side) ctx.roundRect(-r,-r,2*r,2*r,r*.32)
    else ctx.arc(0,0,r,0,Math.PI*2)
    ctx.fill()
    ctx.stroke()
    ctx.shadowBlur=0
    ctx.fillStyle='#071324'
    ctx.textAlign='center'
    ctx.textBaseline='middle'
    ctx.font='900 '+r*1.2+'px sans-serif'
    ctx.fillText(side?'R':'L',0,1)
    ctx.restore()
  }
  ctx.restore()
}
