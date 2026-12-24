export type Entry={time:number,type:string,[key:string]:unknown}

// Fixed-size ring. No video, storage writes or JSON serialization during play.
export function journal(capacity=3600){
  const rows:Entry[]=[]
  let total=0,enabled=false
  function add(row:Entry){
    if(!enabled) return
    rows[total++%capacity]=row
  }
  return {
    add,
    toggle(on:boolean,time:number){
      if(enabled===on)return
      if(on)enabled=true
      add({time,type:on?'record-start':'record-stop'})
      enabled=on
    },
    clear(){rows.length=0;total=0},
    get enabled(){return enabled},
    get size(){return rows.length},
    snapshot(){
      const head=total>capacity?total%capacity:0
      return {schema:1,clock:'performance.now() ms',coordinates:'MediaPipe raw normalized x,y,z; point and palm mirrored',
        overwritten:total-rows.length,entries:rows.slice(head).concat(rows.slice(0,head))}
    }
  }
}

export function settings(cameraWidth:number,cameraHeight:number,playWidth:number,hz=60){
  const width=Math.min(cameraWidth,playWidth)
  return {phase:'实战',hz,width,height:Math.round(width*cameraHeight/cameraWidth)}
}
