import test from 'node:test'
import assert from 'node:assert/strict'
import {aiming} from '../src/aim.ts'
import {measure,trigger} from '../src/trigger.ts'

function hand(angle,flip=false,aspect=1){
  const h=Array.from({length:21},()=>({x:.5,y:.5}))
  const r=angle*Math.PI/180
  h[2]={x:.3,y:.5};h[3]={x:.4,y:.5}
  h[4]={x:.4+.1*Math.cos(r),y:.5+.1*aspect*Math.sin(r)}
  if(flip)h.forEach(p=>p.x=1-p.x)
  return h
}
test('both hands: angle is independent of aspect and other fingers',()=>{
 for(const aspect of [1,16/9,4/3])for(const flip of [true,false]){
  for(const angle of [0,26,27,50,90]){
    const h=hand(angle,flip,aspect)
    h[8].y=.9
    assert.ok(Math.abs(measure(h,aspect).angle-angle)<1e-5)
  }
 }
 const h=hand(0)
 h[4]={...h[3]}
 assert.equal(measure(h,1),null)
 h[4].z=.1
 assert.equal(measure(h,1).angle,90)
})
test('fires at exactly 30 percent on first frame, no repeat until 20 percent',()=>{
 const g=trigger()
 let t=0
 const shoot=deg=>g.sample(measure(hand(deg),1),t+=40)
 assert.ok(shoot(0).armed)
 assert.equal(shoot(26.99).shot,false)
 assert.ok(shoot(27).shot)
 assert.equal(shoot(55).shot,false)
 assert.equal(shoot(19).armed,false)
 assert.equal(shoot(27).shot,false)
 assert.ok(shoot(18).armed)
 assert.ok(shoot(28).shot)
 assert.equal(g.sample({angle:40},t).shot,false)
})
test('no shot on bent entry, invalid data or stale input',()=>{
 const g=trigger()
 assert.equal(g.sample({angle:35},10).shot,false)
 g.sample({angle:0},20)
 g.sample(null,40)
 assert.equal(g.sample({angle:35},60).shot,false)
 g.sample({angle:0},80)
 assert.equal(g.sample({angle:35},600).shot,false)
})
test('both startup and restart allow immediate shooting once locked, with recovery protection',()=>{
 for(let round=0;round<2;round++){
  const a=aiming()
  let t=0
  const feed=(angle,dx=0)=>a.update({landmarks:[hand(angle).map(p=>({...p,x:p.x+dx}))],handedness:[[{categoryName:'Left',score:.99}]]},t+=50,.6,55,1)
  feed(0);feed(0)
  const start=feed(0)
  assert.ok(start.trigger.armed)
  for(let i=0;i<20;i++)assert.equal(feed(0,.001*(-1)**i).point.x,start.point.x)
  assert.equal(feed(27).trigger.shot,true)
  assert.ok(feed(30,.36).warning)
  feed(40);feed(40)
  assert.equal(feed(40).trigger.shot,false)
  feed(0)
  assert.equal(feed(28).trigger.shot,true)
 }
})
