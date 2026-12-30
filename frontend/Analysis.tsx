import {useEffect,useRef} from 'react'
import {createApp,defineComponent,h,shallowRef,type PropType} from 'vue'
import {totals,role,type Unit} from '../shared/rules'
export const Analysis=defineComponent({
 props:{team:{type:Array as PropType<Unit[]>,required:true}},
 setup(props){
  return ()=>{
   const s=totals(props.team)
   return h('section',{class:'analysis'},[
    h('div',{class:'metrics'},['攻击','减伤','回复'].map((label,i)=>h('span',[label,h('b',[s.atk,s.guard,s.heal][i])]))),
    h('p',!props.team.length?'从下方选取三位英雄':role(props.team[0])!==0?'建议让盾兵领队，额外减伤 6 点':s.heal?'盾兵领队 · 牧师持续治疗':'盾兵领队 · 每回合额外减伤 6 点')
   ])
  }
 }
})
export function AnalysisBridge({team}:{team:Unit[]}){
 const node=useRef<HTMLDivElement>(null)
 const state=useRef(shallowRef(team))
 useEffect(()=>{
  const app=createApp({render:()=>h(Analysis,{team:state.current.value})})
  app.mount(node.current!)
  return ()=>app.unmount()
 },[])
 useEffect(()=>{state.current.value=team},[team])
 return <div ref={node}/>
}
