import {useState,useEffect} from 'react'
import {names,roles,role,paths,missions,art,stats,type Unit,type RecordRow} from '../shared/rules'
import {history,battle} from './storage'
import {AnalysisBridge} from './Analysis'
export function HeroCard({u,remove,change,lead}:{u:Unit,remove:()=>void,change:()=>void,lead?:()=>void}){
 const r=role(u),s=stats(u)
 return <article>
  <div className="cap"><small>{roles[r]}　/　四转</small><button aria-label={'移除'+names[u.id]} onClick={remove}>×</button></div>
  <img src={art(u)} alt={names[u.id]}/>
  <h2>{names[u.id]}</h2>
  <button className="switch" onClick={change}>{paths[r][u.path]}　⇄</button>
  <div className="attr">攻 {s.atk}　防 {s.guard}　疗 {s.heal}</div>
  {lead?<button className="front" onClick={lead}>设为领队</button>:<small>◆　领队　◆</small>}
 </article>
}
export function Roster({team,toggle}:{team:Unit[],toggle:(id:number)=>void}){
 const [tab,set]=useState(0)
 return <section className="roster"><div className="tabs"><h3>英雄名册</h3>{roles.map((r,i)=><button key={r} aria-pressed={i===tab} onClick={()=>set(i)}>{r}</button>)}</div>
 <div className="choices">{names.slice(tab*4,tab*4+4).map((n,i)=>{
 const id=tab*4+i,u=team.find(t=>t.id===id)
 return <button key={id} aria-pressed={!!u} onClick={()=>toggle(id)}><img alt="" src={art(u??{id,path:0})}/><span>{n}<small>{u?'已上阵 · 移除':'加入队伍 ＋'}</small></span></button>
 })}</div></section>
}
export function Report({row,close}:{row:RecordRow,close:()=>void}){
 const [turn,set]=useState(0),{rounds,win}=row.result
 const done=turn===rounds.length-1,r=rounds[turn]
 useEffect(()=>{if(!done){const t=setTimeout(()=>set(turn+1),920);return ()=>clearTimeout(t)}},[turn,done])
 return <div className="veil"><section className="sheet"><small>{missions[row.stage].name}　/　{row.source}</small>
 <h1>{done?win?'远征胜利':'远征失利':'第 '+(turn+1)+' 回合'}</h1>
 <div className="party">{row.team.map(u=><img key={u.id} src={art(u)} alt={names[u.id]}/>)}</div>
 {['我方体力','敌方体力'].map((n,i)=><label key={n}>{n}　{[r.hp,r.enemy][i]}<progress max={i?missions[row.stage].hp:150} value={i?r.enemy:r.hp}/></label>)}
 <p>造成伤害 {r.damage}　 承伤 {r.hit}　 治疗 {r.heal}</p>
 {done&&<p>{win?'用时 '+rounds.length+' 回合，余血 '+r.hp+'。':r.hp?'回合用尽，尝试切换进攻分支。':'队伍倒下，考虑增加减伤或治疗。'}</p>}
 <button className="gold" onClick={()=>done?close():set(rounds.length-1)}>{done?'返回整备':'跳至结算'}</button>
 </section></div>
}
export function App(){
 const [team,set]=useState<Unit[]>([{id:2,path:0},{id:6,path:0},{id:14,path:1}])
 const [stage,pick]=useState(0),[log,save]=useState<RecordRow[]>([]),[row,view]=useState<RecordRow>(),[open,show]=useState(false),[busy,wait]=useState(false),[note,say]=useState('')
 useEffect(()=>{history().then(save).catch(()=>say('本机未开放战报存储'))},[])
 function remove(id:number){set(team.filter(u=>u.id!==id));say('')}
 function toggle(id:number){
  if(team.some(u=>u.id===id))return remove(id)
  if(team.length===3)return say('队伍已满，点英雄右上角 × 腾出位置')
  set([...team,{id,path:0}]);say('')
 }
 async function fight(){
  if(busy||team.length!==3)return
  wait(true);say('')
  try{
   const entry={team,stage,time:Date.now(),...await battle({team,stage})}
   view(entry)
   try{save(await history(entry))}catch{say('此战未写入本机数据库')}
  }finally{wait(false)}
 }
 return <main>
 <header><div><small>ABYSS　/　TACTICS</small><h1>深渊酒馆 <em>远征战术室</em></h1></div><button onClick={()=>show(true)}>战报簿　{log.length}</button></header>
 <fieldset disabled={busy}><div className="layout"><div className="team">
 {team.map((u,i)=><HeroCard key={u.id} u={u} remove={()=>remove(u.id)} change={()=>set(team.map(v=>v===u?{...v,path:1-v.path}:v))} lead={i?()=>set([u,...team.filter(v=>v!==u)]):undefined}/>)}
 {Array.from({length:3-team.length},(_,i)=><article key={'slot'+i} className="empty">＋<p>从名册中选择英雄</p></article>)}
 </div><aside><small>EXPEDITION　/　0{stage+1}</small><h2>远征目标</h2>
 <nav>{missions.map((m,i)=><button key={i} aria-pressed={i===stage} onClick={()=>pick(i)}>{m.name}<span>{m.hp} HP</span></button>)}</nav>
 <p>{missions[stage].tip}</p>
 <AnalysisBridge team={team}/>
 <button className="gold" disabled={team.length!==3||busy} onClick={fight}>{busy?'正在结算…':'开始远征　→'}</button></aside></div>
 <div className="notice" role="status">{note||'点击职业名切换分支　 /　 每三回合敌人重击，法师追加 18 点伤害'}</div>
 <Roster team={team} toggle={toggle}/></fieldset>
 {open&&<div className="veil"><section className="sheet"><button className="right" onClick={()=>show(false)}>关闭</button><h2>最近二十场</h2>
 {!log.length&&<p>完成远征后可在这里复盘</p>}
 {log.map(e=><div className="entry" key={e.time}><div>{missions[e.stage].name} · {e.result.win?'胜利':'失利'}<small>{e.team.map(u=>names[u.id]).join(' / ')}　{e.source}</small></div>
 <button onClick={()=>{show(false);view(e)}}>回放</button>
 <button onClick={()=>{set(e.team);pick(e.stage);show(false);say('已恢复该场阵容')}}>套用阵容</button></div>)}</section></div>}
 {row&&<Report row={row} close={()=>view(undefined)}/>}
 </main>
}
