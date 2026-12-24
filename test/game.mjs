import test from 'node:test'
import assert from 'node:assert/strict'
import {game,geometry,contains} from '../src/game.ts'

const center={x:.5,y:.5}
const away={x:0,y:0}
function fixture(){
 const g=game(()=>.25)
 g.track(0,true,true)
 const shot=(t,p=g.s.target,epoch=g.s.epoch,stamp=t)=>g.shoot(t,stamp,epoch,p,800,600)
 return {...g,shot}
}
function live(){
 const f=fixture()
 f.shot(100)
 f.advance(3100)
 return f
}
test('practice and countdown do not contribute to score',()=>{
 const {s,shot,advance}=fixture()
 assert.equal(shot(50,away).kind,'miss')
 assert.equal(shot(100,center).kind,'practice')
 assert.equal(shot(200),undefined)
 assert.equal(s.shots,0)
 advance(3099);assert.equal(s.delay,1)
 advance(3100);assert.equal(s.stage,'playing')
 assert.equal(s.left,30000)
})
test('one shot cannot pass through two targets; misses keep target and ttl',()=>{
 const {s,shot}=live()
 const old=s.epoch
 assert.equal(shot(3300,away).kind,'miss')
 assert.equal(s.epoch,old)
 assert.equal(s.ttl,1800)
 assert.equal(shot(3400).kind,'hit')
 assert.equal(shot(3450,s.target,old),undefined)
 assert.equal(shot(3500,s.target,s.epoch,3400),undefined)
 assert.equal(s.score,100);assert.equal(s.shots,2);assert.equal(s.accuracy,'50%')
})
test('expired frame cannot hit replacement, time up wins over last shot',()=>{
 const {s,shot}=live()
 assert.equal(shot(5100),undefined)
 assert.equal(s.expired,1)
 assert.equal(s.shots,0)
 assert.equal(shot(33100),undefined)
 assert.equal(s.stage,'finished')
 assert.equal(s.accuracy,'未开火')
 assert.equal(shot(33101),undefined)
})
test('pause freezes both clocks and requires rearming; restart has no history',()=>{
 const {s,shot,track,advance}=live()
 shot(3200)
 const old=s.epoch
 track(3300,false,false)
 advance(13300);track(13400,true,false)
 assert.ok(s.paused);assert.equal(s.left,29800);assert.equal(s.ttl,1900)
 track(13500,true,true)
 assert.equal(shot(13600,s.target,old),undefined)
 assert.equal(s.ttl,1800)
 assert.equal(fixture().s.score,0)
})
test('draw and hit test share circular pixel geometry across aspect ratios',()=>{
 for(const [w,h] of [[800,650],[360,330],[1360,480]]){
  const {width,height,radius}=geometry(w,h)
  assert.ok(contains({x:.5+(radius-.01)/width,y:.5},center,radius,width,height))
  assert.ok(!contains({x:.5,y:.5+(radius+.01)/height},center,radius,width,height))
 }
})
