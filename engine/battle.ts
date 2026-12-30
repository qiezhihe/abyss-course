"use strict";
const crossbowTiming={windup:.65,releasePose:.25,recovery:.60};
let world=null,raf=0;
const dist=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
const equipN=i=>s.equipment.filter(e=>e.id===i).length;
const bondRates=[[.12,.24],[.12,.24],[.18,.36],[.20,.40]];
function bondRate(count,role){
 return count>=4?bondRates[role][1]:count>=2?bondRates[role][0]:0;
}
function grantShield(source,target,amount,until=0){
 if(amount<=0)return;
 if(until){
  target.tempWard=(target.wardUntil>world.t?target.tempWard:0)+amount;
  target.wardUntil=until;
 }else target.barrier+=amount;
 source.stat.shield+=amount;
}
function combatStat(stat,mode){
 return mode==="heal"?(stat.heal??0)+(stat.shield??0):stat[mode]??0;
}
function rankedCombatStats(stats,mode){
 return stats.slice().sort((a,b)=>combatStat(b,mode)-combatStat(a,mode));
}
function lastCombatReport(){
 const r=s.report;
 return r?.stats?.length?{...r,wave:r.wave??s.wave-Number(s.phase!=="report")}:null;
}
function makeWorld(){
 const party=active(),syn=classCounts(party);
 const unit=(o)=>Object.assign({hp:1,max:1,atk:1,range:1,delay:.9,move:.4,heal:0,swings:0,first:true,barrier:0,block:0,shield:false,marks:[],armor:0,echo:true,slow:0,fx:[],cool:{},stat:{dmg:0,taken:0,heal:0,shield:0,skills:{}},px:o.x,py:o.y},o);
 let allies=party.map(h=>{
  const stats=heroCombatStats(h);
  const armor=stats.armor+(h.pos<3?2*combatScale*equipN(0):0);
  return unit({...stats,h,name:heroName(h),x:h.pos%3,y:5+Math.floor(h.pos/3),max:stats.hp,armor,pic:portrait(h),barrier:equipN(3)*6*combatScale*Math.max(0,3-party.filter(a=>Math.floor(a.pos/3)===Math.floor(h.pos/3)).length)});
 });
 for(const a of allies){a.stat.shield+=a.barrier;if(a.h.pos<3)grantShield(a,a,4*combatScale*s.resonance[0]);a.charges=a.h.bs.some(k=>k.id===13&&k.branch===1)?1:0}
 for(let a of allies){if(a.h.god!=null)continue;let id=idOf(a.h);if(id===9)grantShield(a,a,a.atk);if(id===3){let ally=allies.find(b=>b.h.pos>a.h.pos&&b.x===a.x);if(ally)grantShield(a,ally,a.atk)}}
 for(const a of allies){
  if(a.h.c===0&&a.h.path===0&&mastery(a.h)>=2){
   grantShield(a,a,a.max*.15);
   if(mastery(a.h)>=3)for(const ally of allies)grantShield(a,ally,8*combatScale);
  }
 }
 for(const a of allies){
  a.atk*=(s.captain===0?1.15:s.captain===1?.92:1)*(s.order==="strike"?1.4:1);
  a.equipped=wornGear(a.h);
  if(a.equipped.includes(12)){a.steelLayers=steelLayers(a.h);a.max-=a.steelLayers*30}
  a.max*=s.captain===0?.9:s.captain===2?1.18:1;a.max*=1+(a.h.c===0?bondRate(syn[0],0):0);a.max*=1+.35*equipN(10)+.12*equipN(16)-.08*Math.min(3,equipN(19));a.max+=30*(a.steelLayers??0);a.hp=a.max;
  a.atk*=1+.38*equipN(11)+.09*equipN(13)+.14*equipN(17)+.18*equipN(19)+(a.h.c===1?.24*equipN(14):a.h.c===2?.23*equipN(15):0);
  a.armor+=combatScale*(4*equipN(16)+4*equipN(10));
  if(a.gearWard)grantShield(a,a,a.max*a.gearWard);
  grantShield(a,a,a.max*.22*equipN(10));
  a.healRate*=1+.42*equipN(12);
  a.moveRate*=1+.18*equipN(18);
  a.attackInterval/=1+.15*equipN(11);
  if(a.h.c===1||a.h.c===2)a.range+=equipN(17);

  if(s.order==="ward")grantShield(a,a,a.max*.35);
  if(a.h.c===0&&syn[0]>=4)grantShield(a,a,a.max*.12);
 }
 const bearer=allies.find(a=>a.h.uid===s.chosenBearer)||allies[0];
 if(bearer&&s.captain===0)bearer.flag=true;
 if(bearer&&s.captain===2)bearer.lamp=true;
 const earlyWaves=Math.min(19,s.wave-1);
 const lateWaves=Math.min(30,Math.max(0,s.wave-20));
 const enemyHealthMultiplier=(1.05+.01*earlyWaves+.025*lateWaves)*(s.wave<20?.94:1);
 const enemyAttackMultiplier=(1.03+.007*earlyWaves+.016*lateWaves)*(s.wave<20?.95:1);
 const bossHealth=s.wave<=5?1.60:s.wave<=10?2.7:s.wave<=15?3.25:s.wave<=20?3.75:4.2;
 const bossAttack=s.wave<=5?.82:s.wave<=10?1.18:s.wave<=15?1.43:s.wave<=20?1.60:1.75;
 const spawnEnemy=f=>{
  const variant=enemyVariants[f.variant];
  const earlyEscort=s.wave===5&&f.variant==="guard";
  const hp=combatScale*(s.wave===1?62:40+13*s.wave+1.7*Math.pow(s.wave,1.5))*(f.boss?bossHealth:1)*enemyHealthMultiplier*(variant?.health??1)*(earlyEscort?.75:1)*(f.summoned?(s.wave<=10?.34:.48):1);
  return unit({...f,range:f.shooter?5:variant?.range??1,hp,max:hp,atk:combatScale*(s.wave===1?2.3:3.6+1.52*s.wave)*(f.boss?bossAttack:1)*enemyAttackMultiplier*(variant?.attack??1)*(earlyEscort?.80:1)*(f.summoned?.65:1),armor:combatScale*(f.boss?(s.wave<=10?2:5):Math.min(3,Math.floor(s.wave/6)))+(variant?.armor??0),shield:f.variant==="guard",name:variant?.name??(f.shooter?"地窖弩手":"地窖来客"),pic:enemyPortrait(f)});
 };
 const enemies=foes().map(spawnEnemy);
 const encounter=bossEncounter(s.wave),boss=enemies.find(u=>u.boss);
 if(boss){boss.encounter=encounter;boss.name=encounter.title;}
 return {prep:false,waitingRecruits:undefined,charges:s.resonance.slice(),rescue:equipN(4),nails:equipN(5),drums:equipN(7),timers:[],allies,enemies,syn,t:0,shots:[],effects:[],saved:false,spawnEnemy,bossWave:encounter?s.wave:null,bossCastAt:encounter?.summon?2.4:3,paused:false,speed:1,focus:null,acc:0}
}
const attackCues=["bladeRush","stringSnap","emberCast","radiantCast"];
const impactCues=["steelHit","shaftHit","emberHit","radiantHit"];
function launchShot(source,target,power,color,skill=null,originUnit=source){
 tavernAudio.play(attackCues[effectRow(source,skill)],Math.random()*1.4-.7);
 const duration=Math.min(.95,.32+.12*Math.hypot(target.x-originUnit.x,target.y-originUnit.y));
 // Visual-only marker. Chain bounces must not restart the caster's recovery.
 if(source.h&&originUnit===source)source.visualShotAt=world.t;
 world.shots.push({source,target,originUnit,x:originUnit.x,y:originUnit.y,power,color,skill,launched:world.t,end:world.t+duration});
}
function ray(a,b,color){world.effects.push({source:a,target:b,x:a.x,y:a.y,tx:b.x,ty:b.y,color,archer:a.h?.c===1&&color==="#aedbdc"?a.h.r:null,end:world.t+.28})}
function contactEffect(a,b,kind,delay=0,skill=null){
 const start=world.t+delay;
 world.effects.push({source:a,target:b,kind,skill,start,end:start+(kind==="skill"?.72:kind==="heal"?.7:.36)});
}
function heal(a,b,n){a.castAt=world.t;if(a.h?.c===3){let id=idOf(a.h);if(id===12&&!a.lit){n*=1.35;a.lit=true}if(id===13)grantShield(a,b,a.atk*.2);if(id===14&&a!==b&&a.hp<a.max){const restored=Math.min(a.max-a.hp,a.atk*.25);a.hp+=restored;a.stat.heal+=restored;contactEffect(a,a,"heal")}if(id===15)b.blessed=true}if(a.h?.c===3&&a.h.path===1&&mastery(a.h)>=2&&b.hp<b.max*.5)n*=1.25;n*=(a.healRate??1)*(1+.15*equipN(2));let v=Math.min(n,b.max-b.hp);b.hp+=v;a.stat.heal+=v;if(v>0&&a.h?.c===3&&mastery(a.h)>=2){
 if(a.h.path===0){grantShield(a,b,6*combatScale);if(mastery(a.h)>=3)grantShield(a,a,4*combatScale)}
 else if(mastery(a.h)>=3){const ally=world.allies.filter(u=>u!==b&&u.hp>0&&u.hp<u.max).sort((x,y)=>x.hp/x.max-y.hp/y.max)[0];if(ally){const gain=Math.min(ally.max-ally.hp,a.atk*.3);ally.hp+=gain;a.stat.heal+=gain;contactEffect(a,ally,"heal")}}
 }if(v>0){tavernAudio.play("heal");ray(a,b,"#aee9ca");contactEffect(a,b,"heal",.28)}}
