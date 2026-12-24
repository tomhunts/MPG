export type Point={x:number,y:number}
type Stage='practice'|'countdown'|'playing'|'finished'
export type Effect={at:number,point:Point,kind:'hit'|'miss'|'practice'}
export const duration=30000, lifetime=2000
export function geometry(w:number,h:number){
  const width=w-60,height=h-124
  return {width,height,radius:Math.max(22,Math.min(55,Math.min(width,height)*.105))}
}
export function contains(p:Point,center:Point,radius:number,width:number,height:number){
  return Math.hypot((p.x-center.x)*width,(p.y-center.y)*height)<=radius
}
export function game(random=Math.random){
  const s={
    stage:'practice' as Stage,paused:true,left:duration,delay:3000,
    target:{x:.5,y:.5},ttl:lifetime,shots:0,hits:0,expired:0,epoch:0,
    get score(){return this.hits*100},
    get accuracy(){return this.shots?Math.round(100*this.hits/this.shots)+'%':'未开火'}
  }
  let last=0,latestShot=-Infinity
  function spawn(){
    let point=s.target
    for(let i=0;i<8;i++){
      point={x:.13+random()*.74,y:.16+random()*.65}
      if(Math.hypot(point.x-s.target.x,point.y-s.target.y)>.26)break
    }
    s.target=point
    s.epoch++
  }
  function advance(now:number){
    if(now<=last)return
    let dt=now-last
    last=now
    if(s.paused || s.stage==='finished') return
    if(s.stage==='countdown'){
      const used=Math.min(dt,s.delay)
      dt-=used;s.delay-=used
      if(s.delay>0)return
      s.stage='playing'
      spawn()
    }
    if(s.stage!=='playing')return
    s.left=Math.max(0,s.left-dt)
    if(!s.left){
      s.stage='finished'
      s.epoch++
      return
    }
    s.ttl-=dt
    while(s.ttl<=0){
      s.expired++
      s.ttl+=lifetime
      spawn()
    }
  }
  function track(now:number,visible:boolean,armed:boolean){
    advance(now)
    if(s.stage==='finished')return
    if(!visible && !s.paused){s.paused=true;s.epoch++}
    else if(visible && armed && s.paused){s.paused=false;s.epoch++}
  }
  // Each camera frame carries the target epoch it saw at submission.
  function shoot(now:number,stamp:number,epoch:number,p:Point,w:number,h:number):Effect|undefined{
    advance(now)
    if(stamp<=latestShot || epoch!==s.epoch || s.paused ||
       s.stage==='countdown'||s.stage==='finished')return
    latestShot=stamp
    const {width,height,radius}=geometry(w,h)
    const practice=s.stage==='practice'
    const hit=contains(p,s.target,radius*(practice?1.3:1),width,height)
    if(!practice)s.shots++
    if(!hit)return {at:now,point:p,kind:'miss'}
    const point=s.target
    if(practice){
      s.stage='countdown'
      s.epoch++
    }else{
      s.hits++
      s.ttl=lifetime
      spawn()
    }
    return {at:now,point,kind:practice?'practice':'hit'}
  }
  return {s,advance,track,shoot}
}
export type GameState=ReturnType<typeof game>['s']
