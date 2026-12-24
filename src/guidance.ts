// Gate text only. Tracking, warnings and shot eligibility use raw observations.
export function guidance(){
  let shown='',candidate='',since=0,changed=-Infinity,warning=false
  return (text:string,now:number,alert=false)=>{
    if(candidate!==text){candidate=text;since=now}
    if(!shown || alert || warning || (now-since>=450 && now-changed>=850)){
      if(shown!==text) changed=now
      shown=text
    }
    warning=alert
    return shown
  }
}