// Per-fight state stays on combatants. Cooldowns use simulation time.
function gearReadout(u){
 const lines=[];
 if(u.fullSet)lines.push("满装王冠 · 攻击 +20%");
 if(u.springWard)lines.push("回春结界 · 累计护盾 +"+Math.round(u.springWard));
 if(u.steelLayers!=null)lines.push("钢心 "+u.steelLayers+" 层 · 生命 +"+30*u.steelLayers);
 if(u.lockArmor!=null)lines.push("锁定 "+(u.gearLocks??0)+" 人 · 护甲 +"+u.lockArmor);
 if(u.hasteLayers)lines.push("双匕 "+u.hasteLayers+" 层 · 攻速 +"+u.hasteLayers*5+"%");
 if(u.timeLayers)lines.push("沙漏 "+u.timeLayers+" 层 · 攻击 +"+u.timeLayers*6+"%");
 return lines;
}
function lockingEnemies(w,u){return w.enemies.filter(e=>e.hp>0&&e.target===u)}
function syncLocks(w,u){
 const extra=hexN(gearHex.armor)&&u.equipped?.some(id=>armoryGroups[4][1].includes(id));
 const per=(u.equipped?.includes(16)?6:0)+(extra?3:0);
 if(!per&&!u.lockArmor)return;
 const count=lockingEnemies(w,u).length,old=u.gearLocks??0;
 if(count===old&&count*per===(u.lockArmor??0))return;
 u.armor+=count*per-(u.lockArmor??0);u.gearLocks=count;u.lockArmor=count*per;
 gearPulse(w,u,16,"guard",0,"锁定 "+count+" 人 · 护甲 +"+u.lockArmor+(extra?" · 众矢":""));
}
function growSteel(w,u){
 if(!u.equipped?.includes(12)||u.hp<=0||u.steelLayers>=60||w.t<(u.nextSteel??0))return;
 const gain=30*Math.min(60-u.steelLayers,1+hexN(gearHex.layers));
 u.nextSteel=w.t+4;u.steelLayers+=gain/30;u.max+=gain;u.hp+=gain;
 gearPulse(w,u,12,"stack",0,"钢心 "+u.steelLayers+" 层 · 生命 +"+gain);
}
function gearPulse(w,u,id,kind,value=0,text=""){
 const fx=u.gearFx??={};
 if(kind==="heal"&&w.t-(fx.heal?.at??-10)<.16)value+=fx.heal.value;
 fx[kind]={id,at:w.t,value};
 const message=text||({0:"双月 · 增伤 50%",2:"连射 · 增伤 15%",4:"重铠 · 护盾 +18%",5:"踏浪 · 闪避",6:"守夜 · 护盾",7:"鸦羽 · 加速",9:kind==="guard"?"心核 · 护盾":"心核 · 攻击 +18%"})[id];
 if(message){
  const labels=u.gearLabels??=[];
  const prev=labels.find(v=>v.id===id);
  if(prev)Object.assign(prev,{text:message,at:w.t,kind});
  else labels.push({text:message,at:w.t,kind,id});
 }
 const cue={stack:"gearStack",blade:"gearBlade",heal:"gearSpring",guard:"gearWard",strike:"gearStrike"}[kind];
 const last=w.gearSounds??={};
 if(w.t-(last[cue]??-Infinity)>=(kind==="heal"?.75:.32)){last[cue]=w.t;tavernAudio.play(cue)}
}
function gearRestore(w,source,target,id,rate){
 if(!target||target.hp<=0||target.hp>=target.max)return;
 const gain=Math.min(target.max-target.hp,target.max*rate);
 target.hp+=gain;source.stat.heal+=gain;gearPulse(w,target,id,"heal",gain);
 if(hexN(gearHex.heal)){
  const shield=Math.min(gain*.3,target.max*.15-(target.springWard??0));
  if(shield>0){
   target.springWard=(target.springWard??0)+shield;grantShield(source,target,shield);
   gearPulse(w,target,gearHex.heal,"guard",0,"回春 · 护盾 +"+Math.round(shield));
  }
 }
}
const gearPeriods={3:5,6:8,8:6,11:2,13:1,15:3,18:1,19:3,20:2,22:1};
function tickGear(w,dt){
 for(const u of w.allies){
  if(u.hp<=0||!u.equipped?.length)continue;
  if(!u.gearStarted&&u.fullSet)gearPulse(w,u,gearHex.full,"strike",0,"满装王冠 · 攻击 +20%");
  for(const id of u.equipped){
   if(!u.gearStarted&&(id===6||id===9))gearPulse(w,u,id,"guard");
   const period=gearPeriods[id];
   if(!period||Math.floor((w.t+1e-8)/period)===Math.floor((w.t-dt+1e-8)/period))continue;
   if(id===13)gearRestore(w,u,u,id,.02);
   if(id===15&&(u.timeLayers??0)<10){
    const old=u.timeLayers??0;u.timeLayers=Math.min(10,old+1+hexN(gearHex.layers));
    u.atk*=(1+.06*u.timeLayers)/(1+.06*old);
    gearPulse(w,u,id,"stack",0,"沙漏 "+u.timeLayers+" 层 · 攻击 +"+u.timeLayers*6+"%");
   }
   if(id===18){
    const patient=w.allies.filter(a=>a.hp>0).sort((a,b)=>a.hp/a.max-b.hp/b.max)[0];
    gearRestore(w,u,patient,id,.015);
   }
   if(id===19&&lockingEnemies(w,u).length>=2){
    grantShield(u,u,u.max*.08);gearPulse(w,u,id,"guard",0,"蜂巢 · 护盾 +"+Math.round(u.max*.08));
   }
   if(id===20){
    const before=u.stat.dmg;
    for(const enemy of lockingEnemies(w,u))hit(u,enemy,u.atk*.4,"#ff8844",false,true,null);
    if(u.stat.dmg>before)gearPulse(w,u,id,"strike",0,"灼烧 "+Math.round(u.stat.dmg-before));
   }
   if(id===22)gearRestore(w,u,u,id,.01*Math.min(5,lockingEnemies(w,u).length));
   if(id===11)gearRestore(w,u,u,id,u.hp<u.max*.5?.08:.04);
   if(id===3){
    const patient=w.allies.filter(a=>a.hp>0).sort((a,b)=>a.hp/a.max-b.hp/b.max)[0];
    gearRestore(w,u,patient,id,.06);
   }
   if(id===8)for(const ally of w.allies)gearRestore(w,u,ally,id,.03);
   if(id===6&&u.barrier<=0){grantShield(u,u,u.max*.1);gearPulse(w,u,id,"guard")}
  }
  u.gearStarted=true;
 }
}
function gearAttack(w,a){
 if(!a.equipped?.length)return 1;
 let rate=1;
 a.gearAttacks=(a.gearAttacks??0)+1;
 for(const id of a.equipped){
  if(id===14&&(a.hasteLayers??0)<12){
   const old=a.hasteLayers??0;a.hasteLayers=Math.min(12,old+1+hexN(gearHex.layers));
   const factor=(1+.05*old)/(1+.05*a.hasteLayers);
   a.attackInterval*=factor;
   if(a.delay>w.t)a.delay=w.t+(a.delay-w.t)*factor;
   gearPulse(w,a,id,"stack",0,"双匕 "+a.hasteLayers+" 层 · 攻速 +"+a.hasteLayers*5+"%");
  }
  if(id===17&&a.target){
   const focus=Math.min(5,w.allies.filter(v=>v!==a&&v.hp>0&&v.target===a.target).length);
   if(focus){rate*=1+.12*focus;gearPulse(w,a,id,"strike",0,"集火 · 增伤 "+12*focus+"%")}
  }
  if(id===23&&!lockingEnemies(w,a).length){rate*=1.35;gearPulse(w,a,id,"strike",0,"隐月 · 增伤 35%")}
  if(id===0&&a.gearAttacks%4===0){rate*=1.5;gearPulse(w,a,id,"strike")}
  if(id===1&&a.gearAttacks%3===0)gearRestore(w,a,a,id,.05);
  if(id===2&&a.streak>=3){rate*=1.15;gearPulse(w,a,id,"strike")}
  if(id===7&&a.gearAttacks%4===0){a.delay-=.3;gearPulse(w,a,id,"strike")}
 }
 return rate;
}
function gearDamage(w,u,n){
 if(u.bladeUntil>w.t)return 0;
 if(n>=u.hp&&u.bladeUntil==null&&u.equipped?.includes(10)){
  u.bladeUntil=w.t+1.5;gearPulse(w,u,10,"blade");return Math.max(0,u.hp-1);
 }
 return Math.min(n,u.hp);
}
function gearThreshold(w,u){
 if(u.hp<=0||u.hp>u.max*.5||u.gearHalf||!u.equipped?.length)return;
 u.gearHalf=true;
 if(u.equipped.includes(4)){grantShield(u,u,u.max*.18);gearPulse(w,u,4,"guard")}
 if(u.equipped.includes(9)){u.atk*=1.18;gearPulse(w,u,9,"strike")}
}
function hit(a,b,n,color="#d4ad78",guard=true,drawRay=false,skill=null){
 if(b.hp<=0||b.bladeUntil>world.t)return;
 if(n>0&&!b.gearEvaded&&b.equipped?.includes(5)){
  b.gearEvaded=true;gearPulse(world,b,5,"guard");return;
 }
 if(b.shield){tavernAudio.play("block");b.guardAt=world.t;b.shield=false;ray(a,b,"#f4e9b1");return}
 if(guard&&b.h){let g=world.allies.find(u=>u.hp>0&&u!==b&&u.h.path===0&&u.h.c===0&&u.h.pos%3===b.h.pos%3&&u.h.pos<b.h.pos);if(g){hit(a,g,n*.25,color,false);n*=.75}}
 if(b.h?.c===0){b.guardAt=world.t;b.block++;let innate=idOf(b.h);if(innate===1&&b.block%3===0)grantShield(b,b,b.atk*.4);if(innate===2&&a!==b&&a.hp>0){let reflect=gearDamage(world,a,b.atk*.2);a.hp-=reflect;gearThreshold(world,a);b.stat.dmg+=reflect}if(b.first){n*=.55-.04*b.h.r;b.first=false}}
 if(b.exposed>world.t)n*=1.25;
 syncLocks(world,b);
 n=Math.max(combatScale,n-b.armor+(b.fracture>world.t?2*combatScale:0));if(b.wardUntil>world.t){let cut=Math.min(b.tempWard,n);b.tempWard-=cut;n-=cut}let absorb=Math.min(b.barrier,n);b.barrier-=absorb;n-=absorb;if(absorb>0)tavernAudio.play("absorb");
 const before=b.hp;n=gearDamage(world,b,n);b.hp-=n;gearThreshold(world,b);
 if(n>0){
  growSteel(world,b);
  if(a.hp>0&&!b.h&&a.equipped?.includes(21))gearRestore(world,a,a,21,n*.1/a.max);
 }
 a.stat.dmg+=n;b.stat.taken+=n;if(drawRay)ray(a,b,color);if(n>0&&!a.divineCast?.flights)contactEffect(a,b,"impact",0,skill);
 if(n>0&&b.h&&s.wave>=12&&(a.variant==="guard"||a.variant==="ritual")&&world.t>=(a.nextControl??0)){
  applyEnemyControl(b,a.variant==="guard"?"rooted":"slow",a.variant==="guard"?1.1:2);
  a.nextControl=world.t+6;
 }if(n>0){
  // Allow the flinch to finish and leave time for locomotion or an attack.
  if(b.impactAt==null||world.t-b.impactAt>=.65)b.impactAt=world.t;
  const heavy=a.boss||n>=b.max*.35;
  if(!a.divineCast?.flights)tavernAudio.play(heavy?"heavyHit":impactCues[effectRow(a,skill)],Math.random()*2-1)
 }
 if(s.captain===2&&b.h&&!b.lamp&&!b.borrowed&&b.hp>0&&before>=b.max*.5&&b.hp<b.max*.5){
  const keeper=world.allies.find(u=>u.lamp&&u.hp>combatScale);
  if(keeper){const gift=Math.min(keeper.hp*.15,keeper.hp-combatScale,b.max-b.hp);keeper.hp-=gift;b.hp+=gift;b.borrowed=true;keeper.stat.heal+=gift;contactEffect(keeper,b,"heal")}
 }
 if(b.flag&&b.hp<=0)passFlag(b,world);
 if(b.h)reactToDamage(b,before);
 if(b.h&&b.hp<=0&&world.syn[3]>=4&&!world.saved){world.saved=true;b.hp=b.max*.35;const priest=world.allies.find(u=>u.h.c===3&&u.hp>0);(priest??b).stat.heal+=b.hp;ray(b,b,"#ffe1a4")}
}
function intercept(a,b,team){
 const dx=b.x-a.x,dy=b.y-a.y,len=dx*dx+dy*dy;
 if(!len)return b;
 let closest=1,target=b;
 for(const u of team){
  if(u===b||u.hp<=0)continue;
  const t=((u.x-a.x)*dx+(u.y-a.y)*dy)/len;
  if(t>0&&t<closest&&Math.hypot(u.x-a.x-t*dx,u.y-a.y-t*dy)<.34){closest=t;target=u}
 }
 return target;
}
function aimCrossbow(a,live,nearest){
 if(nearest&&dist(a,nearest)<1.1)return nearest;
 const inRange=live.filter(u=>withinReach(a,u));
 const exposed=inRange.filter(u=>intercept(a,u,live)===u);
 return exposed.sort((u,v)=>v.y-u.y||dist(a,u)-dist(a,v))[0]||inRange[0]||nearest;
}
const bossFootprintExtra=.32;
function footprintExtra(a,b){
 return (Number(!!a.boss)+Number(!!b.boss))*bossFootprintExtra;
}
function withinReach(a,b){
 const extra=footprintExtra(a,b);
 return a.range===1 ? Math.hypot(a.x-b.x,a.y-b.y)<=.64+extra : dist(a,b)<=a.range+extra;
}
function moveUnit(a,target,team,other,dt){
 if(a.rooted>world.t)return;
 const obstacles=team.concat(other).filter(u=>u!==a&&u.hp>0);
 const dx=target.x-a.x,dy=target.y-a.y,heading=Math.atan2(dy,dx);
 const stride=Math.min(dt*2.1*(a.moveRate??1)*(a.h&&!a.swings?1+.3*equipN(6):1),Math.hypot(dx,dy));
 for(const turn of [0,.45,-.45,.9,-.9,1.45,-1.45]){
  const x=a.x+Math.cos(heading+turn)*stride,y=a.y+Math.sin(heading+turn)*stride;
  if(x<-.3||x>2.3||y<-.25||y>9.25)continue;
  if(obstacles.some(u=>Math.hypot(x-u.x,y-u.y)<.48+footprintExtra(a,u)))continue;
  a.walkVector={x:x-a.x,y:y-a.y};a.travel=(a.travel||0)+Math.hypot(a.x-x,a.y-y);a.walkTime=(a.walkTime||0)+dt;a.x=x;a.y=y;a.walkUntil=world.t+.08;return
 }
}
function applyEnemyControl(unit,kind,duration){
 if(unit.hp<=0)return;
 const skill=skillOf(unit,16);
 if(skill&&Math.random()*100<controlResistance(skill.l)){
  unit.resistAt=world.t;if(unit.poseAt!==world.t){unit.poseAt=world.t;unit.poseId=16}contactEffect(unit,unit,"skill",0,16);tavernAudio.play("controlResist");return;
 }
 unit[kind]=Math.max(unit[kind]??0,world.t+duration);
 if(kind==="stunned")unit.windup=null;
 else if(duration>0)tavernAudio.play(kind==="rooted"?"rootControl":"slowControl");
}
// A move's logical footprint is also the renderer's ground mask. x = lane, y = depth.
const bossMoves={
 maul:{name:"碎桶重槌",shape:"row",aim:"dense",chant:1.35,control:"stunned",hold:.85,power:1,pulse:.20,tip:"同一排站得越密，越容易被一起击倒。"},
 kiln:{name:"翻炉熔爆",shape:"burst",aim:"dense",chant:1.25,control:"stunned",hold:.62,power:.94,pulse:.19,tip:"会选最拥挤的位置，前后分散可少吃余震。"},
 grave:{name:"骨灯葬印",shape:"burst",aim:"dense",chant:1.43,control:"slow",hold:1.8,power:1,pulse:.22,tip:"紫印中心及四周都会受击，分开近战与后排。"},
 debt:{name:"索魂烛契",shape:"burst",aim:"rear",chant:1.40,control:"slow",hold:1.8,power:.92,pulse:.19,tip:"会点最后方的英雄，别把全部输出挤在最深处。"},
 rail:{name:"铁槽贯震",shape:"lane",aim:"dense",chant:1.50,control:"rooted",hold:.95,power:1.08,pulse:.18,tip:"冲击贯穿一列，同列的前排无法替后排挡下。"},
 brand:{name:"铸印钉阵",shape:"row",aim:"dense",chant:1.38,control:"stunned",hold:.78,power:1,pulse:.20,tip:"锁前线一排，近战分两排站，后排留给治疗。"},
 cross:{name:"断层十字",shape:"cross",aim:"dense",chant:1.55,control:"slow",hold:1.45,power:.85,pulse:.15,tip:"同排和同列同时受击，交叉处只算一次。"},
 bonecross:{name:"两界交割",shape:"cross",aim:"rear",chant:1.60,control:"slow",hold:1.6,power:.85,pulse:.16,tip:"从最后方英雄脚下划出十字，后排不要扎堆。"},
 ring:{name:"空炉回响",shape:"ring",aim:"front",chant:1.55,control:"stunned",hold:.66,power:1,pulse:.18,tip:"外圈危险，贴住内圈或彻底分开都能避开。"},
 voidring:{name:"冥渡空环",shape:"ring",aim:"rear",chant:1.60,control:"slow",hold:1.85,power:.97,pulse:.18,tip:"点名最后方英雄，脚下内圈不受击，周围同伴才危险。"}
};
const bossEncounters=[
 {title:"独眼酿酒师",epithet:"旧桶房",skin:"ember",first:["maul"],fury:["maul","kiln"]},
 {title:"骨灯领主",epithet:"裂烛祷堂",skin:"bone",first:["grave"],fury:["grave","debt"],summon:2},
 {title:"熔铁监工",epithet:"铸印地窖",skin:"magma",first:["rail","brand"],fury:["brand","rail"],cadence:.38},
 {title:"渡灵司烛",epithet:"两界渡口",skin:"moon",first:["debt","grave"],fury:["bonecross","debt"],summon:1},
 {title:"裂炉审判官",epithet:"断层铁庭",skin:"iron",first:["cross","maul"],fury:["ring","cross"]},
 {title:"空灯主祭",epithet:"空环葬室",skin:"hollow",first:["voidring","grave"],fury:["voidring","bonecross"],summon:2},
 {title:"炉心执刑者",epithet:"逆火铁桥",skin:"cinder",first:["rail","ring"],fury:["cross","rail"]},
 {title:"长夜提灯人",epithet:"最后祷厅",skin:"eclipse",first:["bonecross","voidring"],fury:["cross","voidring"],summon:2}
];
function bossEncounter(wave){
 return wave>=5&&wave%5===0?bossEncounters[(wave/5-1)%bossEncounters.length]:null;
}
function bossGuide(wave){
 const boss=bossEncounter(wave);
 if(!boss)return [];
 const moves=[...new Set([...boss.first,...boss.fury])].map(id=>bossMoves[id]);
 return [
  ...moves.map(move=>move.name+"： "+move.tip),
  ...(boss.summon?["招魂：空位先亮起骨灯，裂烛祭徒会治疗附近的敌人。"]:[]),
  "生命至 45% 后换招并提速。地纹内的英雄会被直接命中，护卫仍能分担伤害。",
  ...(wave>=25?["生命至 32% 会读条回血；读条内打掉其最大生命的 6%，可打断并使其破绽。"]:[])
 ];
}
const BOSS_RADIUS=1.35,BOSS_RING_INNER=.67,BOSS_RING_OUTER=1.60;
function bossAreaContains(area,u){
 const row=Math.abs(u.y-area.target.y)<.5,col=Math.abs(u.x-area.target.x)<.5;
 if(area.shape==="row")return row;
 if(area.shape==="lane")return col;
 if(area.shape==="cross")return row||col;
 const gap=Math.abs(u.x-area.target.x)+Math.abs(u.y-area.target.y);
 if(area.shape==="burst")return gap<=BOSS_RADIUS;
 if(area.shape==="ring")return gap>=BOSS_RING_INNER&&gap<=BOSS_RING_OUTER;
 return false;
}
function bossAreaLoops(area){
 const {x,y}=area.target,l=-.5,r=2.5,t=-.5,b=9.5,hw=.5;
 const box=(l,t,r,b)=>[[l,t],[r,t],[r,b],[l,b]];
 const diamond=radius=>[[x-radius,y],[x,y-radius],[x+radius,y],[x,y+radius]];
 if(area.shape==="row")return [box(l,y-hw,r,y+hw)];
 if(area.shape==="lane")return [box(x-hw,t,x+hw,b)];
 if(area.shape==="cross")return [[
  [x-hw,t],[x+hw,t],[x+hw,y-hw],[r,y-hw],[r,y+hw],[x+hw,y+hw],
  [x+hw,b],[x-hw,b],[x-hw,y+hw],[l,y+hw],[l,y-hw],[x-hw,y-hw]
 ]];
 if(area.shape==="ring")return [diamond(BOSS_RING_OUTER),diamond(BOSS_RING_INNER).reverse()];
 if(area.shape==="burst")return [diamond(BOSS_RADIUS)];
 return [];
}
function bossTargetFor(move,targets){
 const locks=targets.map(u=>({x:Math.min(2,Math.max(0,Math.round(u.x))),y:Math.min(9,Math.max(0,Math.round(u.y))),u}));
 if(move.aim==="rear")return locks.reduce((best,p)=>p.u.y>best.u.y?p:best);
 if(move.aim==="front")return locks.reduce((best,p)=>p.u.y<best.u.y?p:best);
 return locks.reduce((best,p)=>{
  const area={shape:move.shape,target:p};
  const score=targets.filter(u=>bossAreaContains(area,u)).length;
  return score>best.score?{...p,score}:best;
 },{...locks[0],score:-1});
}
function bossMinionSpots(w,boss,targets){
 const living=w.enemies.filter(u=>u.summoned&&u.hp>0).length;
 const open=p=>w.enemies.concat(targets).every(u=>u.hp<=0||dist(p,u)>.65);
 return [{x:0,y:1},{x:2,y:1},{x:0,y:0},{x:2,y:0}].filter(open)
  .slice(0,Math.max(0,Math.min(boss.encounter.summon,3-living,8-(boss.summonCount??0))));
}
function setBossNotice(w,text,tone="warm",duration=1.85){
 w.bossNotice={text,tone,end:w.t+duration};
}
function startBossMove(w,boss,action,duration){
 boss.windup=null;
 const {target}=action;
 boss.castTarget=target;
 w.bossWarning={...action,skin:boss.encounter.skin,origin:{x:boss.x,y:boss.y},id:w.bossSerial=(w.bossSerial??0)+1,start:w.t,end:w.t+duration};
 w.bossCastAt=w.bossWarning.end;
 tavernAudio.play(boss.encounter.summon?"curseCharge":"quakeCharge");
}
function finishBossMove(w,boss,area,result){
 boss.castTarget=area.target;boss.castAt=w.t;
 w.bossWarning=null;
 w.bossFlash={...area,start:w.t,end:w.t+(result==="impact"?.92:1.15),result};
 if(result==="break"){
  boss.bossRestUntil=w.t+1.30;
  boss.exposed=Math.max(boss.exposed??0,w.t+2.6);
  w.bossCastAt=w.t+3.1;
  setBossNotice(w,"仪式打断 · 首领破绽","break",2.6);
  tavernAudio.play("controlResist");
 }
}
function bossInterruptProgress(boss,area){
 return Math.max(0,area.startHp-boss.hp,boss.stat.taken-area.startDamage)/(boss.max*.06);
}
function runEnemyMechanics(w){
 const boss=w.enemies.find(u=>u.boss&&u.hp>0);
 const targets=w.allies.filter(u=>u.hp>0);
 if(!targets.length)return;
 // Latch the phase before a priest can erase the threshold crossing on this step.
 if(boss&&!boss.enraged&&boss.hp<=boss.max*.45){
  boss.enraged=true;
  if(!w.bossWarning)setBossNotice(w,"二阶段 · 首领换招","warm",2);
 }
 for(const healer of w.enemies.filter(u=>u.variant==="ritual"&&u.hp>0)){
  if(w.t<(healer.nextMend??5))continue;
  const patient=w.enemies.filter(u=>u!==healer&&u.hp>0&&u.hp<u.max&&dist(u,healer)<=4)
   .sort((a,b)=>a.hp/a.max-b.hp/b.max)[0];
  if(patient){patient.hp=Math.min(patient.max,patient.hp+patient.max*.1);contactEffect(healer,patient,"heal");healer.castAt=w.t;healer.nextMend=w.t+5}
 }
 if(!boss){w.bossWarning=null;w.areaImpact=null;return}
 const zone=w.areaImpact;
 if(zone&&w.t>=zone.nextTick&&w.t<zone.end){
  for(const target of targets.filter(u=>bossAreaContains(zone,u)))hit(boss,target,boss.atk*zone.pulse);
  zone.nextTick+=.65;
 }
 const wave=w.bossWave??s.wave;
 const area=w.bossWarning;
 if(area){
  if(area.shape==="recover"&&(bossInterruptProgress(boss,area)>=1||boss.stunned>w.t)){
   finishBossMove(w,boss,area,"break");return;
  }
  if(w.t+1e-8<area.end)return;
  if(area.shape==="recover"){
   const healed=Math.min(boss.max-boss.hp,boss.max*.14);
   boss.hp+=healed;
   finishBossMove(w,boss,area,"heal");
   w.bossCastAt=w.t+2.2;
   setBossNotice(w,"仪式完成 · 回复 "+Math.round(healed/boss.max*100)+"%","heal");
   contactEffect(boss,boss,"heal");tavernAudio.play("heal");return;
  }
  if(area.shape==="summon"){
   const arrivals=area.spots.filter(p=>w.enemies.concat(targets).every(u=>u.hp<=0||dist(p,u)>.65));
   for(const spot of arrivals){
    const minion=w.spawnEnemy({...spot,variant:"ritual",icon:1,summoned:true});
    w.enemies.push(minion);boss.summonCount=(boss.summonCount??0)+1;
   }
   finishBossMove(w,boss,{...area,spots:arrivals},arrivals.length?"summon":"closed");
   w.bossCastAt=w.t+(arrivals.length?1.85:.55);boss.nextArea=true;
   setBossNotice(w,arrivals.length?"裂烛祭徒入场 × "+arrivals.length:"烛门受阻 · 未能召唤","cool");
   if(arrivals.length)tavernAudio.play("boss");
   return;
  }
  const power=(wave<=5?1.05:wave<25?1.35:1.55)*area.power;
  let affected=0;
  for(const target of targets.filter(u=>bossAreaContains(area,u))){
   hit(boss,target,boss.atk*power);
   applyEnemyControl(target,area.control,area.hold);
   affected++;
  }
  w.areaImpact={...area,start:w.t,end:w.t+1.58,nextTick:w.t+.65};
  finishBossMove(w,boss,area,"impact");
  boss.bossRestUntil=w.t+(affected?.40:.85);
  if(!affected)setBossNotice(w,"全员避开重击 · 首领收招","break",1.5);
  w.bossCastAt=w.t+(boss.enraged?3.8:5)-(boss.encounter.cadence??0);boss.nextArea=false;
  tavernAudio.play(boss.encounter.summon?"curseImpact":"quakeImpact");
  return;
 }
 if(wave>=25&&!boss.usedRecovery&&boss.hp<=boss.max*.32&&!(boss.stunned>w.t)){
  boss.usedRecovery=true;
  startBossMove(w,boss,{name:"逆燃续命",shape:"recover",target:{x:boss.x,y:boss.y},startHp:boss.hp,startDamage:boss.stat.taken},1.85);
  return;
 }
 if(w.t+1e-8<w.bossCastAt||boss.stunned>w.t)return;
 if(boss.encounter.summon&&!boss.nextArea){
  const spots=bossMinionSpots(w,boss,targets);
  if(spots.length){
   startBossMove(w,boss,{name:"骨门招魂",shape:"summon",target:{x:boss.x,y:boss.y},spots},1.05);
   return;
  }
 }
 const rotation=boss.enraged?boss.encounter.fury:boss.encounter.first;
 const key=boss.enraged?"furyCount":"areaCount";
 const move=bossMoves[rotation[(boss[key]??0)%rotation.length]];
 boss[key]=(boss[key]??0)+1;
 const {x,y}=bossTargetFor(move,targets);
 startBossMove(w,boss,{...move,target:{x,y}},move.chant-(boss.enraged?.16:0));
}
function step(w,dt){for(const u of w.allies.concat(w.enemies)){u.prevX=u.x;u.prevY=u.y}w.t+=dt;tickGear(w,dt);tickEffects(w);divineStep(w);for(let a of [...w.allies,...w.enemies]){if(a.hp<=0||a.divineCast||a.stunned>w.t||a.boss&&(w.bossWarning||a.bossRestUntil>w.t))continue;let team=a.h?w.allies:w.enemies,others=a.h?w.enemies:w.allies,live=others.filter(b=>b.hp>0);if(!live.length)break;
 let b=live.reduce((best,u)=>dist(a,u)<dist(a,best)?u:best);if(a.shooter)b=aimCrossbow(a,live,b);a.target=b;
 if(a.h?.c===3&&a.heal<=w.t){let patients=team.filter(u=>u.hp>0&&u.hp<=u.max*.5).sort((u,v)=>u.hp/u.max-v.hp/v.max||u.hp-v.hp);if(patients.length){const healed=patients.slice(0,tier(a.h)>=4?3:2);a.heal=w.t+4;a.lampTargets=healed;healed.forEach(u=>heal(a,u,a.atk*(1.1+.1*a.h.r+(a.h.path===1?.15*tier(a.h):0))*(1+bondRate(w.syn[3],3))))}}
 if(a.h?.c===3&&a.lastLamp!==a.heal&&a.heal>w.t){a.lastLamp=a.heal;afterLamp(a,a.lampTargets||[])}
 if(a.h?.c===3&&a.h.path===0&&a.heal>w.t+3.95){for(let patient of team.filter(u=>u.hp>0&&u.hp<u.max))grantShield(a,patient,2*combatScale*tier(a.h)-patient.barrier)}
 if(a.h?.path===1&&a.h.c===0&&!a.charged){b=live.slice().sort((u,v)=>live.filter(z=>dist(z,v)<=1).length-live.filter(z=>dist(z,u)<=1).length||dist(a,u)-dist(a,v))[0];if(withinReach(a,b)){a.charged=true;b.exposed=w.t+3;live.filter(t=>dist(b,t)<=1).forEach(t=>hit(a,t,a.atk))}}
 if(!a.windup){
  if(a.shooter&&w.t<(a.shotAt??-Infinity)+crossbowTiming.recovery)continue;
  if(!withinReach(a,b)){if(w.t>=a.move)moveUnit(a,b,team,others,dt);continue}
  if(a.delay>w.t)continue;
  a.target=b;a.swings++;a.swingAt=w.t;a.contactTarget=null;
  a.strikeVector={x:b.x-a.x,y:b.y-a.y};
  a.windup={target:b,release:w.t+(a.shooter?crossbowTiming.windup:.25)};
  a.delay=w.t+1.12*(1-(a.h?.c===1?bondRate(w.syn[1],1):0))*(a.attackInterval??1)*(a.h?.c===1&&a.h.path===1&&mastery(a.h)>=2?.88:1)*(a.slow>w.t?1.5:1)*(a.h?.c===1?1-.08*equipN(1):1);
  continue
 }
 b=a.windup.target;
 if(a.shooter&&(b.hp<=0||!withinReach(a,b))){
  b=aimCrossbow(a,live,null);
  if(!b){a.windup=null;a.target=null;a.delay=w.t;continue}
  a.windup.target=b;
 }
 a.target=b;
 if(w.t<a.windup.release){
  a.strikeVector={x:b.x-a.x,y:b.y-a.y};
  continue
 }
 a.windup=null;
 if(b.hp<=0||!withinReach(a,b))continue;
 if(a.shooter)b=intercept(a,b,live);
 a.target=b;
 a.strikeVector={x:b.x-a.x,y:b.y-a.y};
 a.streak=a.last===b?a.streak+1:1;a.last=b;
 let power=gearAttack(w,a)*a.atk*(a.flag?1.3:1)*innateAttack(a,b)*(a.blessed?1.25:1);a.blessed=false;if(a.h){let h=a.h;if(h.path===0&&h.c===1&&a.streak>=2)power*=1+.15*tier(h);if(h.path===1&&h.c===1)a.delay-=.07*tier(h);if(h.c===2&&h.path===1)b.slow=w.t+1+.2*tier(h);if(h.c===2&&h.path===0&&a.swings%3===0)power*=1+.2*tier(h);if(h.c===1)power*=1+.07*h.r;if(h.c===2&&a.swings%3===0)power*=1.2+.1*h.r}
 if(a.h?.c===1&&[a.streak>1,a.swings%3===0,b.hp<b.max*.65,a.swings===1][a.h.r])a.castAt=w.t;
 const color=a.h?["#d6c09b","#aedbdc","#b6a6e2","#f4dda0"][a.h.c]:"#e08b75";
 if(a.range>1){
  if(a.shooter){
   a.shotAt=w.t;
   a.delay=Math.max(a.delay,w.t+crossbowTiming.recovery);
  }
  launchShot(a,b,power,color)
 }
 else {tavernAudio.play("bladeRush",Math.random()*1.4-.7);a.contactAt=w.t;a.contactTarget=b;hit(a,b,power,color,true,false)}

 if(a.range===1)onAttackContact(a,b,others,w)
 }
 for(const shot of w.shots){if(w.t>=shot.end&&shot.target.hp>0){hit(shot.source,shot.target,shot.power,shot.color,true,false,shot.skill);if(shot.skill==null)onAttackContact(shot.source,shot.target,shot.source.h?w.enemies:w.allies,w)}}
 w.shots=w.shots.filter(shot=>shot.end>w.t&&shot.target.hp>0);
 runEnemyMechanics(w);
 for(const u of w.allies)if(u.hp>0)syncLocks(w,u);
 let alive=w.allies.filter(a=>a.hp>0).length,win=w.enemies.every(e=>e.hp<=0);if(win||!alive||w.t>150)return {win,godDamage:w.divine?.damage.slice(),time:Math.round(w.t*10)/10,alive,total:w.allies.length,stats:w.allies.map(a=>({name:a.name,pic:a.pic,uid:a.h.uid,pos:a.h.pos,survived:a.hp>0,steelLayers:a.steelLayers,...a.stat}))};return null
}
const bondEffects=[
 ["盾兵最大生命 +12%","盾兵最大生命 +24%，开战获得最大生命 12% 的护盾"],
 ["弓手普攻间隔缩短 12%","弓手普攻间隔缩短 24%，四名弓手命中同一目标后使其护甲降低 25%"],
 ["法师攻击触发型技能威力 +18%","法师攻击触发型技能威力 +36%，每名法师首次回响追加伤害"],
 ["牧师常规治疗 +20%","牧师常规治疗 +40%，每波首名倒下的队友以 35% 最大生命复起"]
];
const combatTabs=[["dmg","伤害"],["taken","承伤"],["heal","治疗"]];
function combatRows(stats,mode){
 const ranked=rankedCombatStats(stats,mode),max=combatStat(ranked[0]??{},mode)||1;
 const width=value=>100*value/max+"%";
 return ranked.map(stat=>{
  const heal=Math.round(stat.heal??0),shield=Math.round(stat.shield??0);
  const total=mode==="heal"?heal+shield:Math.round(combatStat(stat,mode));
  const text=mode==="heal"?'<small>回血 '+heal+' · 护盾 '+shield+'</small>':"";
  const bar=mode==="heal"?'<i style="width:'+width(stat.heal??0)+'"></i><i class="shield-stat" style="width:'+width(stat.shield??0)+'"></i>':'<i style="width:'+width(combatStat(stat,mode))+'"></i>';
  return '<div class="stat-row"><span>'+stat.name+'</span><b>'+total+'</b>'+text+'<div class="stat-bar">'+bar+'</div></div>';
 }).join("");
}
function mountBattleBook(panel,w,fighting){
 panel.querySelector(".battle-book")?.remove();
 const previous=fighting?null:lastCombatReport();
 const book=document.createElement("details");book.className="battle-book";
 book.innerHTML='<summary>'+(fighting?"战况":previous?"羁绊 / 上波战况":"羁绊")+'</summary><div class="book-sheet"><div class="book-tabs"></div><div class="book-rows"></div></div>';
 panel.querySelector(".head").append(book);
 const tabs=book.querySelector(".book-tabs"),rows=book.querySelector(".book-rows");
 const choices=fighting?[...combatTabs,["bond","羁绊"]]:[["bond","羁绊"],...(previous?combatTabs:[])];
 let mode=choices[0][0],next=0;
 function render(){
  if(mode==="bond"){
   rows.innerHTML=w.syn.map((count,c)=>{
    const members=w.allies.filter(u=>u.h.c===c).map(u=>u.name);
    return '<details class="bond-row"><summary>'+roles[c]+'　'+count+' / '+(count>=2?4:2)+(count>=2?' · 已激活':'')+'</summary><small>'+(members.join("、")||"尚未上阵")+'</small>'+bondEffects[c].map((effect,i)=>'<p class="'+(count>=2+i*2?'lit':'')+'">'+(2+i*2)+' 人 · '+effect+'</p>').join("")+'</details>';
   }).join('')+'<small>同名英雄也计入羁绊。</small>';return;
  }
  rows.innerHTML=(previous?'<small>第 '+previous.wave+' 波</small>':'')+combatRows(previous?.stats??w.allies.map(u=>({name:u.name,...u.stat})),mode);
 }
 for(const [id,label] of choices){if(choices.length===1)break;const button=document.createElement("button");button.textContent=label;tabs.append(button);button.onclick=()=>{mode=id;selectTab();render()}}
 function selectTab(){[...tabs.children].forEach((b,i)=>b.setAttribute("aria-pressed",String(choices[i][0]===mode)))}
 selectTab();book.ontoggle=()=>{if(book.open)render()};
 return time=>{if(fighting&&book.open&&mode!=="bond"&&time>=next){render();next=time+350}};
}
function launchBattle(){
 if(typeof mountMap!=="undefined")mountMap.dispose?.();
 const boss=foes().find(enemy=>enemy.boss);
 tavernAudio.setTheme(boss?"boss_"+String(boss.icon).padStart(2,"0"):"cellar_clash");closePage();s.phase="battle";save();world=makeWorld();let w=world;let panel=document.querySelector("#mapPanel");if(!panel){mountMap();panel=document.querySelector("#mapPanel")}for(const child of panel.parentElement.children)(child as HTMLElement).hidden=child!==panel;
 panel.querySelector<HTMLElement>(".bench").hidden=true;panel.querySelector("h2").textContent="第 "+s.wave+" 波 · 交战";document.querySelector("#waveControls").innerHTML='<button id="pause">暂停观察</button> <button id="speed">1×</button>';let c=document.querySelector<HTMLCanvasElement>("#field");document.querySelector("#inspection").textContent="点选角色查看战况";document.querySelector<HTMLElement>("#pause").onclick=e=>{w.paused=!w.paused;(e.target as HTMLElement).textContent=w.paused?"继续战斗":"暂停观察"};document.querySelector<HTMLElement>("#speed").onclick=e=>{w.speed=3-w.speed;(e.target as HTMLElement).textContent=w.speed+"×"};const refreshBook=mountBattleBook(panel,w,true);const arena=createArena(c,w);c.onclick=e=>{let u=arena.pickUnit(e);if(!u)return;w.focus=u;let paused=w.paused;w.paused=true;const info='<p>生命 '+Math.ceil(u.hp)+' / '+Math.ceil(u.max)+'　攻击 '+Math.round(u.atk)+'　护甲 '+Math.round(u.armor)+'　护盾 '+Math.ceil(u.barrier)+'　射程 '+u.range+' 格</p>'+gearReadout(u).map(t=>'<p>'+t+'</p>').join("");pop(u.name,u.h?.god!=null?mythDetails(u.h,info):info+(u.h?'<p>'+hs(u.h)+'</p><p>'+talents[idOf(u.h)]+'</p>'+u.h.bs.map(skillTag).join(""):'<p>当前目标　'+(u.target?.name||"等待接敌")+'</p>'));modal.classList.add("battle-person");modal.addEventListener("close",()=>{w.paused=paused},{once:true})};
 let prev=performance.now();function frame(t){if(w!==world)return;
 if(!arena.loaded()){
  prev=t;arena.paint(0);raf=requestAnimationFrame(frame);return;
 }
 refreshBook(t);let d=Math.min(.15,(t-prev)/1000);prev=t;if(globalThis.abyssMobileBuild&&document.hidden){raf=requestAnimationFrame(frame);return}if(!w.paused){if(!document.hidden)recordBattlePlay(d);w.acc+=d*w.speed;while(w.acc>=.05){w.acc-=.05;let r=step(w,.05);if(r){const poseStart=w.t;arena.paint(0);let last=t;function finishPose(now){if(world!==w)return;w.t+=Math.min(.08,(now-last)/1000);last=now;arena.paint(0);if(w.t-poseStart<enemyFallDuration){requestAnimationFrame(finishPose);return}arena.dispose();world=null;finishBattle(r)}requestAnimationFrame(finishPose);return}}}arena.paint(w.paused?0:d);if(w.focus){let u=w.focus;const inspection=document.querySelector("#inspection"),description=u.name+"　生命 "+Math.ceil(u.hp)+"/"+Math.ceil(u.max)+"　目标 "+(u.target?.name||"等待接敌")+(u.h?"　"+u.h.bs.map(b=>books[b.id]+"："+skillDescription(b)).join("　"):"");if(inspection.textContent!==description)inspection.textContent=description}raf=requestAnimationFrame(frame)}raf=requestAnimationFrame(frame)}

