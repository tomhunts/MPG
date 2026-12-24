import {cpSync,existsSync,readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
cpSync('node_modules/@mediapipe/tasks-vision/wasm','public/wasm',{recursive:true})
for(const [name,model,hash] of [
  ['pose','pose_landmarker/pose_landmarker_lite','59929e1d1ee95287735ddd833b19cf4ac46d29bc7afddbbf6753c459690d574a'],
  ['hand','hand_landmarker/hand_landmarker','fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1']
]){
  if(name==='pose' && !process.argv.includes('--lab')) continue
  const path='public/'+name+'.task'
  const data=existsSync(path)?readFileSync(path):Buffer.from(await (await fetch(
    'https://storage.googleapis.com/mediapipe-models/'+model+'/float16/1/'+model.split('/')[1]+'.task'
  )).arrayBuffer())
  if(createHash('sha256').update(data).digest('hex')!==hash)
    throw Error('模型校验失败，请检查网络并移除 '+path+' 后重试')
  if(!existsSync(path)) writeFileSync(path,data)
}

// Classic workers allow MediaPipe's WASM loader to use importScripts.
import ts from 'typescript'
cpSync('node_modules/@mediapipe/tasks-vision/vision_bundle.mjs','public/vision.mjs')
writeFileSync('public/inference.js',ts.transpileModule(readFileSync('src/inference.ts','utf8'),{
  compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}
}).outputText)
if(process.argv.includes('--build')){
  for(const file of ['vision.mjs','inference.js','hand.task','wasm']){
    cpSync('public/'+file,'.aim-public/'+file,{recursive:true})
  }
}
