export type Fighter={name:string,dmg:number,taken:number,heal:number}
export type Expedition={key:string,wave:number,win:boolean,time:number,stats:Fighter[]}
const amount=(n:number)=>Number.isFinite(n)&&n>=0&&n<=1e15
export function isRecord(x:unknown):x is Expedition{
 const e=x as Expedition
 return !!e&&typeof e.key==='string'&&/^[a-z0-9-]{8,60}$/.test(e.key)&&typeof e.win==='boolean'&&Number.isSafeInteger(e.wave)&&e.wave>0&&e.wave<1e7&&amount(e.time)&&Array.isArray(e.stats)&&e.stats.length>0&&e.stats.length<=15&&e.stats.every(s=>s&&typeof s.name==='string'&&s.name.length>0&&s.name.length<=32&&[s.dmg,s.taken,s.heal].every(amount))
}
export function summarize(e:Expedition){
 const sum=(k:'dmg'|'taken'|'heal')=>Math.round(e.stats.reduce((n,u)=>n+u[k],0))
 return {damage:sum('dmg'),healing:sum('heal'),taken:sum('taken'),mvp:e.stats.reduce((a,b)=>a.dmg>=b.dmg?a:b).name}
}