const talents=["桶盾：首次受击时减伤","壁垒：每三次受击获得护盾","黑棘：格挡时反伤","誓约：开战保护身后队友","追羽：连续射击同一目标增伤","霜羽：每三箭减速","夜潮：攻击受伤目标更强","月冕：首箭造成双倍伤害","火种：每第三击强化","雾衣：开战获得护盾","星纹：每三击治疗自身","雷印：每四击落雷","提灯：首次治疗量提高","银铃：治疗附带护盾","烛海：治疗队友时自疗","晨星：治疗使目标下次攻击增强"];
function innateAttack(a,b){if(!a.h||a.h.god!=null)return 1;switch(idOf(a.h)){case 4:return a.streak>1?1.15:1;case 5:if(a.swings%3===0)b.slow=world.t+2;break;case 6:return b.hp<b.max*.65?1.35:1;case 7:return a.swings===1?2:1;case 10:if(a.swings%3===0)heal(a,a,a.atk*.4);break;case 11:return a.swings%4===0?1.8:1}return 1}




function passFlag(a,w){
 const next=w.allies.filter(u=>u!==a&&u.hp>0).sort((u,v)=>dist(a,u)-dist(a,v)||u.h.pos-v.h.pos)[0];
 a.flagHits=0;if(next){a.flag=false;next.flag=true;next.flagHits=0}
}
function onAttackContact(a,b,others,w){
 if(a.flag){a.flagHits=(a.flagHits||0)+1;if(a.flagHits>=2)passFlag(a,w)}
 if(a.h?.c===1&&w.syn[1]>=4&&!b.marks.includes(a.h.uid)){b.marks.push(a.h.uid);if(b.marks.length===4)b.armor*=.75}
 const rank=mastery(a.h);
 if(rank>=2){
  a.masteryHits=(a.masteryHits||0)+1;
  const third=a.masteryHits%3===0,route=a.h.c*2+a.h.path;
  const nearby=()=>others.find(u=>u!==b&&u.hp>0&&dist(u,b)<=1.5);
  if(route===1){b.fracture=w.t+3;const other=rank>=3&&third&&nearby();if(other)hit(a,other,.7*a.atk)}
  if(route===2&&third&&b.hp>0)launchShot(a,b,a.atk*(rank>=3&&b.hp<b.max*.5?.9:.45),"#ffe09c",0);
  if(route===3&&rank>=3&&third){const other=others.find(u=>u!==b&&u.hp>0&&withinReach(a,u));if(other)launchShot(a,other,.6*a.atk,"#93efd9",2)}
  if(route===4)later(1,()=>{if(b.hp>0)hit(a,b,.25*a.atk,"#ff9463",true,false,4);const other=rank>=3&&nearby();if(other)hit(a,other,.4*a.atk,"#ff9463",true,false,4)});
  if(route===5){b.slow=w.t+2;if(rank>=3&&third)b.rooted=w.t+1}
 }
 attackSkills(a,b,others,w)
 
}

