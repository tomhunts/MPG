import test from 'node:test'
import assert from 'node:assert/strict'
import {mapPose,previewTransform} from '../src/mapping.ts'
const body=()=>Array.from({length:33},()=>({x:.5,y:.5,visibility:.96}))
test('mirrored anatomical identity before, during and after crossing',()=>{
  const raw=body()
  for(const x of [.75,.5,.25,.75]){
    raw[15].x=x
    raw[16].x=1-x
    const {points,tracking}=mapPose(raw)
    assert.equal(tracking,'ok')
    assert.equal(points[4].x,1-x)
    assert.equal(points[5].x,x)
    const [a,,,,e]=previewTransform(640)
    assert.equal(a*x*640+e,points[4].x*640)
  }
})
test('partial, lost, recovered',()=>{
  const raw=body()
  raw[15].visibility=.1
  raw[16].x=1.2
  const result=mapPose(raw)
  assert.equal(result.tracking,'partial')
  assert.deepEqual(result.points.slice(4,6),[null,null])
  assert.equal(mapPose().tracking,'lost')
  assert.equal(mapPose(body()).tracking,'ok')
})

import {handTracker} from '../src/mapping.ts'
function hands(...items){
  return {
    landmarks:items.map(([,x])=>Array.from({length:21},()=>({x,y:.5}))),
    handedness:items.map(([categoryName,,score=1])=>[{categoryName,score}])
  }
}
test('one left hand crossing the center never activates the body-only right wrist',()=>{
  const track=handTracker()
  for(const x of [.8,.5,.2]){
    const {points,fingers}=track(body(),hands(['Left',x]))
    assert.equal(points[4].x,1-x)
    assert.equal(points[5],null)
    assert.equal(fingers[0].length,21)
  }
  assert.equal(track(body(),hands(['Right',.21,.6])).points[5],null)
  assert.equal(track([],hands()).tracking,'lost')
  assert.equal(track([],hands(['Right',.21,.6])).tracking,'lost')
})
test('two hands may cross and change detection order',()=>{
  const track=handTracker()
  track(body(),hands(['Left',.8],['Right',.2]))
  const {points}=track(body(),hands(['Right',.75],['Left',.25]))
  assert.equal(points[4].x,.75)
  assert.equal(points[5].x,.25)
  assert.equal(track(body(),hands(['Left',.25],['Right',.25,.9])).points[5],null)
})

import {combine} from '../src/mapping.ts'
test('independent results expire separately, pose-only wrists never replace missed hands in combined mode',()=>{
  const state=combine()
  state.pose(body(),0)
  assert.equal(state.read('pose',1).tracking,'ok')
  assert.equal(state.read('both',1).points[4],null)
  state.hand(hands(['Left',.75],['Right',.25]),300)
  assert.equal(state.read('both',301).tracking,'ok')
  assert.equal(state.read('both',510).tracking,'partial')
  assert.equal(state.read('hand',510).tracking,'ok')
  assert.equal(state.read('both',801).tracking,'lost')
  assert.equal(state.read('camera',801).tracking,'—')
})
