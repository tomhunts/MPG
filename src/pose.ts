type Kind='pose'|'hand'
export function pipeline(kind:Kind,device:string,onState:(s:string)=>void,
  onResult:(data:{result:any,time:number,ms:number})=>void){
  let timer=0
  let arm=()=>{}
  let worker:Worker
  let ready=false,busy=false,next=0,closed=false
  function run(target:string){
    onState(target+' 加载中')
    const active=worker=new Worker('/inference.js')
    function fail(error:unknown){
      if(closed || active!==worker) return
      clearTimeout(timer)
      console.warn(kind,target,error)
      ready=busy=false
      active.terminate()
      if(target==='GPU') run('CPU')
      else onState('加载或推理失败')
    }
    arm=()=>{
      if(target==='GPU') timer=window.setTimeout(()=>fail('GPU 响应超时'),5000)
    }
    arm()
    active.onerror=fail
    active.onmessage=({data})=>{
      if(closed || active!==worker) return
      clearTimeout(timer)
      if(data.error) return fail(data.error)
      if(data.ready){
        ready=true
        onState(device!==target?'CPU 回退':target)
      }else{
        busy=false
        onResult(data)
      }
    }
    active.postMessage({kind,device:target})
  }
  run(device)
  // One in-flight frame per detector. Missed deadlines never build up a queue.
  async function offer(video:HTMLVideoElement,time:number,width:number,height:number,hz:number){
    if(!ready || busy || closed || time<next-2) return
    const interval=1000/hz
    next=Math.max(next+interval,time+interval*.5)
    busy=true
    const active=worker
    try{
      const bitmap=await createImageBitmap(video,{resizeWidth:width,resizeHeight:height,resizeQuality:'low'})
      if(closed || active!==worker) return bitmap.close()
      arm()
      active.postMessage({bitmap,time},[bitmap])
    }catch(error){
      busy=false
      if(!closed) onState('取帧失败')
      console.warn(error)
    }
  }
  return {offer,canAccept:(now:number)=>ready && !busy && !closed && now>=next-2,close(){closed=true;clearTimeout(timer);worker.terminate()}}
}
