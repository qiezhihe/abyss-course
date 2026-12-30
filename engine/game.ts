"use strict";
const roles=["盾兵","弓手","法师","牧师"],rarity=["普通","稀有","史诗","传说"];
const names=["桶盾门卫","灰塔守望","黑棘侯爵","彩窗骑士","渡鸦猎手","霜羽游侠","夜潮弓手","月冕射手","余烬学徒","雾语术士","寒星织者","雷庭贤者","提灯侍者","银铃修士","烛海祭司","晨星圣使"];
const paths=[
 [["塔盾卫士","铁壁护卫","城垣统领","不落壁垒"],["破阵先锋","裂盾斗士","陷阵勇将","破军战帅"]],
 [["鹰眼猎师","追隼神射","猎影宗师","天鹰猎王"],["风羽射手","疾羽快弓","逐风连弩手","万羽箭侯"]],
 [["灰烬术士","炉火法师","炽焰咒导师","焚星法尊"],["寒潮术士","霜缚秘法师","凛冬咒导师","极夜冰贤"]],
 [["守夜人","夜幕护祭","暮钟司祭","长夜圣卫"],["巡灯人","引光修士","长明司祭","晨曦圣牧"]]
];
const promotionName=(h,path=h.path,rank=tier(h))=>paths[h.c][path]?.[rank-1]??roles[h.c];
const books=["追猎箭","穿透箭","分叉箭","盾击","余烬","冰环","急救","连锁雷","续灯","稳手","截击","破阵撞击","守命灯","蓄势","应变","再起","霸体"];
const owners=[1,1,1,0,2,2,3,2,3,-1,0,0,3,-1,-1,-1,-1],quality=[0,1,2,0,0,1,1,2,0,0,1,2,2,2,1,3,1],colors=["#89ba89","#82b6dd","#d4b26c","#d88179"];
const branches=[["猎首","紧追"],["贯阵","破甲"],["散羽","归羽"],["震荡","架盾"],["灼心","飞火"],["深寒","余霜"],["抢救","包扎"],["引雷","孤雷"],["双芯","守灯"],["重击","抢拍"],["掩护","钉足"],["开路","重撞"],["长明","分灯"],["深蓄","先机"],["厚盾","反扑"],["站稳","反击"],["坚毅","韧性"]];
const gearInfo=["前排护甲 +6","弓手普攻间隔缩短8%","全队主动治疗 +15%","每排1/2/3人获得36/18/0开场护盾","队友首次跌至半血，获得15%最大生命护盾4秒","集火命中3次，降甲6点5秒","首次接敌前移动加快","首次侧击，全队下次普攻增强","上阵上限 +1","上阵上限 +2","全队生命 +35%，护甲 +12，开战获得最大生命 22% 护盾","全队攻击 +38%，攻击速度 +15%","全队治疗量 +42%","全队攻击 +9%","弓手攻击 +24%","法师攻击 +23%","全队生命 +12%，护甲 +12","全队攻击 +14%，弓手与法师射程 +1 格","全队移速 +18%","全队攻击 +18%，最大生命 −8%（降幅最多 24%）"];
const gearArtCells=[6,7,8,9,10,11,12,13,14,15,16,17,22,23,24,30,25,26,27,28,29,31,32,33];
const gears=["铁壁旗","鹰羽旗","守夜灯","橡桶护箍","救援旗","破甲钉","行军靴架","裂阵战鼓","征召令旗","远征军契","不灭城契","星陨王冠","回春圣匣","先锋号角","猎王指环","以太棱镜","玄铁战甲","破晓长枪","疾行披风","血誓之印"],prices=[2,3,3,4,5,4,2,5,7,16,24,26,21,6,7,9,6,8,5,11];
const equipmentLimit=6;
const deploymentLimit=(items=s.equipment)=>Math.min(15,6+items.reduce((n,e)=>n+(e.id===8?1:e.id===9?2:0),0));
const classCounts=party=>seq(4).map(c=>party.filter(h=>h.c===c).length);
const hexLimit=8, componentLimit=4, reelShiftHex=13;
const hexx=["导向齿轮","锁纹齿轮","酒馆金库","酒馆招待券","盾纹共鸣","鹰羽共鸣","星纹共鸣","灯纹共鸣","百搭刻印","交错回响","连线铸币","磨砺齿轮","群星刻度","移列拨杆","铜纹票匣","同纹传习","回拨棘轮","折线校准","神话摇奖","再鸣圣钟","炉火倍增","众矢之盾","回春结界","满装王冠"];
const hexInfo=[
 "普通盘若交换上中格和中心格能增加连线，有30%概率自动交换","普通盘有15%概率把上盘中心格的普通兵种保留到本盘中心格","利息上限增加2","每逢偶数波免费摇奖一次",
 "每条盾兵线使下场前排护盾+12","每条弓手线储存一支18伤害援护箭","每条法师线储存一次弱化魔弹","每条牧师线储存一次治疗护盾",
 "每盘有12%机会生成一张万能牌，可替代任意兵种","两条中奖线共用一格时，各为对应的已装备共鸣多充能一次",
 "普通盘每有一条中奖连线，获得1金币",
 "本波有英雄升级，下一次普通盘空盘时有45%概率补线，每波一次",
 "普通盘每有一条最终连线，本盘每名英雄的史诗、传说概率分别增加1.5、0.35个百分点，最多计3条",
 "每波一次，普通盘结算后可将一列上下循环移动一格，经过该列的中奖线再结算一次，即使图标相同",
 "普通盘累计结算两条连线时获得1张酒馆券，每盘一次",
 "普通盘结算至少两条同兵种连线时，该兵种新招英雄的首个技能初始为2级",
 "移列拨杆已使用时，单盘靠连线铸币赚到至少3金币可恢复一次移列次数，每波限一次",
 "持有移列拨杆时，显示每种移动能新增的连线数量",
 "限两枚。每枚普通摇奖独立有10%概率放入两枚神印。三枚真神印连线召来随机神祇，万能牌无效。",
 "限一枚。每次摇奖有30%概率让一个可重复的摇奖海克斯额外发动一次。单枚神话摇奖不可复制。",
 "钢心、双匕、沙漏每次额外叠 1 层，上限不变。",
 "穿戴任意围攻装备时，每名锁定者额外提供 3 点护甲，不重复计算。",
 "装备实际回血量的 30% 转为护盾，每名受益者每场最多获得最大生命的 15%。",
 "个人装备位全部穿满时，英雄攻击提高 20%。"
];
const questNames=["正面迎敌","留点家底","拉满两盘","守住后排","速战速决","全员凯旋","轮换上阵","强敌试锋"];
const questText=["至少一人与敌人同列获胜","保留5金币获胜","本波普通摇奖两次并获胜","至少一人从后排出战且后排全员存活","时限内获胜且至少75%英雄存活","全员存活击败下一位首领","接单时的候补上阵并存活获胜","击败首领且一名英雄的专属技能发动两次"];
const rewards=["1酒馆券","3金币","2酒馆券","1酒馆券＋3金币","1次特别招募","1次特别招募＋3金币","2酒馆券","1次特别招募＋2金币"];
const lines=[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
const pick=a=>a[Math.floor(Math.random()*a.length)],seq=n=>Array.from({length:n},(_,i)=>i),shuffle=a=>{let b=a.slice();for(let i=b.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[b[i],b[j]]=[b[j],b[i]]}return b};
const count=(a,v)=>a.filter(x=>x===v).length;
const MYTH=5, MYTH_SEAL=18, ECHO_SEAL=19;
const pantheon=[
 {name:"烬日王",seat:"日蚀",skill:"震岳王锤",color:"#ffc263",first:3,cd:10,delay:.8,hits:1,ratio:3.8,text:"第3秒跃起砸地，岩刺对全敌造成380%攻击伤害，给存活队友施加攻击力180%的护盾。"},
 {name:"望舒",seat:"月狩",skill:"万羽归潮",color:"#70f9dc",first:6,cd:11,delay:.95,interval:.23,hits:5,ratio:.92,text:"第6秒引弓，五轮月箭依次落在敌人头顶，命中后使其受到伤害提高25%，持续3秒。"},
 {name:"朱离",seat:"焚天",skill:"天坠熔星",color:"#ff7840",first:9,cd:15,delay:1.4,hits:1,ratio:8.5,text:"第9秒召来陨石，锁定最密集的敌群。半径3.6格内造成850%攻击伤害，中心1.5格内再提高50%。"},
 {name:"天使神",seat:"圣裁",skill:"千刃天裁",color:"#ffe4ad",first:20,cd:20,delay:.8,hits:16,ratio:1.35,text:"第20秒展翼举剑，向全屏敌人连续斩出16道圣光剑气，每道造成135%攻击伤害。"},
 {name:"玄冕",seat:"黑日",skill:"黑日加冕",color:"#ffd57a",first:4,cd:12,delay:1,hits:1,ratio:3.8,text:"第4秒举剑召来黑日剑阵，全敌受到380%攻击伤害，全队获得180%攻击护盾。"},
 {name:"青蘅",seat:"月华",skill:"月蚀潮生",color:"#9bfbe8",first:5,cd:11,delay:.9,hits:1,ratio:4.6,text:"第5秒月鹿踏浪，全敌受到460%攻击伤害，受伤提高25%，持续3秒。"},
 {name:"丹霄",seat:"凤火",skill:"凤火焚界",color:"#ff9967",first:8,cd:13,delay:1.65,interval:.17,hits:4,ratio:1.55,text:"第8秒火凤升空，分裂为四轮追击，每轮造成155%攻击伤害，半血以下额外受到50%伤害。"},
 {name:"星纱",seat:"星命",skill:"群星回溯",color:"#d6acff",first:10,cd:16,delay:1.2,hits:1,ratio:3.5,text:"第10秒星鲤出击，金莲绽放，全敌受到350%攻击伤害，存活队友恢复35%最大生命。"}
];
const godRanks=()=>pantheon.map((_,id)=>s.heroes.filter(h=>h.god===id).length);
function divineHero(id,uid=++s.uid){
 return {god:id,uid,c:[0,1,2,1][id%4],r:3,xp:0,path:null,pos:99,bs:[]};
}
const mythSequences={
 0:{art:"lion-king",cues:[[0,"quakeCharge"],[.64,"bladeRush"],[.8,"kingCrash"],[.99,"block"]]},
 4:{art:"eclipse",cues:[[0,"curseCharge"],[.62,"bladeRush"],[1,"crownBlade"],[1.12,"curseImpact"]]},
 5:{art:"moon-stag",cues:[[0,"radiantCast"],[.43,"bladeRush"],[.9,"radiantHit"]]},
 7:{art:"star-koi",cues:[[0,"radiantCast"],[.56,"skill"],[1.2,"radiantHit"],[1.2,"starChime"]]}
};
function divineDuration(g){return g.delay+(g.hits-1)*(g.interval??.1)}
function divineFlights(id,targets){
 const g=pantheon[id],flights=[];
 for(let wave=0;wave<g.hits;wave++)targets.forEach((target,j)=>{
  const land=g.delay+wave*g.interval+.05*((j+wave)%3);
  flights.push({target,wave,land,start:id===6?.92+wave*.085:land-.44,lane:(wave*3+j*2)%5-2});
 });
 return flights.sort((a,b)=>a.land-b.land);
}
function divineStep(w){
 for(const u of w.allies){
  if(u.h.god==null)continue;
  const id=u.h.god,g=pantheon[id],live=w.enemies.filter(e=>e.hp>0);
  if(!live.length||u.hp<=0){u.divineCast=null;continue}
  if(!u.divineCast){
   if(w.t+.00001<(u.divineAt??g.first)||u.stunned>w.t)continue;
   const density=b=>live.filter(e=>dist(e,b)<=3.6).length;
   const mark=live.reduce((a,b)=>density(b)>density(a)?b:a);
   u.divineCast={at:w.t,x:mark.x,y:mark.y,hits:0};
   u.divineAt=w.t+g.cd;u.windup=null;
   u.stat.skills[g.skill]=(u.stat.skills[g.skill]||0)+1;
   tavernAudio.play("voice"+(16+id));
   if(g.interval)u.divineCast.flights=divineFlights(id,live);
   if(mythSequences[id])Object.assign(u.divineCast,{foes:live,friends:w.allies,cue:0});
   else tavernAudio.play(["quakeCharge","moonDraw","emberCast","radiantCast","curseCharge","radiantCast","fireSong","curseCharge"][id]);

  }
  const cast=u.divineCast,elapsed=w.t-cast.at;
  if(mythSequences[id]){
   const cues=mythSequences[id].cues;
   while(cast.cue<cues.length&&elapsed+.00001>=cues[cast.cue][0])tavernAudio.play(cues[cast.cue++][1]);
  }
  if(cast.flights){
   const before=u.stat.dmg;
   if(id===6&&!cast.split&&elapsed>=.9){cast.split=true;tavernAudio.play("wingBurst")}
   for(const f of cast.flights){
    if(f.done)continue;
    if(f.target.hp<=0){
     if(id===1){f.done=true;f.missed=true;continue}
     f.target=live[f.wave%live.length];
    }
    if(elapsed+.00001>=f.start&&!f.fired){
     f.fired=true;
     if(id===1&&cast.loosed!==f.wave){cast.loosed=f.wave;tavernAudio.play("arrowPass",f.wave-2)}
    }
    if(elapsed+.00001<f.land)continue;
    f.done=true;
    const e=f.target;
    f.x=e.x;f.y=e.y;
    hit(u,e,u.atk*g.ratio*(id===6&&e.hp<e.max*.5?1.5:1),g.color,false);
    if(id===1)e.exposed=Math.max(e.exposed||0,w.t+3);
    if(cast.hits<=f.wave){cast.hits=f.wave+1;tavernAudio.play(id===1?"jadeHit":"flareHit",f.wave-1)}
   }
   w.divine??={damage:pantheon.map(()=>0)};
   w.divine.damage[id]+=u.stat.dmg-before;
  }else if(cast.hits<g.hits&&elapsed+.00001>=g.delay+cast.hits*.10){
   const before=u.stat.dmg;
   for(const e of live){
    const d=Math.hypot(e.x-cast.x,e.y-cast.y);
    if(id===2&&d>3.6)continue;
    hit(u,e,u.atk*g.ratio*(id===2&&d<=1.5?1.5:1),g.color,false);
    if(id===5)e.exposed=Math.max(e.exposed||0,w.t+3);
   }
   if(id===7)for(const a of w.allies)if(a.hp>0)heal(u,a,a.max*.35);
   if(id===0||id===4)for(const a of w.allies)if(a.hp>0)grantShield(u,a,u.atk*1.8);
   w.divine??={damage:pantheon.map(()=>0)};
   w.divine.damage[id]+=u.stat.dmg-before;
   cast.hits++;
   if(!mythSequences[id]&&cast.hits%3===1)tavernAudio.play(["quakeImpact","jadeHit","quakeImpact","bladeRush","curseImpact","radiantHit","flareHit","heal"][id]);
  }
  if(elapsed>divineDuration(g)+.65)u.divineCast=null;
 }
}
const mythCount=()=>Math.min(2,count(s.hex,MYTH_SEAL));
function mythRoll(grid,pre,source,echo){
 if(source!=="normal")return;
 const copies=mythCount();
 let hits=0;
 for(let i=0;i<copies;i++)if(Math.random()<.10)hits++;
 if(!hits)return;
 const cells=shuffle(seq(9));
 for(let i=0;i<hits;i++)pre.push(MYTH_SEAL);
 if(hits===2&&echo&&!echo.used){
  echo.used=true;pre.push(ECHO_SEAL,MYTH_SEAL);hits++;
 }
 for(const i of cells.slice(0,hits*2))grid[i]=MYTH;
}
function godReport(r){
 return (r.godDamage??[]).map((n,i)=>n>0?pantheon[i].name+" "+Math.round(n):"").filter(Boolean).join("　");
}
const WILD=4;
function lineRole(g,line){
 if(line.some(j=>g[j]===MYTH))return line.every(j=>g[j]===MYTH)?MYTH:-1;
 const role=line.map(j=>g[j]).find(c=>c!==WILD);
 return role!==undefined&&line.every(j=>g[j]===WILD||g[j]===role)?role:-1
}
const wins=g=>lines.map((line,i)=>lineRole(g,line)>=0?i:-1).filter(i=>i>=0);

let profile=JSON.parse(runStorage.getItem("abyss.codex.v1")||'{"best":0,"seen":[],"barrel":false}'),s;
const captains=[
 ["烬锋团长","全队攻击 +15%","全队生命 −10%","传火战旗","点将持旗。持旗者普攻 +30%，命中两次后把旗传给最近队友；同距离按站位优先。"],
 ["雾港掌柜","每波收入 +3 金币","全队攻击 −8%","开盘做东","押 2 金币猜下一次普通摇奖的中心兵种。猜中返 7 金币和 1 券，万能牌也算中。"],
 ["青灯司祭","全队生命 +18%","每波收入 −2 金币","借命灯","指定护灯人。其他队友首次跌破半血时，护灯人献出当前生命的 15% 为其治疗，至少保留 1 生命。"]
];
const chronicle=buildChronicle();
profile.honors??=[];
profile.chronicle??={stats:{},unlocked:{}};
if(profile.honors.includes(0))recordChronicle("flawless",1,true);
if(profile.honors.includes(1)||profile.barrel)profile.best=Math.max(profile.best??0,5);
if(profile.honors.includes(2))profile.best=Math.max(profile.best??0,10);
if(profile.best>=5)profile.barrel=true;
function unlockHonors(r){
 profile.best=Math.max(profile.best??0,s.wave);
 recordChronicle("victories");
 if(r.alive===r.total)recordChronicle("flawless");
 if(r.score===12)recordChronicle("perfect");
 if(r.time<=10)recordChronicle("quick",1,true);
 if(r.total===1)recordChronicle("solo",1,true);
 if(r.total>=2&&r.alive===1)recordChronicle("survivor",1,true);
 if(r.total>=6&&r.alive===r.total)recordChronicle("full-party",1,true);
 if(s.captain!=null){
  const stats=chronicleTotals(profile);
  stats.captainMask=(stats.captainMask??0)|(1<<s.captain);
  stats.captains=seq(3).filter(i=>stats.captainMask&(1<<i)).length;
 }
 r.chronicle=refreshChronicle();
}
function save(){
 syncArmory();
 recordGearUnlocks();
 refreshChronicle();
 runStorage.setItem("abyss.run.v1",JSON.stringify(s));
 runStorage.setItem("abyss.codex.v1",JSON.stringify(profile));
}
function newRun(){s={formationCols:3,introStep:0,rules:2,resonance:[0,0,0,0],phase:"prep",wave:1,level:1,xp:0,gold:10,ticket:0,bell:0,free:0,pity:0,rolls:0,uid:0,heroes:[],hex:[],spare:null,equipment:[],stock:[],held:-1,grid:[0,1,2,3,2,0,1,3,1],q:null,choices:[],report:null,pending:[],start:[],events:[],rng:1};s.openingGift=true;s.captain=null;s.gold+=chronicleTotals(profile).flawless?3:0;s.ticket+=profile.best>=10?3:0;restock();quests();save()}
function hero(c,r){let pool=seq(books.length).filter(i=>owners[i]===-1||owners[i]===c),bs=[];const slots=r===0?1:1+Number(Math.random()<.5);for(let j=0;j<slots;j++){let q=weighted([53,29,14,4].map((w,q)=>pool.some(i=>quality[i]===q)?w:0));let a=pool.filter(i=>quality[i]===q);let id=pick(a.length?a:pool);bs.push({id,l:1});pool=pool.filter(i=>i!==id)}return {uid:++s.uid,c,r,xp:0,path:null,pos:99,bs}}
function weighted(weights){let v=Math.random()*weights.reduce((a,b)=>a+b,0);return weights.findIndex(w=>(v-=w)<0)}
function odds(){let k=Math.min(12,s.level-1);const rare=20+.35*k,epic=7+1.6*k,legendary=.9+.67*k;return [100-rare-epic-legendary,rare,epic,legendary]}
const level=h=>1+Math.floor(h.xp/2),tier=h=>Math.min(4,Math.floor(level(h)/4)),idOf=h=>h.c*4+h.r,active=()=>s.heroes.filter(h=>h.pos<15),hexN=n=>Number(s.hex.includes(n));
const firstPromotionLevel=4;
function canPromote(h:Recruit){return h!=null&&h.god==null&&h.path==null&&level(h)>=firstPromotionLevel}
const promotionStats=[
 [{health:12,armor:2},{attack:2.5,moveRate:.06}],
 [{attack:2,range:1},{attackRate:.06}],
 [{attack:3},{attack:1,range:1}],
 [{health:8,armor:1},{healing:.10}]
];
const combatScale=3;
// Cumulative gains apply only after a path is chosen.
const promotionGrowth=[
 [1,1],[1.20,1.22],[1.42,1.48],[1.68,1.80],[1.98,2.16]
];
function promotionEffects(h){
 const t=tier(h);
 const types=[["防御 · 分摊","突击 · 群伤"],["输出 · 集火","输出 · 速射"],["爆发 · 周期强化","控制 · 减速"],["辅助 · 护盾","辅助 · 强化治疗"]];
 const passives=[
  ["同列后方友方受击时，为其分担 25% 的本次伤害。","每战首次接近密集敌群时，对目标周围 1 格造成 100% 攻击伤害，主目标受到的伤害提高 25%，持续 3 秒。"],
  ["连续普攻同一目标，从第 2 击起，本次普攻伤害额外提高 "+15*t+"%。","每次普通攻击出手后，下次普攻等待时间缩短 "+Number((.07*t).toFixed(2))+" 秒。"],
  ["每第 3 次普攻，本次伤害额外提高 "+20*t+"%。","普攻出手时让目标的攻击间隔延长 50%，持续 "+Number((1+.2*t).toFixed(1))+" 秒。"],
  ["周期治疗触发时，为所有受伤队友提供至少 "+2*combatScale*t+" 点护盾。","周期治疗每个目标额外回复相当于攻击力 "+15*t+"% 的生命，享受治疗加成。"]
 ];
 return {types,passives};
}
const personalGear=([
 ["双月斩刀",150,"攻击 +25%",{atk:25}],
 ["血誓重剑",120,"攻击、生命 +12%",{atk:12,hp:12}],
 ["夜猎弩",140,"攻击 +10% · 攻速 +14%",{atk:10,speed:14}],
 ["引星杖",130,"攻击 +12% · 治疗 +24%",{atk:12,heal:24}],
 ["沉锚重铠",150,"生命 +28%",{hp:28}],
 ["踏浪靴",100,"生命 +14% · 移速 +25%",{hp:14,move:25}],
 ["守夜灯",130,"开战护盾为生命上限的 22%",{ward:22}],
 ["鸦羽冠",160,"攻速 +26%",{speed:26}],
 ["晨祷铃",120,"攻速 +12% · 治疗 +24%",{speed:12,heal:24}],
 ["深海心核",140,"攻击 +10% · 开战护盾 12%",{atk:10,ward:12}],
 ["名刀·断命",220,"绝境 · 每场一次",{}],
 ["长生露",180,"持续恢复",{}],
 ["熔炉钢心",240,"生命 +10% · 胜利保留",{hp:10}],
 ["不竭圣杯",190,"每秒回血",{}],
 ["燃潮双匕",200,"攻速叠层",{}],
 ["潮汐沙漏",190,"攻击成长",{}],
 ["龙鳞盾",200,"锁定越多护甲越高",{}],
 ["猎群之爪",170,"集火增伤",{}],
 ["复苏之书",190,"每秒救援",{}],
 ["蜂巢壁垒",200,"被围攻时生盾",{}],
 ["赤焰火盆",210,"灼烧锁定者",{}],
 ["夜宴血坠",190,"伤害吸血",{}],
 ["荆棘战甲",200,"受围回血",{}],
 ["隐月鬼面",180,"无人锁定时增伤",{}]
] as [string,number,string,Record<string,number>][]).map(([name,price,effect,mods])=>({name,price,effect,mods}));
const gearTraits=[
 "每第 4 次普攻伤害提高 50%。","每第 3 次普攻回复自身 5% 生命。",
 "连续攻击同一目标，从第 3 击起伤害提高 15%。","每 5 秒为生命比例最低的友军恢复 6% 生命。",
 "首次降至半血时获得 18% 最大生命护盾。","每场第一次受到攻击时闪避该次伤害。",
 "每 8 秒若常驻护盾耗尽，补充 10% 最大生命护盾。","每第 4 次普攻后，下一次攻击提前 0.3 秒。",
 "每 6 秒为全体存活友军恢复 3% 生命。","首次降至半血时，本场攻击再提高 18%。",
 "首次致命伤保留 1 点生命，免伤 1.5 秒。","每 2 秒回复 4% 最大生命，半血以下翻倍。",
 "受伤存活叠 1 层，生命上限及当前生命 +30。每 4 秒一次，最多 60 层。胜利后由该英雄保留，卸下暂停生效。",
 "每秒恢复自身最大生命的 2%。",
 "每次普攻叠 5% 攻速，本场最多 12 层。",
 "每 3 秒叠 6% 攻击，本场最多 10 层。",
 "每名锁定你的存活敌人提供 6 点护甲，转火即移除。",
 "每多一名友军锁定同一目标，普攻增伤 12%，最高 60%。",
 "每秒为生命比例最低的存活友军恢复其最大生命的 1.5%。",
 "每 3 秒若被至少 2 名敌人锁定，获得 8% 最大生命护盾。",
 "每 2 秒对锁定你的敌人各造成 40% 攻击的灼烧伤害。",
 "对敌造成实际生命伤害时，回复伤害量的 10%。",
 "每秒每名锁定者使你回复 1% 最大生命，最多 5%。",
 "没有敌人锁定自己时，普攻伤害提高 35%。"
];
function armoryOpen(){
 return !!s.armory || s.heroes.some(h=>level(h)>=4);
}
// Unlock sticks for the run even when the first Lv.4 hero is absorbed.
// A wave watermark makes reloads and repeated saves idempotent.
function syncArmory(){
 if(!armoryOpen())return;
 const bag=s.armory??={tickets:100,paidThrough:0,owned:[]};
 const cleared=s.wave-1;
 if(cleared>bag.paidThrough){
  bag.tickets+=10*(cleared-bag.paidThrough)+20*(Math.floor(cleared/5)-Math.floor(bag.paidThrough/5));
  bag.paidThrough=cleared;
 }
 return bag;
}
function gearSlots(h:Recruit){return h.god!=null?4:mastery(h)===4?3:0}
function wornGear(h:Recruit):number[]{
 if(!Array.isArray(h.gear))return [];
 return [...new Set(h.gear.filter(i=>Number.isInteger(i)&&personalGear[i]))].slice(0,gearSlots(h));
}
// Owned includes equipped copies. Removing a hero immediately frees its gear.
function gearOffer(id:number,h?:Recruit){
 const bag=syncArmory(),item=personalGear[id];
 if(!bag||!Number.isInteger(id)||!item)return null;
 const free=(bag.owned[id]??0)-s.heroes.filter(hero=>wornGear(hero).includes(id)).length;
 const resale=Math.floor(item.price/2),actions=[];
 if(h&&s.heroes.includes(h)){
  const items=wornGear(h);
  if(items.includes(id))actions.push("卸下");
  else if(items.length<gearSlots(h)&&free>0)actions.push("穿戴");
 }
 if(bag.tickets>=item.price)actions.push("买入");
 if(free>0)actions.push("卖出");
 const effect=id===12&&h?"生命 +10% · "+steelLayers(h)+" 层 · +"+steelLayers(h)*30+" 生命":item.effect;
 return {...item,effect,id,trait:gearTraits[id],free,resale,actions};
}
function tradeGear(h,id,action){
 if(s.phase!=="prep"||(h&&!s.heroes.includes(h)))return false;
 const offer=gearOffer(id,h);
 if(!offer?.actions.includes(action))return false;
 const bag=s.armory;
 switch(action){
  case "买入":bag.tickets-=offer.price;bag.owned[id]=(bag.owned[id]??0)+1;break;
  case "卖出":bag.tickets+=offer.resale;bag.owned[id]--;break;
  case "穿戴":h.gear=[...wornGear(h),id];break;
  case "卸下":h.gear=wornGear(h).filter(i=>i!==id);break;
 }
 save();return true;
}
function armoryLabel(h?){
 if(!armoryOpen())return "装备商城 · 英雄 4 级解锁";
 return h&&gearSlots(h)?"个人装备 "+wornGear(h).length+"/"+gearSlots(h):"装备商城";
}
const armoryGroups:[string,number[]][]=[
 ["机巧",[5,7,10,23]],["强攻",[0,2,17,1]],["坚守",[4,6,9,11]],
 ["成长",[12,14,15,21]],["围攻",[16,19,20,22]],["续航",[13,18,8,3]]
];
const gearHex={layers:20,armor:21,heal:22,full:23};
function matchingSeal(id){
 if([12,14,15].includes(id))return gearHex.layers;
 if(armoryGroups[4][1].includes(id))return gearHex.armor;
 if([1,3,8,11,13,18,21].includes(id))return gearHex.heal;
 return gearHex.full;
}
const sealRequirements={
 20:"买入钢心、双匕或沙漏",21:"买入任一围攻装备",
 22:"买入任一有回血效果的装备",23:"任一英雄穿满个人装备位"
};
function sealReady(id){
 return id<20||!!s.armory?.unlocked?.includes(id)||ownsHex(id);
}
function sealState(id){
 return hexN(id)?"已安装":s.spare===id?"备用中":sealReady(id)?"已解锁 · 首领掉落":"未解锁 · "+sealRequirements[id];
}
function itemSeals(i){
 const ids=[];
 if([12,14,15].includes(i))ids.push(20);
 if(armoryGroups[4][1].includes(i))ids.push(21);
 if([1,3,8,11,13,18,21,22].includes(i))ids.push(22);
 return ids;
}
function gearAlert(key,title,body,seal=null){
 const seen=s.gearSeen??=[];
 if(seen.includes(key))return;
 seen.push(key);(s.gearAlerts??=[]).push({title,body,seal});
}
function recordGearUnlocks(){
 const bag=s.armory;
 if(bag)gearAlert("shop","装备商城已开启","英雄达到 4 级 · 已到账 "+bag.tickets+" 装备券，前往酒馆柜台选购");
 for(const h of s.heroes){
  const slots=gearSlots(h);
  if(!slots)continue;
  gearAlert("slots"+slots,slots===4?"神话英雄 · 4 个装备位":"四转达成 · 3 个装备位","点开英雄面板的个人装备，即可穿戴或卸下");
 }
 if(!bag)return;
 const available=bag.unlocked??=[];
 const unlock=(id,why)=>{
  if(available.includes(id))return;
  available.push(id);
  if(!ownsHex(id))gearAlert("seal"+id,hexx[id]+" · 已解锁",why+"，已加入本局首领奖励池，选取后生效",id);
 };
 bag.owned.forEach((n,i)=>{if(n>0)for(const id of itemSeals(i))unlock(id,"已获得"+personalGear[i].name)});
 if(s.heroes.some(h=>gearSlots(h)&&wornGear(h).length===gearSlots(h)))unlock(23,"首次穿满装备");
 for(const id of Object.values(gearHex))if(ownsHex(id)){
  if(!available.includes(id))available.push(id);
  gearAlert("got"+id,hexx[id]+" · "+(hexN(id)?"已安装":"已放入备用位"),hexInfo[id],id);
 }
}
function nextGearAlert(){
 if(!s?.gearAlerts?.length)return;
 const alert=s.gearAlerts.shift();
 if(!s.gearAlerts.length)delete s.gearAlerts;
 save();
 return alert;
}
function gearHint(h,r){
 if(!h)return "在英雄面板穿戴，闲置装备可半价卖回";
 if(!gearSlots(h))return "普通英雄四转后解锁 3 个装备位";
 if(r.actions.includes("卸下"))return "当前已穿戴，卸下后可卖回";
 if(wornGear(h).length===gearSlots(h))return "装备位已满，请先卸下一件";
 if(!r.free&&s.armory.tickets<r.price)return "还差 "+(r.price-s.armory.tickets)+" 装备券";
 return r.free?"可直接穿戴":"买入后可在此穿戴";
}
function armoryRows(h){
 const worn=h?wornGear(h):[];
 return personalGear.map((_,i)=>gearOffer(i,h)).sort((a,b)=>
  Number(worn.includes(b.id))-Number(worn.includes(a.id))||
  Number(b.free>0)-Number(a.free>0)||a.price-b.price);
}
const armoryRules="解锁赠 100 装备券，每通关 1 波得 10 券，每 5 波额外得 20 券。闲置装备半价卖回。";
const wearRules="普通英雄四转可穿 3 件，神话直接穿 4 件。同名限穿一件。";
function steelLayers(h){return Math.min(60,Math.max(0,Math.floor(h.steelLayers||0)))}
function keepSteelLayers(r){
 if(!r.win||s.steelWave===s.wave)return;
 for(const row of r.stats??[]){
  if(!Number.isInteger(row.steelLayers))continue;
  const h=s.heroes.find(v=>v.uid===row.uid);
  if(h&&wornGear(h).includes(12))h.steelLayers=Math.max(steelLayers(h),steelLayers(row));
 }
 s.steelWave=s.wave;
}
function heroCombatStats(h,path=h.path,rank=path==null?0:tier(h)){
 const stats:ReturnType<typeof baseHeroStats>&{gearWard?:number;fullSet?:boolean}=baseHeroStats(h,path,rank),items=wornGear(h);
 if(!items.length)return stats;
 const sum=k=>items.reduce((n,id)=>n+(personalGear[id].mods[k]??0),0)/100;
 stats.hp*=1+sum("hp");stats.atk*=1+sum("atk");
 if(hexN(gearHex.full)&&items.length===gearSlots(h)){stats.atk*=1.2;stats.fullSet=true}
 if(items.includes(12))stats.hp+=30*steelLayers(h);
 stats.attackInterval/=1+sum("speed");stats.moveRate*=1+sum("move");
 stats.healRate*=1+sum("heal");stats.gearWard=sum("ward");
 return stats;
}
function baseHeroStats(h,path,rank){
 const l=level(h),t=tier(h);
 if(h.god!=null){
  const i=h.god%4;
  return {hp:combatScale*([215,135,145,185][i]+12*l),atk:combatScale*([18,23,26,24][i]+2.5*l),armor:combatScale*([6,2,2,4][i]+t),range:[1,5,4,3][i],moveRate:1,attackInterval:.95,healRate:1};
 }
 const [healthGrowth,attackGrowth]=promotionGrowth[rank];
 const bonus:StatBonus=path==null?{}:promotionStats[h.c][path]||{};
 const tenacity=tenacityStats(h.bs?.find(skill=>skill.id===16)?.l??0);
 return {
  hp:combatScale*(44+12*h.r+4*l+7*t+(h.c===0?27:0)+(bonus.health??0)*rank)*healthGrowth*(1+tenacity.healthPercent/100),
  atk:combatScale*(7.8+2.1*h.r+1.15*l+2.2*t+(bonus.attack??0)*rank)*attackGrowth,
  armor:combatScale*(bonus.armor??0)*rank+tenacity.armor,
  range:[1,4,3,4][h.c]+(rank>0?(bonus.range??0):0),
  moveRate:1+(bonus.moveRate??0)*rank,
  attackInterval:1-(bonus.attackRate??0)*rank,
  healRate:1+(bonus.healing??0)*rank
 };
}
const masteryText=[
 ["铁壁：开场获得最大生命 15% 护盾","壁垒阵：全队开场获得 212 点护盾"],
 ["破甲：普攻命中削减目标 6 点护甲，持续 3 秒","横扫：每第三击对附近另一敌人造成 70% 攻击伤害"],
 ["猎印：每第三次命中追加 45% 攻击的箭矢","贯星：追加箭对半血以下目标伤害翻倍"],
 ["疾羽：普攻间隔缩短 12%","双翼：每第三击向另一敌人分射 60% 攻击的箭矢"],
 ["余火：普攻命中一秒后灼烧目标，造成 25% 攻击伤害","爆燃：灼烧时溅射附近另一敌人，造成 40% 攻击伤害"],
 ["寒印：普攻使命中目标减速 2 秒","冰牢：每第三击定身目标 1 秒"],
 ["灯罩：有效治疗为目标附加 18 点护盾","长明：每次有效治疗令施法者获得 12 点护盾"],
 ["引星：对半血以下队友的治疗提高 25%","星渡：有效治疗时，另一名受伤队友回复 30% 攻击力的生命"]
];
function mastery(h:Recruit){return h?.path!=null?tier(h):0}
function heroName(h:Recruit){if(h.god!=null)return pantheon[h.god].name;return names[idOf(h)]}
// Promotion changes combat style and insignia, never the recruit's identity.
function actorKey(h:Recruit){return h.god!=null?"g"+h.god:"h"+idOf(h)}
// The preview uses the real hero and current gear, with only the chosen route applied.
function promotionFigure(h:Recruit,p:number,rank=Math.max(1,tier(h))){
 return {...h,path:p,xp:rank===tier(h)?h.xp:(rank*4-1)*2};
}
function portrait(h):SpriteRef{return ["actors/"+actorKey(h),8,1,1]}
function place(h){
 if(h.god!=null){
  if(!h.bs)Object.assign(h,divineHero(h.god,h.uid));
 }
 let used=s.heroes.map(x=>x.pos);let p=(active().length<deploymentLimit()?seq(15):[]).concat([15,16]).find(i=>!used.includes(i));h.pos=p??99;s.heroes.push(h)}
function forceLine(g){let fixed=new Set(wins(g).flatMap(i=>lines[i])),choices=[];for(let a of lines)for(let c=0;c<4;c++){if(lineRole(g,a)>=0||a.some(j=>(g[j]===MYTH||fixed.has(j))&&g[j]!==WILD&&g[j]!==c))continue;choices.push({a,c,cost:a.filter(j=>g[j]!==WILD&&g[j]!==c).length})}if(!choices.length)return false;let cost=Math.min(...choices.map(x=>x.cost)),x=pick(choices.filter(y=>y.cost===cost));x.a.forEach(j=>{if(g[j]!==WILD)g[j]=x.c});return true}
function openingRoll(){
 if(s.pendingRoll)return s.pendingRoll;
 if(!s.openingGift||s.phase!=="prep"||s.wave!==1)return null;
 const role=pick(seq(4)),others=shuffle(seq(4).filter(c=>c!==role));
 const grid=[role,role,role,...others,others[1],others[2],others[0]];
 const recruit=hero(role,weighted([0,15,65,20]));
 s.openingGift=false;
 s.pendingRoll={source:"opening",grid,recruited:[recruit],resonance:[0,0,0,0]};
 save();return s.pendingRoll;
}
const ninefoldHexes=[1,8,12];
function tryNinefold(grid){
 if(s.ninefoldWave===s.wave||!ninefoldHexes.every(hexN))return false;
 const role=grid[4];
 if(role>=WILD||grid.filter(symbol=>symbol===role).length<6||grid.every(symbol=>symbol===role))return false;
 if(wins(grid).filter(i=>lineRole(grid,lines[i])===role).length<2||Math.random()>=.30)return false;
 grid.fill(role);
 s.ninefoldWave=s.wave;
 return true;
}
function roll(source="normal"){
 if(s.pendingRoll)return s.pendingRoll;
 const normal=source==="normal";
 if(s.phase!==(normal?"prep":"report")||normal&&!s.free&&s.gold<5)return null;
 const grid=seq(9).map(()=>pick(seq(4)));
 const preHexes=[],echo=hexN(ECHO_SEAL)&&Math.random()<.30?{used:false}:null;
 const tryHex=(id,chance,apply)=>{
  if(hexN(id)&&Math.random()<chance&&apply())preHexes.push(id);
 };
 if(normal){
  tryHex(1,.15,()=>copyReelSymbol(grid,4,s.grid[4]));
  tryHex(0,.30,()=>{
   const swapped=grid.slice();
   [swapped[1],swapped[4]]=[grid[4],grid[1]];
   if(wins(swapped).length<=wins(grid).length)return false;
   [grid[1],grid[4]]=[swapped[1],swapped[4]];
   return true;
  });
 }
 tryHex(8,.12,()=>{grid[pick(seq(9))]=WILD;return true});
 const trained=normal&&hexN(11)&&s.heroLevelWave===s.wave&&s.trainingUsedWave!==s.wave;
 if(trained)s.trainingUsedWave=s.wave;
 if(!wins(grid).length){
  if(trained)tryHex(11,.45,()=>!wins(grid).length&&forceLine(grid));
  if(!normal||s.pity===2){if(!wins(grid).length)forceLine(grid)}
 }
 if(normal){
  if(s.free)s.free--;else s.gold-=5;
  s.rolls++;
 }
 const ninefold=normal&&tryNinefold(grid);
 if(!ninefold)mythRoll(grid,preHexes,source,echo);
 if(!ninefold&&echo&&!echo.used&&preHexes.includes(8)&&grid.some(c=>c<WILD)){
  const j=pick(seq(9).filter(j=>grid[j]<WILD));grid[j]=WILD;
  echo.used=true;preHexes.push(ECHO_SEAL,8);
 }
 if(normal&&s.pity===2&&!wins(grid).length)forceLine(grid);
 if(ninefold)for(const id of ninefoldHexes)if(!preHexes.includes(id))preHexes.push(id);
 s.pendingRoll={source,grid,preHexes,ninefold,echo,canShift:normal&&!ninefold&&reelShiftsRemaining()>0};
 save();
 return s.pendingRoll;
}
function copyReelSymbol(grid,index,symbol){
 if(symbol>=WILD||grid[index]===symbol)return false;
 grid[index]=symbol;
 return true;
}
function shiftedGrid(grid,col,direction){
 const shifted=grid.slice();
 for(let row=0;row<3;row++)shifted[((row+direction+3)%3)*3+col]=grid[row*3+col];
 return shifted;
}
function reelShiftLines(grid,col){
 return wins(grid).filter(i=>lines[i].some(cell=>cell%3===col));
}
function shiftRoll(col,direction){
 const result=s.pendingRoll;
 if(!result?.canShift||!result.basePaid||!Number.isInteger(col)||col<0||col>2||![-1,1].includes(direction))return false;
 const shifted=shiftedGrid(result.grid,col,direction);
 result.extraLines=reelShiftLines(shifted,col);
 result.grid=shifted;
 delete result.recruited;
 delete result.resonance;
 delete result.hexGold;
 delete result.hexTicket;
 delete result.postHexes;
 result.canShift=false;
 s.shiftUsedWave=s.wave;
 save();
 return true;
}
function resolveRoll(result){
 if(result.recruited)return;
 const won=result.extraLines??wins(result.grid);
 const normal=result.source==="normal";
 const recruits=won.map(i=>lineRole(result.grid,lines[i]));
 const postHexes=new Set();
 const boost=(id,eligible)=>{
  if(!normal||!eligible||!hexN(id))return false;
  postHexes.add(id);
  return true;
 };
 const finalLines=wins(result.grid);
 const finalRoles=finalLines.map(i=>lineRole(result.grid,lines[i]));
 const lineBoost=boost(12,won.length)?Math.min(3,finalRoles.length):0;
 result.recruited=recruits.map(c=>{
  if(c===MYTH)return divineHero(pick(seq(pantheon.length)));
  const epic=1.5*lineBoost,legendary=.35*lineBoost;
  const weights=odds();
  weights[0]-=epic+legendary;weights[2]+=epic;weights[3]+=legendary;
  const recruit=hero(c,weighted(weights));
  if(boost(15,count(finalRoles,c)>=2))recruit.bs[0].l=2;
  return recruit;
 });
 result.resonance=seq(4).map(()=>0);
 recruits.forEach((c,i)=>{
  if(c===MYTH||!hexN(4+c))return;
  postHexes.add(4+c);
  result.resonance[c]++;
  if(hexN(9)&&finalLines.some(j=>j!==won[i]&&lines[j].some(cell=>lines[won[i]].includes(cell)))){
   result.resonance[c]++;
   postHexes.add(9);
  }
 });
 result.hexGold=boost(10,won.length)?won.length:0;
 result.hexTicket=Number(boost(14,!result.baseTicketPaid&&(result.baseLineCount??0)+won.length>=2));
 result.postHexes=[...postHexes];
 if(result.echo&&!result.echo.used){
  const id=pick(result.postHexes.filter(i=>[4,5,6,7,9,10,12,14,15].includes(i)));
  if(id==null)return;
  result.echo.used=true;result.postHexes.push(ECHO_SEAL,id);
  if(id===10)result.hexGold+=won.length;
  else if(id===14)result.hexTicket++;
  else if(id===9)result.resonance.forEach((n,i)=>result.resonance[i]+=Math.max(0,n-count(recruits,i)));
  else if(id===15)result.recruited.forEach(h=>{if(h.bs?.[0].l===2)h.bs[0].l++});
  else if(id===12)result.recruited=result.recruited.map(h=>{
   if(h.god!=null)return h;
   const weights=odds(),bonus=2*lineBoost;
   weights[0]-=1.85*bonus;weights[2]+=1.5*bonus;weights[3]+=.35*bonus;
   const better=hero(h.c,weighted(weights));
   if(h.bs[0].l===2)better.bs[0].l=2;
   return better.r>h.r?better:h;
  });
  else result.resonance[id-4]+=count(recruits,id-4);
 }
}
function payBaseRoll(result){
 if(result.basePaid)return;
 resolveRoll(result);
 result.baseLineCount=wins(result.grid).length;
 result.baseTicketPaid=!!result.hexTicket;
 s.ticket+=result.hexTicket??0;
 result.baseGold=result.hexGold??0;
 s.gold+=result.baseGold;
 recordRecruitChronicle(result);
 result.recruited.forEach(place);
 result.resonance.forEach((n,i)=>s.resonance[i]+=n);
 result.baseNames=result.recruited.map(h=>h.god!=null?pantheon[h.god].name:names[idOf(h)]);
 s.grid=result.grid.slice();
 result.baseCenter=result.grid[4];
 result.basePaid=true;
 save();
}
function settleRoll(){
 const result=s.pendingRoll;if(!result)return;
 resolveRoll(result);
 const extra=result.extraLines!=null;
 if(!result.basePaid||extra){
  s.gold+=result.hexGold??0;
  s.ticket+=result.hexTicket??0;
  recordRecruitChronicle(result);
  result.recruited.forEach(place);
  result.resonance.forEach((n,i)=>s.resonance[i]+=n);
 }
 if(result.source==="normal"){
  recordChronicle("rolls");
  recordChronicle("multi-line",(result.baseLineCount??0)+(extra?result.extraLines.length:result.basePaid?0:wins(result.grid).length),true);
  const successful=(result.baseLineCount??0)>0||wins(result.grid).length>0;
  s.pity=successful?0:Math.min(2,s.pity+1);
  const gold=(result.baseGold??0)+(!result.basePaid||extra?(result.hexGold??0):0);
  if(hexN(16)&&hexN(reelShiftHex)&&gold>=3&&s.shiftUsedWave===s.wave&&s.shiftResetWave!==s.wave){
   delete s.shiftUsedWave;
   s.shiftResetWave=s.wave;
  }
 }
 if(result.source==="normal"&&s.captain===1&&s.wager!=null){
  const center=result.baseCenter??result.grid[4];
  const won=center===s.wager||center===WILD;
  if(won){s.gold+=7;s.ticket++}
  s.wagerNote="押"+roles[s.wager]+" · "+(won?"命中，返 7 金币＋1 券":"落空，损失 2 金币");
  delete s.wager;
 }
 s.grid=result.grid;s.last=result.basePaid?(extra?result.baseNames.concat(result.recruited.map(h=>h.god!=null?pantheon[h.god].name:names[idOf(h)])):result.baseNames):result.recruited.map(h=>h.god!=null?pantheon[h.god].name:names[idOf(h)]);
 if(result.source==="reward"){recordChronicle("special",1,true);s.pending[0].type="revealed"}
 delete s.pendingRoll;save();return result
}

function offer(){const id=pick(seq(gears.length).filter(i=>(i!==3||profile.barrel)&&prices[i]<=9));return {kind:"gear",id,price:prices[id]}}
function restock(){
 const premium=seq(gears.length).filter(i=>prices[i]>=11);
 const premiumSlot=s.held===5?4:5;
 s.stock=seq(6).map(i=>{
  if(i===s.held&&s.stock[i])return s.stock[i];
  if(i===premiumSlot){const id=pick(premium);return {kind:"gear",id,price:prices[id]}}
  if(i===0){const id=8;return {kind:"gear",id,price:prices[id]}}
  return offer();
 });
}
function quests(){s.choices=[pick([0,1]),pick(s.heroes.some(h=>h.pos===15||h.pos===16)?[2,3,6]:[2,3]),pick(s.wave===1?[5]:[4,5,7])]}
function questPass(q:number,r:BattleReport){const rear=r.stats.filter(a=>a.pos>=12);return [active().some(h=>foes().some(f=>f.x===h.pos%3)),s.gold>=5,s.rolls>=2,rear.length>0&&rear.every(a=>a.survived),r.time<=limit()&&r.alive/r.total>=.75,r.alive===r.total,r.stats.some(a=>a.survived&&s.questBench?.includes(a.uid)),r.stats.some(a=>Object.entries<number>(a.skills).some(([i,n])=>owners[i]>=0&&n>=2))][q]}
function limit(){return s.wave%5?15+Math.min(10,s.wave):30}
const enemyVariants={
 guard:{name:"铁闩护卫",health:1.3,attack:.85,armor:6},
 ritual:{name:"裂烛祭徒",health:.82,attack:.9,range:4},
 brewer:{name:"独眼酿酒师",health:1.22,attack:1.12},
 summoner:{name:"骨灯领主",health:1.18,attack:1.1}
};
function foes():{x:number;y:number;icon:number;boss?:boolean;variant?:string;shooter?:boolean}[]{
 const wave=s.wave;
 if(wave%5===0){
  const brewer=wave%10===5;
  return [{x:1,y:1,boss:true,icon:8+(wave/5-1)%8,variant:brewer?"brewer":"summoner"},
   ...(brewer?[{x:0,y:2,icon:0,variant:"guard"},{x:2,y:2,icon:1,variant:"guard"}]:[])];
 }
 const count=Math.min(12,Math.ceil(wave/2));
 const frontRow=Math.max(2,Math.ceil(count/3)-1);
 return seq(count).map(i=>({
  x:(i+wave)%3,y:frontRow-Math.floor(i/3),icon:(wave+i-1)%8,
  shooter:wave>=3&&i%3===1,variant:wave>=7&&i===2?"ritual":wave>=4&&i===0?"guard":null
 }));
}
function ownsHex(id){if(id===MYTH_SEAL)return mythCount()>=2;return s.hex.includes(id)||s.spare===id}
function reelShiftsRemaining(){
 return Number(s.hex.includes(reelShiftHex)&&s.shiftUsedWave!==s.wave);
}
function freshHex(){
 const pool=shuffle(seq(hexx.length).filter(i=>sealReady(i)&&!ownsHex(i)&&i!==reelShiftHex));
 if(armoryOpen()){
  const gear=pool.findIndex(i=>i>=gearHex.layers);
  if(gear>0)pool.unshift(...pool.splice(gear,1));
 }
 return ownsHex(reelShiftHex)?pool.slice(0,3):[reelShiftHex,...pool.slice(0,2)];
}
function finishBattle(r:BattleReport,afterWin?:()=>void){keepSteelLayers(r);tavernAudio.play(r.win?"win":"loss");r.wave=s.wave;s.report=r;s.phase="report";let win=r.win;if(win){let q=questPass(s.q,r),done=q&&((s.q!==5&&s.q!==7)||s.wave%5===0);r.timePts=Math.max(0,4-Math.ceil(Math.max(0,r.time-limit())/5));r.lifePts=Math.round(4*r.alive/r.total);r.qPts=q?4:0;r.score=r.timePts+r.lifePts+r.qPts;r.reward=done?rewards[s.q]:"悬赏保留";s.ticket++;r.xpGain=r.score+1;s.xp+=r.xpGain;
while(s.xp>=(s.level===1?11:14+s.level*3)||(s.level===1&&s.wave>=2)){s.xp=Math.max(0,s.xp-(s.level===1?11:14+s.level*3));s.level++}
if(done){recordChronicle("quests");let q=s.q;s.gold+=[0,3,0,3,0,3,0,2][q];s.ticket+=[1,0,2,1,0,0,2,0][q];s.q=null;if([4,5,7].includes(q))s.pending.push({type:"special"})}
if(s.wave%5===0){profile.barrel=true;s.bell++;s.pending.push({type:"boss",eq:pick(seq(gears.length).filter(i=>s.wave>=10||prices[i]<20)),ids:freshHex()})}unlockHonors(r);afterWin?.()}save();window.dispatchEvent(new CustomEvent("expedition-result",{detail:r}));draw();report()}
function nextWave(){s.order=null;s.wave++;s.resonance=[0,0,0,0];s.rolls=0;let interest=Math.min(5+2*hexN(2),Math.floor(s.gold/10));s.gold+=10+interest+(s.captain===1?3:s.captain===2?-2:0);s.income=interest;s.free=s.wave%2===0?hexN(3):0;if((s.wave-1)%3===0)restock();if(s.q===null)quests();s.phase="prep";save()}
const saved=runStorage.getItem("abyss.run.v1");s=JSON.parse(saved??"null");
// Migrate retired story saves before the ordinary expedition resumes.
if(s?.campaign){
 delete s.campaign;
 delete s.introStep;
 if(s.report){
  delete s.report.story;
  delete s.report.memory;
  delete s.report.firstClear;
 }
 runStorage.setItem("abyss.run.v1",JSON.stringify(s));
}
if(profile.campaignBook||profile.readMemories){
 delete profile.campaignBook;
 delete profile.readMemories;
 runStorage.setItem("abyss.codex.v1",JSON.stringify(profile));
}
if(s){if(s.phase==="start"){s.phase="prep";s.start=[];s.openingGift=true;save()}if("shelf" in s){delete s.shelf;s.stock=s.stock.map((item,i)=>{if(item?.kind!=="book")return item;if(s.held===i)s.held=-1;return offer()});save()}}


if(s&&s.rules!==2){
 runStorage.setItem("abyss.preExpansion.v1",saved);
 s.rules=2;s.resonance=[0,0,0,0];
 s.hex=s.hex.map(i=>i<4?i:4+(i%4)).filter((v,i,a)=>v<2||a.indexOf(v)===i);
 for(const h of [...s.heroes,...s.start]){for(const skill of h.bs){if(owners[skill.id]>=0&&owners[skill.id]!==h.c)skill.id=[9,14,13,15].find(i=>!h.bs.some(b=>b.id===i));if(skill.l===4)skill.branch??=0}}
 for(const gear of [...s.equipment,...s.stock.filter(Boolean)]){gear.id=gear.id%8;if(s.stock.includes(gear))gear.price=prices[gear.id]}
 if(s.q>=6)s.q=null;delete s.exchangeOffers;quests();for(const item of s.pending){if(item.type==="hex")item.ids=freshHex();if(item.type==="boss"){item.eq%=8;item.hex=pick(freshHex())}}
 save()
}


if(s){
 s.hex=s.hex.filter((id,i,list)=>count(list.slice(0,i),id)<(id===MYTH_SEAL?2:1));
 if(s.hex.includes(s.spare))s.spare=null;
 syncArmory();recordGearUnlocks();
 delete s.thirdOffer;
 s.pending=s.pending.filter(p=>p.type!=="hex");
 for(const reward of s.pending){
  if(reward.type!=="boss")continue;
  if(!reward.ids||reward.ids.some(id=>ownsHex(id)||!sealReady(id)))reward.ids=freshHex();
  else if(!ownsHex(reelShiftHex)&&!reward.ids.includes(reelShiftHex)){
   reward.ids=[reelShiftHex,...reward.ids.slice(0,2)];
  }
 }
 save();
}

if(s && s.equipmentPricing!==2){
 s.stock.forEach(o=>{if(o?.kind==="gear")o.price=prices[o.id]});
 s.equipmentPricing=2;save();
}

if(s && !s.formationCols){
 const migrate=p=>p<9?Math.floor(p/3)*5+p%3+1:p===9||p===10?p+6:p;
 for(const h of [...s.heroes,...(s.report?.stats||[])])if(Number.isInteger(h.pos))h.pos=migrate(h.pos);
 s.formationCols=5;save();
}

if(s?.formationCols===5){
 for(const h of [...s.heroes,...(s.report?.stats||[])])if(h.pos>=0&&h.pos<15)h.pos=h.pos%5*3+Math.floor(h.pos/5);
 s.formationCols=3;save();
}

if(s?.gods){
 s.gods.forEach((n,id)=>{for(let i=0;i<n;i++)place(divineHero(id))});
 delete s.gods;save();
}
if(chronicleNativeWx&&s?.heroes.some(isChronicleMyth)&&!chronicleTotals(profile)["myth-first"])save();
if(!s){
 refreshChronicle();
 runStorage.setItem("abyss.codex.v1",JSON.stringify(profile));
}

function openingDialogue(){
 const lines=[
 ["门外的信使","掌柜，桥塌了。最后一车孩子还在河对岸。我们听见酒窖底下有人敲门，三短一长，是他们的求救号。"],
 ["酒馆掌柜","旧水道能通到对岸。我把酒窖钥匙给你。带人守住楼梯，我下去开闸。"],
 ["你","我来守。可店里只有我们几个人，援手从哪儿来？"],
 ["酒馆掌柜","看这台九格木轮。投五枚金币，拉下摇杆。三个相同兵种横、竖或斜着连成一线，就有一名同伴应召。"],
 ["门外的信使","我去敲钟。你先把人放好，楼梯口有五排，每排三处落脚点。最多六人一起守，盾兵往前，弓手留在后头。"],
 ["酒馆掌柜","布好阵，接一张悬赏，再敲钟迎敌。赢下第五波首领，我们就能进酒窖找人。"]];
 const i=s.introStep,[name,original]=lines[i];
 const line=i===3&&s.introReply===1?"好，你守第一班。先把这五枚金币投入木轮，拉下摇杆。横、竖或斜向连起三个相同兵种，就能叫来一名援手。":original;
 return {i,name,line,lines};
}
function applyCaptainOrder(value){
 if(s.phase!=="prep"||s.pendingRoll)return;
 if(s.captain===1){
  if(s.wager!=null||!roles[value])return;
  if(s.gold<2)return "开盘需要 2 金币";
  tavernAudio.play("coin");s.gold-=2;s.wager=value;s.wagerNote="";
 }else{
  if(!active().some(h=>h.uid===value))return;
  tavernAudio.play("skill");s.chosenBearer=value;
 }
 save();return true;
}
function orderStatus(){
 if(s.captain===1)return s.wager!=null?"已押："+roles[s.wager]:s.wagerNote||"尚未开盘";
 const h=active().find(h=>h.uid===s.chosenBearer)||active()[0];
 return h?(s.captain===0?"开场持旗：":"护灯人：")+heroName(h):"等待上阵";
}


// Mythic cut-ins use a 60-sample timeline. Frame 33 is the damage beat.
function drawDivinity(ctx,W,H,art,id,frame,summon=false){
 const g=pantheon[id],unit=Math.min(H,W/1.65),h=unit*.71,w=h*art.width/4/art.height;
 if(!art.width||!art.height)return;
 ctx.save();
 ctx.globalAlpha=Math.min(1,frame/7,(60-frame)/10);
 divineSprite(ctx,id<4?12+id:id,W/2,H*.46,unit*1.3,unit,0);
 ctx.drawImage(art,id%4*art.width/4,0,art.width/4,art.height,(W-w)/2,H*.46-h/2,w,h);
 ctx.textAlign="center";ctx.fillStyle=g.color;ctx.font="bold "+Math.round(unit*.052)+"px serif";
 ctx.fillText((summon?"神位降临 · ":"")+g.name+"　"+g.skill,W/2,H*.46+h*.62);
 ctx.restore();
}
