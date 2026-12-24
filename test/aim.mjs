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
   assert.deepEqual(feed(hand(x?.18:.82,y?.82:.18,side)).point,{x,y})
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
 assert.equal(feed(hand(.1),3,105).point.x,1)
})
