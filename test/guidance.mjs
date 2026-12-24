import test from 'node:test'
import assert from 'node:assert/strict'
import {guidance} from '../src/guidance.ts'

test('brief changes cannot interrupt instructions; confirmed warnings take priority',()=>{
 const show=guidance()
 assert.equal(show('请举手',0),'请举手')
 for(let i=1;i<=18;i++)assert.equal(show(i%2?'手势不稳':'请举手',100*i),'请举手')
 assert.equal(show('手势不稳',1900),'请举手')
 assert.equal(show('手势不稳',2400),'手势不稳')
 assert.equal(show('越界',2420,true),'越界')
 assert.equal(show('请回框',2430),'请回框')
})
