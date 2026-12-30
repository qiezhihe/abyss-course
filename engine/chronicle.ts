"use strict";

const chronicleNativeWx=typeof abyssWxNativeBuild!=="undefined"&&abyssWxNativeBuild===true;
const isChronicleMyth=hero=>Number.isInteger(hero?.god)&&hero.god>=0&&hero.god<pantheon.length;
const chronicleGroups=["远征","招募","培养","经营"];
function buildChronicle(){
 const entries=[];
 function add(group,id,title,goal,metric,targets=[1],reward="",story=""){
  entries.push({group,id,title,goal,metric,targets,reward,story});
 }
 add(0,"flawless","初露锋芒","无阵亡赢得一场战斗","flawless",[1],"新远征开局 +3 金币","点名时，每个名字都有人应。领队把第一封报平安的信挂在酒馆门外。");
 add(0,"boss-5","破桶之夜","击败第 5 波首领","best",[5],"解锁橡桶护箍","独眼酿酒师倒下后，失踪的送货人指向更深处的旧水道。");
 add(0,"wave-10","深渊远征者","通过第 10 波","best",[10],"新远征开局 +3 酒馆券","第十道闸门开启，避难的人们终于望见了下城的灯。");
 add(0,"depth","更深一层","最高通关波数","best",[1,5,10,20,30,40,60,100]);
 add(0,"victories","钟声未歇","累计赢得战斗","victories",[5,20,50,100,250]);
 add(0,"long-vigil","长夜守望","累计赢得 150 场战斗，并突破第 30 波。","long-vigil");
 add(0,"no-loss","全员归来","累计无阵亡获胜","flawless",[3,10,25,50]);
 add(0,"perfect","满分战报","以 12 分完成战斗","perfect",[1,5,15,30]);
 add(0,"quick","疾风扫阵","在 10 秒内获胜","quick");
 add(0,"solo","一人当关","仅派一名英雄并获胜","solo");
 add(0,"survivor","最后一盏灯","仅剩一名英雄存活时获胜，开战至少两人","survivor");
 add(0,"full-party","全阵列席","至少六名英雄出战并全员存活获胜","full-party");
 add(0,"three-captains","三旗同辉","用三位不同领队获得过胜利","captains",[3]);
 for(const [wave,title] of [[15,"第三道封印"],[20,"地窖之下"],[25,"长夜深处"],[30,"深渊回声"],[35,"余烬之门"],[40,"八重首领"]] as const){
  add(0,"boss-"+wave,title,"击败第 "+wave+" 波首领","best",[wave]);
 }
 add(1,"rolls","摇杆常客","累计完成普通摇奖","rolls",[5,25,75,150,300]);
 add(1,"recruits","酒馆名册","累计招募英雄","recruits",[5,20,50,100,200]);
 add(1,"line-count","连线不断","累计结算中奖连线","lines",[5,25,75,150]);
 add(1,"multi-line","转轮共鸣","单盘最多结算连线数，含移列追加","multi-line",[2,3,4,6,8]);
 add(1,"legend","传奇来客","累计招募传说英雄","legend",[1,5,15,30]);
 add(1,"myth-first","神话初临","解锁任意 1 位神话英雄（只需 1 位）","myth-first");
 add(1,"wild","万能牌破局","结算一条包含万能牌的连线","wild");
 add(1,"shift","拨杆巧手","通过移列额外招募英雄","shift",[1,5,15,30]);
 add(1,"special","红蜡招募令","完成一次悬赏特别招募","special");
 names.forEach((name,id)=>add(1,"met-"+id,"结识 · "+name,"招募过「"+name+"」","met-"+id));
 add(2,"training","薪火相传","累计通过吸收获得培养经验","training",[5,25,75,150]);
 add(2,"skills","技艺传承","累计通过吸收继承、替换或升级技能","skills",[1,5,15,30]);
 add(2,"skill-master","炉火纯青","通过吸收将一个技能升到 4 级","skill-master");
 add(2,"hero-level","百炼之身","达成最高英雄等级","hero-level",[4,8,12,16,24]);
 paths.forEach((branches,role)=>branches.forEach((stages,branch)=>{
  add(2,"path-"+role+"-"+branch,stages.at(-1)+"之路","沿「"+stages[0]+"」路线完成转职","path-"+role+"-"+branch,[1,2,3,4]);
 }));
 add(3,"quests","悬赏老手","累计完成悬赏","quests",[1,5,15,30,60]);
 add(3,"gold","地窖金库","单局持有金币纪录","gold",[20,50,100,200]);
 add(3,"tickets","柜台常客","单局持有酒馆券纪录","tickets",[5,15,30,50]);
 add(3,"purchases","讨价还价","累计从商店购买装备","purchases",[1,5,15,30]);
 add(3,"gear","满载行囊","单局同时装备的最大件数","gear",[1,3,6]);
 add(3,"hexes","徽章收藏家","单局同时持有的最多海克斯（含备用）","hexes",[1,3,5,8]);
 add(3,"hex-gold","铜币叮当","累计通过海克斯获得金币","hex-gold",[1,10,30,80]);
 return entries;
}
const chronicleTotals=profile=>profile.chronicle.stats;
function chronicleValue(entry){
 if(entry.metric==="long-vigil"){
  const stats=chronicleTotals(profile);
  return Number((stats.victories??0)>=150&&profile.best>=30&&(stats["battle-seconds"]??0)>=18000);
 }
 return entry.metric==="best"?profile.best??0:chronicleTotals(profile)[entry.metric]??0;
}
function chronicleRanks(entry){
 return entry.targets.filter(target=>chronicleValue(entry)>=target).length;
}
let battlePlaySeconds=0;
function recordBattlePlay(seconds){
 battlePlaySeconds+=seconds;
 if(battlePlaySeconds<1)return;
 const whole=Math.floor(battlePlaySeconds);
 battlePlaySeconds-=whole;
 recordChronicle("battle-seconds",whole);
 const total=chronicleTotals(profile)["battle-seconds"];
 if(total%30<whole)save();
}
function recordChronicle(metric,amount=1,maximum=false){
 const stats=chronicleTotals(profile);
 stats[metric]=maximum?Math.max(stats[metric]??0,amount):(stats[metric]??0)+amount;
}
function recordHeroChronicle(hero){
 recordChronicle("hero-level",level(hero),true);
 if(mastery(hero))recordChronicle("path-"+hero.c+"-"+hero.path,mastery(hero),true);
}
function recordRecruitChronicle(result){
 const won=result.extraLines??wins(result.grid);
 recordChronicle("recruits",result.recruited.length);
 if(result.recruited.some(isChronicleMyth))recordChronicle("myth-first",1,true);
 recordChronicle("legend",result.recruited.filter(h=>h.r===3).length);
 result.recruited.filter(h=>h.god==null).forEach(h=>recordChronicle("met-"+idOf(h),1,true));
 recordChronicle("lines",won.length);
 recordChronicle("hex-gold",result.hexGold??0);
 if(won.some(i=>lines[i].some(j=>result.grid[j]===WILD)))recordChronicle("wild",1,true);
 if(result.extraLines)recordChronicle("shift",won.length);
}
function refreshChronicle(){
 const {unlocked}=profile.chronicle;
 if(s){
  recordChronicle("gold",s.gold,true);
  recordChronicle("tickets",s.ticket,true);
  recordChronicle("gear",s.equipment.length,true);
  recordChronicle("hexes",s.hex.length+Number(s.spare!=null),true);
  if(s.heroes.some(isChronicleMyth))recordChronicle("myth-first",1,true);
  for(const hero of s.heroes){
   recordHeroChronicle(hero);
   recordChronicle("met-"+idOf(hero),1,true);
  }
 }
 const now=Date.now(), changes=[];
 for(const entry of chronicle){
  const rank=chronicleRanks(entry);
  if(rank<=(unlocked[entry.id]?.rank??0))continue;
  unlocked[entry.id]={rank,at:now};
  changes.push(entry.title+(entry.targets.length>1?" · "+rank+" 阶":""));
 }
 return changes;
}
