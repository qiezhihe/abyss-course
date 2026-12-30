import {type Expedition,isRecord,summarize} from '../shared/records'
import {cloud} from './storage'
export type Entry=Expedition&ReturnType<typeof summarize>&{source:string}
export function recent():Entry[]{
 try{return JSON.parse(localStorage.getItem('tavern.history')||'[]').filter(isRecord)}catch{return []}
}
export async function record(raw:Expedition){
 const e={key:crypto.randomUUID(),wave:raw.wave,win:raw.win,time:raw.time,stats:raw.stats.map(({name,dmg,taken,heal})=>({name,dmg,taken,heal}))}
 if(!isRecord(e))return
 const save=(v:Entry)=>{
  const all=[v,...recent().filter(x=>x.key!==e.key)].slice(0,30)
  localStorage.setItem('tavern.history',JSON.stringify(all))
  window.dispatchEvent(new Event('archive-update'))
 }
 const local={...e,...summarize(e),source:'本机'}
 save(local)
 try{
  if((window as any).patch?.rooms){
   const result=await cloud<ReturnType<typeof summarize>>(e)
   if(result.mvp)save({...e,...result,source:'Patch 云端'})
  }else if(import.meta.env.DEV){
   const r=await fetch('/api/expedition',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(e),signal:AbortSignal.timeout(3000)})
   if(r.ok)save({...e,...await r.json()})
  }
 }catch{/* 本机记录已先行写入 */}
}
