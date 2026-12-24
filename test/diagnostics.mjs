import test from 'node:test'
import assert from 'node:assert/strict'
import {journal,settings} from '../src/diagnostics.ts'

test('logging is opt-in, bounded and chronological across wrap, pause and clear',()=>{
 const j=journal(3)
 j.add({time:0,type:'frame'})
 assert.equal(j.size,0)
 j.toggle(true,1)
 j.add({time:2,type:'frame'})
 j.add({time:3,type:'marker'})
 j.toggle(false,4)
 j.add({time:5,type:'frame'})
 assert.deepEqual(j.snapshot().entries.map(e=>e.time),[2,3,4])
 assert.equal(j.snapshot().overwritten,1)
 j.clear()
 assert.equal(j.size,0)
 assert.equal(j.snapshot().overwritten,0)
})
test('starts at game frequency without upscaling',()=>{
 assert.deepEqual(settings(1280,720,480),{phase:'实战',hz:60,width:480,height:270})
 assert.equal(settings(320,240,640).height,240)
})
test('comparison mode keeps input resolution fixed while capping inference',()=>{
 assert.deepEqual(settings(1280,720,480,15),{phase:'实战',hz:15,width:480,height:270})
})
