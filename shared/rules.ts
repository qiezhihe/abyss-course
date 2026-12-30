export const names="桶盾门卫 灰塔守望 黑棘侯爵 彩窗骑士 渡鸦猎手 霜羽游侠 夜潮弓手 月冕射手 余烬学徒 雾语术士 寒星织者 雷庭贤者 提灯侍者 银铃修士 烛海祭司 晨星圣使".split(" ")
export const roles=["盾兵","弓手","法师","牧师"]
export const paths=[["不落壁垒","破军战帅"],["天鹰猎王","万羽箭侯"],["焚星法尊","极夜冰贤"],["长夜圣卫","晨曦圣牧"]]
export const missions=[{name:"酒窖守卫",hp:310,atk:38,tip:"稳住前排，八回合内击破守卫。"},{name:"熔铁监工",hp:398,atk:49,tip:"监工重击很强，试试盾兵和牧师。"},{name:"长夜提灯人",hp:520,atk:48,tip:"提灯人耐久极高，留意进攻与治疗的平衡。"}]
export type Unit={id:number,path:number}
export type Order={team:Unit[],stage:number}
export const role=(u:Unit)=>Math.floor(u.id/4)
export const art=(u:Unit)=>'./assets/career/h'+u.id+'-p'+u.path+'-r4.png'
export function stats(u:Unit){
 const r=role(u),p=u.path,n=u.id%4
 return {atk:[12,27,31,10][r]+2*n+p*5,guard:Math.max(0,[16,3,1,5][r]+3-n-p*3),heal:r===3?10+p*5:0}
}
export function totals(team:Unit[]){
 const v=team.map(stats)
 const sum=(k:keyof ReturnType<typeof stats>)=>v.reduce((s,u)=>s+u[k],0)
 return {atk:sum('atk'),guard:sum('guard')+(team.length&&role(team[0])===0?6:0),heal:sum('heal')}
}
export function valid(x:unknown):x is Order{
 const o=x as Order
 return !!o&&Number.isInteger(o.stage)&&!!missions[o.stage]&&Array.isArray(o.team)&&o.team.length===3&&
 o.team.every(u=>u&&Number.isInteger(u.id)&&u.id>=0&&u.id<16&&[0,1].includes(u.path))&&new Set(o.team.map(u=>u.id)).size===3
}
export function settle(o:Order){
 if(!valid(o))throw Error("阵容无效")
 const m=missions[o.stage],s=totals(o.team),rounds=[]
 let hp=150,enemy=m.hp
 for(let i=1;i<=8&&hp>0&&enemy>0;i++){
  const burst=i%3===0
  const damage=Math.min(enemy,s.atk+(burst?o.team.filter(u=>role(u)===2).length*18:0))
  enemy-=damage
  const hit=enemy?Math.min(hp,Math.max(5,m.atk+(burst?24:0)-s.guard)):0
  hp-=hit
  const heal=hp&&enemy?Math.min(150-hp,s.heal):0
  hp+=heal
  rounds.push({hp,enemy,damage,hit,heal})
 }
 return {rounds,win:enemy===0}
}
export type Result=ReturnType<typeof settle>
export type RecordRow=Order&{time:number,result:Result,source:string}

