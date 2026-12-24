import {journal} from './diagnostics'
const log=journal()
const button=(id:string)=>document.querySelector<HTMLButtonElement>('#'+id)!
const toggle=button('record'),save=button('export'),clear=button('clearLog'),mark=button('mark')
const count=document.querySelector<HTMLElement>('#entries')!
let marks=0
function refresh(){
  toggle.textContent=log.enabled?'停止记录':'开始记录'
  toggle.setAttribute('aria-pressed',String(log.enabled))
  count.textContent=(log.enabled?'记录中 · ':'')+log.size+' 条 · '+marks+' 次标记'
  mark.disabled=!log.enabled
  save.disabled=clear.disabled=!log.size
}
toggle.onclick=()=>{
  log.toggle(!log.enabled,performance.now())
  refresh()
}
mark.onclick=()=>{
  log.add({type:'marker',time:performance.now(),id:++marks})
  refresh()
}
clear.onclick=()=>{log.clear();marks=0;refresh()}
save.onclick=()=>{
  const blob=new Blob([JSON.stringify(log.snapshot())],{type:'application/json'})
  const link=document.createElement('a')
  link.download='motionplay-'+new Date().toISOString().replace(/[:.]/g,'-')+'.json'
  link.href=URL.createObjectURL(blob)
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),30000)
}
refresh()
setInterval(()=>{if(log.enabled)refresh()},500)
export default log
