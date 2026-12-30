declare const wx: { getStorageSync(key:string):string; setStorageSync(key:string,value:string):void };

type SpriteRef=[sheet:string, frame:number, cols:number, rows:number]
type Recruit={uid:number,c:number,r:number,xp:number,pos:number,path:number|null,gear?:number[],god?:number,bs:{id:number,l:number}[]}
type StatBonus=Partial<Record<'health'|'attack'|'armor'|'range'|'moveRate'|'attackRate'|'healing',number>>
declare const abyssWxNativeBuild:boolean
declare const resourcePaths: Record<string,string>
declare function paintRankCelWx(...args:unknown[]):boolean
declare var abyssWebMedia:typeof mediaLoader
interface HTMLImageElement { assetSource?: string; lining?:HTMLImageElement }
interface HTMLAudioElement { abyssSource?:string }
interface HTMLElement { _pages?:Element; _count?:number }
declare namespace mountMap {
 let dispose:(()=>void)|null
 let repaint:(()=>void)|null
 let revealRecruit:(h:Recruit)=>{x:number,y:number}
}
declare namespace bindDevourDrag { let cancel:()=>void }
declare namespace msg { let timer:number }

interface BattleReport {
 win:boolean;time:number;alive:number;total:number;wave?:number
 stats:{name:string;pos:number;uid:number;survived:boolean;skills:Record<string,number>;dmg:number;taken:number;heal:number;steelLayers?:number}[]
 timePts?:number;lifePts?:number;qPts?:number;score?:number;reward?:string;xpGain?:number
}
