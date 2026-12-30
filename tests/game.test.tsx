// @vitest-environment jsdom
import 'fake-indexeddb/auto'
import {it,expect,vi,afterEach} from 'vitest'
import {act} from 'react'
import {createRoot} from 'react-dom/client'
import {createApp,nextTick} from 'vue'
import {App,HeroCard,Roster,Report} from '../frontend/App'
import {Analysis,AnalysisBridge} from '../frontend/Analysis'
import {history} from '../frontend/storage'
import {settle,valid,totals} from '../shared/rules'
import server from '../backend/room'
Object.assign(globalThis,{IS_REACT_ACT_ENVIRONMENT:true})
const team=[{id:2,path:0},{id:6,path:0},{id:14,path:1}]
const order={team,stage:0}
const row={...order,result:settle(order),time:10,source:'test'}
const div=document.createElement('div')
const click=(el:Element)=>act(()=>{(el as HTMLElement).click()})
const mount=(node:React.ReactNode)=>{
 const root=createRoot(div)
 act(()=>root.render(node))
 after.push(()=>act(()=>root.unmount()))
 return root
}
const after:(()=>void)[]=[]
afterEach(()=>{after.splice(0).forEach(f=>f());div.replaceChildren()})
it('HeroCard 分支按钮仅触发一次回调',()=>{
 const change=vi.fn()
 mount(<HeroCard u={team[1]} remove={vi.fn()} change={change}/>)
 click(div.querySelector('.switch')!)
 expect(change).toHaveBeenCalledTimes(1)
 expect(div.querySelector('img')!.src).toContain('h6-p0-r4')
})
it('Roster 按职业过滤后仍返回原始编号',()=>{
 const toggle=vi.fn()
 mount(<Roster team={team} toggle={toggle}/>)
 click(div.querySelectorAll('.tabs button')[2]);click(div.querySelector('.choices button')!)
 expect(toggle).toHaveBeenCalledWith(8)
})
it('Analysis 盾兵领队加成',()=>{
 const app=createApp(Analysis,{team});app.mount(div)
 expect(div.querySelectorAll('b')[1].textContent).toBe('30')
 app.unmount()
})
it('AnalysisBridge 重排后更新 Vue 数据并可卸载',async()=>{
 const root=mount(<AnalysisBridge team={team}/>)
 act(()=>root.render(<AnalysisBridge team={[...team].reverse()}/>))
 await nextTick()
 expect(div.querySelectorAll('b')[1].textContent).toBe('24')
})
it('Report 跳过播放仍显示正确结局',()=>{
 mount(<Report row={row} close={vi.fn()}/>)
 click(div.querySelector('button')!)
 expect(div.textContent).toContain('远征胜利')
})
it('App 缺人时禁止出战',async()=>{
 mount(<App/>)
 click(div.querySelector('.cap button')!)
 expect(div.querySelector<HTMLButtonElement>('.gold')!.disabled).toBe(true)
 await act(async()=>{await history()})
})
it('后端拒绝重复英雄和越界关卡',()=>{
 const send=vi.fn()
 server.message({send},{id:'p'},{team:[team[0],team[0],team[1]],stage:0})
 expect(send).toHaveBeenCalledWith({error:'invalid_order'},{to:'p'})
 expect(valid({...order,stage:3})).toBe(false)
 expect(valid({...order,team:[...team.slice(1),{id:16,path:1}]})).toBe(false)
})
it('合法结算仅发回请求人，忽略伪造伤害',()=>{
 const send=vi.fn()
 server.message({send},{id:'p'},{...order,atk:9999})
 expect(send).toHaveBeenCalledWith(row.result,{to:'p'})
 expect(totals(team).atk).toBe(66)
 expect(row.result.rounds).toHaveLength(5)
 expect(row.result.rounds.at(-1)!.hit).toBe(0)
})
it('八回合上限和生命下界',()=>{
 const result=settle({stage:2,team:[0,1,2].map(id=>({id,path:0}))})
 expect(result.win).toBe(false)
 expect(result.rounds.length).toBe(8)
 expect(result.rounds.every(r=>r.hp>=0&&r.hp<=150)).toBe(true)
})
it('IndexedDB 只保留最近 20 条且逆序',async()=>{
 for(let i=0;i<22;i++)await history({...row,time:i})
 const log=await history()
 expect([log.length,log[0].time,log.at(-1)!.time]).toEqual([20,21,2])
})

import {Archive,DamageChart} from '../frontend/Archive'
import {summarize,isRecord} from '../shared/records'
const event={key:'test-0001',wave:1,win:true,time:5,stats:[{name:'夜潮弓手',dmg:88,heal:0,taken:7}]}
const entry={...event,...summarize(event),source:'本机'}
it('DamageChart 绘制真实远征输出',()=>{
 mount(<DamageChart entry={entry}/>)
 expect(div.querySelector('progress')!.value).toBe(88)
})
it('Archive 从本机恢复战斗摘要',()=>{
 localStorage.setItem('tavern.history',JSON.stringify([entry]))
 mount(<Archive/>)
 expect(div.textContent).toContain('夜潮弓手')
 expect(div.textContent).toContain('总承伤 7')
})
it('远征记录拒绝负伤害，房间返回最高输出',()=>{
 expect(isRecord({...event,stats:[{...event.stats[0],dmg:-1}]})).toBe(false)
 const send=vi.fn()
 server.message({send},{id:'p'},event)
 expect(send).toHaveBeenCalledWith(summarize(event),{to:'p'})
})
