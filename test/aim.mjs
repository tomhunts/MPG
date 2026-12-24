import test from 'node:test'
import assert from 'node:assert/strict'
import {aiming} from '../src/aim.ts'
const hand=(x=.5,y=.5,categoryName='Left')=>({
  landmarks:[Array.from({length:21},()=>({x,y}))],handedness:[[{categoryName,score:.96}]]
})
function rig(){
  const aim=aiming()
  let time=0
  return {aim,feed(raw,n=1,smooth=0){
    while(n--)aim.update(raw,time+=50,.6,smooth)
    return aim.read(time)
  }}
}
test('both hands map center and mirrored corners; fingertip does not steer',()=>{
 for(const side of ['Left','Right']){
  const {feed}=rig()
  const raw=hand(.5,.5,side)
  raw.landmarks[0][8].x=.01
  assert.deepEqual(feed(raw,3).point,{x:.5,y:.5})
  for(const x of [0,1])for(const y of [0,1])
   assert.deepEqual(feed(hand(x?.2:.8,y?.8:.2,side)).point,{x,y})
 }
})
test('stale frames, two hands, missing hand and side changes cannot take control',()=>{
 const {aim,feed}=rig()
 assert.equal(feed(hand(),2).point,undefined)
 assert.ok(feed(hand()).point)
 assert.equal(feed({landmarks:[[],[]]}).point,undefined)
 assert.equal(feed(hand(.5,.5,'Right'),4).point,undefined)
 assert.ok(feed(hand(),3).point)
 assert.equal(feed({landmarks:[]}).point,undefined)
 assert.ok(feed(hand(),3).point)
 assert.equal(aim.read(1500).point,undefined)
})
test('smoothing attenuates small moves and resets after loss',()=>{
 const {feed}=rig()
 feed(hand(),3)
 const x=feed(hand(.51),1,105).point.x
 assert.ok(x<.5 && x>.484)
 feed({landmarks:[]})
 assert.equal(feed(hand(.2),3,105).point.x,1)
})
test('each edge stops fire immediately, red needs confirmation; missing hand is not an edge',()=>{
 const {feed}=rig()
 for(const [x,y] of [[.19,.5],[.81,.5],[.5,.19],[.5,.81]]){
   assert.ok(feed(hand(),3).point)
   const first=feed(hand(x,y))
   assert.equal(first.warning,false)
   assert.equal(first.point,undefined)
   const a=feed(hand(x,y))
   assert.equal(a.warning,true)
   assert.equal(a.point,undefined)
   assert.equal(a.trigger,undefined)
 }
 feed(hand(),3)
 assert.ok(!feed({landmarks:[]}).warning)
})
test('dropouts, label flips and low confidence pause without false red or firing',()=>{
 const weak=hand()
 weak.handedness[0][0].score=.4
 for(const raw of [weak,hand(.5,.5,'Right'),{landmarks:[]},{landmarks:[[],[]]}]){
  const {feed,aim}=rig()
  const stable=feed(hand(),3)
  const a=feed(raw)
  assert.deepEqual(a.ghost,stable.point)
  assert.ok(!a.warning && !a.point && !a.trigger)
  assert.ok(feed(hand()).point)
  feed(raw,6)
  assert.ok(!aim.read(600).ghost && !aim.read(600).warning)
 }
})
test('an isolated outside estimate does not turn red; reentry is stable',()=>{
 const {feed}=rig()
 feed(hand(),3)
 assert.equal(feed(hand(.19)).warning,false)
 assert.ok(!feed(hand()).warning)
 assert.equal(feed(hand(.19)).warning,false)
 assert.equal(feed(hand(.19)).warning,true)
 assert.equal(feed(hand(.201)).warning,true)
 assert.ok(feed(hand(.22)).warning)
 assert.ok(!feed(hand(.22),2).warning)
})
test('warning survives moving round corners, prolonged disappearance and unstable re-entry',()=>{
 const {feed,aim}=rig()
 feed(hand(),3)
 assert.ok(feed(hand(.1)).warning)
 for(const h of [hand(.5,.91),{landmarks:[]},hand(.5,.5,'Right'),{landmarks:[[],[]]}]){
  const a=feed(h,5)
  assert.ok(a.warning && !a.point && !a.trigger && !a.ghost)
 }
 assert.ok(aim.read(3000).warning)
 assert.ok(feed(hand(),2).warning)
 assert.ok(feed({landmarks:[]}).warning)
 assert.ok(feed(hand(),2).warning)
 assert.ok(feed(hand()).point)
})
test('short in-frame loss stays neutral, prolonged absence and exit followed by loss alert',()=>{
 const {feed}=rig()
 feed(hand(),3)
 assert.ok(!feed({landmarks:[]},6).warning)
 assert.ok(feed({landmarks:[]},8).warning)
 feed(hand(),3)
 assert.ok(!feed(hand(.19)).warning)
 assert.ok(feed({landmarks:[]}).warning)
})
test('visual prediction is bounded and never enables shooting',()=>{
 const {feed}=rig()
 feed(hand(),3)
 const p=feed(hand(.4)).point
 const a=feed({landmarks:[]})
 assert.ok(a.ghost.x>p.x && a.ghost.x-p.x<=.03501)
 assert.ok(!a.trigger && !a.point)
})
test('a slow but steady inference stream must not time out between deliveries',()=>{
 const a=aiming()
 for(let i=0;i<8;i++){
   const t=i*260
   const r=a.update(hand(),t,.6,55,16/9,t+258)
   const between=a.read(t+510)
   if(i>=2){assert.ok(r.point);assert.ok(between.point)}
 }
 assert.equal(a.read(7*260+659).point,undefined)
 assert.equal(a.update(hand(),8*260,.6,55,16/9,8*260+420).point,undefined)
})
test('overlapping same-side detections guide the ghost only and cannot fire',()=>{
 const {feed}=rig()
 feed(hand(),3)
 const a=hand(.49),b=hand(.48)
 const r=feed({landmarks:[...a.landmarks,...b.landmarks],handedness:[...a.handedness,...b.handedness]})
 assert.ok(r.ghost.x>.5)
 assert.ok(!r.trigger && !r.point)
 assert.ok(feed(hand()).point)
})
