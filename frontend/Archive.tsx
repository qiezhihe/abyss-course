import {useEffect,useRef,useState} from 'react'
import {createApp,h} from 'vue'
import {recent,type Entry} from './records'
export function DamageChart({entry}:{entry:Entry}){
 const ref=useRef<HTMLDivElement>(null)
 useEffect(()=>{
  const max=Math.max(...entry.stats.map(s=>s.dmg),1)
  const app=createApp({render:()=>h('section',entry.stats.map((s,i)=>h('div',{key:i,class:'barline'},[
   h('span',s.name),h('progress',{value:s.dmg,max}),h('span',Math.round(s.dmg)+' 伤害　'+Math.round(s.taken)+' 承伤　'+Math.round(s.heal)+' 治疗')
  ])))})
  app.mount(ref.current!)
  return ()=>app.unmount()
 },[entry])
 return <div ref={ref}/>
}
export function Archive(){
 const [rows,set]=useState(recent)
 useEffect(()=>{const update=()=>set(recent());window.addEventListener('archive-update',update);return ()=>window.removeEventListener('archive-update',update)},[])
 return <main><small>ABYSS　/　ARCHIVE</small><h1>远征档案</h1><p>本机最近 30 场远征　·　每场按最高伤害归一显示</p>
 {!rows.length&&<p>从酒馆开始新游戏，完成一场战斗后再来查看。</p>}
 {rows.map(e=><section key={e.key} className="roster" style={{marginTop:18}}>
 <small>第 {e.wave} 波　 /　{e.win?'胜利':'失利'}　 /　{e.time} 秒　 /　{e.source}</small>
 <h2 style={{margin:'12px 0'}}>输出最高　{e.mvp}</h2><DamageChart entry={e}/>
 <p>总伤害 {e.damage}　 总承伤 {e.taken}　 总治疗 {e.healing}</p>
 </section>)}</main>
}
