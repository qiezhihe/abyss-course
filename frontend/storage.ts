import type {RecordRow,Order,Result} from '../shared/rules'
import {settle} from '../shared/rules'
export async function history(row?:RecordRow):Promise<RecordRow[]>{
 const db=await new Promise<IDBDatabase>((resolve,reject)=>{
  const req=indexedDB.open('abyss-tactics',1)
  req.onupgradeneeded=()=>req.result.createObjectStore('log',{autoIncrement:true})
  req.onsuccess=()=>resolve(req.result)
  req.onerror=()=>reject(req.error)
 })
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('log','readwrite'),s=tx.objectStore('log')
  if(row)s.add(row)
  const list:RecordRow[]=[]
  const cur=s.openCursor(null,'prev')
  cur.onsuccess=()=>{const c=cur.result;if(c){if(list.length<20)list.push(c.value);else c.delete();c.continue()}}
  tx.oncomplete=()=>{db.close();resolve(list)}
  tx.onabort=()=>{db.close();reject(tx.error)}
 })
}
type Room={on:(name:string,fn:(r:Result,from:string|null)=>void)=>void,send:(order:unknown)=>void,leave:()=>void}
export async function battle(o:Order){
 const sdk=(window as any).patch
 try{
  if(sdk?.rooms){
   const result=await cloud<Result>(o)
   return {result,source:"Patch 云端"}
  }
  if(import.meta.env.DEV){
   const r=await fetch('/api/battle',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(o),signal:AbortSignal.timeout(3000)})
   if(r.ok)return {result:await r.json() as Result,source:"Node 服务"}
  }
 }catch{}
 return {result:settle(o),source:"离线演练"}
}

export function cloud<T>(o:unknown){
 const sdk=(window as any).patch
   return new Promise<T>((resolve,reject)=>{
    let closed=false,room:Room|undefined
    const finish=(r?:T)=>{if(closed)return;closed=true;clearTimeout(t);room?.leave();r?resolve(r):reject()}
    const t=setTimeout(()=>finish(),7000)
    sdk.rooms.create({max:1}).then((r:Room)=>{
     if(closed){r.leave();return}
     room=r;r.on("message",(v,from)=>{if(from==null)finish(v as T)});r.send(o)
    }).catch(()=>finish())
   })
}
