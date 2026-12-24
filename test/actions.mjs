import test from 'node:test'
import assert from 'node:assert/strict'
import {engine} from '../src/actions.ts'
import {project} from '../src/calibration.ts'

function rig(span=.2){
  const m=engine()
  let t=0
  function feed({x=.5,y=0,left=x-span*.55,right=x+span*.55,wy=.68+y,missing=false}={},n=1){
    while(n--){
      t+=100
      const points=[[x-span/2,.38+y],[x+span/2,.38+y],null,null,[left,wy],[right,wy],[x-.05,.7+y],[x+.05,.7+y]].map(p=>p&&({x:p[0],y:p[1]}))
      if(missing) points[4]=null
      m.update({points,ht:t,bt:t},t,1.6)
    }
  }
  function init(){
    feed({},9)
    feed({left:.14,right:.86,wy:.38},9)
    feed({wy:.2},9)
    feed({},8)
    assert.ok(m.data.live)
  }
  return {feed,init,m}
}
test('three stable poses, calibrated reach at two distances',()=>{
  for(const span of [.15,.24]){
    const {init,m}=rig(span)
    init()
    const c=m.data.range
    assert.deepEqual(project({x:.14,y:.2},c),{x:0,y:0})
    assert.deepEqual(project({x:.86,y:.7},c),{x:1,y:1})
    assert.ok(m.data.counts.every(n=>n===0))
  }
})
test('calibration requires continuous visibility and a centered body',()=>{
  const {feed,m}=rig()
  feed({x:.7},10);feed({},5);feed({missing:true});feed({},4)
  assert.equal(m.data.step,0)
})
test('fast swing once, hold, slow return and rearm',()=>{
  const {feed,m,init}=rig()
  init()
  feed({left:.2},15)
  for(let i=1;i<=19;i++)feed({left:.2+i*.01})
  assert.equal(m.data.counts[0],1)
  feed({left:.18,right:.82},10)
  assert.deepEqual(m.data.counts.slice(0,2),[2,1])
  assert.equal(m.data.counts[7],1)
})
test('side movement and squat are latched until neutral',()=>{
  const {feed,m,init}=rig()
  init();feed({x:.38},8);feed({},5);feed({x:.62},8);feed({},5);feed({y:.15},8)
  assert.deepEqual(m.data.counts.slice(2,5),[1,1,1])
})
test('occlusion cancels motion history, raised hands require neutral recovery',()=>{
  const {feed,m,init}=rig()
  init();feed({missing:true},4);feed({wy:.2},10)
  assert.equal(m.data.live,false)
  feed({},8)
  assert.ok(m.data.counts.every(n=>n===0))
  feed({wy:.28},8)
  assert.deepEqual(m.data.counts.slice(5,7),[1,1])
  assert.equal(m.data.counts[8],1)
  m.clear();assert.equal(m.data.history.length,0)
})
