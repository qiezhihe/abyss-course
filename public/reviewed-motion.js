/* Isolated art audition: only explicit, artwork-matched entries can enter. */
const RANK1_REDRAW={"h2-p0-r4":{"walk":{"file":"reviewed-motion/h2-p0-r4-walk","tile":444,"cols":4,"frames":8,"ground":[0.8986486,0.8986486,0.8986486,0.8783784,0.8851351,0.8896396,0.8896396,0.8896396],"pivotX":[0.472973,0.4684685,0.4707207,0.4707207,0.4842342,0.4797297,0.4774775,0.4752252],"worldScale":1,"frameScale":[1.1140364,1.1169375,1.1169375,1.143744,1.1346667,1.1316728,1.1316728,1.1286947],"bodyHeight":[385,384,384,375,378,379,379,380],"canonicalBodyHeight":0.966,"fps":11,"contact":[0,4]},"attack":{"file":"reviewed-motion/h2-p0-r4-attack","tile":444,"cols":4,"frames":8,"ground":[0.9369369,0.9346847,0.9279279,0.9324324,0.9256757,0.9256757,0.9346847,0.9369369],"pivotX":[0.4707207,0.472973,0.4662162,0.4707207,0.5022523,0.4864865,0.4864865,0.4864865],"worldScale":1,"frameScale":[1.0642779,1.0885888,1.0969412,1.1082791,1.1140364,1.1140364,1.07226,1.0590222],"bodyHeight":[403,394,391,387,385,385,400,405],"canonicalBodyHeight":0.966,"release":4,"ready":0,"weapon":[[0.8153153153153153,0.45495495495495497],[0.7972972972972973,0.45495495495495497],[0.7882882882882883,0.45495495495495497],[0.8603603603603603,0.4346846846846847],[0.9504504504504504,0.43243243243243246],[0.8626126126126126,0.44144144144144143],[0.8085585585585585,0.44819819819819817],[0.8130630630630631,0.45495495495495497]],"meleePulse":true},"stablePose":true},"h5-p0-r4":{"walk":{"file":"reviewed-motion/h5-p0-r4-walk","tile":444,"cols":4,"frames":8,"worldScale":1,"ground":[0.945946,0.954955,0.948198,0.945946,0.945946,0.95045,0.952703,0.948198],"pivotX":[0.524775,0.524775,0.524775,0.531532,0.533784,0.533784,0.533784,0.540541],"fps":11,"contact":[0,4],"bodyHeight":[409,413,410,409,407,409,409,406],"frameScale":[1.0564967,1.0462643,1.0539199,1.0564967,1.0616883,1.0564967,1.0564967,1.0643033],"canonicalBodyHeight":0.9732142857142857},"attack":{"file":"reviewed-motion/h5-p0-r4-attack","tile":444,"cols":4,"frames":8,"worldScale":1,"ground":[0.959459,0.957207,0.959459,0.957207,0.954955,0.954955,0.954955,0.957207],"pivotX":[0.481982,0.427928,0.38964,0.344595,0.394144,0.358108,0.308559,0.310811],"release":5,"weapon":[[0.7905405405405406,0.44144144144144143],[0.7657657657657657,0.4346846846846847],[0.722972972972973,0.35585585585585583],[0.7522522522522522,0.3063063063063063],[0.8288288288288288,0.25675675675675674],[0.7995495495495496,0.25900900900900903],[0.7680180180180181,0.2635135135135135],[0.6576576576576577,0.47072072072072074]],"bodyHeight":[415,414,415,414,416,417,417,413],"frameScale":[1.041222,1.0437371,1.041222,1.0437371,1.0387191,1.0362282,1.0362282,1.0462643],"canonicalBodyHeight":0.9732142857142857,"ready":0},"stablePose":true},"h13-p0-r4":{"walk":{"file":"reviewed-motion/h13-p0-r4-walk","tile":444,"cols":4,"frames":8,"ground":[0.9211712,0.9211712,0.9166667,0.9234234,0.9234234,0.9234234,0.9211712,0.9234234],"pivotX":[0.4842342,0.5022523,0.4932432,0.4887387,0.5067568,0.509009,0.5045045,0.4954955],"worldScale":1,"frameScale":[1.1023141,1.1023141,1.107967,1.0995093,1.0995093,1.0995093,1.1051334,1.1023141],"bodyHeight":[392,392,390,393,393,393,391,392],"canonicalBodyHeight":0.9732142857142857,"fps":10,"contact":[0,4,7]},"attack":{"file":"reviewed-motion/h13-p0-r4-attack","tile":444,"cols":4,"frames":8,"ground":[0.9774775,0.9774775,0.9774775,0.9774775,0.9774775,0.9774775,0.9774775,0.9774775],"pivotX":[0.5202703,0.5202703,0.5135135,0.5135135,0.518018,0.5157658,0.518018,0.518018],"worldScale":1,"frameScale":[1.0191206,1.0191206,1.0191206,1.0191206,1.0167227,1.014336,1.0167227,1.0167227],"bodyHeight":[424,424,424,424,425,426,425,425],"canonicalBodyHeight":0.9732142857142857,"release":4,"ready":0,"weapon":[[0.6959459459459459,0.6081081081081081],[0.7117117117117117,0.5630630630630631],[0.7072072072072072,0.46621621621621623],[0.7117117117117117,0.35585585585585583],[0.8445945945945946,0.26576576576576577],[0.8265765765765766,0.38063063063063063],[0.740990990990991,0.5743243243243243],[0.7027027027027027,0.6103603603603603]]},"stablePose":true}};
let rdPose=null;
const rdHeroKey=h=>actorKey(h)+'-p'+h.path+'-r'+mastery(h);
function rdImage(file){return atlasImage(file)}
function rdNativeActive(h){const a=h?.god==null&&h?.path!=null&&RANK1_REDRAW[rdHeroKey(h)];return !!(a?.stablePose&&rdImage(a.walk.file).naturalWidth&&rdImage(a.attack.file).naturalWidth)}
const rdOldBattle=battleMotion;
battleMotion=function(ctx,h,x,y,size,time,walking,elapsed,wind,quick=false,shotAge=-1,unit=null){
 rdPose=null;
 const key=rdHeroKey(h),asset=RANK1_REDRAW[key];
 if(!rdNativeActive(h))return rdOldBattle(ctx,h,x,y,size,time,walking,elapsed,wind,quick,shotAge);
 let spec=null,i=0,kind='';
 if(asset?.attack&&(shotAge>=0&&shotAge<.46||elapsed>=0&&elapsed<wind+.46&&(!walking||elapsed<wind+.12))){
  kind='attack';
  spec=asset.attack;
  const after=shotAge>=0||elapsed>=wind;
  const f=after?Math.max(0,shotAge>=0?shotAge:elapsed-wind):Math.max(0,elapsed/Math.max(.01,wind));
  i=after?spec.release+Math.min(spec.frames-1-spec.release,Math.floor(f/.46*(spec.frames-spec.release))):
   Math.min(spec.release-1,Math.floor(f*spec.release));
 }else if(asset?.attack&&h.c===1&&!walking&&unit?.hp>0&&Number.isFinite(unit.visualShotAt)
   &&unit.target?.hp>0&&withinReach(unit,unit.target)&&!unit.windup
   &&!(unit.stunned>(world?.t??0))){
  // Stay at the ready-to-nock end of the same action until the next actual shot.
  kind='attack';spec=asset.attack;i=spec.frames-1;
 }else if(asset?.walk&&walking){
  kind='walk';spec=asset.walk;
  i=Math.floor(Math.max(0,time)*spec.fps)%spec.frames;
 }else if(asset?.stablePose&&asset.attack){
  // Same artist and proportions between battles, recovery and movement.
  kind='ready';spec=asset.attack;i=spec.ready??0;
 }
 if(spec){
  const image=rdImage(spec.file);
  if(image.complete&&image.naturalWidth===spec.tile*spec.cols){
   const c=spec.tile, pixels=size*(spec.worldScale??1)*(spec.frameScale?.[i]??1), sx=(i%spec.cols)*c, sy=Math.floor(i/spec.cols)*c;
   const g=spec.ground[i], cx=spec.pivotX?.[i]??.5;
   ctx.save();
   ctx.imageSmoothingEnabled=true;
   ctx.imageSmoothingQuality='high';
   ctx.drawImage(image,sx,sy,c,c,x-pixels*cx,y-pixels*g,pixels,pixels);
   ctx.restore();
   rdPose={key,kind,i,tip:spec.weapon?.[i],size:pixels,g,cx,meleePulse:spec.meleePulse&&i===spec.release};
   return true;
  }
 }
 return rdOldBattle(ctx,h,x,y,size,time,walking,elapsed,wind,quick,shotAge,unit);
};
function rdPoseSocket(armed,baseX,baseY,facing,tilt=0){
 if(!armed?.tip)return null;
 const a=(armed.tip[0]-armed.cx)*armed.size*facing;
 const b=(armed.tip[1]-armed.g)*armed.size;
 return {x:baseX+a*Math.cos(tilt)-b*Math.sin(tilt),y:baseY+a*Math.sin(tilt)+b*Math.cos(tilt),painted:armed.key,cel:armed.i};
}
const rdOldShotOrigin=shotOrigin;
shotOrigin=function(e,source,target,fallback,w,h){
 const tip=source?.weapon;
 if(tip?.painted&&(!e.originUnit||e.originUnit===e.source)){
  // Never start new artwork's flight from the torso or the enemy on contact.
  // Existing paintFlight can make a close-range arc from this exact point.
  if(!e.muzzle){
   e.muzzle={x:tip.x/w,y:tip.y/h,dir:source.direction||0,painted:tip.painted,cel:tip.cel};
  }
 }
 if(e.muzzle?.painted)return {x:e.muzzle.x*w,y:e.muzzle.y*h,dir:e.muzzle.dir};
 return rdOldShotOrigin(e,source,target,fallback,w,h);
};

function rdDrawMeleePulse(ctx,hero,pose,x,y,density,elapsed){
 if(!pose?.tip||elapsed>=.16)return;
 const sx=x+(pose.tip[0]-pose.cx)*pose.size,sy=y+(pose.tip[1]-pose.g)*pose.size;
 const p=Math.min(.999,elapsed/.16);
 ctx.save();ctx.globalAlpha*=.86*(1-p*.42);
 attackArt(ctx,hero,sx,sy,Math.max(4/density,pose.size*.34),0,p);
 ctx.restore();
}
