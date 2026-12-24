import {geometry,contains,lifetime,type Effect,type GameState} from './game'
import type {Aim} from './aim'
const field=document.querySelector<HTMLCanvasElement>('#field')!
const ctx=field.getContext('2d')!
const preview=document.querySelector<HTMLCanvasElement>('#preview')!
const cam=preview.getContext('2d')!
const bg=document.createElement('canvas')
const g=bg.getContext('2d')!
let w=0,h=0
function landscape(){
  w=field.clientWidth;h=field.clientHeight
  const ratio=Math.min(2,devicePixelRatio)
  bg.width=field.width=w*ratio
  bg.height=field.height=h*ratio
  g.scale(ratio,ratio)
  const sky=g.createLinearGradient(0,0,0,h)
  for(const [v,c] of [[0,'#081527'],[.47,'#14395b'],[.62,'#21767f'],[.74,'#102741'],[1,'#071323']] as const) sky.addColorStop(v,c)
  g.fillStyle=sky;g.fillRect(0,0,w,h)
  let seed=57
  const rand=()=> (seed=seed*16807%2147483647)/2147483647
  for(let i=0;i<300;i++){
    g.fillStyle='rgba(190,242,255,'+rand()*.65+')'
    g.fillRect(rand()*w,rand()*h*.61,1.4,1.4)
  }
  const sun=h*.102
  g.save()
  g.beginPath();g.arc(.72*w,.43*h,sun,0,Math.PI*2);g.clip()
  const glow=g.createLinearGradient(0,.32*h,0,.54*h)
  glow.addColorStop(0,'#ffe1a8');glow.addColorStop(1,'#ff7956')
  g.fillStyle=glow
  for(let i=0;i<24;i++)g.fillRect(.72*w-sun,.43*h-sun+i*sun/12,sun*2,sun/12*Math.min(1.1,(25-i)/14))
  g.restore()
  for(let k=0;k<3;k++){
    g.beginPath();g.moveTo(0,h*.65)
    for(let j=0;j<=60;j++){
      const f=j/60
      const y=.54+k*.05-.12*Math.abs(2*f-1)+.04*Math.sin(f*13+k*2)-rand()*.055
      g.lineTo(w*f,y*h)
    }
    g.lineTo(w,h*.65);g.fillStyle=['#26506e','#153350','#0b2037'][k];g.fill()
  }
  g.strokeStyle='#50ddde38'
  g.beginPath()
  for(let i=-22;i<=22;i++){
    g.moveTo(w*.5+i*w*.025,h*.65);g.lineTo(w*.5+i*w*.14,h)
  }
  for(let i=0;i<12;i++){
    const y=h*(.65+.35*(i/11)**2)
    g.moveTo(0,y);g.lineTo(w,y)
  }
  g.stroke()
  for(const x of [30,w-30])for(const y of [74,h-50]){
    g.strokeStyle='#92e8ff88';g.beginPath();g.arc(x,y,10,0,2*Math.PI);g.stroke()
    g.fillStyle='#92e8ff';g.fillRect(x-2,y-2,4,4)
  }
}
function ring(radius:number,color:string,weight:number,fraction=1){
  ctx.strokeStyle=color
  ctx.lineWidth=weight
  ctx.beginPath()
  ctx.arc(0,0,radius,-Math.PI/2,Math.PI*(2*fraction-.5))
  ctx.stroke()
}
function target(r:number,life:number,hot:boolean){
  ctx.save()
  const accent=hot?'#66ffce':'#ff694b'
  ctx.shadowBlur=22;ctx.shadowColor=accent
  ctx.fillStyle='#081a30'
  ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.fill()
  ctx.shadowBlur=0
  ring(r*.94,'#fff2dc',r*.12)
  ring(r*.76,accent,r*.24)
  ring(r*.52,'#fff2dc',r*.18)
  ring(r*.32,accent,r*.2)
  ring(r*.11,'#fff2dc',r*.21)
  ring(r+7,'#001a32aa',5)
  ring(r+7,life<.25?'#ffbc45':'#a1fff0',3,life)
  ctx.restore()
}
export function paint(a:Aim,idle=false,flash?:Effect,game?:GameState){
  if(field.clientWidth!==w || field.clientHeight!==h) landscape()
  ctx.drawImage(bg,0,0)
  const {width,height,radius}=geometry(w,h)
  const p=a.point??a.ghost??{x:.5,y:.5}
  ctx.save()
  ctx.scale(field.width/w,field.height/h)
  if(game && (game.stage==='practice'||game.stage==='playing')){
    const practice=game.stage==='practice'
    const r=radius*(practice?1.3:1)
    ctx.save()
    ctx.translate(30+game.target.x*width,74+game.target.y*height)
    target(r,practice?1:game.ttl/lifetime,!!a.point && contains(p,game.target,r,width,height))
    ctx.restore()
  }
  if(flash){
    const hit=flash.kind!=='miss'
    const t=Math.min(1,(performance.now()-flash.at)/(hit?520:230))
    ctx.save()
    ctx.translate(30+flash.point.x*width,74+flash.point.y*height)
    ctx.globalAlpha=1-t
    if(hit){
      ring(radius*(1+t),'#b6ffed',3)
      ctx.fillStyle='#fff'
      ctx.textAlign='center'
      ctx.font='bold 26px system-ui'
      ctx.shadowColor='#081322';ctx.shadowBlur=5
      ctx.fillText(flash.kind==='hit'?'+100':'命中',0,-radius*.55-35*t)
      ctx.shadowBlur=0
    }
    for(let i=0;i<(hit?16:6);i++){
      ctx.rotate(Math.PI/(hit?8:3))
      ctx.fillStyle=i%2?'#ffd090':'#8cffdf'
      const distance=hit?radius*(.7+t*(i%3+1)*.8):23+t*18
      ctx.fillRect(distance,0,hit?12:6,hit?4:2)
    }
    ctx.restore()
  }
  if((!a.point&&!a.ghost&&!idle) || game?.stage==='finished'){
    ctx.restore()
    return
  }
  ctx.translate(30+p.x*(w-60),74+p.y*(h-124))
  if(flash?.kind==='miss'){
    const scale=1-.34*Math.sin(Math.PI*Math.min(1,(performance.now()-flash.at)/230))
    ctx.scale(scale,scale)
  }
  if(a.ghost) ctx.globalAlpha=.5
  ctx.strokeStyle=idle||a.ghost?'#c8e7f2':flash?'#ffc171':a.trigger?.armed?'#68ffda':'#e4f4ff'
  ctx.shadowColor='#03121e';ctx.shadowBlur=5;ctx.lineWidth=2.5
  ctx.beginPath();ctx.arc(0,0,17,0,Math.PI*2);ctx.stroke()
  for(let i=0;i<4;i++){
    ctx.rotate(Math.PI/2);ctx.beginPath();ctx.moveTo(10,0);ctx.lineTo(25,0);ctx.stroke()
  }
  ctx.fillStyle='white';ctx.beginPath();ctx.arc(0,0,3,0,Math.PI*2);ctx.fill()
  ctx.restore()
}
export function mirror(video:HTMLVideoElement|null,a:Aim,range:number){
  if(!video){cam.clearRect(0,0,480,270);return}
  const w=480,h=Math.round(w*video.videoHeight/video.videoWidth)
  if(preview.height!==h) preview.height=h
  cam.setTransform(-1,0,0,1,w,0)
  cam.drawImage(video,0,0,w,h)
  cam.resetTransform()
  cam.lineWidth=3;cam.strokeStyle=a.warning?'#ff485e':'#65ffda'
  cam.strokeRect(w*(1-range)/2,h*(1-range)/2,w*range,h*range)
  if(a.palm){
    cam.beginPath();cam.arc(a.palm.x*w,a.palm.y*h,10,0,Math.PI*2)
    cam.fillStyle=a.warning?'#ff485e':'#65ffda';cam.fill();cam.strokeStyle='#081a2b';cam.stroke()
  }
}
