"use strict";
const motionImages=new Map();
const arenaMediaURL=key=>globalThis.abyssWebMedia?.url(key)??key;
// Follow the lifetime of the sprite, including encounter-local animation clips.
function attachLining(image,path){
 if(!/^(hero-actions|stride|motion|walk)\//.test(path)&&!/^enemies\/.*-(walk|motion)$/.test(path))return;
 const file="assets/lining/"+path.replace("/","-")+".webp";
 if(typeof resourcePaths!=="undefined"&&!resourcePaths[file])return;
 const lining=new Image();
 lining.decoding="async";
 lining.src=arenaMediaURL(file);
 image.lining=lining;
}
function drawLining(ctx,image,frame,x,y,size){
 const lining=image.lining;
 if(!lining?.naturalWidth)return;
 const cell=lining.naturalWidth/4;
 ctx.drawImage(lining,frame%4*cell,Math.floor(frame/4)*cell,cell,cell,x,y,size,size);
}
// Trim between encounters only. Never evict an in-use sheet mid-animation.
const atlasUsed=new Map();
let atlasTick=0;
function trimAtlases(){
 const limit=typeof resourcePaths==="undefined"?96:48;
 let bytes=0;
 const entries=[];
 for(const [path,img] of motionImages){
  const cost=4*(img.width*img.height+(img.lining?.width||0)*(img.lining?.height||0));
  // The native UI keeps its own references to menu and board images.
  if(typeof resourcePaths!=="undefined"&&!/^(actors|motion|enemies|walk|frames)\//.test(path))continue;
  bytes+=cost;
  entries.push({path,cost});
 }
 entries.sort((a,b)=>atlasUsed.get(a.path)-atlasUsed.get(b.path));
 for(const {path,cost} of entries){
  if(bytes<=limit*1048576&&motionImages.size<=52)break;
  const img=motionImages.get(path);
  if(cutoutCache.has(img)){for(const tile of cutoutCache.get(img).values())cutoutPixels-=tile.width*tile.height;cutoutCache.delete(img)}
  motionImages.delete(path);atlasUsed.delete(path);bytes-=cost;
 }
}
function atlasImage(path){
 atlasUsed.set(path,++atlasTick);
 if(!motionImages.has(path)){
  const image=new Image();
  image.decoding="async";
  image.assetSource=path+".webp";
  image.src=arenaMediaURL("assets/"+image.assetSource);
  attachLining(image,path);
  motionImages.set(path,image);
 }
 return motionImages.get(path);
}
function enemyArtKey(u){
 return String(u.shooter?16:u.icon).padStart(2,"0");
}
function denEnemy(u){
 return !u.h&&!u.shooter&&!u.boss&&!u.variant&&u.icon>=0&&u.icon<8;
}
function denPose(walking,clock,age,hitAge,dead){
 if(dead)return ["den0",3];
 if(age>=0&&age<.25)return ["den2",Math.floor(age*32)];
 if(age>=.25&&age<.53)return ["den0",4+Math.floor((age-.25)*4/.28)];
 if(hitAge>=0&&hitAge<.4)return ["den3",Math.floor(hitAge*20)];
 if(walking)return ["den1",Math.floor(Math.max(0,clock)*6.5)%8];
 if(age>=.53&&age<1.05)return ["den3",Math.floor((age-.53)*8/.52)];
 return ["den0",Math.floor(Math.max(0,clock)*2)%4];
}
function enemyPortrait(u):SpriteRef{
 if(denEnemy(u))return ["frames/den0",8*u.icon,8,8];
 return u.variant?["enemies/new-"+u.variant,0,1,1]:u.boss?["enemy",u.icon,4,4]:["enemies/"+enemyArtKey(u)+"-portrait",0,1,1];
}
function enemyImage(u,kind){
 return atlasImage("enemies/"+enemyArtKey(u)+"-"+kind);
}
function crossbowFrame(u,t,attack,impact,moving){
 if(u.hp<=0)return actionFrame(u,t,attack,impact,moving);
 const shotAge=t-(u.shotAt??-Infinity);
 if(shotAge<crossbowTiming.releasePose)return 9;
 if(t-impact<.28)return t-impact<.12?12:11;
 if(u.windup)return u.windup.release-t>crossbowTiming.windup*.66?7:8;
 if(shotAge<crossbowTiming.recovery)return 10;
 return actionFrame(u,t,-Infinity,impact,moving);
}
const crossbowMuzzles=[[10,66],[10,66],[15,70],[10,56],[9,60],[7,60],[7,60],[10,58],[5,52],[5,52],[7,56],[8,68],[7,63],[5,41],[8,67],[28,68]];
function motionImage(u){
 if(denEnemy(u))return atlasImage("actors/e"+u.icon);
 if(u.h)return atlasImage("actors/"+actorKey(u.h));
 if(u.variant)return atlasImage("enemies/new-"+u.variant+"-motion");
 return u.boss?atlasImage("motion/"+(16+u.icon)):enemyImage(u,"motion");
}
// Keep only this formation's clips between preparation and battle.
let preparedClips=new Map();
function animationKey(u){
 return u.h?"h"+idOf(u.h):u.variant||(u.boss?"b"+u.icon:"e"+enemyArtKey(u));
}
// Avoid decoding a whole formation at once when the bell is pressed immediately.
const clipQueue=[];
let activeDecodes=0;
function pumpClips(){
 while(activeDecodes<2&&clipQueue.length){
  const entry=clipQueue.shift();
  if(entry.cache.get(entry.path)!==entry)continue;
  activeDecodes++;
  decodeClip(entry.path).then(image=>{
   if(entry.cache.get(entry.path)!==entry){image.close?.();return}
   entry.motion=image;entry.ready=true;
  }).catch(()=>{entry.failed=true}).finally(()=>{
   activeDecodes--;
   if(clipQueue.length)(typeof requestAnimationFrame==="function"?requestAnimationFrame:setTimeout)(pumpClips);
  });
 }
}
async function decodeClip(path){
 const url=arenaMediaURL("assets/"+path+".webp");
 let image;
 if(typeof resourcePaths==="undefined"&&typeof createImageBitmap==="function"&&typeof location!=="undefined"&&/^https?:$/.test(location.protocol)){
  try{
   const response=await fetch(url);
   if(response.ok)image=await createImageBitmap(await response.blob());
  }catch{/* Fall back to the image loader on older browsers. */}
 }
 if(!image){
  image=new Image();
  image.decoding="async";
  image.src=url;
  if(image.wxImageReady&&!await image.wxImageReady())throw new Error("Animation image unavailable: "+path);
  if(image.decode){
   await image.decode();
   if(typeof OffscreenCanvas!=="undefined"&&OffscreenCanvas.prototype.transferToImageBitmap){
    const layer=new OffscreenCanvas(image.width,image.height);
    layer.getContext("2d").drawImage(image,0,0);
    image=layer.transferToImageBitmap();
   }
  }
 }
 attachLining(image,path);
 return image;
}
function animationImage(u,cache,prefix=""){
 if(u.h||denEnemy(u))return {failed:true};
 const path="stride/"+prefix+animationKey(u);
 if(!cache.has(path)){
  const entry={motion:null,ready:false,path,cache};
  cache.set(path,entry);
  clipQueue.push(entry);
  pumpClips();
 }
 return cache.get(path);
}
function unitWalkImage(u){
 return u.boss?atlasImage("walk/enemy-"+u.icon):enemyImage(u,"walk");
}
function walkBeat(u){return Math.floor((u.travel||0)*4)%4}
// Indices relative to the 16 action poses following the eight stride cells.
const skillPoses=[
 [4,5,5,6,7],[4,5,6,6,7],[5,6,5,6,7],[8,8,6,8,7],
 [12,12,13,13,7],[8,12,13,13,7],[12,13,13,12,7],[12,13,12,13,7],
 [12,12,13,12,7],[4,5,6,6,7],[8,5,6,7,8],[4,8,6,6,7],
 [12,13,13,12,7],[4,5,5,6,7],[8,8,8,8,8],[8,12,13,13,7],[8,8,8,8,8]
];
function actionFrame(u,t,attack,impact,moving){
 if(u.hp<=0)return t-u.fellAt<.2?14:15;
 const hit=t-impact,cast=t-(u.castAt??-10),guard=t-(u.guardAt??-10);
 if(hit<.28)return hit<.09?9:hit<.19?10:11;
 if(guard<.16)return 8;
 if(cast<.48)return cast<.16?12:13;
 const swing=t-attack;
 if(swing<.56)return 4+Math.min(3,Math.floor(swing/.14));
 if(moving)return [2,0,3,1][walkBeat(u)];
 return Math.floor(t*2)%2
}
// Each projectile and its contact burst share a silhouette and palette.
const rangedMotifs=[
 ["feather","#bdccd8"],["ice","#9ee6ff"],["crescent","#9b9ae4"],["star","#ffd683"],
 ["ember","#ff975b"],["mist","#ceb5f1"],["crystal","#87dffa"],["bolt","#91afff"],
 ["lantern","#ffe49b"],["ring","#cbdeed"],["flame","#ffb76c"],["sun","#fff1ba"]
];
function drawMotif(ctx,shape){
 ctx.beginPath();
 switch(shape){
 case "feather":ctx.moveTo(-10,0);ctx.lineTo(5,0);ctx.lineTo(1,-2);ctx.moveTo(-5,0);ctx.lineTo(-9,-3);break;
 case "ice":case "crystal":
  ctx.moveTo(shape==="ice"?8:4,0);ctx.lineTo(-1,-4);ctx.lineTo(-7,0);ctx.lineTo(-1,4);ctx.closePath();break;
 case "crescent":ctx.arc(0,0,5,-1.35,1.35);ctx.quadraticCurveTo(1,0,1,-5);break;
 case "star":case "sun":
  for(let n=0;n<(shape==="sun"?16:8);n++){let angle=n*Math.PI/(shape==="sun"?8:4),r=n%2?2:6;ctx.lineTo(r*Math.cos(angle),r*Math.sin(angle))}ctx.closePath();break;
 case "ember":case "flame":ctx.moveTo(-9,-2);ctx.quadraticCurveTo(7,-6,5,1);ctx.quadraticCurveTo(3,7,-9,-2);if(shape==="flame"){ctx.moveTo(-5,1);ctx.lineTo(-9,4)}break;
 case "mist":ctx.moveTo(-10,1);ctx.bezierCurveTo(-4,-9,2,8,7,-2);break;
 case "bolt":ctx.moveTo(-10,2);ctx.lineTo(-2,-3);ctx.lineTo(-3,2);ctx.lineTo(7,-2);break;
 case "lantern":ctx.moveTo(-4,0);ctx.lineTo(0,-5);ctx.lineTo(4,0);ctx.lineTo(0,5);ctx.closePath();break;
 case "ring":ctx.ellipse(0,0,3,5,0,0,Math.PI*2);break;
 case "shield":ctx.moveTo(-5,-5);ctx.lineTo(5,-5);ctx.lineTo(4,2);ctx.lineTo(0,6);ctx.lineTo(-4,2);ctx.closePath();break;
 case "cross":ctx.moveTo(-2,-6);ctx.lineTo(2,-6);ctx.lineTo(2,-2);ctx.lineTo(6,-2);ctx.lineTo(6,2);ctx.lineTo(2,2);ctx.lineTo(2,6);ctx.lineTo(-2,6);ctx.lineTo(-2,2);ctx.lineTo(-6,2);ctx.lineTo(-6,-2);ctx.lineTo(-2,-2);ctx.closePath();break;
 }
 ctx.stroke();
}
function enemyEffectRow(source){
 if(source.variant==="brewer")return 3;
 if(source.variant==="ritual"||source.variant==="summoner")return 2;
 return source.shooter?1:0;
}
function paintCombatPhase(ctx,row,column,x,y,size,angle=0,opacity=1,enemy=false){
 const atlas=atlasImage(enemy?"enemy-combat-phases":"combat-phases");
 if(!atlas.naturalWidth)return;
 const cell=atlas.width/4;
 ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.globalAlpha*=opacity;
 ctx.drawImage(atlas,column*cell,row*cell,cell,cell,-size/2,-size/2,size,size);ctx.restore();
}
function effectRow(source,skill?,healing?){
 if(healing)return 3;
 if(skill!=null && spellMotifs[skill])return Math.min(3,1+Math.floor(skill/4));
 return source?.h?.c??(source?.shooter?1:0);
}
const spellArt=new Map();
// Compose the tavern's hand-painted combat fragments once, preserving their transparent edges.
function spellEmblem(id){
 if(spellArt.has(id))return spellArt.get(id);
 if(!atlasImage("combat-phases").naturalWidth)return null;
 const tile=document.createElement("canvas");tile.width=tile.height=192;
 const c=tile.getContext("2d");c.translate(96,96);c.scale(2,2);
 function stamp(row,col,size,angle=0,x=0,y=0,alpha=1){
  paintCombatPhase(c,row,col,x,y,size,angle,alpha);
 }
 function wreath(row,n,size,radius,part=3){
  for(let j=0;j<n;j++){
   const a=j*Math.PI*2/n;
   stamp(row,part,size,a,radius*Math.cos(a),radius*Math.sin(a),.86);
  }
 }
 switch(id){
  case 0: wreath(1,2,62,5);stamp(1,1,78,-.58);break;
  case 1: stamp(0,1,90,-.45);stamp(0,2,36,0,19,-9);break;
  case 2: for(const a of [-1,-.48,.04])stamp(1,1,60,a,5,12+a*27);break;
  case 3: wreath(1,3,67,7);stamp(1,2,58);break;
  case 4: stamp(2,2,85);stamp(2,3,63,-.8);break;
  case 5: wreath(0,6,47,20);wreath(0,8,23,33,2);stamp(0,2,53);break;
  case 6: stamp(3,0,78);stamp(3,2,53);break;
  case 7: wreath(0,3,42,11,1);stamp(0,2,66);break;
  case 8: stamp(3,3,80,-1);stamp(1,2,43,0,0,-7);break;
  case 9: stamp(1,3,84,-.6);stamp(1,2,38,0,15,-9);break;
  case 10: stamp(0,0,87);stamp(0,2,36,0,15,-15);break;
  case 11: stamp(1,1,74);stamp(2,2,57,0,14,0);break;
  case 12: wreath(3,3,60,8);stamp(1,2,38);break;
  case 13: wreath(1,4,56,8,1);stamp(1,2,45);break;
  case 14: wreath(0,2,71,4);stamp(3,2,44);break;
  case 15:
   for(const side of [-1,1]){c.save();c.scale(side,1);stamp(2,1,56,2.35,17,-8);c.restore()}
   stamp(1,2,61);break;
  case 16: wreath(1,2,76,2);wreath(0,4,28,28,2);break;
 }
 spellArt.set(id,tile);return tile;
}
function paintSpell(ctx,id,x,y,t){
 const art=spellEmblem(id);if(!art)return;
 const rise=id===6||id===8||id===12||id===15;
 const r=(id===5?110:52)*(.48+.52*(1-(1-t)**4));
 ctx.save();ctx.translate(x,y);
 ctx.globalAlpha*=Math.min(1,t*14,(1-t)*2);
 if(id===5){ctx.translate(0,18);ctx.scale(1,.42)}
 else ctx.translate(0,rise?-38*t:-6*t);
 if([3,5,6,7,12,13,14,16].includes(id))ctx.rotate(t*(id===13?-2.6:1.55));
 if(id===10||id===9)ctx.rotate(1.9*t-.6);
 ctx.drawImage(art,-r,-r,r*2,r*2);
 ctx.restore();
}

function paintArc(ctx,a,x,y,t){
 ctx.save();ctx.beginPath();ctx.moveTo(a.x,a.y);
 for(let i=1;i<9;i++){
  const q=i/9,j=Math.sin(i*17+Math.floor(t*13))*7;
  ctx.lineTo(a.x+(x-a.x)*q+j,a.y+(y-a.y)*q-j);
 }
 ctx.lineTo(x,y);ctx.strokeStyle="#7961ff88";ctx.lineWidth=6;ctx.stroke();
 ctx.strokeStyle="#eafaff";ctx.lineWidth=1.6;ctx.stroke();ctx.restore();
}

function drawContact(ctx,e,center,now){
 const t=(now-e.start)/(e.end-e.start);
 if(t<0||t>=1)return;
 if(e.kind==="skill"){
  paintSpell(ctx,e.skill,center.x,center.y,t);
  return;
 }
 if(e.kind==="impact"&&[1,2,4,5,7].includes(e.skill)&&atlasImage("combat-phases").naturalWidth){
  const r=20+10*t;
  ctx.save();ctx.globalAlpha*=1-t;ctx.drawImage(spellEmblem(e.skill),center.x-r,center.y-r,r*2,r*2);ctx.restore();
 }
 const enemy=!!e.source&&!e.source.h;
 const row=enemy?enemyEffectRow(e.source):effectRow(e.source,e.skill,e.kind==="heal");
 const size=enemy&&row===3?64:row===3?40:46;
 paintCombatPhase(ctx,row,2,center.x,center.y,size*(.55+.45*Math.min(1,t*5)),0,Math.max(0,1-t*1.65),enemy);
 if(t>.16)paintCombatPhase(ctx,row,3,center.x,center.y,size*(.64+t*.58),0,Math.sin((t-.16)/.84*Math.PI)*.78,enemy);
}
const groundLines=[[0.9531,0.9531,0.9323,0.9323,0.9219,0.9219,0.8906,0.901,0.9167,0.9219,0.9219,0.9062,0.9167,0.8906,0.9115,0.8646],[0.9375,0.9375,0.9219,0.9219,0.9167,0.9167,0.8854,0.8594,0.9167,0.9167,0.9219,0.9219,0.9219,0.9167,0.8438,0.875],[0.9479,0.9479,0.9375,0.9375,0.9115,0.9115,0.8854,0.8906,0.9167,0.9219,0.9167,0.9167,0.9115,0.9115,0.8438,0.8229],[0.9375,0.9375,0.9271,0.9323,0.9167,0.9167,0.901,0.8906,0.9167,0.9271,0.9219,0.9219,0.9323,0.9271,0.8594,0.8125],[0.9688,0.9688,0.9583,0.9583,0.9583,0.9583,0.9583,0.9583,0.9531,0.9583,0.9583,0.9583,0.9375,0.9375,0.875,0.8854],[0.9115,0.9115,0.9062,0.9115,0.9115,0.9167,0.9115,0.9219,0.8854,0.8906,0.8906,0.901,0.901,0.901,0.8281,0.875],[0.9375,0.9375,0.9323,0.9323,0.9531,0.9531,0.9531,0.9531,0.9427,0.9427,0.9427,0.9427,0.8646,0.8594,0.8542,0.8646],[0.9115,0.9115,0.8958,0.8906,0.901,0.901,0.901,0.901,0.901,0.901,0.901,0.901,0.9062,0.9062,0.8229,0.8646],[0.9323,0.9323,0.9115,0.9167,0.9375,0.9375,0.9375,0.9271,0.9323,0.9375,0.9271,0.9531,0.9115,0.9062,0.8385,0.849],[0.9375,0.9375,0.9219,0.9323,0.9167,0.9167,0.9167,0.9167,0.9167,0.9375,0.9375,0.9115,0.9115,0.9115,0.8698,0.875],[0.9375,0.9375,0.9271,0.9271,0.9271,0.9271,0.9323,0.9323,0.9167,0.9271,0.9375,0.9219,0.9062,0.9115,0.8698,0.8125],[0.9167,0.9167,0.9062,0.9062,0.9167,0.9167,0.9167,0.9062,0.9062,0.9115,0.9062,0.9115,0.8958,0.8906,0.875,0.849],[0.9583,0.9583,0.9479,0.9479,0.9375,0.9375,0.9375,0.9375,0.9271,0.9323,0.9271,0.9167,0.8906,0.9062,0.8958,0.8594],[0.9583,0.9583,0.9427,0.9479,0.9583,0.9427,0.9427,0.9427,0.9271,0.9427,0.9167,0.9271,0.8646,0.9375,0.8542,0.8177],[0.9375,0.9427,0.9219,0.9323,0.9427,0.9323,0.9323,0.9323,0.9219,0.9427,0.9427,0.9323,0.9062,0.8958,0.8802,0.8542],[0.9271,0.9271,0.9271,0.9271,0.9271,0.9271,0.9271,0.9219,0.9219,0.9219,0.9427,0.9219,0.9167,0.9167,0.8698,0.875],[0.9167,0.9167,0.9115,0.9062,0.8906,0.8906,0.8906,0.8906,0.9115,0.9115,0.9115,0.9115,0.8958,0.8958,0.8542,0.875],[0.9531,0.9479,0.9479,0.9531,0.9062,0.9115,0.9323,0.9323,0.9219,0.9479,0.9479,0.9323,0.9375,0.9323,0.8177,0.8021],[0.9635,0.9531,0.9531,0.9375,0.901,0.8958,0.8906,0.9062,0.9323,0.9427,0.9479,0.9271,0.9271,0.9323,0.8854,0.8281],[0.9583,0.9583,0.9583,0.9271,0.9167,0.9167,0.9219,0.9271,0.9427,0.9479,0.9531,0.9479,0.9375,0.9375,0.776,0.7708],[0.9375,0.9375,0.9323,0.9323,0.9062,0.9062,0.9323,0.9323,0.9375,0.9323,0.9323,0.9323,0.901,0.8854,0.8229,0.8125],[0.9688,0.9635,0.9531,0.9219,0.8906,0.8333,0.9115,0.9427,0.9271,0.901,0.8958,0.9271,0.9427,0.9062,0.8125,0.8073],[0.9635,0.9635,0.9479,0.9479,0.8958,0.8958,0.9167,0.9271,0.9271,0.9271,0.9375,0.9271,0.9323,0.9271,0.8021,0.8177],[0.974,0.974,0.9688,0.9531,0.9271,0.9219,0.9271,0.9219,0.9323,0.9531,0.9323,0.9531,0.9271,0.9271,0.8281,0.8542],[0.9062,0.9062,0.8854,0.8854,0.9115,0.9375,0.9219,0.9062,0.9115,0.9219,0.9167,0.9167,0.8854,0.8594,0.8542,0.8542],[0.9323,0.9323,0.9323,0.9323,0.9115,0.9115,0.9115,0.9115,0.9167,0.9167,0.9167,0.9167,0.9115,0.9115,0.8698,0.8438],[0.9635,0.9635,0.9427,0.9427,0.9271,0.9271,0.9271,0.9271,0.9323,0.9323,0.9531,0.9323,0.9219,0.9219,0.8698,0.8646],[0.9167,0.9219,0.8802,0.8802,0.8802,0.8802,0.8802,0.8802,0.8854,0.8854,0.8802,0.8802,0.8802,0.9219,0.8073,0.8177],[0.9115,0.9115,0.901,0.9062,0.875,0.875,0.8594,0.9062,0.8802,0.8906,0.8958,0.8854,0.8698,0.8698,0.8021,0.776],[0.9635,0.9635,0.9479,0.9479,0.849,0.8438,0.8854,0.8958,0.8958,0.9271,0.8958,0.901,0.901,0.8854,0.8177,0.8229],[0.9323,0.9323,0.9271,0.9271,0.9271,0.9271,0.9219,0.9271,0.9219,0.9219,0.9219,0.9167,0.8958,0.8958,0.8073,0.8229],[0.9375,0.9375,0.9062,0.9062,0.9062,0.8802,0.8958,0.901,0.9062,0.9062,0.8854,0.901,0.901,0.901,0.8073,0.8229]];
const pathColors=[["#85c9ff","#ff905d"],["#e2bd70","#79efd3"],["#ff9163","#8dcaed"],["#ffcb70","#cca7ff"]];
const spellMotifs=[["feather","#becfde"],["ice","#c6f2ff"],["feather","#91eabf"],null,["ember","#ff7938"],["crystal","#b9edff"],null,["bolt","#a1b7ff"],null,["crescent","#aade74"],["crystal","#9ccb85"],["sun","#ffc18e"],null,["star","#fff0a4"],["crescent","#d2b6ff"]];
const skillMarks=[
 ["feather","#d7e6ee"],["ice","#c6f2ff"],["feather","#91eabf"],["shield","#f4bc75"],
 ["ember","#ff7938"],["crystal","#b9edff"],["cross","#9ff9c6"],["bolt","#a1b7ff"],
 ["lantern","#ffdf94"],["crescent","#aade74"],["crystal","#9ccb85"],["sun","#ffc18e"],
 ["shield","#ffeab4"],["star","#fff0a4"],["shield","#d2b6ff"],["flame","#ffd6a4"],["ring","#d7f2ff"]
];
const heroGround=241/256;
function attackStyle(h){
 if(h.god!=null)return [[0,0],[2,3],[1,0],[0,3],[2,6],[2,3],[2,4],[1,3]][h.god];
 if(mastery(h))return [2,h.c*2+h.path];
 return [h.c>>1,idOf(h)%8];
}
// Each tuple is the release cel and the weapon point within its painted
// rectangle. Quick and full attacks use different poses and source sizes.
const releaseSockets={
 h0:[[16,0.904,0.527],[28,0.929,0.484]],h1:[[17,0.995,0.504],[28,0.984,0.326]],
 h2:[[17,0.987,0.394],[28,0.995,0.335]],h3:[[16,0.856,0.47],[28,0.881,0.499]],
 h4:[[16,0.985,0.25],[28,0.922,0.26]],h5:[[16,0.86,0.304],[28,0.735,0.273]],
 h6:[[16,0.936,0.316],[28,0.792,0.273]],h7:[[16,0.866,0.328],[28,0.768,0.27]],
 h8:[[16,0.984,0.442],[29,0.976,0.395]],h9:[[16,0.793,0.311],[29,0.544,0.247]],
 h10:[[16,0.995,0.282],[29,0.791,0.267]],h11:[[16,0.874,0.13],[28,0.796,0.124]],
 h12:[[16,0.869,0.39],[28,0.814,0.231]],h13:[[16,0.826,0.406],[28,0.765,0.32]],
 h14:[[16,0.775,0.288],[28,0.721,0.249]],h15:[[16,0.786,0.221],[28,0.764,0.237]],
 g0:[[16,0.84,0.3],[28,0.84,0.3]],g1:[[16,0.89,0.246],[28,0.89,0.246]],
 g2:[[17,0.911,0.43],[28,0.737,0.235]],g3:[[18,0.882,0.419],[29,0.987,0.55]],
 g4:[[16,0.94,0.36],[28,0.94,0.36]],g5:[[16,0.87,0.27],[28,0.87,0.27]],
 g6:[[16,.88,.23],[28,.88,.23]],g7:[[16,.79,.20],[28,.79,.20]]
};
function releaseTip(h,x,y,size,facing,tilt=0,quick=false){
 const key=actorKey(h);
 const [index,u,v]=releaseSockets[key][Number(!!quick)];
 const [,,w,height,foot,scale]=actorCels[key][2][index];
 const dx=(u-.5)*w*scale*facing*size,dy=((v*height-foot)*scale+.014)*size;
 return {x:x+dx*Math.cos(tilt)-dy*Math.sin(tilt),y:y+dx*Math.sin(tilt)+dy*Math.cos(tilt)};
}
let shotOrigin=function(e,source,b,fallback,width,height){
 if(!e.muzzle){
  const chained=e.originUnit&&e.originUnit!==e.source;
  const tip=(!chained&&source?.weapon)||source?.chest||fallback;
  e.muzzle={x:tip.x/width,y:tip.y/height,dir:chained?0:source?.direction||0};
 }
 const a={x:e.muzzle.x*width,y:e.muzzle.y*height,dir:e.muzzle.dir};
 // A nearby target may already be inside the weapon. Avoid a backward flight.
 if(e.muzzle.dir*(b.x-a.x)<0){
  const chest=source?.chest;
  if(chest&&Math.hypot(b.x-chest.x,b.y-chest.y)<height*.06)return {...b,dir:a.dir};
  if(Math.abs(b.y-a.y)<height*.09&&Math.abs(b.x-a.x)<height*.14)return {...b,dir:a.dir};
 }
 return a;
}
function projectileCenterFraction(progress,size,distance){
 const lead=Math.min(.39,size/(2*Math.max(1,distance)));
 return progress+lead*(1-progress);
}
// Sprite anchors are screen-space and include the actor's current recoil and
// frame tilt. If its image hasn't rendered, estimate the body from its feet,
// not the grid centre/feet as a hit location.
function combatEffectAnchor(actor,unit,project,sizeOf,torsoOf,fallback?){
 if(actor?.chest&&Number.isFinite(actor.chest.x)&&Number.isFinite(actor.chest.y))return actor.chest;
 if(!unit)return fallback??project(1,4);
 const feet=project(unit.px??unit.x,unit.py??unit.y);
 return {x:feet.x,y:feet.y-sizeOf(unit)*torsoOf(unit)};
}
function paintFlight(ctx,h,a,b,d,p){
 const dx=b.x-a.x,dy=b.y-a.y,length=Math.hypot(dx,dy);
 if(p<0||p>=1)return;
 // Preserve the painted size even when the muzzle already overlaps the target.
 if(length<1)return attackArt(ctx,h,b.x,b.y,d,a.dir<0?Math.PI:0,p);
 if(a.dir*dx<0){
  // Fan-out shots leave the same muzzle before bending around the caster.
  const side=a.dir*d*1.35,arc=Math.sign(dy||-1)*d*1.6,q=1-p;
  const x=a.x+3*q*q*p*side+p*p*(3-2*p)*dx;
  const y=a.y+3*q*p*p*arc+p*p*(3-2*p)*dy;
  const angle=Math.atan2(arc*p*(2-3*p)+2*p*q*dy,side*q*(1-3*p)+2*p*q*dx);
  attackArt(ctx,h,x,y,d,angle,p);
  return;
 }
 // Start the sprite just beyond its muzzle tail, but converge on the target
 // instead of leaving the final part of the projectile short of the body.
 const k=projectileCenterFraction(p,d,length);
 attackArt(ctx,h,a.x+dx*k,a.y+dy*k,d,Math.atan2(dy,dx),p);
}
function attackArt(ctx,h,x,y,d,angle,p,hit=false){
 if(p<0||p>=1)return;
 // Keep the hammer, moon arrow, fireball and sword arc from the divine paintings.
 if(h.god!=null&&!hit&&h.god<4){
  divineSprite(ctx,8+h.god,x,y,d,d*(h.god===3?1:.78),angle);
  return;
 }
 const [sheet,row]=attackStyle(h),art=atlasImage("frames/fx"+sheet);
 if(!art.naturalWidth){
  // Do not drop the first hit if a native graphics subpackage is still arriving.
  if(art.wxImageReady){
   ctx.save();ctx.translate(x,y);ctx.rotate(angle);
   ctx.globalAlpha*=Math.min(1,(1-p)*3);
   ctx.strokeStyle=ctx.shadowColor=colors[h.r]??"#a8dcfb";ctx.shadowBlur=6;
   ctx.lineWidth=Math.max(1.4,d*.041);ctx.beginPath();
   if(hit||h.c===0)ctx.ellipse(0,0,d*(.19+.19*p),d*.20,0,-1.28,1.22);
   else {ctx.moveTo(-d*.42,0);ctx.lineTo(d*.31,0);ctx.lineTo(d*.17,-d*.10)}
   ctx.stroke();ctx.restore();
  }
  return;
 }
 const frame=(hit?4:0)+Math.floor(p*4);
 const w=art.width/8,v=art.height/8;
 ctx.save();ctx.translate(x,y);ctx.rotate(angle);
 if(hit)ctx.globalAlpha*=Math.min(1,(1-p)*4);
 const height=d*v/w;
 paintCutout(ctx,art,frame*w+2,row*v+2,w-4,v-4,-d/2,-height/2,d,height);
 ctx.restore();
}
function warmMotion(h){
 atlasImage("actors/"+actorKey(h));
 if(h.god==null||h.god>=4)atlasImage("frames/fx"+attackStyle(h)[0]);
 if(h.god===5)atlasImage("frames/surf");
}
const actionStart={pace:0,strike:8,quick:24,rite:32,aura:48};
function paintMotion(ctx,h,x,y,size,action,index){
 return paintHeroCel(ctx,h,actionStart[action]+index,x,y,size);
}
function paintCel(ctx,key,row,index,x,y,size){
 return drawActorCel(ctx,"e"+row,Number(key[3])*8+index,x,y,size);
}
// A few painted sheets contain the previous cell's arrow or flare at
// the left edge. Trim only that margin, preserving the local origin.
const spill={
 h1:{"18":[[64,84,27]],"19":[[64,84,24]],"30":[[64,88,43]]},
 h2:{"18":[[52,72,38]],"19":[[56,76,43]],"29":[[60,80,68]],"30":[[72,88,50]]},
 h3:{"18":[[44,64,35]],"19":[[52,72,28]],"20":[[56,68,10]],"30":[[80,100,42]]},
 h4:{"18":[[24,48,47],[48,60,43],[60,64,37]],"19":[[12,72,53],[72,76,48]],"20":[[24,80,36]],"30":[[40,68,9]]},
 h5:{"19":[[48,68,33]]},
 h6:{"18":[[40,64,37]],"19":[[48,72,41]]},
 h7:{"18":[[40,60,35]],"19":[[40,64,42],[64,76,37]]},
 h8:{"17":[[40,88,51]],"18":[[40,92,62]],"19":[[60,76,9]],"29":[[20,76,11]],"30":[[28,108,97]]},
 h9:{"17":[[40,68,42],[68,72,37]],"18":[[40,92,13]],"19":[[40,100,13]],"29":[[12,108,18]],"30":[[48,84,7]]},
 h10:{"17":[[12,56,63],[56,60,57],[60,64,53]],"19":[[24,64,12]],"20":[[28,56,8]],"30":[[0,108,108]]},
 h11:{"17":[[20,72,62],[72,76,45]],"18":[[12,72,24]],"19":[[36,64,32]],"20":[[28,68,12]],"29":[[0,80,25]],"30":[[52,104,13]]},
 h12:{"13":[[112,140,6]],"17":[[40,72,23]],"18":[[32,80,22],[80,84,11]],"19":[[48,72,16]]},
 h13:{"17":[[44,92,19]],"18":[[16,104,66]],"19":[[36,76,23],[76,88,17],[88,104,23]],"20":[[44,100,26]],"30":[[32,72,9]]},
 h14:{"17":[[16,56,28]],"18":[[8,84,72]],"19":[[28,80,24]]},
 h15:{"17":[[4,48,20],[48,52,11]],"18":[[24,48,24],[48,56,19]],"19":[[32,56,16],[56,60,12],[60,64,7]],"20":[[36,76,20],[76,80,15]]},
 g2:{"19":[[56,80,8]],"29":[[132,136,17],[136,160,21]],"38":[[16,32,64],[32,48,53],[48,52,32]],"44":[[64,80,9]]},
 g3:{"50":[[0,16,14]],"51":[[184,207,13]],"54":[[180,192,2],[192,196,30],[196,206,14]],"55":[[148,196,16]]},


};
// In these cells the spill crosses the silhouette, or the body is cut off.
const holdPose={h9:{17:16},h10:{17:16,19:18,30:31},h11:{17:16,29:28},h13:{17:16}};
// Clean the matte once per painted frame. Cache only recently used frames,
// never sample across atlas cells or touch opaque character silhouettes.
const cutoutCache=new Map();
let cutoutPixels=0;
function paintCutout(ctx,art,sx,sy,sw,sh,x,y,w,h,strong=false,glow=true){
 // WeChat's native effect atlas already has a clean alpha channel.
 if(art.bakedCutout){ctx.drawImage(art,sx,sy,sw,sh,x,y,w,h);return}
 let cache=cutoutCache.get(art);
 const key=[sx,sy,sw,sh,strong,glow].join("/");
 if(!cache){cache=new Map();cutoutCache.set(art,cache)}
 let tile=cache.get(key);
 if(!tile){
  tile=document.createElement("canvas");
  const W=tile.width=Math.ceil(sw),H=tile.height=Math.ceil(sh);
  const c=tile.getContext("2d");
  c.drawImage(art.image??art,sx,sy,sw,sh,0,0,W,H);
  // Alpha multiplication works on file:// WebView2 and WeChat without pixel readback.
  c.globalCompositeOperation="destination-in";
  const mask=()=>art.wxImageReady?c.drawImage(art.image??art,sx,sy,sw,sh,0,0,W,H):c.drawImage(tile,0,0);
  mask();
  if(strong)mask();
  if(glow){
   for(const axis of [[W,0],[0,H]]){
    const edge=c.createLinearGradient(0,0,...axis);
    edge.addColorStop(0,"transparent");edge.addColorStop(.08,"#fff");
    edge.addColorStop(.92,"#fff");edge.addColorStop(1,"transparent");
    c.fillStyle=edge;c.fillRect(0,0,W,H);
   }
   c.globalCompositeOperation="source-over";
   c.drawImage(tile,0,0);
  }
  cache.set(key,tile);cutoutPixels+=W*H;
  while(cutoutPixels>4000000&&cutoutCache.size){
   const oldest=cutoutCache.keys().next().value;
   for(const item of cutoutCache.get(oldest).values())cutoutPixels-=item.width*item.height;
   cutoutCache.delete(oldest);
  }
 }
 ctx.drawImage(tile,x,y,w,h);
}
// A soft dye on the lower costume only. The source frame and its alpha,
// head, silhouette, and weapon anchor never change.
const costumeDyes=new Map();
function costumeDye(art,k,sw,foot,sh,sx,sy,rank=0){
 let tile=costumeDyes.get(k);
 if(tile)return tile;
 tile=document.createElement("canvas");
 const w=tile.width=Math.min(72,Math.ceil(sw)),h=tile.height=Math.min(72,Math.ceil(sh));
 const c=tile.getContext("2d");
 c.drawImage(art.image??art,sx,sy,sw,sh,0,0,w,h);
 c.globalCompositeOperation="source-in";
 const dye=c.createLinearGradient(0,foot*(rank ? .31:.62)*h,0,foot*.99*h),color=k.slice(-7);
 dye.addColorStop(0,"transparent");dye.addColorStop(.4,color+"61");
 dye.addColorStop(.72,color+"6b");dye.addColorStop(1,"transparent");
 if(rank){
  dye.addColorStop(.2,color+"45");
  for(let i=0;i<rank-1;i++){
   const at=.89-i*.105;
   dye.addColorStop(at-.025,color+"80");dye.addColorStop(at,"#ffedabb0");dye.addColorStop(at+.025,color+"92");
  }
 }
 c.fillStyle=dye;c.fillRect(0,0,w,h);
 costumeDyes.set(k,tile);
 if(costumeDyes.size>128)costumeDyes.delete(costumeDyes.keys().next().value);
 return tile;
}
function drawActorCel(ctx,key,index,x,y,size,clearHand=false,dye=null,rank=0){
 const art=atlasImage("actors/"+key);
 if(!art.naturalWidth)return false;
 const [width,height,cells]=actorCels[key];
 index=holdPose[key]?.[index]??index;
 const [l,t,w,h,foot,ratio]=cells[index];
 const k=art.width/width,j=art.height/height,s=size*ratio;
 const bands=spill[key]?.[index];
 const left=x-w*s/2,top=y-foot*s;
 // h14's lantern-like flame overlaps the extended fingers on these frames.
 // Clip only the flare above the palm after a shot, not the hand below it.
 const flame=clearHand&&key==="h14"?({22:[88,40,65],23:[88,39,64]})[index]:null;
 if(flame){
  const [edge,y1,y2]=flame;
  ctx.save();ctx.beginPath();
  ctx.rect(left,top,w*s,y1*s);
  ctx.rect(left,top+y1*s,edge*s,(y2-y1)*s);
  ctx.rect(left,top+y2*s,w*s,(h-y2)*s);
  ctx.clip();
 }
 if(bands){
  ctx.save();ctx.beginPath();ctx.moveTo(left,top);
  for(const [start,end,cut] of bands){
   ctx.lineTo(left,top+start*s);ctx.lineTo(left+cut*s,top+start*s);
   ctx.lineTo(left+cut*s,top+end*s);ctx.lineTo(left,top+end*s);
  }
  ctx.lineTo(left,top+h*s);ctx.lineTo(left+w*s,top+h*s);ctx.lineTo(left+w*s,top);
  ctx.closePath();ctx.clip();
 }
 const right=key==="h11"&&index===28?Math.ceil(.065*w):0;
 if(key[0]==="g"&&index>=32){
  const strong=index>=48&&["g1","g2","g3"].includes(key);
  paintCutout(ctx,art,l*k,t*j,(w-right)*k,h*j,left,top,(w-right)*s,h*s,strong,false);
 }else{
  const sw=(w-right)*k,sh=h*j,dw=(w-right)*s,dh=h*s;
  ctx.drawImage(art,l*k,t*j,sw,sh,left,top,dw,dh);
  if(dye)ctx.drawImage(costumeDye(art,key+"/"+index+"/"+k+"/"+j+(rank?":rank"+rank+":":"/")+dye,sw,foot/h,sh,l*k,t*j,rank),left,top,dw,dh);
 }
 if(bands)ctx.restore();
 if(flame)ctx.restore();
 return true;
}
function paintHeroCel(ctx,h,index,x,y,size,clearHand=false){
 if(typeof abyssWxNativeBuild!=="undefined"&&abyssWxNativeBuild&&h.god==null&&mastery(h)){
  return paintRankCelWx(ctx,h,index,x,y,size,clearHand);
 }
 const dye=mastery(h)?pathColors[h.c][h.path]:null;
 return drawActorCel(ctx,actorKey(h),index,x,y+size*.014,size,clearHand,dye);
}
// Some original cast cels include painted projectiles. Use a checked clean
// recovery sequence immediately after a real shot; the projectile travels separately.
const launchRecoveryCels={
 h4:[21,22,23],h5:[20,21,23],h6:[20,21,23],h7:[20,21,23],
 h8:[20,21,23],h9:[21,22,23],h10:[22,22,23],h11:[20,21,23],
 h12:[20,21,23],h13:[21,22,23],h14:[22,23,23],h15:[20,21,23],
 g1:[21,22,23],g2:[20,21,23],g3:[21,22,23],g5:[21,22,23],g6:[20,21,23],g7:[20,21,23]
};
function paintedShotAge(unit,now){
 if(unit.windup||unit.divineCast||unit.visualShotAt==null||
    unit.visualShotAt<Math.max(unit.swingAt??-Infinity,unit.poseAt??-Infinity))return -1;
 return now-unit.visualShotAt;
}
function cleanLaunchCel(h,shotAge,walking){
 if(shotAge<0||walking&&shotAge>=.16)return null;
 const key=actorKey(h);
 const cels=launchRecoveryCels[key];
 if(!cels)return null;
 return shotAge<.54?cels[Math.min(2,Math.floor(shotAge/.18))]:
  key==="h14"&&shotAge<.96?23:null;
}
let battleMotion=function(ctx,h,x,y,size,time,walking,elapsed,wind,quick=false,shotAge=-1,unit=null){
 const clear=cleanLaunchCel(h,shotAge,walking);
 if(clear!==null)return paintHeroCel(ctx,h,clear,x,y,size,true);
 const recovery=.53;
 if(elapsed>=0&&elapsed<wind+recovery&&(!walking||elapsed<wind+.16)){
  const frame=elapsed<wind?Math.floor(8*elapsed/wind):
   8+Math.min(7,Math.floor(8*(elapsed-wind)/recovery));
  const cell=quick?24+Math.floor(frame/2):8+frame;
  const release=releaseSockets[actorKey(h)][Number(!!quick)][0];
  return paintHeroCel(ctx,h,frame<8?cell:Math.max(cell,release),x,y,size);
 }
 if(walking){
  const count=h.god>=6?6:h.god==null&&h.c>=2?7:8;
  // The former six-step king/monarch cycles keep their original cadence.
  const pace=h.god===0||h.god===4?6.5*8/6:6.5;
  return paintMotion(ctx,h,x,y,size,"pace",Math.floor(Math.max(0,time)*pace)%count);
 }
 return drawCompany(ctx,h,x,y,size);
}
function drawCompany(ctx,h,x,y,size){
 return paintHeroCel(ctx,h,8,x,y,size);
}
function drawHeroFrame(ctx,actor,frame,x,y,size){
 drawCompany(ctx,actor.u.h,x+size/2,y+size*.90,size*.96);
}
// Torso centers measured upward from the feet in each enemy's standing art.
const enemyTorsoHeights=[.25,.23,.30,.24,.28,.24,.32,.28,.30,.29,.28,.24,.27,.29,.31,.29,.34];
// Per-cel foot anchors in a 256-unit source cell.
const footAnchors={
 "motion/0.webp":[129,244,131,244,65,239,61,239,171,236,172,236,169,228,175,231,181,235,171,236,109,236,181,232,181,235,204,228,171,232,87,221],
 "motion/1.webp":[108,240,105,240,183,235,83,236,49,235,48,235,32,227,25,219,51,235,89,235,69,236,63,236,52,236,37,235,95,216,180,224],
 "motion/10.webp":[124,240,131,240,159,237,195,237,165,237,175,237,166,239,152,239,179,235,81,237,93,240,177,236,171,232,55,232,143,223,103,207],
 "motion/11.webp":[129,235,106,235,163,232,176,232,117,235,163,235,116,235,177,232,195,232,117,233,152,232,47,233,199,229,195,228,139,224,89,216],
 "motion/12.webp":[135,245,136,245,161,243,177,243,165,240,165,240,168,240,168,240,185,237,168,237,171,237,179,235,71,228,69,232,135,229,119,220],
 "motion/13.webp":[129,245,128,245,172,241,173,243,129,245,179,241,179,241,160,241,60,237,99,241,127,233,179,237,113,221,71,240,122,219,133,209],
 "motion/14.webp":[119,240,140,241,175,236,165,237,109,241,80,239,117,239,148,239,73,236,93,241,84,241,204,239,211,232,140,229,204,225,223,217],
 "motion/15.webp":[132,237,131,237,176,236,183,236,171,237,81,237,185,237,179,235,196,236,197,236,192,241,172,236,68,235,65,235,37,223,179,224],
 "motion/16.webp":[118,235,115,235,93,233,85,232,67,228,223,228,193,228,119,228,60,233,187,233,85,233,65,233,47,229,213,229,105,219,85,223],
 "motion/17.webp":[134,244,115,243,87,243,67,244,63,232,60,233,87,239,201,239,64,236,190,243,135,241,64,239,205,240,49,239,131,209,119,205],
 "motion/18.webp":[147,247,119,244,84,244,193,240,203,229,244,228,229,228,61,232,207,237,189,241,172,241,75,236,205,237,47,239,121,227,92,212],
 "motion/19.webp":[116,245,113,245,172,245,63,237,229,235,217,233,223,236,73,237,208,241,211,243,175,244,57,241,210,240,205,240,91,197,108,197],
 "motion/2.webp":[140,243,140,243,177,240,192,240,181,233,176,233,25,227,16,227,49,235,195,236,177,235,179,235,51,233,47,233,67,216,123,211],
 "motion/20.webp":[119,240,121,240,91,237,83,237,63,232,188,232,55,239,200,239,61,239,62,239,168,239,71,239,46,231,208,227,84,211,133,208],
 "motion/21.webp":[112,248,113,247,180,244,48,236,215,227,117,213,229,232,203,240,205,237,205,229,88,228,208,237,200,241,41,232,148,208,120,205],
 "motion/22.webp":[123,247,134,247,71,243,128,243,61,229,91,229,94,235,188,237,200,237,57,237,135,240,63,237,62,239,211,237,124,205,89,208],
 "motion/23.webp":[160,249,115,249,167,248,55,243,214,237,227,236,221,237,225,236,212,239,172,244,131,237,212,244,212,237,207,237,99,212,133,219],
 "motion/24.webp":[157,232,153,232,153,227,166,227,191,233,87,240,83,236,99,232,196,233,172,236,64,235,185,235,80,227,68,220,164,219,139,217],
 "motion/25.webp":[127,239,124,239,176,239,183,239,64,233,87,232,63,233,64,233,82,233,169,235,168,235,87,235,67,233,69,233,168,223,111,216],
 "motion/26.webp":[143,247,143,247,85,241,73,241,217,237,59,237,216,237,196,237,192,239,183,239,168,244,193,239,181,236,209,236,141,221,91,221],
 "motion/27.webp":[147,235,149,236,92,225,71,225,205,225,159,225,161,225,160,225,145,225,197,225,172,225,168,225,137,224,96,236,120,207,107,209],
 "motion/28.webp":[114,233,113,233,144,231,156,231,196,223,50,223,205,219,141,232,136,225,187,227,147,229,59,227,201,223,208,223,175,205,101,199],
 "motion/29.webp":[145,247,157,247,71,241,65,243,225,217,236,215,217,227,195,229,128,229,52,236,196,229,67,231,56,231,53,227,136,209,101,211],
 "motion/3.webp":[101,240,103,240,168,237,173,237,53,235,191,235,33,231,17,228,45,235,209,236,169,236,169,236,192,239,125,237,85,220,189,208],
 "motion/30.webp":[109,239,112,239,89,237,72,237,197,236,64,237,184,236,196,237,199,236,204,236,208,236,208,235,204,229,213,229,94,207,79,211],
 "motion/31.webp":[115,240,116,240,64,232,56,232,212,232,49,225,136,229,48,231,196,232,207,232,68,227,48,231,189,231,197,231,131,205,136,211],
 "motion/4.webp":[93,248,91,248,156,245,164,245,167,245,167,245,167,245,164,245,165,244,81,245,75,245,79,245,153,240,153,240,130,223,145,227],
 "motion/5.webp":[138,233,139,233,173,232,171,233,72,233,178,235,65,233,176,236,189,227,112,228,145,228,168,231,172,231,84,231,109,212,84,221],
 "motion/6.webp":[143,240,141,240,155,239,169,239,180,244,172,244,175,244,47,244,56,241,118,241,172,241,149,241,124,221,121,220,100,219,71,221],
 "motion/7.webp":[135,232,111,232,144,229,164,227,95,231,161,231,164,231,164,231,163,231,176,231,159,231,156,231,153,232,152,232,100,211,165,221],
 "motion/8.webp":[84,239,88,239,171,233,183,233,48,240,49,240,40,240,173,237,196,239,76,240,101,236,53,244,59,232,181,232,95,215,186,217],
 "motion/9.webp":[127,240,121,240,155,235,81,239,167,235,165,235,168,235,165,235,188,235,92,240,73,240,171,233,179,233,151,233,160,220,157,224],
 "forms/rank2-0-motion.webp":[153,250,95,250,181,250,169,250,181,250,180,250,174,250,179,250,156,250,155,250,158,250,182,250,149,250,150,250,148,250,149,250],
 "forms/rank2-1-motion.webp":[108,250,111,250,168,250,124,249,204,250,192,250,28,250,55,249,80,250,85,249,90,249,152,250,80,250,80,250,79,250,79,250],
 "forms/rank2-2-motion.webp":[185,250,116,250,197,249,166,250,188,250,190,250,190,250,179,250,162,249,163,249,157,249,183,250,157,250,160,250,156,250,155,250],
 "forms/rank2-3-motion.webp":[165,250,137,250,97,250,164,250,158,249,167,250,158,249,157,249,186,250,187,249,184,249,188,249,142,250,159,250,138,250,161,250],
 "forms/rank2-4-motion.webp":[131,250,124,250,174,250,130,250,173,250,197,250,165,250,160,250,171,250,141,250,98,250,116,250,130,249,129,250,130,250,130,250],
 "forms/rank2-5-motion.webp":[128,250,113,250,108,250,110,250,181,249,193,250,174,250,176,250,108,250,119,250,109,250,110,250,128,249,125,250,126,249,126,250],
 "forms/rank2-6-motion.webp":[167,249,109,250,175,250,178,250,200,250,199,250,198,250,195,250,133,250,140,250,135,250,197,250,166,250,157,250,159,250,156,250],
 "forms/rank2-7-motion.webp":[139,250,113,250,183,249,148,250,84,250,74,249,59,250,107,250,102,250,104,250,110,250,114,250,138,250,138,250,138,250,140,250],
 "forms/rank3-0-motion.webp":[131,250,123,250,139,250,127,250,107,249,92,250,86,250,118,249,126,250,126,250,115,250,122,249,127,249,125,249,127,250,125,250],
 "forms/rank3-1-motion.webp":[178,250,130,250,189,250,192,250,192,250,200,250,191,249,211,249,179,250,127,249,197,249,183,250,148,250,149,250,150,249,150,250],
 "forms/rank3-2-motion.webp":[164,250,202,249,154,250,156,249,179,250,185,250,167,250,176,250,192,250,124,250,132,250,130,250,180,249,180,250,188,249,181,249],
 "forms/rank3-3-motion.webp":[149,250,141,250,119,250,135,250,163,250,92,250,89,250,88,250,106,250,105,250,105,250,183,249,148,250,140,250,148,250,147,250],
 "forms/rank3-4-motion.webp":[124,250,213,250,124,250,123,250,111,250,168,250,78,250,170,250,164,250,112,250,115,250,98,250,156,249,140,249,122,250,123,250],
 "forms/rank3-5-motion.webp":[173,250,162,249,132,249,182,250,172,249,125,249,171,250,107,250,131,250,143,250,138,250,129,250,174,249,170,249,136,249,169,249],
 "forms/rank3-6-motion.webp":[181,250,126,247,112,250,179,250,178,250,178,250,187,250,175,250,149,250,152,250,190,250,185,250,181,250,183,250,183,250,179,250],
 "forms/rank3-7-motion.webp":[162,250,184,250,120,250,201,249,118,249,174,250,179,249,179,250,161,249,195,250,187,250,170,249,132,249,134,250,133,250,134,250],
 "enemies/00-motion.webp":[109,239,152,239,152,239,164,239,113,238,152,238,178,238,147,238,118,239,118,238,164,239,142,238,68,238,73,239,112,237,99,238],
 "enemies/01-motion.webp":[124,239,124,239,136,239,130,239,110,239,111,239,123,239,116,238,124,238,110,238,111,238,127,238,198,239,88,238,124,238,120,238],
 "enemies/02-motion.webp":[134,239,133,239,122,239,158,239,138,239,138,239,158,239,159,238,126,238,148,238,179,239,157,239,129,239,164,238,132,238,107,236],
 "enemies/03-motion.webp":[107,218,109,220,108,222,108,224,113,238,117,237,106,236,93,236,132,236,97,237,127,236,109,237,168,237,139,237,171,239,111,238],
 "enemies/04-motion.webp":[158,239,154,239,129,239,120,239,167,239,111,238,109,238,143,239,135,238,119,238,161,238,164,238,143,238,158,239,148,238,153,239],
 "enemies/05-motion.webp":[139,239,141,239,148,239,177,238,87,239,77,239,89,239,120,238,78,238,88,239,180,239,89,238,166,239,120,238,132,238,141,237],
 "enemies/06-motion.webp":[139,239,131,239,126,239,138,239,130,239,97,239,138,239,132,239,132,239,93,238,128,239,130,239,181,237,134,239,138,239,135,238],
 "enemies/07-motion.webp":[87,239,88,239,88,239,94,238,88,239,102,239,95,239,94,239,88,239,92,239,87,239,89,239,185,238,180,238,115,239,121,235],
 "enemies/08-motion.webp":[122,239,128,239,139,239,167,239,126,239,127,238,130,239,133,238,98,239,91,239,96,239,118,239,103,238,146,239,93,239,104,238],
 "enemies/09-motion.webp":[103,239,89,238,101,238,90,238,86,238,103,239,85,239,80,239,116,239,127,239,88,239,161,238,73,239,97,239,126,239,88,235],
 "enemies/10-motion.webp":[142,218,138,220,159,222,161,224,137,238,135,239,135,238,139,239,156,239,158,238,182,239,164,239,176,239,166,239,161,239,149,238],
 "enemies/11-motion.webp":[108,238,110,238,118,239,118,239,121,238,114,238,115,238,113,238,114,239,113,238,114,239,143,239,164,238,114,238,141,238,133,237],
 "enemies/12-motion.webp":[94,234,96,235,92,236,103,235,166,236,86,237,137,238,121,238,125,237,144,237,138,236,157,235,161,239,112,238,121,236,128,236],
 "enemies/13-motion.webp":[114,238,93,238,93,239,116,239,146,239,97,239,135,239,121,239,99,239,82,239,92,239,99,239,169,239,114,239,135,238,116,237],
 "enemies/14-motion.webp":[128,239,127,239,124,239,128,239,72,239,76,239,90,239,78,239,112,239,89,239,129,239,79,239,95,239,77,238,94,239,118,238],
 "enemies/15-motion.webp":[126,239,115,239,95,239,100,239,106,239,106,239,105,239,110,239,120,239,161,239,147,239,109,239,100,238,138,238,131,238,105,238],
 "enemies/16-motion.webp":[106,238,105,238,128,238,106,238,132,238,108,238,130,238,106,238,107,238,101,238,104,238,106,238,132,236,110,238,90,237,97,237]
};
const enemyFallDuration=.85;
// Attack cels have different transparent margins. Scale around the planted feet.
const attackScales={
 "motion/0.webp":[1.11,1.06,1.13,1.18],
 "motion/1.webp":[1.1,1.11,1.17,1.18],
 "motion/10.webp":[1.18,1,1,1.09],
 "motion/11.webp":[1.05,1,1,1.18],
 "motion/13.webp":[1,1,1.05,1.08],
 "motion/15.webp":[1,1,1,1.11],
 "motion/16.webp":[1.17,1,1,1.18],
 "motion/17.webp":[1.18,1.18,1,1.04],
 "motion/18.webp":[1.18,1.18,1.09,1.06],
 "motion/19.webp":[1.18,1.12,1.13,1.07],
 "motion/2.webp":[1,1,1.15,1.16],
 "motion/20.webp":[1.1,1.18,1.07,1.16],
 "motion/21.webp":[1.18,1.18,1,1],
 "motion/22.webp":[1.18,1.18,1.05,1],
 "motion/23.webp":[1.18,1.18,1,1.06],
 "motion/24.webp":[1,1,1,1.07],
 "motion/25.webp":[1.18,1.18,1,1.05],
 "motion/26.webp":[1.18,1.17,1.06,1.12],
 "motion/27.webp":[1.18,1.18,1,1.13],
 "motion/28.webp":[1.18,1.11,1,1],
 "motion/29.webp":[1.18,1.18,1.16,1],
 "motion/3.webp":[1,1,1.18,1.18],
 "motion/30.webp":[1.18,1.18,1.17,1.08],
 "motion/31.webp":[1.15,1.17,1.04,1.18],
 "motion/4.webp":[1.16,1.18,1.18,1.18],
 "motion/5.webp":[1.06,1.07,1.08,1.04],
 "motion/6.webp":[1,1,1.06,1.14],
 "motion/8.webp":[1.04,1,1,1.18],
 "motion/9.webp":[1,1,1,1.11],
 "forms/rank2-1-motion.webp":[1.04,1,1.18,1],
 "forms/rank2-7-motion.webp":[1.04,1,1.06,1],
 "forms/rank3-1-motion.webp":[1,1,1,1.09],
 "forms/rank3-5-motion.webp":[1,1,1.11,1.16],
 "enemies/03-motion.webp":[1.05,1,1,1],
 "enemies/04-motion.webp":[1.04,1,1,1],
 "enemies/06-motion.webp":[1,1,1.18,1],
 "enemies/12-motion.webp":[1.12,1,1,1],
 "enemies/14-motion.webp":[1,1.04,1.07,1.07],
 "enemies/15-motion.webp":[1.09,1.11,1.1,1.06]
};
// Boss spell layers: projected hazard footprint, grounded material, then a short airborne accent.
// Never flash the whole screen or move the board; the marked ground stays aligned at every aspect ratio.
const bossSkins={
 ember:["#682e25","#e1a075","#ffdfaa","#e78855",0],
 bone:["#472a56","#b995d4","#f2d8ff","#b47cee",1],
 magma:["#703523","#efab5b","#fff0bd","#f57e42",0],
 moon:["#304962","#98cae4","#e0f6f9","#80b8ef",1],
 iron:["#4d302b","#c8a689","#ffe5ba","#dc8653",0],
 hollow:["#243d50","#91c7c7","#d6f9ee","#5eb4bd",1],
 cinder:["#6b282e","#f59a92","#ffdbc0","#d75a51",0],
 eclipse:["#41304d","#c2a4d8","#f2e8ff","#a48ccb",1],
 restore:["#29493e","#8dd6ac","#ebffe1","#69b99c",1]
};
const bossClamp=n=>Math.max(0,Math.min(1,n));
function bossPath(ctx,project,loops){
 ctx.beginPath();
 for(const poly of loops){
  for(let i=0;i<poly.length;i++){
   const p=project(...poly[i]);
   if(i===0)ctx.moveTo(p.x,p.y);else ctx.lineTo(p.x,p.y);
  }
  ctx.closePath();
 }
}
function bossPlate(ctx,x,y,w,h,corner=5){
 const k=Math.min(corner,w*.5,h*.5);
 ctx.beginPath();ctx.moveTo(x+k,y);ctx.lineTo(x+w-k,y);ctx.lineTo(x+w,y+k);ctx.lineTo(x+w,y+h-k);ctx.lineTo(x+w-k,y+h);
 ctx.lineTo(x+k,y+h);ctx.lineTo(x,y+h-k);ctx.lineTo(x,y+k);ctx.closePath();
}
function bossSigil(ctx,p,r,c,q,spectral){
 ctx.save();ctx.translate(p.x,p.y);ctx.lineWidth=Math.max(.75,r*.043);
 ctx.strokeStyle=c[1];ctx.fillStyle=c[0]+"d8";
 const n=spectral?8:6,ys=.41;
 ctx.beginPath();
 for(let i=0;i<n;i++){
  const a=i*2*Math.PI/n;
  const x=r*Math.cos(a),y=r*ys*Math.sin(a);
  if(i)ctx.lineTo(x,y);else ctx.moveTo(x,y);
 }
 ctx.closePath();ctx.fill();ctx.stroke();
 ctx.strokeStyle=c[2];ctx.globalAlpha=.34+.56*q;
 ctx.beginPath();ctx.ellipse(0,0,r*.69,r*.27,0,-Math.PI*.5,-Math.PI*.5+Math.PI*2*bossClamp(q));ctx.stroke();
 ctx.lineWidth=Math.max(.65,r*.031);
 for(let i=0;i<n;i++){
  const a=(i+.5)*2*Math.PI/n;
  ctx.beginPath();ctx.moveTo(r*.80*Math.cos(a),r*.34*Math.sin(a));ctx.lineTo(r*.94*Math.cos(a),r*.4*Math.sin(a));ctx.stroke();
 }
 ctx.strokeStyle=c[2];ctx.lineWidth=1;
 ctx.beginPath();
 if(spectral){
  ctx.moveTo(0,-r*.15);ctx.lineTo(r*.17,0);ctx.lineTo(0,r*.15);ctx.lineTo(-r*.17,0);ctx.closePath();
 }else{
  ctx.moveTo(-r*.17,-r*.08);ctx.lineTo(0,r*.11);ctx.lineTo(r*.17,-r*.08);
 }
 ctx.stroke();ctx.restore();
}
function bossStrikeSites(area){
 const {x,y}=area.target;
 if(area.shape==="row")return [[0,y],[1,y],[2,y]];
 if(area.shape==="lane")return [[x,1],[x,3],[x,5],[x,7],[x,9]];
 if(area.shape==="cross")return [[0,y],[1,y],[2,y],...[1,3,7,9].filter(depth=>depth!==y).map(depth=>[x,depth])];
 if(area.shape==="ring")return [[x,y-1.1],[x-1.1,y],[x,y+1.1],[x+1.1,y]];
 return [[x,y]];
}
function bossFissure(ctx,area,point,H,q,c){
 const {x,y}=area.target,segments=[];
 if(area.shape==="row"||area.shape==="cross")segments.push([[-.5,y],[2.5,y]]);
 if(area.shape==="lane"||area.shape==="cross")segments.push([[x,-.5],[x,9.5]]);
 const depth=Math.max(1.1,H*.023),alive=Math.pow(1-q,1.36);
 ctx.save();ctx.lineCap="square";ctx.lineJoin="bevel";
 for(const [a,b] of segments){
  const p=point(...a),z=point(...b),dx=z.x-p.x,dy=z.y-p.y;
  const length=Math.hypot(dx,dy)||1,nx=-dy/length,ny=dx/length;
  const n=length>H?22:12;
  const knot=(i)=>Math.sin(i*3.91+area.id*.62)*.54+Math.cos(i*5.62)*.31;
  const fold=t=>{
   const i=Math.floor(t*n),f=t*n-i;
   return knot(i)*(1-f)+knot(i+1)*f;
  };
  const rail=(u,edge)=>{
   ctx.beginPath();
   for(let i=0;i<=n;i++){
    const t=i/n*u,offset=depth*(fold(t)+(edge?edge*(.3+Math.sin(i*1.54)*.18):0));
    const x=p.x+t*dx+nx*offset,y=p.y+t*dy+ny*offset;
    if(i)ctx.lineTo(x,y);else ctx.moveTo(x,y);
   }
  };
  ctx.globalAlpha=.94*alive;ctx.strokeStyle="#120f12";ctx.lineWidth=depth*.95;rail(1,0);ctx.stroke();
  ctx.globalAlpha=.70*alive;ctx.strokeStyle=c[3];ctx.lineWidth=depth*.21;rail(1,0);ctx.stroke();
  ctx.globalAlpha=.87*alive;ctx.strokeStyle=c[1];ctx.lineWidth=Math.max(.7,depth*.13);
  rail(1,1);ctx.stroke();rail(1,-1);ctx.stroke();
  if(q<.37){
   ctx.globalAlpha=(1-q/.37)*.84;ctx.strokeStyle=c[2];ctx.lineWidth=Math.max(.65,depth*.094);
   rail(1,0);ctx.stroke();
  }
 }
 ctx.restore();
}
function bossShard(ctx,p,r,size,seed,c,alpha){
 if(size<.08||alpha<.02)return;
 const rand=(k)=>(((Math.imul(seed+k,1597334677)>>>16)&255)/255);
 const side=seed%2?1:-1;
 const l=r*(.24+rand(1)*.21),h=r*(.93+rand(2)*1.56)*size,tip=(.50+rand(3)*1.01)*l*side;
 const bias=l*.38*side;
 ctx.save();ctx.translate(p.x+(rand(4)-.50)*r*.47,p.y);ctx.globalAlpha=alpha;
 const rock=[[-l,0],[-l*.92,-h*.36],[-l*.45+tip*.54,-h*.70],[tip,-h],[l*.66+tip*.59,-h*.43],[l,-h*.14],[l*.69,0]];
 const path=(points)=>{
  ctx.beginPath();
  for(let i=0;i<points.length;i++)i?ctx.lineTo(...points[i]):ctx.moveTo(...points[i]);
  ctx.closePath();
 };
 const shale=ctx.createLinearGradient(-l,0,l*.78,-h);
 shale.addColorStop(0,"#191720");shale.addColorStop(.50,"#31292b");shale.addColorStop(.89,c[0]);shale.addColorStop(1,c[1]);
 path(rock);ctx.fillStyle=shale;ctx.fill();
 ctx.strokeStyle="#24191b";ctx.lineWidth=Math.max(.65,r*.048);ctx.stroke();
 path([rock[3],rock[4],rock[5],rock[6],[bias,-h*.17],[tip*.48,-h*.48]]);ctx.fillStyle="#211e28c4";ctx.fill();
 ctx.strokeStyle=c[1]+"a3";ctx.lineWidth=Math.max(.58,r*.034);
 ctx.beginPath();ctx.moveTo(...rock[3]);ctx.lineTo(tip*.48,-h*.48);ctx.lineTo(bias,-h*.17);ctx.stroke();
 ctx.strokeStyle=c[2]+"a3";ctx.lineWidth=Math.max(.55,r*.027);
 ctx.beginPath();ctx.moveTo(-l*.95,0);ctx.lineTo(-l*.40,-h*.14);ctx.lineTo(bias,-h*.08);ctx.lineTo(l*.89,-h*.19);ctx.stroke();
 ctx.restore();
}
function bossVeil(ctx,p,r,rise,seed,c,alpha){
 if(rise<1||alpha<.02)return;
 const s=seed%2?-1:1,span=r*(.50+(seed%5)*.046);
 ctx.save();ctx.translate(p.x,p.y);ctx.globalAlpha=alpha;
 const light=ctx.createLinearGradient(0,0,s*span,-rise);
 light.addColorStop(0,c[2]+"c8");light.addColorStop(.26,c[3]+"ba");light.addColorStop(.67,c[1]+"65");light.addColorStop(1,c[3]+"00");
 ctx.fillStyle=light;ctx.beginPath();ctx.moveTo(-span,0);
 ctx.bezierCurveTo(-span*.2,-rise*.34,-span*1.31,-rise*.61,span*.69*s,-rise);
 ctx.bezierCurveTo(-span*.25,-rise*.54,span*.54,-rise*.20,span,0);ctx.quadraticCurveTo(0,r*.25,-span,0);ctx.fill();
 ctx.strokeStyle=c[2];ctx.lineWidth=Math.max(.8,r*.046);
 ctx.beginPath();ctx.moveTo(-span*.33,0);ctx.bezierCurveTo(span*.18,-rise*.27,-span*.72,-rise*.62,span*.69*s,-rise);ctx.stroke();
 const facet=r*.19,h=rise*.37;
 ctx.globalAlpha=alpha*.58;ctx.fillStyle=c[2];ctx.strokeStyle=c[1];ctx.beginPath();
 ctx.moveTo(0,-h-facet);ctx.lineTo(facet*.72,-h);ctx.lineTo(0,-h+facet);ctx.lineTo(-facet*.72,-h);ctx.closePath();ctx.stroke();
 ctx.restore();
}
const bossFxTile=48,bossFxRows=Object.keys(bossSkins);
let bossFxAtlas=null,bossFxAtlasAttempted=false;
const bossFxBursts=new WeakMap();
function bossFxRng(seed){
 return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
}
// One reusable atlas for all encounters; the triangle/mist work happens here, not on the hit frame.
function prepareBossVfx(){
 if(bossFxAtlasAttempted||typeof document==="undefined")return bossFxAtlas;
 bossFxAtlasAttempted=true;
 try{
 const atlas=document.createElement("canvas"),d=bossFxTile;
 atlas.width=8*d;atlas.height=bossFxRows.length*d;
 const g=atlas.getContext("2d");
 if(!g)return null;
 const poly=points=>{
  g.beginPath();
  points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));
  g.closePath();
 };
 for(let row=0;row<bossFxRows.length;row++){
  const c=bossSkins[bossFxRows[row]],spirit=c[4];
  for(let tile=0;tile<8;tile++){
   g.save();g.translate(tile*d,row*d);g.beginPath();g.rect(0,0,d,d);g.clip();
   const rand=bossFxRng(row*7299+tile*2029+71);
   if(tile<3){
    const points:[number,number][]=[[8,34],[4+rand()*7,19],[15+rand()*6,8],[26+rand()*9,5+rand()*9],[42,17+rand()*6],[40-rand()*5,36],[24,43],[12,41]];
    const body=g.createLinearGradient(7,40,36,7);
    body.addColorStop(0,"#19171e");body.addColorStop(.53,c[0]);body.addColorStop(1,c[1]);
    poly(points);g.fillStyle=body;g.fill();
    const a:[number,number]=[22+rand()*7,22+rand()*9];
    poly([points[3],points[4],points[5],points[6],a]);g.fillStyle=spirit?"#253449c2":"#1e1821d6";g.fill();
    const facet=g.createLinearGradient(7,29,26,10);
    facet.addColorStop(0,c[3]+"38");facet.addColorStop(1,c[2]+"e5");
    poly([points[1],points[2],points[3],a]);g.fillStyle=facet;g.fill();
    g.lineWidth=1.4;g.strokeStyle=c[2]+"b8";
    g.beginPath();g.moveTo(...points[3]);g.lineTo(...a);g.lineTo(...points[6]);g.stroke();
    g.lineWidth=.8;g.strokeStyle=c[1]+"bd";
    g.beginPath();g.moveTo(...points[0]);g.lineTo(16,28);g.lineTo(...a);g.stroke();
   }else if(tile<5){
    const lens=g.createRadialGradient(24,15,1,24,15,16);
    lens.addColorStop(0,c[2]+"ec");lens.addColorStop(.28,c[3]+"a4");lens.addColorStop(1,c[0]+"00");
    g.fillStyle=lens;g.fillRect(6,0,36,34);
    const tongue=g.createLinearGradient(0,7,0,45);
    tongue.addColorStop(0,c[2]+"f0");tongue.addColorStop(.31,c[3]+"d8");tongue.addColorStop(1,c[3]+"00");
    g.fillStyle=tongue;g.beginPath();g.moveTo(24,5);
    if(spirit||tile===4){
     g.bezierCurveTo(32,15,17,28,25,44);g.bezierCurveTo(10,29,22,17,24,5);
    }else{
     g.quadraticCurveTo(30,13,25,23);g.lineTo(22,46);g.lineTo(21,22);g.quadraticCurveTo(18,13,24,5);
    }
    g.fill();g.fillStyle=c[2];g.fillRect(23,7,2,8);
   }else{
    const base=tile===5?"#201d27":tile===6?c[0]:c[3];
    // Several asymmetric, translucent lobes are cheaper to reuse than repeated shadowBlur.
    for(let i=0;i<6;i++){
     const x=14+rand()*20,y=14+rand()*20,r=7+rand()*12;
     const cloud=g.createRadialGradient(x,y,0,x,y,r);
     cloud.addColorStop(0,base+(tile===7?"76":"98"));cloud.addColorStop(.43,base+"51");cloud.addColorStop(1,base+"00");
     g.fillStyle=cloud;g.fillRect(x-r,y-r,r*2,r*2);
    }
   }
   g.restore();
  }
 }
 bossFxAtlas=atlas;
 }catch(error){
  // Older Mini Game renderers keep the geometric effects if offscreen atlases are unavailable.
  console.warn("首领粒子图集不可用",error);
 }
 return bossFxAtlas;
}
function bossFxTileDraw(ctx,atlas,row,tile,x,y,sx,sy,angle=0){
 const d=bossFxTile;
 if(angle){
  ctx.save();ctx.translate(x,y);ctx.rotate(angle);
  ctx.drawImage(atlas,tile*d,row*d,d,d,-sx/2,-sy/2,sx,sy);ctx.restore();
 }else ctx.drawImage(atlas,tile*d,row*d,d,d,x-sx/2,y-sy/2,sx,sy);
}
function bossFxPositions(f){
 if(f.result==="summon")return f.spots.map(({x,y})=>[x,y]);
 if(f.shape==="recover")return [[f.target.x,f.target.y]];
 const positions=bossStrikeSites(f);
 if(f.shape==="burst"){
  const {x,y}=f.target;
  positions.push([x-.68,y],[x+.68,y],[x,y-.62],[x,y+.62]);
 }
 return positions.filter(([x,y])=>x>=-.5&&x<=2.5&&y>=-.5&&y<=9.5);
}
function bossFxEmit(f,compact){
 let byQuality=bossFxBursts.get(f);
 if(!byQuality){byQuality=[];bossFxBursts.set(f,byQuality)}
 const level=compact?0:1;
 if(byQuality[level])return byQuality[level];
 const points=bossFxPositions(f);
 const spectral=bossSkins[f.skin][4]||f.shape==="recover";
 const counts=compact?(spectral?[10,27,9,6]:[16,25,8,6]):(spectral?[20,52,15,10]:[31,49,14,12]);
 const countScale=f.result==="impact"?1:f.result==="summon"?.80:.72;
 const rand=bossFxRng((f.id??1)*7919+53),pack={floor:[],air:[],points,screen:[],w:0,h:0};
 for(let type=0;type<counts.length;type++){
  for(let i=0;i<Math.ceil(counts[type]*countScale)&&points.length;i++){
   const k=i%points.length,angle=rand()*Math.PI*2;
   const delay=(type<2?.008:.025)+rand()*(type===3?.34:type===2?.19:.079)+(k%4)*.021;
   const size=type===0?.24+rand()*.53:type===1?.18+rand()*.37:type===2?.96+rand()*.90:.66+rand()*.99;
   const reach=type===0?.24+rand()*1.90:type===1?.47+rand()*2.95:type===2?.40+rand()*1.16:.55+rand()*1.68;
   const lift=type===0?.72+rand()*1.67:type===1?.78+rand()*2.72:type===2?.20+rand()*.63:.09+rand()*.34;
   const duration=type===0?.67+rand()*.46:type===1?.35+rand()*.72:1+rand()*.47;
   const p={k,type,delay,size,reach,lift,duration,dx:Math.cos(angle),dy:Math.sin(angle)*.45,
    angle:rand()*Math.PI*2,spin:(rand()-.5)*8,
    tile:type===0?Math.floor(rand()*3):type===1?3+Math.floor(rand()*2):type===2?5+Math.floor(rand()*2):7
   };
   (type<2?pack.air:pack.floor).push(p);
  }
 }
 byQuality[level]=pack;
 return pack;
}
function paintBossFx(ctx,flash,project,W,H,t,reduced,compact,sky){
 if(!flash||flash.result==="closed"||t<=flash.start||t>=flash.start+1.67)return;
 const atlas=bossFxAtlas;
 if(!atlas)return;
 const row=bossFxRows.indexOf(flash.shape==="recover"?"restore":flash.skin);
 const spectral=bossSkins[bossFxRows[row]][4];
 const r=Math.max(8,Math.min(W*.068,H*.101));
 const elapsed=t-flash.start,pack=bossFxEmit(flash,compact||reduced),particles=pack[sky?"air":"floor"];
 if(pack.w!==W||pack.h!==H){pack.screen=pack.points.map(([x,y])=>project(x,y));pack.w=W;pack.h=H;}
 const gain=flash.result==="break"?.73:flash.result==="summon"?.78:1;
 ctx.save();
 for(let i=0;i<particles.length;i++){
  const p=particles[i],age=elapsed-p.delay;
  if(age<=0||age>=p.duration||reduced&&i%3)continue;
  const u=age/p.duration,isRock=p.type===0,cinder=p.type===1,smoke=p.type===2;
  const lap=age/(.32+p.lift*.091);
  const rise=isRock?(lap<=1?4*p.lift*lap*(1-lap):lap<1.48?p.lift*.16*Math.sin((lap-1)/.48*Math.PI):0):cinder?(spectral?Math.pow(u,.68)*p.lift:p.lift*Math.sin(Math.PI*Math.min(1,u*.96))):
   p.lift*(1-(1-u)**2);
  const drift=p.reach*(1-(1-u)**(isRock?2.35:1.30));
  const pos=pack.screen[p.k];
  const x=pos.x+drift*p.dx*r,y=pos.y+(drift*p.dy-rise*(reduced?.44:1))*r;
  if(x<-r||x>W+r||y<H*.19||y>H+r*.66)continue;
  const scale=r*p.size*(isRock?1:cinder?1-u*.45:1+u*1.67)*gain;
  const fade=isRock?Math.min(1,age*28)*(1-Math.max(0,(u-.57)/.43)):
   cinder?Math.min(1,age*36)*Math.pow(1-u,.93):
   Math.min(1,age*13)*Math.pow(1-u,1.38)*(smoke?.59:.53);
  if(fade<.02)continue;
  ctx.globalAlpha=fade*(reduced?.64:1);
  if(isRock){
   ctx.globalAlpha*=.38;ctx.fillStyle="#0b1018";
   ctx.beginPath();ctx.ellipse(x,pos.y+drift*p.dy*r,scale*.43,scale*.13,0,0,2*Math.PI);ctx.fill();
   ctx.globalAlpha=fade*(reduced?.64:1);
  }
  const rotation=isRock?p.angle+p.spin*Math.min(age,.51):cinder?p.dx*(spectral?.77:1.17):0;
  bossFxTileDraw(ctx,atlas,row,p.tile,x,y,scale*(cinder?.52:1),scale*(cinder?(spectral?2.26:1.81):1),rotation);
 }
 ctx.restore();
}
function paintBossWarningBits(ctx,pulse,point,W,H,t,reduced,compact){
 if(!pulse||reduced||!bossFxAtlas)return;
 const p=bossClamp((t-pulse.start)/(pulse.end-pulse.start));
 if(p<.38)return;
 const r=Math.max(7,Math.min(W*.048,H*.076));
 const skin=pulse.shape==="recover"?"restore":pulse.skin,row=bossFxRows.indexOf(skin);
 const locations=pulse.fxSites??(pulse.fxSites=pulse.shape==="summon"?pulse.spots.map(spot=>[spot.x,spot.y]):
  pulse.shape==="recover"?[[pulse.target.x,pulse.target.y]]:bossStrikeSites(pulse));
 const count=compact?3:5;
 ctx.save();
 for(let i=0;i<locations.length;i++){
  const pos=point(...locations[i]);
  for(let j=0;j<count;j++){
   const phase=(p*2.8+i*.27+j/count)%1,theta=(i*.61+j*2.4)*Math.PI;
   const radius=r*(1.20-phase*.92),gain=.40+(j%3)*.12;
   ctx.globalAlpha=Math.sin(phase*Math.PI)*.58*p;
   bossFxTileDraw(ctx,bossFxAtlas,row,j%2?3:4,pos.x+Math.cos(theta)*radius,pos.y+Math.sin(theta)*radius*.30,
    r*gain*.56,r*gain,theta-Math.PI/2);
  }
 }
 ctx.restore();
}
function paintBossFloor(ctx,area,point,W,H,t,reduced,warning=false){
 if(!area||!warning&&area.end<=t)return;
 const q=bossClamp((t-area.start)/Math.max(.001,area.end-area.start));
 const c=bossSkins[area.shape==="recover"?"restore":area.skin],spectral=c[4];
 const focus=point(area.target.x,area.target.y),r=Math.max(7,Math.min(W*.044,H*.068));
 if(area.shape==="summon"||area.shape==="recover"){
  if(!warning)return;
  for(const p of area.shape==="summon"?area.spots:[area.target]){
   const pos=point(p.x,p.y);
   bossSigil(ctx,pos,r*(area.shape==="recover"?1.32:1),c,q,1);
   if(!reduced){
    ctx.save();ctx.globalAlpha=.23*q;
    ctx.strokeStyle=c[1];ctx.beginPath();ctx.ellipse(pos.x,pos.y,r*(1+q*.38),r*(.36+q*.12),0,0,2*Math.PI);ctx.stroke();
    ctx.restore();
   }
  }
  return;
 }
 const contours=area.contours??(area.contours=bossAreaLoops(area));
 const marks=area.sites??(area.sites=bossStrikeSites(area));
 const sigils=area.shape==="burst"?[[area.target.x,area.target.y]]:marks;
 const boost=warning?(.4+.6*q):Math.pow(1-q,1.25);
 const age=t-area.start;
 ctx.save();
 bossPath(ctx,point,[[[-.5,-.5],[2.5,-.5],[2.5,9.5],[-.5,9.5]]]);ctx.clip();
 bossPath(ctx,point,contours);
 const tint=ctx.createLinearGradient(focus.x-W*.27,focus.y+H*.16,focus.x+W*.27,focus.y-H*.18);
 tint.addColorStop(0,"#13131a");tint.addColorStop(.48,c[0]);tint.addColorStop(1,"#171620");
 ctx.fillStyle=tint;ctx.globalAlpha=warning?.29+q*.23:.30*boost;ctx.fill();
 ctx.save();ctx.clip();
 // Lit bevel inside the exact damage mask, so the rim stays crisp even over dark floor art.
 ctx.lineJoin="bevel";ctx.lineWidth=Math.max(3,r*.28);ctx.strokeStyle="#17131b";
 ctx.globalAlpha=warning?.88:.67*boost;ctx.stroke();
 ctx.lineWidth=Math.max(2,r*.129);ctx.strokeStyle=c[1];ctx.globalAlpha=warning?.66+.25*q:.83*boost;ctx.stroke();
 if(!warning&&age<.72){
  const wave=(delay,weight)=>{
   const p=bossClamp((age-delay)/.55);
   if(age<delay||p>=1)return;
   const n=reduced?.66:.11+.89*(1-(1-p)**2.4);
   const project=(x,y)=>point(area.target.x+(x-area.target.x)*n,area.target.y+(y-area.target.y)*n);
   bossPath(ctx,project,contours);
   const gain=(1-p)**1.38*weight;
   ctx.lineWidth=Math.max(3,r*.48);ctx.strokeStyle=c[3];ctx.globalAlpha=gain*.30;ctx.stroke();
   ctx.lineWidth=Math.max(1.3,r*.16);ctx.strokeStyle=c[1];ctx.globalAlpha=gain*.78;ctx.stroke();
   ctx.lineWidth=Math.max(.85,r*.068);ctx.strokeStyle=c[2];ctx.globalAlpha=gain*.86;ctx.stroke();
  };
  wave(0,1);
  if(!reduced)wave(.13,.59);
  if(age<.31&&bossFxAtlas){
   const bright=1-age/.31,row=bossFxRows.indexOf(area.skin);
   ctx.globalAlpha=bright*.53;
   for(const [x,y] of marks){
    const p=point(x,y);
    bossFxTileDraw(ctx,bossFxAtlas,row,7,p.x,p.y,r*(2.95-bright*.55),r*(2.02-bright*.39));
   }
  }
 }
 if(!warning&&!spectral){
  // Branching split stone, with a broad dark bed and a narrow vein of hot metal.
  bossFissure(ctx,area,point,H,q,c);
  ctx.lineCap="square";ctx.globalAlpha=.9*boost;
  for(let i=0;i<marks.length;i++){
   const [x,y]=marks[i],a=point(x,y),dx=(i%2?1:-1)*r,dy=r*.34;
   for(const [width,color] of [[r*.37,"#201719"],[r*.09,c[3]],[r*.052,c[2]]]){
    ctx.strokeStyle=color;ctx.lineWidth=Math.max(.65,width);
    ctx.beginPath();ctx.moveTo(a.x-dx*1.7,a.y-dy*.8);ctx.lineTo(a.x-dx*.44,a.y+dy*.54);ctx.lineTo(a.x,a.y);ctx.lineTo(a.x+dx*.54,a.y+dy*.55);ctx.lineTo(a.x+dx*1.55,a.y-dy*.82);ctx.stroke();
    ctx.beginPath();ctx.moveTo(a.x-dx*.44,a.y+dy*.54);ctx.lineTo(a.x-dx*.38,a.y+dy*1.52);ctx.lineTo(a.x-dx*.95,a.y+dy*2.1);ctx.stroke();
   }
  }
 }
 ctx.restore();
 if(warning){
  ctx.lineWidth=Math.max(1,r*.063);ctx.strokeStyle=c[2];ctx.globalAlpha=.50+.36*q;
  bossPath(ctx,point,contours);ctx.stroke();
  ctx.globalAlpha=1;
  for(const [x,y] of sigils)bossSigil(ctx,point(x,y),r*.64,c,boost,spectral);
  if(!reduced){
   ctx.globalAlpha=.24+.23*q;ctx.strokeStyle=c[1];ctx.lineWidth=1;
   const marks=area.shape==="cross"?[focus]:sigils.map(([x,y])=>point(x,y));
   for(const p of marks){
    const expansion=1.48-.38*q;
    ctx.beginPath();ctx.ellipse(p.x,p.y,r*expansion,r*expansion*.34,0,0,2*Math.PI);ctx.stroke();
   }
  }
 }else if(spectral){
  ctx.globalAlpha=.54*boost;
  for(const [x,y] of sigils)bossSigil(ctx,point(x,y),r*.76,c,.32,true);
 }
 ctx.restore();
}
function paintBossAir(ctx,warning,burst,point,W,H,t,reduced,compact){
 const f=warning??burst,charging=!!warning;
 if(!f||!charging&&f.end<=t)return;
 const age=t-f.start,lifetime=f.end-f.start,q=bossClamp(age/lifetime);
 const c=bossSkins[f.shape==="recover"?"restore":f.skin],spectral=c[4];
 const r=Math.max(8,Math.min(W*.055,H*.09));
 const focus=point(f.target.x,f.target.y),origin=point(f.origin.x,f.origin.y);
 ctx.save();ctx.lineCap="round";ctx.lineJoin="round";
 if(charging){
  const lift=r*(.32+.42*q);
  const crest={x:origin.x,y:origin.y-r*1.73};
  ctx.globalAlpha=.70+.20*q;ctx.strokeStyle=c[1];ctx.lineWidth=Math.max(1,r*.06);
  ctx.beginPath();ctx.moveTo(crest.x-lift,crest.y-lift*.60);ctx.lineTo(crest.x-lift*.76,crest.y-lift*.91);ctx.lineTo(crest.x-lift*.31,crest.y-lift*.91);
  ctx.moveTo(crest.x+lift,crest.y-lift*.60);ctx.lineTo(crest.x+lift*.76,crest.y-lift*.91);ctx.lineTo(crest.x+lift*.31,crest.y-lift*.91);ctx.stroke();
  if(spectral&&!reduced){
   ctx.globalAlpha=.22+.26*q;ctx.strokeStyle=c[3];
   for(const p of (f.spots??[f.target]).slice(0,2)){
    const b=point(p.x,p.y);
    if(Math.hypot(b.x-crest.x,b.y-crest.y)<r*.38)continue;
    ctx.beginPath();ctx.moveTo(crest.x,crest.y);ctx.quadraticCurveTo((b.x+crest.x)/2,Math.min(b.y,crest.y)-r*(.60+q),b.x,b.y-r*.12);ctx.stroke();
   }
  }
  ctx.restore();return;
 }
 if(f.result==="closed"){ctx.restore();return}
 const sites=f.result==="summon"?f.spots.map(p=>[p.x,p.y]):
  f.shape==="recover"?[[f.target.x,f.target.y]]:bossStrikeSites(f);
 // A few strong shapes sell the release: tapering stone tongues for the furnace, thin suspended
 // curtains for bone seals. The same position fades into a sparse afterimage rather than confetti.
 const band=f.result==="summon"?.58:f.result==="heal"?.69:f.result==="break"?.43:1;
 const initial=bossClamp(1-age/(reduced?.29:.43));
 const spire=Math.sin(Math.PI*.54*Math.min(1,age/.105))*(1-q*.76)*band;
 for(let i=0;i<sites.length;i++){
  const p=point(...sites[i]);
  if(p.x<-r||p.x>W+r||p.y<H*.39||p.y>H)continue;
  const rand=f.id*37+i*19;
  const delay=reduced?0:i%3*.024;
  const local=Math.max(0,age-delay),lift=bossClamp(local/.096);
  const peak=1-Math.pow(1-lift,2),settle=Math.pow(1-bossClamp(local/.66),.94);
  if(spectral){
   const rise=r*(i%3===1?2.96:2.42)*spire*(reduced?.52:1);
   bossVeil(ctx,p,r,rise,rand,c,initial*(f.result==="break"?.56:.94));
   if(f.result!=="break"&&f.result!=="impact"){
    ctx.globalAlpha=.80*(1-q);bossSigil(ctx,p,r*.64,c,1-q,true);
   }
  }else{
   const size=peak*settle*(reduced?.64:1);
   const alpha=(1-bossClamp(local/.68))*(reduced?.72:.99);
   const direction=i%2===0?1:-1;
   bossShard(ctx,{x:p.x-direction*r*.33,y:p.y+r*.06},r,size*.90,rand,c,alpha);
   bossShard(ctx,{x:p.x+direction*r*.25,y:p.y-r*.05},r*.81,size*.72,rand+4,c,alpha*.85);
   if(!compact&&!reduced)bossShard(ctx,{x:p.x+direction*r*.55,y:p.y+r*.18},r*.63,size*.54,rand+9,c,alpha*.80);
  }
 }
 if(f.result==="break"){
  ctx.globalAlpha=.75*(1-q);ctx.strokeStyle="#b4eed5";
  ctx.beginPath();ctx.moveTo(focus.x-r*.82,focus.y-r*.85);ctx.lineTo(focus.x-r*.30,focus.y-r*.50);
  ctx.moveTo(focus.x+r*.82,focus.y-r*.85);ctx.lineTo(focus.x+r*.30,focus.y-r*.50);ctx.stroke();
 }
 ctx.restore();
}
function paintBossReadout(ctx,boss,w,width,height){
 const layers=w.bossHealthLayers??(w.bossHealthLayers=s.wave>=25?5:3);
 const health=Math.max(0,boss.hp/boss.max)*layers;
 const remaining=Math.ceil(health);
 const colors=["#aa4545","#cf6739","#ce9241","#a65fa8","#816cd1"];
 const barWidth=width*.58,left=(width-barWidth)/2,top=height*.105;
 const recoveredAt=boss.recoveredAt??(w.bossFlash?.result==="heal"?w.bossFlash.start:-Infinity);
 ctx.save();ctx.textAlign="center";ctx.font="bold 14px sans-serif";
 ctx.fillStyle="#f4dec2";
 ctx.fillText(boss.name+(w.t-recoveredAt<1.4?" · 回血 +14%":""),width/2,top-7);
 ctx.fillStyle=colors[remaining-2]??"#17141c";ctx.fillRect(left,top,barWidth,13);
 if(remaining){
  ctx.fillStyle=colors[remaining-1];ctx.fillRect(left,top,barWidth*(health-remaining+1),13);
 }
 ctx.strokeStyle="#d6aa77";ctx.strokeRect(left,top,barWidth,13);
 ctx.font="bold 10px sans-serif";ctx.fillStyle="#fff1de";
 ctx.fillText(remaining+" / "+layers+" · "+Math.ceil(Math.max(0,boss.hp))+" / "+Math.ceil(boss.max),width/2,top+10);
 ctx.restore();
}
function paintBossCallout(ctx,boss,w,width,height,t){
 const pulse=w.bossWarning,notice=w.bossNotice?.end>t?w.bossNotice:null;
 if(!pulse&&!notice)return;
 const c=bossSkins[pulse?.shape==="recover"||notice?.tone==="break"||notice?.tone==="heal"?"restore":boss.encounter.skin];
 const delay=pulse?Math.max(0,pulse.end-t).toFixed(1):null;
 const text=pulse?(pulse.name+(pulse.shape==="recover"?" · 打断 "+Math.floor(bossClamp(bossInterruptProgress(boss,pulse))*100)+"%":
  pulse.shape==="ring"?" · 内圈安全 "+delay+" 秒":" · "+delay+" 秒")):notice.text;
 const size=Math.max(11,Math.min(14,width*.034)),x=width*.05,y=Math.max(height*.205,height*.105+23);
 ctx.save();ctx.textAlign="left";ctx.textBaseline="middle";ctx.font="bold "+size+"px sans-serif";
 const len=Math.min(width*.84,ctx.measureText(text).width+17),h=size+7;
 bossPlate(ctx,x,y,len,h,3);ctx.fillStyle="#121820d4";ctx.fill();
 ctx.fillStyle=c[1];ctx.fillRect(x,y+4,2,h-8);
 ctx.fillStyle=c[2];ctx.fillText(text,x+7,y+h/2,len-12);
 ctx.restore();
}
// The WeChat board backing store follows the final screen density. Stay sharp
// on common 2x/3x phones while keeping the battle buffer under ~9 MiB.
function arenaRenderDensity(cw,ch,nativeDensity,boardDensity,mobile){
 const area=Math.max(1,cw*ch);
 if(boardDensity>0)return Math.min(boardDensity,3,Math.sqrt(2250000/area));
 if(mobile)return Math.max(1,Math.min(2,nativeDensity,Math.sqrt(640000/area)));
 return Math.max(1,Math.min(2.5,Math.max(2,nativeDensity),Math.sqrt(1500000/area)));
}
// The native landscape canvas is not the compact Patch-mobile layout.
function compactArenaBossFx(mobile,width,nativeCanvas){
 return nativeCanvas?false:mobile||width<500;
}
function createArena(canvas,w){
 const reduceBossMotion=globalThis.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches??false;
 if(w.enemies.some(u=>u.boss))prepareBossVfx();
 if(!w.prep){
  atlasImage("combat-phases");
  atlasImage("enemy-combat-phases");
 }
 for(const {h} of w.allies){
  if(!h)continue;
  warmMotion(h);
  if(h.god==null)continue;
  const id=h.god;
  atlasImage("divine-fx");
  if(mythSequences[id])atlasImage(mythSequences[id].art);

  if(id===1||id===2||id===6)atlasImage(({1:"moonfall",2:"meteor",6:"phoenix-flight"})[id]);
 }
 const ctx=canvas.getContext("2d"),units=[],known=new Set(),actorByUnit=new Map(),effectList=[];
 const clips=w.prep?new Map():preparedClips;
 if(!w.prep)preparedClips=new Map();
 let preload=0,queued=false;
 function prepareClips(){
  if(queued||typeof window==="undefined"||!window.requestAnimationFrame)return;
  queued=true;
  if(w.prep){
   const previous=preparedClips;
   preparedClips=clips;
   // Transfer matching requests immediately, even if the player starts now.
   for(const {u} of units)for(const prefix of ["","attack-"]){
    const key="stride/"+prefix+animationKey(u);
    if(previous.has(key)){const entry=previous.get(key);entry.cache=clips;clips.set(key,entry)}
   }
   previous.clear();
  }
  const lineup=[...new Map(units.filter(a=>!a.u.h&&!denEnemy(a.u)).map(a=>[animationKey(a.u),a])).values()];
  let index=0;
  function next(){
   if(w.prep&&preparedClips!==clips)return;
   if(index<lineup.length*2){
    const actor=lineup[index%lineup.length],prefix=index<lineup.length?"":"attack-";
    if(!prefix&&w.prep){
     for(const img of [actor.motion,actor.motion.lining])img?.decode?.().catch(()=>{});
    }
    animationImage(actor.u,clips,prefix);index++;
   }
   if(index<lineup.length*2)preload=window.requestAnimationFrame(next);
  }
  next();
 }
 function releaseClips(){
  if(preload)window.cancelAnimationFrame(preload);
  if(w.prep)return;
  for(const entry of clips.values())entry.motion?.close?.();
  clips.clear();
 }
 function addActor(u){
  if(known.has(u))return;
  known.add(u);

  const a={attackScales:undefined,footAnchors:undefined,attackScaleCurve:undefined,u,swings:u.swings,hp:u.hp,attack:-2,impact:-2,box:null,walk:null,motion:motionImage(u),stride:{u,walking:true},swing:{u,attacking:true}};
  units.push(a);actorByUnit.set(u,a);
  const atlasPath=a.motion.assetSource??a.motion.src.match(/(?:^|\/)assets\/(.+)$/)?.[1];
  a.attackScales=attackScales[atlasPath];
  a.footAnchors=footAnchors[atlasPath];
  if(a.u.range>1&&a.attackScales)a.attackScaleCurve=[1,...a.attackScales,1];

 }
 let width=0,height=0,density=1,carried=null,previewSlot=null;
 // Cache geometry so combat HUD updates do not force layout on every draw.
 let clientW=0,clientH=0,displayedScale=1,geometryDirty=true,geometryObserver=null;
 const domCanvas=typeof Element!=="undefined"&&canvas instanceof Element;
 const listeners=domCanvas?new AbortController():null;
 function refreshGeometry(){
  clientW=canvas.clientWidth;clientH=canvas.clientHeight;
  if(!clientW||!clientH)return false;
  displayedScale=(globalThis.tavernRect?.(canvas)??canvas.getBoundingClientRect()).width/clientW;
  geometryDirty=false;
  return true;
 }
 if(domCanvas&&typeof ResizeObserver==="function"){geometryObserver=new ResizeObserver(()=>{geometryDirty=true});geometryObserver.observe(canvas)}
 if(domCanvas)window.addEventListener("resize",()=>{geometryDirty=true},{signal:listeners.signal});
 function point(x,y){return {x:width*(.085+.82*(9-y)/9+.03*(x-1)),y:height*(.52+.175*x)}}
 function unitSize(u){
  return Math.min(height*.255,width*.133)*(1+.06*u.px)*(u.boss?1.72:u.h?1:1.15);
 }
 function torsoHeight(u){
  return u.h?.54:denEnemy(u)?[.32,.41,.44,.33,.33,.45,.43,.44][u.icon]:u.boss?.50:enemyTorsoHeights[u.shooter?16:u.icon]??.30;
 }
 function variantFrame(u,attack,impact,moving){
  const elapsed=w.t-attack;
  if(u.hp<=0)return 13+Math.min(2,Math.floor((w.t-u.fellAt)/.17));
  if(u.boss&&w.bossWarning)return 8;
  if(u.boss&&w.t-(u.castAt??-Infinity)<.25)return 9;
  if(w.t-(u.guardAt??-Infinity)<.2)return 10;
  if(w.t-impact<.26)return w.t-impact<.12?11:12;
  if(w.t-(u.castAt??-Infinity)<.36)return 9;
  if(elapsed<.56)return 4+Math.max(0,Math.min(3,Math.floor(elapsed/.14)));
  return moving?walkBeat(u):16;
 }
 function drawGearFx(u,x,y,size){
  const colors={stack:"#ff9944",blade:"#ff5361",guard:"#ffd477",heal:"#59ffb6",strike:"#9bdfff"};
  for(const kind in u.gearFx){
   const fx=u.gearFx[kind],blade=kind==="blade",age=w.t-fx.at,t=age/(blade?1.5:.72);
   if(t<0||t>=1)continue;
   ctx.save();ctx.translate(x,y);ctx.globalAlpha=Math.min(1,(1-t)*3);
   ctx.lineWidth=Math.max(1.5,size*.025);ctx.strokeStyle=ctx.fillStyle=colors[kind];
   const r=size*(.22+.16*Math.min(t*3,1));
   const light=ctx.createRadialGradient(0,-size*.42,0,0,-size*.42,size*.56);
   light.addColorStop(0,colors[kind]+"66");light.addColorStop(1,colors[kind]+"00");
   ctx.fillStyle=light;ctx.fillRect(-size*.58,-size,size*1.16,size*1.16);
   ctx.fillStyle=colors[kind];ctx.shadowColor=colors[kind];ctx.shadowBlur=8;
   for(let i=0;i<12;i++){
    const phi=i*2.4+t*2,rad=r*(.4+i%4*.2),k=size*(i%3===0?.019:.009);
    ctx.fillRect(Math.cos(phi)*rad,-size*((i*.317+t*.8)%1),k,k);
   }
   ctx.beginPath();ctx.ellipse(0,-size*.04,r,r*.27,0,0,Math.PI*2);ctx.stroke();
   if(kind==="heal"){
    for(let i=0;i<5;i++){
     const z=(t+i*.21)%1,X=size*.26*Math.sin(i*4+t),Y=-size*(.08+.72*z),k=size*.043;
     ctx.fillRect(X-k,Y-k*.3,k*2,k*.6);ctx.fillRect(X-k*.3,Y-k,k*.6,k*2);
    }
   }else if(kind==="stack"){
    for(let i=0;i<3;i++){
     const Y=-size*(.16+.135*i+.42*t);
     ctx.beginPath();ctx.moveTo(-r*.5,Y);ctx.lineTo(0,Y-size*.08);
     ctx.lineTo(r*.5,Y);ctx.stroke();
    }
   }else if(kind==="guard"){
    for(let i=0;i<3;i++){
     const angle=i*2.094+t*2;
     ctx.beginPath();ctx.ellipse(0,-size*.43,r,r*1.18,0,angle,angle+1.65);ctx.stroke();
    }
   }else{
    for(const sign of [-1,1]){
     ctx.beginPath();ctx.moveTo(-r*sign,-size*.14);
     ctx.quadraticCurveTo(r*.24*sign,-size*.4,r*sign,-size*.88);
     ctx.quadraticCurveTo(r*.03*sign,-size*.49,-r*sign,-size*.14);
     ctx.fillStyle=sign===1?"#fff4d4":colors[kind];ctx.fill();
     ctx.strokeStyle="#fff4d4";ctx.lineWidth=1;ctx.stroke();
    }
   }
   if(blade||kind==="heal"){
    ctx.textAlign="center";ctx.font="bold "+Math.max(11,Math.round(size*.16))+"px sans-serif";
    const label=blade?"断命 · 免伤":"+"+Math.round(fx.value),Y=-size*(1.09+.16*t+(blade?.11:0));
    ctx.shadowBlur=0;
    ctx.fillStyle="#14121c";ctx.fillText(label,1,Y+1);ctx.fillStyle=colors[kind];ctx.fillText(label,0,Y);
   }
   ctx.restore();
  }
  const labels=u.gearLabels?.filter(v=>w.t-v.at<1.12)??[];
  if(labels.length){
   ctx.save();ctx.textAlign="center";
   const font=Math.max(11,Math.min(16,size*.12));
   ctx.font="bold "+font+"px sans-serif";
   const pos=y-size*.66;
   labels.forEach(({kind,text,at},i)=>{
    const Y=pos-(font+3)*i-8*(w.t-at),width=ctx.measureText(text).width+10;
    ctx.globalAlpha=Math.min(1,(1.12-w.t+at)*5);
    ctx.fillStyle="#0a101cdb";ctx.fillRect(x-width/2,Y-font,width,font+2);
    ctx.fillStyle=colors[kind];ctx.fillText(text,x,Y-1);
   });
   ctx.restore();
  }
 }
 function drawUnit(a){
  const u=a.u,moving=w.t<(u.walkUntil??0);
  const blend=w.prep?1:Math.min(1,w.acc/.05);
  const ranged=u.range>1;
  const newAttack=a.swings!==u.swings;
  if(newAttack){a.swings=u.swings;a.attack=u.swingAt??w.t}
  if(u.impactAt!=null)a.impact=u.impactAt;else if(u.hp<a.hp)a.impact=w.t;a.hp=u.hp;
  const p=point(u.px,u.py),side=u.h?1:-1;
  const age=w.t-a.attack,hitAge=w.t-a.impact,phase=Math.min(1,Math.max(0,age/.52));
  const thrust=ranged||!u.h&&(u.hp<=0||hitAge<.27)?0:phase<.21?-Math.sin(phase/.21*Math.PI/2)*.48:phase<.46?-.48+1.48*Math.sin((phase-.21)/.25*Math.PI/2):Math.pow((1-phase)/.54,2);
  const recoil=hitAge<.1?Math.sin(hitAge/.1*Math.PI/2):Math.max(0,1-(hitAge-.1)/.29);
  const size=u.h&&typeof rdNativeActive==="function"&&rdNativeActive(u.h)&&Number.isFinite(u.h.pos)?unitSize({h:u.h,boss:u.boss,px:u.h.pos%3}):unitSize(u);

  const now=w.t+(w.acc||0),skillAge=now-(u.poseAt??-10);
  const pose=u.h&&u.hp>0&&skillAge>=0&&skillAge<.46&&!(u.swingAt>u.poseAt)&&!(u.impactAt>u.poseAt)?skillPoses[u.poseId]:null;
  const beat=pose?Math.min(4,Math.floor(skillAge/.092)):0;
  const drive=pose&&[3,10,11].includes(u.poseId)?Math.sin(Math.PI*skillAge/.46):0;
  const castTarget=u.boss&&(w.bossWarning?.target??(w.t-(u.castAt??-Infinity)<.52?u.castTarget:null));
  const bossTarget=u.boss&&(castTarget||u.windup?.target||(age<.52?u.contactTarget:null)||u.target);
  if(a.releaseTarget){
   a.releaseUntil=now+.065;
   a.releaseAim=a.releaseTarget;
   a.releaseQuick=!!pose||u.swings%2===0;
  }
  const release=now<a.releaseUntil?a.releaseAim:null;
  const vector=release?{x:(release.px??release.x)-u.px,y:(release.py??release.y)-u.py}:bossTarget?{x:bossTarget.x-u.px,y:bossTarget.y-u.py}:moving&&!u.windup?u.walkVector:u.strikeVector;
  const aim=vector?point(u.px+vector.x,u.py+vector.y):null;
  const dx=aim?aim.x-p.x:side,dy=aim?aim.y-p.y:0;
  const length=Math.hypot(dx,dy)||1,ux=dx/length,uy=dy/length;
  const angle=Math.atan2(uy,ux);
  const rangedAttack=ranged&&(u.windup||age<.56||w.t-(u.castAt??-Infinity)<.52||w.t-(u.shotAt??-Infinity)<crossbowTiming.recovery);
  if(release||u.windup||!rangedAttack||newAttack||a.facing==null){
   a.facing=Math.abs(dx)>(release ? .001 : width*.008)?Math.sign(dx):a.facing??side;
  }
  const facing=ranged||u.boss?a.facing:Math.sign(dx)||side;
  a.direction=facing;
  const spriteSide=u.variant?1:side;
  const x=p.x+size*(.18*drive*ux+.12*thrust*ux-(ranged?.016:.05)*recoil*facing),y=p.y;
  ctx.fillStyle="#06091494";ctx.beginPath();ctx.ellipse(x,y,size*.235,size*.045,0,0,Math.PI*2);ctx.fill();
  ctx.fillStyle="#03070c90";ctx.beginPath();ctx.ellipse(x,y,size*.15,size*.023,0,0,Math.PI*2);ctx.fill();
  const hero=u.h;
  if(hero?.god!=null){
   a.chest={x,y:y-size*.55};
   a.weapon=divinePose(ctx,u,x,y,size,now,facing,!!release);
   if(u.hp<=0){a.box=null;return}
   if(u.gearFx&&!w.prep)drawGearFx(u,x,y,size);
   const top=y-size*1.04,b=size*.57;
   ctx.fillStyle="#060910";ctx.fillRect(x-b/2-1,top-1,b+2,9);
   ctx.fillStyle="#91d6ba";ctx.fillRect(x-b/2,top,b*u.hp/u.max,4);
   const g=pantheon[hero.god];
   ctx.fillStyle=g.color;
   ctx.fillRect(x-b/2,top+5,b*Math.max(0,Math.min(1,1-((u.divineAt??g.first)-now)/(u.divineAt?g.cd:g.first))),2);
   a.box=[x-size*.36,top,size*.72,size];return;
  }
  const frame=pose?pose[beat]:u.shooter?crossbowFrame(u,w.t,a.attack,a.impact,moving):actionFrame(u,w.t,a.attack,a.impact,moving);
  const walking=moving&&u.hp>0&&!u.windup&&hitAge>=.28&&frame<4;
  const variantPose=u.variant?variantFrame(u,a.attack,a.impact,moving):null;
  // Decode each clip once per encounter, with the original poses available during loading.
  if(walking&&!hero&&!denEnemy(u)&&!w.prep&&!a.stride.clip)a.stride.clip=animationImage(u,clips);
  if(a.stride.clip?.ready)a.stride.motion=a.stride.clip.motion;
  const stride=walking&&(!u.variant||variantPose<4)&&a.stride.motion?.width>0;
  if(walking&&!hero&&!denEnemy(u)&&!u.variant&&!stride&&!a.walk&&(a.stride.clip?.failed||typeof resourcePaths!=="undefined"))a.walk=unitWalkImage(u);
  const walkSheet=!hero&&walking&&(stride||a.walk?.naturalWidth>0);
  // Keep the original pose index for sockets, ground anchors and hit timing.
  const action=u.variant?variantPose:frame;
  const attacking=u.shooter?action>=7&&action<=10:action>=4&&action<=7;
  if(attacking&&!hero&&!denEnemy(u)&&!w.prep&&!a.swing.clip)a.swing.clip=animationImage(u,clips,"attack-");
  if(a.swing.clip?.ready)a.swing.motion=a.swing.clip.motion;
  const swing=!stride&&attacking&&u.hp>0&&a.swing.motion?.width>0;
  let progress=(now-a.attack)/.56;
  if(pose&&attacking){
   const part=skillAge/.092-beat;
   const repeated=Number(pose[beat-1]===frame);
   progress=(frame-4+(part+repeated)/(1+repeated+Number(pose[beat+1]===frame)))/4;
  }
  if(u.shooter){
   const shot=now-(u.shotAt??-Infinity);
   progress=u.windup?.release!=null?(1-(u.windup.release-now)/crossbowTiming.windup)*.5:
    shot<crossbowTiming.releasePose?.5+.25*shot/crossbowTiming.releasePose:
    .75+.25*(shot-crossbowTiming.releasePose)/(crossbowTiming.recovery-crossbowTiming.releasePose);
  }
  const im=swing?a.swing.motion:stride?a.stride.motion:walkSheet?a.walk:a.motion;
  const walkTime=(u.walkTime||0)-(u.x!==u.prevX||u.y!==u.prevY?(1-blend)*.05:0);
  const walkRate=hero||u.boss?4:8;
  const walkFrame=Math.floor(Math.max(0,walkTime)*walkRate)%8;
  // Hero sheets keep eight walk frames before the standard sixteen action frames.
  const i=stride?Math.floor(Math.max(0,walkTime)*21)%32:u.variant?variantPose:walking&&(hero||walkSheet)?walkFrame:hero?8+frame:frame;
  const cell=swing?Math.max(0,Math.min(31,Math.floor(progress*32))):i;
  if(im.width){const sw=im.width/4,sh=im.height/(stride||swing?8:u.variant?5:hero?6:walkSheet?2:4);
   let scale=!walkSheet&&frame>=4&&frame<=7?(a.attackScales?.[frame-4]??1):1;
   if(!walkSheet&&a.attackScaleCurve){
    // Keep ranged sprite scale continuous through the windup and release.
    const progress=Math.max(0,w.t+(w.acc||0)-Math.max(a.attack,u.castAt??-Infinity));
    const beat=progress/.14;
    const left=Math.min(4,Math.floor(beat));
    const current=a.attackScaleCurve;
    scale=current[left]+(current[left+1]-current[left])*Math.min(1,beat-left);
   }
   const pixels=Math.max(1,Math.round(size*scale*density));
   const sourceX=cell%4*sw,sourceY=Math.floor(cell/4)*sh;
   ctx.save();
   const extent=pixels/density;
   const ground=denEnemy(u)?.94:u.variant?.94:hero?heroGround:!walkSheet&&u.hp>0&&a.footAnchors?a.footAnchors[2*i+1]/256:
    !u.boss?241/256:walkSheet?.94:groundLines[16+u.icon][i];
   const meleeTarget=u.range===1&&(u.windup?.target||(age<.52?u.contactTarget:null));
   const heightGap=meleeTarget?Math.max(0,torsoHeight(u)-torsoHeight(meleeTarget)):0;
   const tilt=facing*(.08*thrust-.07*recoil+(.32*uy+heightGap)*Math.max(0,thrust));
   const torso=torsoHeight(u)*size;
   const footX=!hero&&!walkSheet&&u.hp>0&&a.footAnchors?(a.footAnchors[2*i]/256-.5)*extent*facing*side:0;
   const drawX=x+footX*(1-Math.cos(tilt)),drawY=y-footX*Math.sin(tilt);
   a.chest={x:drawX+torso*Math.sin(tilt),y:drawY-torso*Math.cos(tilt)};
   const tip=u.variant?[69,49]:u.shooter&&!walkSheet?crossbowMuzzles[i]:null;
   if(!tip)a.weapon=null;
   if(tip){
    const localX=(tip[0]/96-.5)*extent*facing*spriteSide,localY=(tip[1]/96-ground)*extent;
    a.weapon={x:drawX+localX*Math.cos(tilt)-localY*Math.sin(tilt),y:drawY+localX*Math.sin(tilt)+localY*Math.cos(tilt)};
   }

   if(!u.h&&u.hp<=0)ctx.globalAlpha=Math.min(1,Math.max(0,(enemyFallDuration-(w.t-u.fellAt))/.26));
   let left,top;
   if(Math.abs(tilt)>.001||facing!==spriteSide){
    ctx.translate(drawX,drawY);ctx.rotate(tilt);ctx.scale(facing*spriteSide,1);
    left=-extent/2;top=-extent*ground;
   }else{
    left=Math.round(x*density-pixels/2)/density;
    top=Math.round(y*density-pixels*ground)/density;
   }
   if(hero){
    const wind=u.shooter?crossbowTiming.windup:.25;
    const elapsed=release?wind:pose?skillAge:now-(now-a.attack<wind+.53?a.attack:Math.max(a.attack,u.castAt??-Infinity));
    if(u.hp<=0)ctx.globalAlpha=.4;
    const quick=release?a.releaseQuick:!!pose||u.swings%2===0;
    const transformed=Math.abs(tilt)>.001||facing!==spriteSide;
    const ax=transformed?0:x,ay=transformed?0:y;
    a.weapon=releaseTip(hero,transformed?drawX:ax,transformed?drawY:ay,size,facing,transformed?tilt:0,quick);
    battleMotion(ctx,hero,ax,ay,size,walking?walkTime:now,walking,elapsed,wind,quick,paintedShotAge(u,now),u);
    if(typeof rdPose!=="undefined"&&rdPose?.kind==="attack"){
     a.weapon=rdPoseSocket(rdPose,transformed?drawX:ax,transformed?drawY:ay,facing,transformed?tilt:0)||a.weapon;
     if(rdPose.meleePulse)rdDrawMeleePulse(ctx,hero,rdPose,ax,ay,density,Math.max(0,elapsed-wind));
    }
   }
   else if(denEnemy(u)){
    const [sheet,index]=denPose(walking,walking?walkTime:now,now-a.attack,hitAge,u.hp<=0);
    paintCel(ctx,sheet,u.icon,index,left+extent/2,top+extent*ground,size);
   }
   else {
    if(u.hp>0)drawLining(ctx,im,cell,left,top,extent);
    ctx.drawImage(im,sourceX,sourceY,sw,sh,left,top,extent,extent);
   }
   ctx.restore()}

  // The painted hero windups include class-specific charge effects.
  if(!hero&&u.hp>0 && u.windup && a.weapon){
   const duration=u.shooter?crossbowTiming.windup:.25;
   const progress=Math.max(0,Math.min(1,1-(u.windup.release-w.t)/duration));
   paintCombatPhase(ctx,u.h?effectRow(u):enemyEffectRow(u),0,a.weapon.x,a.weapon.y,size*(.19+.15*progress),angle,progress*.85,!u.h);
  }
  if(u.hp<=0){a.box=null;return}
  if(w.t-(u.resistAt??-Infinity)<.65||u.stunned>w.t||u.rooted>w.t||u.slow>w.t){
   const resisted=w.t-(u.resistAt??-Infinity)<.65;
   ctx.fillStyle=resisted?"#ffe2a5":"#dfb7ff";ctx.font="bold 12px sans-serif";ctx.textAlign="center";
   ctx.fillText(resisted?"霸体":u.stunned>w.t?"眩晕":u.rooted>w.t?"定身":"减速",x,y-size*1.02);ctx.textAlign="start";
  }
  const bar=Math.max(20,size*.32),top=y-size*.97,left=x-bar/2;
  const ward=u.wardUntil>w.t?(u.tempWard??0):0;
  const shield=Math.max(0,(u.barrier??0)+ward);
  const capacity=Math.max(u.max,u.hp+shield);
  const healthWidth=bar*u.hp/capacity;
  ctx.fillStyle="#11191ed9";
  ctx.fillRect(left-1,top-1,bar+2,5);
  ctx.fillStyle=u.h?"#a4cfbe":"#dfa08c";
  ctx.fillRect(left,top,healthWidth,3);
  if(shield>0){
   ctx.fillStyle="#ffffff";
   ctx.fillRect(left+healthWidth,top,bar*shield/capacity,3);
  }
  if(u.gearFx&&!w.prep)drawGearFx(u,x,y,size);
  if(w.focus===u&&!w.prep){ctx.strokeStyle="#f6d89a";ctx.beginPath();ctx.ellipse(p.x,p.y,size*.21,size*.042,0,0,Math.PI*2);ctx.stroke()}
  if(u.flag||u.lamp){ctx.fillStyle=u.flag?"#ffad76":"#a9efd7";ctx.font="bold 12px sans-serif";ctx.fillText(u.flag?"旗":"灯",x+bar/2+3,top+5)}
  a.box=[x-size*.36,top,size*.72,size]
 }
 let pausedDraw=-Infinity,pausedTime=-1,pausedFocus=null;
 function paint(_dt?:number){
  if(w.paused&&!geometryDirty){
   const stamp=performance.now();
   if(pausedTime===w.t&&pausedFocus===w.focus&&stamp-pausedDraw<150)return;
   pausedDraw=stamp;pausedTime=w.t;pausedFocus=w.focus;
  }
  const mobile=globalThis.abyssMobileBuild||typeof resourcePaths!=="undefined";
  if((geometryDirty||!domCanvas&&(clientW!==canvas.clientWidth||clientH!==canvas.clientHeight))&&!refreshGeometry())return;
  const cw=clientW,ch=clientH;
  const nativeDensity=(devicePixelRatio||1)*displayedScale;
  // The native board already scales logical coordinates to screen pixels.
  // Match the backing store to that transform to avoid a second resampling.
  const boardDensity=canvas.boardDensity;
  const r=arenaRenderDensity(cw,ch,nativeDensity,boardDensity,mobile);
  if(cw!==width||ch!==height||density!==r){width=cw;height=ch;density=r;canvas.width=Math.round(width*r);canvas.height=Math.round(height*r);ctx.setTransform(r,0,0,r,0,0);ctx.imageSmoothingQuality=boardDensity?"high":"medium"}
  ctx.save();ctx.resetTransform();ctx.clearRect(0,0,canvas.width,canvas.height);ctx.restore();if(w.prep){for(let i=0;i<15;i++){const p=point(i%3,5+Math.floor(i/3));ctx.strokeStyle=i===previewSlot?"#ffe19b":"#ddd3a8";ctx.beginPath();ctx.ellipse(p.x,p.y,width*.038,height*.018,0,0,Math.PI*2);if(i===previewSlot){ctx.fillStyle="#eac77488";ctx.fill()}ctx.stroke()}}
  const boss=!w.prep&&w.enemies.find(u=>u.boss),now=w.t+Math.min(.05,w.acc||0),compactBossFx=compactArenaBossFx(mobile,width,canvas.fullBossFx===true);
  if(boss){
   paintBossFloor(ctx,w.areaImpact,point,width,height,now,reduceBossMotion);
   paintBossFloor(ctx,w.bossWarning,point,width,height,now,reduceBossMotion,true);
   paintBossFx(ctx,w.bossFlash,point,width,height,now,reduceBossMotion,compactBossFx,false);
   paintBossWarningBits(ctx,w.bossWarning,point,width,height,now,reduceBossMotion,compactBossFx);
  }
  w.allies.concat(w.enemies).forEach(addActor);
  prepareClips();

  const blend=w.prep?1:Math.min(1,w.acc/.05);
  for(const {u} of units){
   u.px=(u.prevX??u.x)*(1-blend)+u.x*blend;
   u.py=(u.prevY??u.y)*(1-blend)+u.y*blend;
  }
  if(boss)paintBossReadout(ctx,boss,w,width,height);
  // Resolve facing before drawing either sprite or projectile, including retargets.
  for(const actor of units)actor.releaseTarget=null;
  for(const list of [w.shots||[],w.effects]){
   for(const e of list){
    if(e.kind||e.muzzle||e.origin||e.end<=w.t||e.source?.divineCast||!e.target||e.target===e.source||e.originUnit&&e.originUnit!==e.source)continue;
    const actor=actorByUnit.get(e.source);
    if(actor&&!actor.releaseTarget)actor.releaseTarget=e.target;
   }
  }
  units.sort((a,b)=>a.u.px-b.u.px);for(let a of units){if((carried!=null&&a.u.h?.uid===carried)||w.waitingRecruits?.has(a.u.h?.uid)){a.box=null;continue}if(a.u.hp<=0)a.u.fellAt??=w.t;if(a.u.hp>0||w.t-a.u.fellAt<(a.u.h?.55:enemyFallDuration))drawUnit(a)}
  w.effects=w.effects.filter(e=>e.end>w.t);
  effectList.length=0;for(const e of w.effects)effectList.push(e);if(w.shots)for(const e of w.shots)effectList.push(e);
  for(const e of effectList){
   const source=actorByUnit.get(e.originUnit||e.source);
   const target=actorByUnit.get(e.target);
   const attacker=e.source?.h;
   if(attacker&&e.kind!=="frost"&&!(attacker.god!=null&&e.source.divineCast)){
    const now=w.t+(w.acc||0),b=combatEffectAnchor(target,e.target,point,unitSize,torsoHeight,e.target?null:point(e.tx??e.x,e.ty??e.y));
    const d=height*(attacker.god!=null?.22:.145+.009*mastery(attacker));
    if(e.kind){
     attackArt(ctx,attacker,b.x,b.y,d,0,(now-e.start)/(e.end-e.start),true);
    }else{
     if(e.target===e.source)continue;
     const a=shotOrigin(e,source,b,point(e.x,e.y),width,height);
     const start=e.firstDraw??=now,p=(now-start)/Math.max(.001,e.end-start);
     if(e.launched!=null||attacker.c!==0)
      paintFlight(ctx,attacker,a,b,d*.82,p);
    }
    continue;
   }
   const god=e.source?.h?.god;
   if(god!=null){
    if(e.source.divineCast?.foes)continue;
    const b=combatEffectAnchor(target,e.target,point,unitSize,torsoHeight),now=w.t+(w.acc||0);
    if(e.kind){
     if(now>=e.start)divineSprite(ctx,god<4?12+god:god,b.x,b.y,height*.19,height*.19,0,(e.end-now)/(e.end-e.start));
    }else if(e.launched!=null){
     divineProjectile(ctx,god,shotOrigin(e,source,b,point(e.x,e.y),width,height),b,(now-e.launched)/(e.end-e.launched),height);
    }else if(god===7){
     divineSprite(ctx,7,b.x,b.y,height*.22,height*.22,0,(e.end-now)/.28);
    }
    continue;
   }
   const motif=spellMotifs[e.skill] || (e.source?.shooter?["feather","#ff8476"]:null) || (e.source?.h && rangedMotifs[idOf(e.source.h)-4]);
   if(e.kind){
    if(e.kind==="frost"&&atlasImage("combat-phases").naturalWidth){
     const pos=point(e.x,e.y),r=width*.17;
     ctx.save();ctx.globalAlpha=.43*Math.min(1,(e.end-w.t)*3);
     ctx.drawImage(spellEmblem(5),pos.x-r,pos.y-r*.42,2*r,r*.84);ctx.restore();
    }else if(e.target)drawContact(ctx,e,combatEffectAnchor(target,e.target,point,unitSize,torsoHeight),w.t+(w.acc||0));
    continue;
   }
   if(!e.origin){
    const launch=(e.originUnit && e.originUnit!==e.source ? source?.chest : source?.weapon)||source?.chest||point(e.x,e.y);
    e.origin={x:launch.x/width,y:launch.y/height};
   }
   const a={x:e.origin.x*width,y:e.origin.y*height};
   const b=combatEffectAnchor(target,e.target,point,unitSize,torsoHeight,e.target?null:point(e.tx??e.x,e.ty??e.y));
   const renderTime=w.t+(w.acc||0);
   // At contact range a long weapon may already overlap the target.
   // Keep the effect at contact instead of sending it backwards into the caster.
   const caster=source?.chest;
   if(e.launched!=null&&caster){
    const forward=(b.x-caster.x)*(b.x-a.x)+(b.y-caster.y)*(b.y-a.y);
    if(forward<=0){a.x=b.x;a.y=b.y}
   }

   if(e.firstDraw==null)e.firstDraw=renderTime;
   const t=Math.max(0,Math.min(1,(renderTime-e.firstDraw)/Math.max(.001,e.end-e.firstDraw)));
  let x=a.x+(b.x-a.x)*t,y=a.y+(b.y-a.y)*t;ctx.strokeStyle=e.color;ctx.fillStyle=e.color;ctx.lineWidth=2;
  if(e.launched!==undefined){
   if(e.skill===7)paintArc(ctx,a,x,y,t);
   if(e.skill===1||e.skill===2){
    ctx.save();ctx.strokeStyle=skillMarks[e.skill][1];ctx.lineWidth=2;
    ctx.beginPath();ctx.moveTo(x-(x-a.x)*.55,y-(y-a.y)*.55);ctx.lineTo(x,y);ctx.stroke();ctx.restore();
   }
   const hero=e.source.h,rank=hero?.path!=null?tier(hero):0;
   const size=Math.min(46,Math.max(24,width*.042))*(1+.1*rank);
   const angle=Math.atan2(b.y-a.y,b.x-a.x);
   const enemy=!e.source.h;
   paintCombatPhase(ctx,enemy?enemyEffectRow(e.source):effectRow(e.source,e.skill),1,x,y,size,angle,1,enemy);
   if(motif&&!enemy){ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.scale(.68,.68);
    ctx.strokeStyle=motif[1];ctx.lineWidth=1.5;drawMotif(ctx,motif[0]);ctx.restore()}
   continue;
  }
  if(motif && e.color!=="#f4e9b1" && e.color!=="#ffe1a4"){
   ctx.save();ctx.translate(x,y);ctx.rotate(Math.atan2(b.y-a.y,b.x-a.x));
   ctx.strokeStyle=motif[1];ctx.shadowColor=motif[1];ctx.shadowBlur=3;ctx.lineWidth=1.6;
   const hero=e.source.h;
   if(hero?.path!=null){
    const rank=tier(hero);
    ctx.strokeStyle=pathColors[hero.c][hero.path];ctx.shadowColor=ctx.strokeStyle;
    for(let n=1;n<=rank;n++){ctx.beginPath();ctx.arc(-5*n,Math.sin(w.t*12+n)*2,1.6,0,2*Math.PI);ctx.stroke()}
    ctx.scale(1+.12*rank,1+.12*rank);ctx.strokeStyle=motif[1];
   }
   drawMotif(ctx,motif[0]);ctx.restore();continue;
  }
  ctx.beginPath();if(e.color==="#aee9ca"){ctx.arc(x,y,4+6*t,0,Math.PI*2)}else{ctx.moveTo(x-(b.x-a.x)*Math.min(t,.16),y-(b.y-a.y)*Math.min(t,.16));ctx.lineTo(x,y)}ctx.stroke();ctx.beginPath();ctx.arc(x,y,2.6,0,Math.PI*2);ctx.fill()}
  for(const u of w.allies)if(u.hp>0&&u.divineCast)divineField(ctx,u,point,width,height,w.t+(w.acc||0));
  if(boss){
   paintBossAir(ctx,w.bossWarning,w.bossFlash,point,width,height,now,reduceBossMotion,compactBossFx);
   paintBossFx(ctx,w.bossFlash,point,width,height,now,reduceBossMotion,compactBossFx,true);
   paintBossCallout(ctx,boss,w,width,height,now);
  }
 }
 function fieldPointer(e){
  const r=globalThis.tavernRect?.(canvas)??canvas.getBoundingClientRect();
  const p=globalThis.tavernPointer?.(e.clientX,e.clientY)??{x:e.clientX,y:e.clientY};
  return {x:(p.x-r.left)*width/r.width,y:(p.y-r.top)*height/r.height};
 }
 function pickUnit(e){const {x,y}=fieldPointer(e);return units.slice().reverse().find(a=>{if(!a.box||a.u.hp<=0)return false;let [l,t,b,h]=a.box;return x>=l&&x<=l+b&&y>=t&&y<=t+h})?.u}
 function pickSlot(e,threshold=1.85){let {x,y}=fieldPointer(e),nearest=null,best=threshold;for(let i=0;i<15;i++){let p=point(i%3,5+Math.floor(i/3));let score=((x-p.x)/(width*.056))**2+((y-p.y)/(height*.081))**2;if(score<best){best=score;nearest=i}}return nearest}
 function drawCarriedHero(figure,h){
  const actor=units.find(a=>a.u.h===h)??{u:{h},motion:motionImage({h})};
  const frame=8+Math.floor(w.t*2)%2;
  const draw=()=>{
   if(!figure.isConnected)return;
   const ctx=figure.getContext("2d");
   drawHeroFrame(ctx,actor,frame,0,0,figure.width);
  };
  if(actor.motion.complete)draw();
  else actor.motion.addEventListener("load",draw,{once:true});
 }
 // Do not advance the opening exchange before the formation is visible.
 let opened=false;
 function loaded(){
  if(!opened)opened=units.length>0&&units.every(a=>a.motion.naturalWidth||a.motion.complete);
  return opened;
 }
 return {paint,loaded,pickUnit,pickSlot,drawCarriedHero,positionOf(pos){return point(pos%3,5+Math.floor(pos/3))},preview(pos){if(pos!==previewSlot){previewSlot=pos;paint(0)}},carry(id){carried=id;previewSlot=null;paint(0)},dispose(){releaseClips();trimAtlases();actorByUnit.clear();geometryObserver?.disconnect();listeners?.abort()}}
}




function divinePose(ctx,u,x,y,size,time,facing=1,releasing=false){
 const id=u.h.god,g=pantheon[id],cast=u.divineCast;
 const age=time-(cast?.at??u.swingAt??-10),duration=cast?g.delay:.25;
 const q=age/duration,after=age-duration,last=cast?divineDuration(g)-g.delay:0;

 const lift=cast?Math.min(1,q*2,Math.max(0,(last+.55-after)*2))*size*(id===3?.44:id===2?.19:0):0;

 ctx.save();ctx.translate(x,y-lift);ctx.scale(facing*size,size);
 if(u.hp<=0){ctx.globalAlpha=.4;ctx.rotate(-1)}
 if(u.hp>0){

  if(cast){
   // Charge, release at the combat clock's impact, sustain multi-hit casts, then recover.
   const jump=id===0?Math.sin(Math.PI*Math.min(1,Math.max(0,(age-.29)/.51)))*.43:0;
   const aura=q<.36||after>=.16&&after<last;
   const frame=q<.36?Math.floor(Math.max(0,q)*8/.36):after<0?Math.floor((q-.36)*8/.64):
    after<.16?8+Math.floor(after*25):after<last?Math.floor(after*16)%8:
    Math.min(15,12+Math.floor((after-Math.max(last,.16))*10));
   paintMotion(ctx,u.h,0,-jump,1.04,aura?"aura":"rite",frame);
  }else battleMotion(ctx,u.h,0,0,1.04,u.walkTime??time,u.walkUntil>time,releasing?duration:age,duration,u.swings%2===0,paintedShotAge(u,time));
 }else drawCompany(ctx,u.h,0,0,1.04);
 ctx.restore();
 return releaseTip(u.h,x,y-lift,size*1.04,facing,0,u.swings%2===0);
}
// Each spell and projectile is a painted atlas cell. Artwork includes its own transparent edges.
function divineSprite(ctx,index,x,y,w,h,angle=0,alpha=1){
 const art=atlasImage("divine-fx");
 if(!art.naturalWidth||alpha<=0)return;
 const cell=art.width/4;
 ctx.save();ctx.globalAlpha*=Math.min(1,alpha);
 ctx.translate(x,y);ctx.rotate(angle);
 paintCutout(ctx,art,index%4*cell+2,Math.floor(index/4)*cell+2,cell-4,cell-4,-w/2,-h/2,w,h);
 ctx.restore();
}
function divineProjectile(ctx,id,a,b,p,H){
 p=Math.min(1,Math.max(0,p));
 paintFlight(ctx,{god:id},a,b,H*.21,p);
}
function divineField(ctx,u,point,W,H,now){
 const c=u.divineCast,id=u.h.god,g=pantheon[id],age=now-c.at,t=age-g.delay;
 const a=point(u.px,u.py),b=point(c.x,c.y),p=Math.min(1,age/g.delay);
 if(c.foes)return drawMythSequence(ctx,c,id,a,point,H,age,t);
 if(c.flights)return drawFlights(ctx,c,id,a,point,H,age);
 const fade=Math.min(1,(.65+(g.hits-1)*.1-t)*2);
 divineSprite(ctx,id<4?12+id:id,a.x,a.y-H*.16,H*.5,H*.5,0,Math.min(p*3,fade)*.82);
 if(id===2&&t<0){
  const rock=atlasImage("meteor"),d=H*(.2+.24*p);
  if(rock.naturalWidth)ctx.drawImage(rock,b.x+(1-p)*H*.5-d/2,b.y-H*(1-p*p)-d*.83,d,d);
  divineSprite(ctx,14,b.x,b.y,H*.82,H*.29,0,p);
 }
 if(id>=4){
  divineSprite(ctx,id,W*.56,H*(.18+.32*p),H*(.55+p*.52),H*(.55+p*.52),id===7?age:0,Math.min(p*2,fade));
 }else if(id===3){
  for(let i=0;i<16;i++){
   const dt=t-i*.1;
   if(dt>=0&&dt<.28)divineSprite(ctx,3,W*(.4+dt),H*(.22+(i*7%13)*.045),W*1.36,H*.42,(i%2?1:-1)*(.17+i%5*.07),1-dt/.28);
  }
 }else if(t>=0){
  const d=H*(.74+Math.min(.33,t*2));
  divineSprite(ctx,id,b.x,b.y-d*.28,d*1.25,d,0,fade);
 }
}

// Atlas rows have different painted baselines. Keep the arrow tip on the impact point.
function drawFlights(ctx,c,id,a,point,H,age){
 const bird=id===6,art=atlasImage(bird?"phoenix-flight":"moonfall");
 if(!art.naturalWidth)return;
 const rows=bird?[0,302,607,938,1254]:[0,398,668,960,1254];
 function frame(n,x,y,w,h,alpha=1,angle=0){
  if(alpha<=0)return;
  const row=Math.floor(n/4),k=art.width/1254,j=art.height/(bird?1263:1254);
  ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.globalAlpha*=Math.min(1,alpha);
  paintCutout(ctx,art,(n%4*313.5+4)*k,(rows[row]+3)*j,305*k,(rows[row+1]-rows[row]-6)*j,-w/2,-h/2,w,h);
  ctx.restore();
 }
 const nest={x:a.x+H*.17,y:Math.max(.16*H,a.y-H*.47)};
 if(bird&&age<1.28){
  const q=Math.min(1,age/.92),rise=1-(1-q)**2,d=H*(.13+.37*rise);
  frame(Math.min(7,Math.floor(q*8)),a.x+(nest.x-a.x)*q,nest.y+(a.y-H*.16-nest.y)*(1-rise),d,d,Math.min(age*8,(1.28-age)*3.2));
 }else if(!bird&&age<.66){
  frame(12+Math.floor(age*6),a.x+.07*H,a.y-H*.14,H*.21,H*.21,Math.sin(age*4.75));
 }
 for(const f of c.flights){
  const dt=age-f.land;
  if(f.missed||age<f.start||dt>.39)continue;
  const e=f.target,b=point(f.x??e.px??e.x,f.y??e.py??e.y),q=(age-f.start)/(f.land-f.start);
  const x=b.x+f.lane*H*.018,y=b.y-H*.09;
  if(!bird){
   if(dt<0){
    const n=Math.min(3,Math.floor(q*4)),tip=[.79,.83,.87,.94][n];
    frame(n,x,y-H*((1-q*q)*.58+(tip-.5)*.3),H*.135,H*.30,q*5);
   }else{
    const n=Math.min(11,4+Math.floor(dt*22));
    frame(n,x,y-H*(n<8?.05:.038),H*.21,H*.17,1-dt/.39);
   }
  }else if(dt<0){
   const arc=4*q*(1-q),s=q*(.45+.55*q),bend=H*f.lane*.09;
   const dx=x-nest.x,dy=y-nest.y;
   const rise=H*(.06-.058*f.lane);
   const X=nest.x+s*dx+arc*bend,Y=nest.y+dy*s-arc*rise;
   const angle=Math.atan2(dy*(.45+1.1*q)-(4-8*q)*rise,dx*(.45+1.1*q)+(4-8*q)*bend);
   const d=H*(.105+.046*Math.sin(q*Math.PI));
   frame(q<.74?8+Math.floor(q*12)%4:q<.9?12:13,X,Y,d,d,Math.min(1,q*9),angle);
  }else{
   const d=H*(.17+dt*.38);
   frame(dt<.12?14:15,x+H*dt*.21,y-H*dt*.13,d,d,1-dt/.39);
  }
 }
}

function mythTile(ctx,id,n,x,y,size,alpha=1,angle=0,reverse=false){
 const image=atlasImage(mythSequences[id].art);
 if(!image.naturalWidth||alpha<=0)return;
 const cols=id===0?6:4,sw=image.width/cols,r=Math.floor(n/cols);
 const ys=id===4?[0,290,614,937,1254]:[0,313.5,627,940.5,1254];
 const k=image.height/1254;
 ctx.save();ctx.translate(x,y);ctx.rotate(angle);if(reverse)ctx.scale(-1,1);
 ctx.globalAlpha*=Math.min(1,alpha);
 paintCutout(ctx,image,n%cols*sw+3,ys[r]*k+2,sw-6,(ys[r+1]-ys[r])*k-4,-size/2,-size/2,size,size);
 ctx.restore();
}
function drawMythSequence(ctx,c,id,a,point,H,age,t){
 const pos=e=>point(e.px??e.x,e.py??e.y);
 const tile=(n,x,y,d,opacity,angle?,flip?)=>mythTile(ctx,id,n,x,y,d*H,opacity,angle,flip);
 const center=point(c.x,c.y),sun={x:center.x,y:Math.max(.15*H,center.y-.48*H)};
 if(id===4){
  tile(8+Math.min(3,Math.floor(age*5)),sun.x,sun.y,.39,Math.min(age*5,(.36-t)*3),age*.68);
 }
 c.foes.forEach((e,i)=>{
  const b=pos(e);
  if(id===5){
   // A single leap reads clearly even with a full enemy formation.
   const surf=atlasImage("frames/surf");
   if(!surf.naturalWidth)return;
   const draw=(n,x,y,d,alpha,reverse)=>{
    const w=surf.width/6,h=surf.height/4;
    ctx.save();ctx.translate(x,y);if(reverse)ctx.scale(-1,1);
    ctx.globalAlpha*=Math.min(1,Math.max(0,alpha));
    paintCutout(ctx,surf,n%6*w+2,Math.floor(n/6)*h+2,w-4,h-4,-d/2,-d,d,d);
    ctx.restore();
   };
   if(!i&&t<.18){
    const p=Math.min(1,Math.max(0,(age-.14)/.76)),q=p*p*(3-2*p);
    const x=a.x+(center.x-a.x)*q,y=a.y+(center.y-a.y)*q;
    draw(Math.min(11,Math.max(0,Math.floor((age-.14)*12))),x,y-H*.14*Math.sin(Math.PI*p),
     H*(.31+.18*q),Math.min(p*6,1-t/.18),center.x<a.x);
   }
   const wave=t+.13-(i%3)*.034;
   if(wave>=0&&wave<.67)draw(12+Math.floor(wave*12/.67),b.x,b.y+.04*H,H*.39,
    Math.min(wave*12,(.67-wave)*6)*.92,b.x<a.x);
  }else if(id===0){
   for(let j=0;j<=5;j++){
    if(j<5&&(i>2||(j===0&&i>0)))continue;
    const p=j/5,elapsed=t-.16*p;
    if(elapsed<0||elapsed>.6)continue;
    tile(12+Math.min(5,Math.floor(elapsed*13)),a.x+(b.x-a.x)*p,a.y+(b.y-a.y)*p-H*.062,.14+p*.17,Math.min(1,(.6-elapsed)*5));
   }
  }else if(id===4){
   if(t<0){
    const p=Math.min(1,Math.max(0,(age-.35)/.65)),q=p**3;
    for(let j=-1;j<=1;j++){
     const dx=b.x-sun.x+j*.06*H;
     tile(p<.58?12:13,sun.x+dx*p+j*.115*H*Math.sin(p*Math.PI),sun.y+(b.y-sun.y-H*.16)*q,.31,p*4,-j*.26*(1-q));
    }
   }else tile(t<.24?14:15,b.x,b.y-H*.13,.36,1-t/.62,t*.2);
  }else if(t<0){
   const p=Math.max(0,(age-.44)/.76),s=p*p*(3-2*p);
   tile(8+Math.floor(p*12)%4,a.x+(b.x-a.x)*s,a.y+(b.y-a.y)*s-H*(.15+.21*Math.sin(p*Math.PI)),.29,p*6,-.48*Math.cos(p*Math.PI));
  }else tile(t<.16?12:13,b.x,b.y-H*.13,.32,1-t/.48,t);
 });
 if(t<0||id===4||id===5)return;
 c.friends.forEach((e,i)=>{
  if(e.hp<=0)return;
  const b=pos(e);
  if(id===0)tile(18+Math.min(5,Math.floor(t*9)),b.x,b.y-.12*H,.2,.75*(1-t/.66));
  else{
   const from=pos(c.foes[i%c.foes.length]),p=Math.min(1,t/.32);
   if(p<1)tile(8+Math.floor(p*9)%4,from.x+(b.x-from.x)*p,from.y+(b.y-from.y)*p-H*(.1+.11*Math.sin(p*Math.PI)),.19,1,0,b.x<from.x);
   else tile(t<.43?14:15,b.x,b.y-.055*H,.24,Math.min(1,(.65-t)*5));
  }
 });
}

// Generated by bake_actors.py. Each cel stores x, y, width, height, foot and scale.
// Two six-cell rows: stride and cast. Return to the same idle pose after release.
function celestialCels(){
 const stride=[0,1,2,3,4,5,0,1];
 const cast=[6,7,7,8,8,9,9,10,11,11,10,9,8,7,6,6];
 const quick=[6,7,8,10,11,10,8,6];
 return [1536,512,[...stride,...cast,...quick,...cast,...quick].map(i=>
  [256*(i%6)+2,i<6?2:258,252,252,i<6?241:240,1/236])];
}
const actorCels={
 "h0":[1808,686,[[2,2,155,146,145,0.0065574],[228,2,154,145,144,0.0066403],[454,2,155,145,144,0.0067254],[680,2,155,145,144,0.0067687],[906,2,155,145,144,0.0067254],[1132,2,154,144,143,0.0068127],[1358,2,155,144,143,0.0068127],[1584,2,155,145,144,0.0067687],[2,152,156,156,155,0.0061765],[228,152,156,156,155,0.0063927],[454,152,156,156,155,0.0066059],[680,152,155,156,155,0.006609],[906,152,156,156,155,0.0066932],[1132,152,163,156,156,0.0066932],[1358,152,152,156,156,0.0064309],[1584,152,153,156,155,0.0062771],[2,312,156,157,157,0.0066932],[228,312,156,157,156,0.0067622],[454,312,156,157,156,0.0067275],[680,312,155,157,157,0.0066762],[906,312,156,157,157,0.006609],[1132,312,156,157,157,0.0067437],[1358,312,156,157,157,0.006827],[1584,312,156,157,157,0.0066142],[2,473,220,211,210,0.0043979],[228,473,219,211,209,0.0043578],[454,473,220,210,209,0.0044843],[680,473,220,211,209,0.0043388],[906,473,222,210,209,0.0045972],[1132,473,217,210,209,0.0049065],[1358,473,220,211,209,0.0044814],[1584,473,220,211,210,0.0043523]]],
 "h0-0":[1448,644,[[2,2,156,164,164,0.0058172],[183,2,157,163,162,0.0060519],[364,2,154,163,162,0.0061224],[545,2,159,164,163,0.0060172],[726,2,160,154,154,0.0061584],[907,2,162,164,164,0.0060172],[1088,2,146,164,163,0.0063063],[1269,2,151,164,163,0.006383],[2,170,156,165,164,0.0057143],[183,170,155,165,164,0.0061421],[364,170,156,165,164,0.0064161],[545,170,155,164,163,0.0066656],[726,170,156,165,164,0.0067513],[907,170,156,165,165,0.0067513],[1088,170,155,165,164,0.0066996],[1269,170,156,165,164,0.0064845],[2,339,156,148,147,0.0066656],[183,339,155,149,148,0.006734],[364,339,156,149,148,0.0067687],[545,339,161,150,148,0.0067513],[726,339,177,151,151,0.0066487],[907,339,154,149,148,0.0066656],[1088,339,155,151,150,0.0066319],[1269,339,131,150,149,0.0067862],[2,494,156,146,145,0.0066996],[183,494,155,148,147,0.0068038],[364,494,156,148,147,0.0068393],[545,494,155,148,147,0.0068038],[726,494,156,147,146,0.0068393],[907,494,156,147,146,0.0070305],[1088,494,155,147,146,0.0071332],[1269,494,156,148,148,0.0071186]]],
 "h0-1":[1576,627,[[2,2,156,159,159,0.0059829],[199,2,155,158,157,0.0061584],[396,2,156,158,157,0.0063444],[593,2,157,159,159,0.0060172],[790,2,154,150,149,0.006422],[987,2,156,159,158,0.0061947],[1184,2,166,157,155,0.0065831],[1381,2,145,156,155,0.0067524],[2,165,156,167,166,0.0054545],[199,165,155,168,168,0.0059914],[396,165,156,167,166,0.0064516],[593,165,155,166,165,0.0066183],[790,165,156,168,167,0.0066519],[987,165,160,167,166,0.0066688],[1184,165,151,166,165,0.0066017],[1381,165,156,167,166,0.0063158],[2,337,156,144,143,0.0067028],[199,337,155,145,144,0.0068071],[396,337,158,145,144,0.0068966],[593,337,177,145,144,0.0066688],[790,337,126,145,145,0.0065359],[987,337,154,143,143,0.0066017],[1184,337,193,144,143,0.0066688],[1381,337,126,145,144,0.0071795],[2,486,156,131,130,0.0069698],[199,486,156,136,135,0.0068966],[396,486,155,139,138,0.0068605],[593,486,155,139,138,0.0069147],[790,486,156,137,137,0.0069513],[987,486,156,139,138,0.0071672],[1184,486,155,138,137,0.0072489],[1381,486,156,139,138,0.0073043]]],
 "h1":[1864,680,[[2,2,155,147,146,0.0061404],[235,2,154,147,146,0.0061765],[468,2,155,147,146,0.0061765],[701,2,155,147,146,0.0061765],[934,2,155,147,146,0.006213],[1167,2,154,147,146,0.006213],[1400,2,155,146,145,0.00625],[1633,2,155,147,146,0.0061765],[2,153,156,163,163,0.0057931],[235,153,156,163,163,0.0060676],[468,153,156,163,163,0.0062315],[701,153,155,163,162,0.0062547],[934,153,156,163,163,0.0062398],[1167,153,156,163,162,0.0062103],[1400,153,156,163,163,0.0060112],[1633,153,156,163,163,0.0060112],[2,320,156,144,144,0.0063762],[235,320,156,144,144,0.0065187],[468,320,165,144,143,0.0066007],[701,320,146,144,143,0.0065841],[934,320,156,144,143,0.0065841],[1167,320,156,144,143,0.0067808],[1400,320,156,144,143,0.0066922],[1633,320,156,144,143,0.0066142],[2,468,220,209,208,0.0041379],[235,468,219,209,208,0.0041559],[468,468,220,209,208,0.0041966],[701,468,220,209,208,0.0041449],[934,468,229,209,208,0.0043223],[1167,468,210,209,208,0.0045132],[1400,468,220,210,209,0.0041874],[1633,468,220,210,209,0.0040976]]],
 "h1-0":[1304,620,[[2,2,155,150,149,0.0061538],[165,2,154,150,149,0.0061901],[328,2,155,144,144,0.0063781],[491,2,155,145,145,0.0063016],[654,2,155,150,149,0.0061538],[817,2,154,144,144,0.0064965],[980,2,155,150,149,0.0063016],[1143,2,155,150,149,0.0061901],[2,156,155,151,150,0.006087],[165,156,154,149,148,0.0062057],[328,156,155,149,148,0.0063849],[491,156,155,149,148,0.006355],[654,156,155,150,149,0.0063091],[817,156,153,151,150,0.0062342],[980,156,156,150,149,0.0062048],[1143,156,155,149,148,0.0060615],[2,311,155,150,150,0.0060475],[165,311,154,152,151,0.006118],[328,311,155,153,152,0.0062048],[491,311,157,152,151,0.006279],[654,311,159,153,152,0.0063243],[817,311,152,151,150,0.0063859],[980,311,151,150,149,0.0063091],[1143,311,155,151,150,0.006279],[2,468,155,149,148,0.0062195],[165,468,154,149,148,0.0062195],[328,468,155,149,148,0.0062195],[491,468,155,149,148,0.0062195],[654,468,155,149,148,0.0062048],[817,468,154,149,148,0.0061656],[980,468,155,150,149,0.0061029],[1143,468,155,150,148,0.0061314]]],
 "h1-1":[1296,621,[[2,2,155,149,148,0.0061584],[164,2,154,148,147,0.0062315],[326,2,155,146,145,0.0063063],[488,2,155,140,140,0.0065015],[650,2,155,145,145,0.0063063],[812,2,154,138,138,0.0066246],[974,2,155,148,147,0.0062315],[1136,2,155,149,148,0.0061947],[2,155,155,152,151,0.006087],[164,155,154,152,151,0.0061421],[326,155,155,152,151,0.0062969],[488,155,155,152,151,0.0063253],[650,155,155,152,151,0.0061765],[812,155,154,152,151,0.0061332],[974,155,155,152,151,0.0059932],[1136,155,155,152,151,0.0059659],[2,311,155,151,150,0.0060069],[164,311,154,152,151,0.0062057],[326,311,155,151,150,0.0063714],[488,311,155,154,153,0.0063559],[650,311,155,152,151,0.0065136],[812,311,154,152,151,0.0065625],[974,311,155,152,151,0.0065136],[1136,311,155,152,151,0.0065299],[2,469,155,149,148,0.0065299],[164,469,158,149,148,0.0064181],[326,469,153,149,148,0.0063406],[488,469,153,149,148,0.006295],[650,469,155,150,149,0.00625],[812,469,154,150,149,0.0062241],[974,469,155,149,148,0.0062112],[1136,469,155,150,149,0.0061314]]],
 "h2":[1872,676,[[2,2,155,149,148,0.0062733],[236,2,154,148,147,0.0063878],[470,2,155,147,146,0.0064665],[704,2,155,148,147,0.0064269],[938,2,155,147,146,0.0065472],[1172,2,154,147,146,0.0065472],[1406,2,155,148,146,0.0065472],[1640,2,155,148,147,0.0065066],[2,155,156,156,156,0.0062687],[236,155,156,156,155,0.0066059],[470,155,156,156,155,0.0067895],[704,155,155,156,155,0.0067731],[938,155,156,156,155,0.0066868],[1172,155,156,156,155,0.0064566],[1406,155,156,156,155,0.006425],[1640,155,156,156,154,0.0063781],[2,315,156,146,145,0.0067211],[236,315,160,146,145,0.0068616],[470,315,156,146,144,0.0068259],[704,315,151,146,145,0.0068082],[938,315,156,145,144,0.0068259],[1172,315,156,146,145,0.0068471],[1406,315,156,146,145,0.0068943],[1640,315,156,146,145,0.007],[2,465,220,209,208,0.0040976],[236,465,219,209,208,0.004133],[470,465,220,209,208,0.0044341],[704,465,208,209,208,0.0041112],[938,465,230,209,208,0.0043424],[1172,465,228,209,208,0.0045852],[1406,465,213,209,208,0.0043103],[1640,465,220,209,208,0.0040976]]],
 "h2-0":[1288,633,[[2,2,156,154,154,0.0058252],[163,2,156,154,154,0.0058906],[324,2,157,154,154,0.0059574],[485,2,156,154,154,0.0060958],[646,2,156,154,154,0.0061674],[807,2,156,153,153,0.0063927],[968,2,157,154,154,0.0065523],[1129,2,156,153,152,0.0065523],[2,160,156,156,156,0.0057534],[163,160,156,156,155,0.0061332],[324,160,157,156,156,0.0063733],[485,160,156,156,156,0.0064289],[646,160,156,156,155,0.0065574],[807,160,156,156,156,0.0066403],[968,160,157,156,155,0.0067775],[1129,160,156,156,156,0.0068304],[2,320,156,158,157,0.0062602],[163,320,156,158,157,0.0063205],[324,320,157,158,157,0.0064289],[485,320,156,158,157,0.0064765],[646,320,156,158,157,0.0064925],[807,320,156,158,157,0.0064925],[968,320,157,158,157,0.0065248],[1129,320,156,158,158,0.0064765],[2,482,156,147,146,0.006541],[163,482,156,149,148,0.0065248],[324,482,157,149,148,0.0064925],[485,482,156,149,148,0.0064925],[646,482,156,149,148,0.0064925],[807,482,156,149,148,0.0065278],[968,482,157,149,149,0.0065319],[1129,482,156,149,148,0.0066142]]],
 "h2-1":[1464,628,[[2,2,156,154,152,0.0059155],[185,2,156,153,152,0.005949],[368,2,157,153,152,0.006087],[551,2,156,153,152,0.0062315],[734,2,156,153,152,0.0063063],[917,2,156,153,152,0.0064615],[1100,2,157,153,152,0.0067961],[1283,2,156,153,152,0.0068404],[2,160,156,160,160,0.0056376],[185,160,156,160,160,0.006087],[368,160,157,160,160,0.0066794],[551,160,156,160,160,0.0069652],[734,160,156,160,160,0.0070399],[917,160,156,160,160,0.0071162],[1100,160,157,160,160,0.0071942],[1283,160,156,160,160,0.0073145],[2,324,156,157,156,0.0067502],[185,324,156,157,155,0.006892],[368,324,164,156,155,0.0069652],[551,324,150,157,156,0.0070399],[734,324,179,157,157,0.007097],[917,324,163,157,157,0.0071162],[1100,324,139,157,157,0.0071942],[1283,324,143,157,157,0.0071162],[2,485,156,141,140,0.0070779],[185,485,176,140,139,0.007155],[368,485,138,140,138,0.007214],[551,485,155,140,139,0.007274],[734,485,156,140,139,0.0073555],[917,485,156,140,139,0.007554],[1100,485,157,141,140,0.0076979],[1283,485,156,141,140,0.0079245]]],
 "h3":[1904,665,[[2,2,155,145,143,0.0061314],[240,2,154,144,143,0.0061314],[478,2,155,144,143,0.0061314],[716,2,155,144,143,0.0060958],[954,2,155,144,143,0.0061314],[1192,2,154,144,143,0.0061314],[1430,2,155,144,143,0.0061314],[1668,2,155,144,143,0.0061314],[2,151,156,144,143,0.0061765],[240,151,156,144,143,0.0062167],[478,151,156,144,143,0.0063082],[716,151,155,144,143,0.0062659],[954,151,156,144,143,0.0062959],[1192,151,156,144,143,0.0061629],[1430,151,156,144,143,0.0061484],[1668,151,156,144,143,0.0061055],[2,299,150,142,141,0.0061774],[240,299,160,142,141,0.0062509],[478,299,170,142,141,0.0062959],[716,299,150,142,141,0.0062808],[954,299,149,142,141,0.006311],[1192,299,156,142,141,0.0063579],[1430,299,156,142,141,0.0063598],[1668,299,156,142,141,0.0061765],[2,445,220,218,217,0.004058],[240,445,219,217,216,0.0041104],[478,445,220,217,216,0.0042998],[716,445,212,218,217,0.0040218],[954,445,228,217,216,0.0042566],[1192,445,234,217,216,0.0044786],[1430,445,205,218,216,0.0042692],[1668,445,220,218,216,0.004058]]],
 "h3-0":[1368,632,[[2,2,157,162,162,0.0057891],[173,2,159,162,161,0.0059532],[344,2,160,160,159,0.0059197],[515,2,161,149,149,0.0063492],[686,2,159,162,161,0.0058537],[857,2,156,162,161,0.0059197],[1028,2,153,162,162,0.0059872],[1199,2,151,162,161,0.0060215],[2,168,157,156,156,0.0058333],[173,168,157,156,156,0.0059172],[344,168,157,156,155,0.0061171],[515,168,157,156,156,0.0062509],[686,168,157,156,156,0.0063415],[857,168,157,156,155,0.0064825],[1028,168,157,156,156,0.0063415],[1199,168,157,156,156,0.006311],[2,328,157,149,149,0.0063569],[173,328,157,149,149,0.0064348],[344,328,157,149,149,0.0064665],[515,328,164,149,149,0.0063878],[686,328,167,149,149,0.0063878],[857,328,159,149,149,0.006311],[1028,328,143,149,149,0.0063569],[1199,328,152,149,148,0.0064191],[2,481,162,149,148,0.0064665],[173,481,152,149,148,0.0064985],[344,481,157,149,148,0.0064506],[515,481,157,149,148,0.0064348],[686,481,157,149,148,0.0063878],[857,481,157,149,149,0.0064338],[1028,481,157,149,149,0.0063598],[1199,481,157,149,149,0.0063636]]],
 "h3-1":[1408,624,[[2,2,157,158,158,0.0060172],[178,2,157,158,158,0.0059829],[354,2,167,156,156,0.0060519],[530,2,169,147,147,0.006383],[706,2,149,158,157,0.0059829],[882,2,156,158,157,0.0061224],[1058,2,156,158,158,0.0061584],[1234,2,145,158,157,0.0063063],[2,164,157,160,160,0.0056376],[178,164,157,160,160,0.0057819],[354,164,157,160,160,0.0060905],[530,164,157,160,160,0.0062547],[706,164,157,160,160,0.0063762],[882,164,157,160,160,0.0064705],[1058,164,157,160,160,0.0063301],[1234,164,157,160,159,0.0062846],[2,328,157,149,148,0.0064388],[178,328,165,149,149,0.006423],[354,328,169,149,148,0.0064388],[530,328,149,148,147,0.0064388],[706,328,172,149,149,0.0062997],[882,328,155,149,149,0.0062398],[1058,328,136,149,149,0.006423],[1234,328,153,148,147,0.0065026],[2,481,163,141,140,0.0065349],[178,481,163,141,140,0.0065349],[354,481,152,141,140,0.0065349],[530,481,150,141,140,0.0065187],[706,481,157,141,140,0.0065187],[882,481,157,141,140,0.0066414],[1058,481,157,141,140,0.0066121],[1234,481,157,141,140,0.00672]]],
 "h4":[1936,697,[[2,2,155,148,147,0.0062268],[244,2,154,147,146,0.0063781],[486,2,155,147,146,0.0063781],[728,2,155,147,146,0.0064171],[970,2,155,147,146,0.0064566],[1212,2,154,147,146,0.0064566],[1454,2,155,147,146,0.0064965],[1696,2,155,147,146,0.0064965],[2,154,156,162,162,0.0057534],[244,154,156,162,162,0.0060206],[486,154,156,162,162,0.0062038],[728,154,155,162,161,0.0062912],[970,154,156,162,161,0.0061728],[1212,154,156,162,161,0.0061439],[1454,154,156,162,161,0.0061011],[1696,154,156,162,161,0.0061011],[2,320,156,158,157,0.0061153],[244,320,153,158,157,0.0061439],[486,320,145,158,157,0.0061584],[728,320,166,158,157,0.0061439],[970,320,159,158,157,0.0062463],[1212,320,156,158,157,0.0062762],[1454,320,156,158,158,0.0061547],[1696,320,156,158,157,0.0061765],[2,482,220,213,212,0.0042424],[244,482,219,212,211,0.0042805],[486,482,220,213,212,0.0043796],[728,482,220,213,212,0.0043201],[970,482,220,213,212,0.0042989],[1212,482,238,213,212,0.004321],[1454,482,201,213,212,0.0042805],[1696,482,220,213,212,0.0042424]]],
 "h4-0":[1312,630,[[2,2,155,150,149,0.0061448],[166,2,159,144,143,0.0063301],[330,2,157,145,144,0.0060738],[494,2,160,141,141,0.0062176],[658,2,154,145,144,0.0064865],[822,2,152,150,149,0.0064467],[986,2,156,149,147,0.0066932],[1150,2,145,147,146,0.006609],[2,156,155,153,152,0.0059574],[166,156,154,153,152,0.005988],[330,156,155,153,152,0.006087],[494,156,155,152,151,0.0061153],[658,156,155,153,152,0.0060589],[822,156,154,153,152,0.0058956],[986,156,155,153,152,0.0058956],[1150,156,155,152,151,0.0059088],[2,313,155,155,154,0.005949],[166,313,154,155,154,0.005949],[330,313,155,155,154,0.0059088],[494,313,155,155,154,0.0059625],[658,313,155,155,154,0.005949],[822,313,154,155,154,0.0059356],[986,313,155,155,154,0.0058824],[1150,313,155,155,154,0.0058692],[2,472,155,154,153,0.0058824],[166,472,154,153,152,0.0059761],[330,472,155,154,153,0.006087],[494,472,155,154,153,0.0061439],[658,472,155,154,153,0.0061153],[822,472,154,154,153,0.0061332],[986,472,155,154,153,0.0061892],[1150,472,155,156,155,0.006087]]],
 "h4-1":[1320,628,[[2,2,155,150,149,0.0062222],[167,2,159,144,143,0.0063348],[332,2,157,144,144,0.0060781],[497,2,161,141,141,0.0062222],[662,2,154,145,144,0.0064915],[827,2,152,149,148,0.0064915],[992,2,155,147,146,0.0067416],[1157,2,145,148,147,0.0066986],[2,156,155,152,151,0.0060432],[167,156,154,152,151,0.0060641],[332,156,155,152,151,0.0061082],[497,156,155,152,151,0.0061314],[662,156,155,152,151,0.0060887],[827,156,154,152,151,0.0059372],[992,156,155,152,151,0.0059372],[1157,156,155,152,151,0.0059372],[2,312,155,155,154,0.0059642],[167,312,154,154,153,0.0059914],[332,312,154,154,153,0.0059507],[497,312,156,155,154,0.0059914],[662,312,155,155,153,0.0059914],[827,312,154,155,154,0.0059642],[992,312,155,155,154,0.0058972],[1157,312,155,155,154,0.0058972],[2,471,155,153,152,0.0059372],[167,471,154,153,152,0.0059914],[332,471,155,153,152,0.0061457],[497,471,155,153,152,0.0061747],[662,471,155,153,152,0.0061747],[827,471,154,153,152,0.006202],[992,471,155,154,153,0.0062002],[1157,471,155,155,154,0.0061765]]],
 "h5":[1888,685,[[2,2,155,145,143,0.0064715],[238,2,154,144,143,0.0065116],[474,2,155,144,143,0.0065116],[710,2,155,145,143,0.0065116],[946,2,155,145,143,0.0065116],[1182,2,154,144,143,0.0065523],[1418,2,155,144,143,0.0065523],[1654,2,155,144,143,0.0065523],[2,151,156,157,157,0.0061765],[238,151,156,157,157,0.0062075],[474,151,156,157,157,0.0063348],[710,151,155,157,157,0.0064775],[946,151,156,157,157,0.0063063],[1182,151,156,157,157,0.0061296],[1418,151,156,157,157,0.0061296],[1654,151,156,157,157,0.0061296],[2,312,156,154,153,0.0062315],[238,312,170,154,153,0.0062315],[474,312,133,154,153,0.0062315],[710,312,164,154,153,0.0063521],[946,312,156,154,153,0.0064775],[1182,312,156,154,153,0.0067028],[1418,312,156,154,153,0.0066964],[1654,312,156,154,153,0.0067742],[2,470,220,213,212,0.0042],[238,470,219,213,212,0.0042416],[474,470,220,213,212,0.0043896],[710,470,220,213,212,0.0042588],[946,470,220,213,212,0.0042042],[1182,470,232,213,212,0.004142],[1418,470,207,213,212,0.0043759],[1654,470,220,213,212,0.0043979]]],
 "h5-0":[1408,627,[[2,2,172,152,151,0.00587],[178,2,160,153,152,0.0057732],[354,2,156,155,154,0.0058051],[530,2,139,154,153,0.0058051],[706,2,172,154,153,0.005903],[882,2,157,154,153,0.0058374],[1058,2,163,148,147,0.0060738],[1234,2,128,154,153,0.0064865],[2,161,156,153,152,0.0056757],[178,161,156,152,151,0.0058774],[354,161,156,152,151,0.0059659],[530,161,155,152,151,0.0060009],[706,161,156,153,152,0.0059872],[882,161,162,153,152,0.0059872],[1058,161,160,153,152,0.0059872],[1234,161,146,152,151,0.00596],[2,318,156,155,155,0.0059063],[178,318,156,155,155,0.0058667],[354,318,156,155,154,0.0058406],[530,318,155,155,154,0.0058406],[706,318,156,154,153,0.0058667],[882,318,152,154,153,0.0058667],[1058,318,160,154,153,0.0058537],[1234,318,156,154,153,0.0059063],[2,477,156,145,144,0.0060984],[178,477,156,147,146,0.0060984],[354,477,156,147,146,0.0060843],[530,477,155,148,147,0.0060702],[706,477,156,147,146,0.0060562],[882,477,156,148,147,0.0060781],[1058,477,156,147,146,0.0061386],[1234,477,156,148,147,0.0061314]]],
 "h5-1":[1416,629,[[2,2,173,152,151,0.0058414],[179,2,160,153,152,0.0057772],[356,2,156,155,154,0.0057772],[533,2,140,153,152,0.0058741],[710,2,170,154,153,0.0058741],[887,2,158,154,153,0.0058741],[1064,2,160,146,145,0.0061493],[1241,2,130,155,154,0.0064516],[2,161,156,154,153,0.0057143],[179,161,156,151,150,0.005988],[356,161,156,152,151,0.0060414],[533,161,155,152,150,0.0060729],[710,161,156,153,152,0.006031],[887,161,162,153,152,0.006031],[1064,161,159,153,152,0.0060172],[1241,161,147,153,152,0.0059761],[2,319,156,155,154,0.0059625],[179,319,156,155,154,0.0059088],[356,319,156,155,154,0.0058824],[533,319,158,154,153,0.0059222],[710,319,157,154,153,0.0059222],[887,319,160,154,153,0.0059222],[1064,319,152,154,153,0.0059222],[1241,319,152,155,154,0.0059625],[2,478,156,149,148,0.0061011],[179,478,156,148,147,0.0061439],[356,478,156,149,147,0.0061296],[533,478,155,149,148,0.0061296],[710,478,156,149,148,0.0061011],[887,478,156,149,147,0.0061332],[1064,478,156,149,148,0.0061547],[1241,478,156,148,147,0.0062687]]],
 "h6":[1880,695,[[2,2,155,147,146,0.0062361],[237,2,154,147,146,0.0062361],[472,2,155,147,146,0.0062361],[707,2,155,147,146,0.0062733],[942,2,155,147,146,0.006311],[1177,2,154,146,145,0.0064269],[1412,2,155,145,144,0.0064665],[1647,2,155,146,145,0.0064665],[2,153,156,160,160,0.0059155],[237,153,156,160,159,0.0060729],[472,153,156,160,159,0.0061947],[707,153,155,160,159,0.0063006],[942,153,156,160,160,0.0061819],[1177,153,156,160,159,0.0060536],[1412,153,156,160,159,0.006012],[1647,153,156,160,159,0.0059983],[2,317,156,157,157,0.0060536],[237,317,156,157,157,0.0060958],[472,317,145,157,157,0.0061386],[707,317,166,157,157,0.0062556],[942,317,156,157,157,0.0063927],[1177,317,156,157,157,0.0065461],[1412,317,156,157,157,0.0065789],[1647,317,156,157,157,0.0066667],[2,478,220,214,213,0.0041379],[237,478,219,214,213,0.0042135],[472,478,219,214,213,0.0042726],[707,478,221,214,213,0.0041335],[942,478,220,214,213,0.0041076],[1177,478,231,214,213,0.0040992],[1412,478,208,215,213,0.0041658],[1647,478,220,214,213,0.0042211]]],
 "h6-0":[1288,621,[[2,2,156,151,150,0.005949],[163,2,156,153,151,0.005949],[324,2,157,152,151,0.0059829],[485,2,156,151,151,0.005949],[646,2,156,139,139,0.006383],[807,2,156,151,150,0.0061947],[968,2,157,150,149,0.0063444],[1129,2,156,151,150,0.006383],[2,159,156,151,150,0.0058741],[163,159,156,150,149,0.005884],[324,159,157,150,149,0.0058725],[485,159,156,150,149,0.0058626],[646,159,156,149,148,0.005889],[807,159,156,149,148,0.0059155],[968,159,157,149,148,0.0058758],[1129,159,156,149,148,0.0058758],[2,314,156,152,151,0.0058496],[163,314,156,152,150,0.0058366],[324,314,157,153,152,0.0058107],[485,314,156,153,152,0.0058236],[646,314,156,153,152,0.0058236],[807,314,156,153,152,0.0058236],[968,314,157,153,152,0.0057851],[1129,314,156,153,152,0.0057979],[2,471,156,148,147,0.0058626],[163,471,156,148,147,0.0058758],[324,471,157,147,146,0.0059289],[485,471,156,147,146,0.0059693],[646,471,156,147,146,0.0059693],[807,471,156,148,147,0.0059591],[968,471,157,148,147,0.0059795],[1129,471,156,148,147,0.0059574]]],
 "h6-1":[1288,623,[[2,2,156,152,151,0.0059155],[163,2,156,153,152,0.005949],[324,2,157,152,151,0.0059829],[485,2,156,152,151,0.005949],[646,2,156,140,140,0.0063444],[807,2,156,152,151,0.0061947],[968,2,157,151,150,0.0063444],[1129,2,156,152,150,0.006383],[2,159,156,153,152,0.0059574],[163,159,156,151,150,0.0059676],[324,159,157,152,150,0.0059558],[485,159,156,151,150,0.0059322],[646,159,156,151,150,0.0059322],[807,159,156,151,150,0.0059456],[968,159,157,151,150,0.0059456],[1129,159,156,151,150,0.0059188],[2,316,156,152,151,0.0058923],[163,316,156,151,150,0.0058923],[324,316,157,152,151,0.0058923],[485,316,156,152,151,0.0058923],[646,316,156,152,151,0.0058791],[807,316,156,152,151,0.0058791],[968,316,157,152,151,0.0058659],[1129,316,156,153,152,0.0058528],[2,473,156,148,147,0.0059322],[163,473,156,148,147,0.0059727],[324,473,157,147,147,0.0060137],[485,473,156,147,146,0.0060276],[646,473,156,147,147,0.0060276],[807,473,156,148,147,0.0060224],[968,473,157,148,147,0.0060659],[1129,473,156,148,147,0.0060432]]],
 "h7":[1880,662,[[2,2,155,145,144,0.0062593],[237,2,154,143,142,0.0064122],[472,2,155,143,142,0.0064122],[707,2,155,143,142,0.0064122],[942,2,155,143,142,0.0064122],[1177,2,154,143,142,0.0064516],[1412,2,155,143,142,0.0064915],[1647,2,155,143,142,0.0064516],[2,151,156,150,150,0.0062687],[237,151,156,150,150,0.006383],[472,151,156,150,150,0.00669],[707,151,155,150,150,0.0068093],[942,151,156,150,150,0.0066879],[1177,151,156,150,150,0.0064895],[1412,151,156,150,150,0.0064895],[1647,151,156,150,150,0.0064576],[2,305,156,139,138,0.0067394],[237,305,152,139,138,0.0068449],[472,305,149,139,138,0.006827],[707,305,166,140,138,0.006917],[942,305,156,139,138,0.007047],[1177,305,156,139,138,0.0072289],[1412,305,156,139,138,0.0073607],[1647,305,156,139,138,0.0073684],[2,449,220,211,210,0.0041791],[237,449,219,211,210,0.004216],[472,449,220,211,210,0.0043823],[707,449,220,211,210,0.0041799],[942,449,220,211,210,0.0041667],[1177,449,231,211,210,0.0041568],[1412,449,208,211,210,0.0041371],[1647,449,220,211,210,0.004264]]],
 "h7-0":[1312,618,[[2,2,157,151,150,0.0059701],[166,2,155,151,150,0.0060388],[330,2,160,151,151,0.0059364],[494,2,158,150,150,0.0060043],[658,2,160,150,150,0.0060043],[822,2,154,151,150,0.0060738],[986,2,153,151,150,0.0060388],[1150,2,141,151,150,0.0060738],[2,157,155,150,149,0.0062687],[166,157,154,150,149,0.0062874],[330,157,155,150,149,0.0062352],[494,157,155,150,149,0.006192],[658,157,155,150,149,0.0061484],[822,157,154,150,149,0.0060773],[986,157,155,150,149,0.0060632],[1150,157,155,150,149,0.0060632],[2,311,155,150,149,0.0060353],[166,311,154,150,149,0.0060215],[330,311,155,150,149,0.0060215],[494,311,155,150,149,0.0060077],[658,311,155,150,149,0.0060215],[822,311,154,150,149,0.0060215],[986,311,155,150,149,0.0060215],[1150,311,155,150,149,0.0060215],[2,465,155,151,150,0.0060215],[166,465,154,151,150,0.006192],[330,465,155,151,150,0.0062066],[494,465,155,151,150,0.006192],[658,465,155,150,149,0.0061774],[822,465,154,151,150,0.0061404],[986,465,155,150,149,0.0061475],[1150,465,155,150,149,0.0061314]]],
 "h7-1":[1312,617,[[2,2,157,151,150,0.0060432],[166,2,155,151,151,0.0060086],[330,2,160,151,150,0.0060432],[494,2,158,151,151,0.0059744],[658,2,160,151,150,0.0060086],[822,2,154,151,150,0.0060781],[986,2,153,151,150,0.0060781],[1150,2,141,151,150,0.0060432],[2,157,155,149,148,0.0063636],[166,157,154,149,148,0.0063291],[330,157,152,150,149,0.0062463],[494,157,158,150,149,0.0062075],[658,157,155,149,148,0.0061493],[822,157,154,150,149,0.0060923],[986,157,155,150,149,0.0060923],[1150,157,155,149,148,0.0060781],[2,311,155,150,149,0.0060501],[166,311,154,150,149,0.0060224],[330,311,155,150,149,0.0060362],[494,311,155,149,148,0.0060362],[658,311,155,150,149,0.0060362],[822,311,154,150,149,0.0060501],[986,311,155,150,149,0.0060362],[1150,311,155,149,148,0.0060501],[2,465,155,150,149,0.0060501],[166,465,154,150,149,0.0062075],[330,465,155,150,149,0.0062075],[494,465,155,150,149,0.0062222],[658,465,155,150,149,0.0062075],[822,465,154,150,149,0.0061983],[986,465,155,150,149,0.0061529],[1150,465,155,150,149,0.0061765]]],
 "h8":[2168,699,[[2,2,177,155,154,0.0058824],[273,2,177,155,154,0.0059155],[544,2,177,155,154,0.0059829],[815,2,178,155,154,0.006087],[1086,2,177,155,154,0.0061584],[1357,2,177,155,154,0.0061584],[1628,2,177,155,154,0.0061224],[2,2,177,155,154,0.0058824],[2,161,156,156,155,0.0057534],[273,161,155,156,156,0.0057613],[544,161,156,156,155,0.0058939],[815,161,155,156,155,0.0059829],[1086,161,156,156,155,0.0060241],[1357,161,156,156,155,0.0060103],[1628,161,162,156,155,0.0059022],[1899,161,149,156,155,0.0058107],[2,321,146,155,154,0.0061368],[273,321,142,155,154,0.0061224],[544,321,197,154,153,0.0061656],[815,321,137,155,153,0.0061947],[1086,321,156,155,154,0.0061511],[1357,321,156,155,154,0.0061874],[1628,321,155,155,154,0.0062149],[1899,321,156,155,154,0.006087],[2,480,220,217,216,0.0041584],[273,480,219,216,215,0.0042],[544,480,220,216,215,0.004233],[815,480,220,216,215,0.0042339],[1086,480,201,217,215,0.0041866],[1357,480,191,217,215,0.0042666],[1628,480,267,216,215,0.0043148],[1899,480,220,217,216,0.0042]]],
 "h8-0":[1376,618,[[2,2,155,148,148,0.0062687],[174,2,154,149,148,0.0061947],[346,2,155,149,148,0.0063063],[518,2,155,148,148,0.0062687],[690,2,155,148,148,0.0062687],[862,2,154,144,143,0.0064615],[1034,2,155,148,147,0.0062687],[1206,2,155,139,139,0.0066246],[2,155,155,151,150,0.0058741],[174,155,154,151,150,0.0061207],[346,155,155,151,150,0.0061801],[518,155,155,151,150,0.0061296],[690,155,155,151,150,0.0061296],[862,155,154,151,150,0.0060034],[1034,155,155,151,150,0.0059897],[1206,155,155,151,150,0.0059356],[2,310,155,152,151,0.0059625],[174,310,154,152,151,0.0060034],[346,310,155,152,151,0.0060449],[518,310,155,152,151,0.0061153],[690,310,155,152,151,0.0061584],[862,310,168,152,151,0.006202],[1034,310,146,152,150,0.0063215],[1206,310,150,151,150,0.0063215],[2,466,155,150,149,0.0063063],[174,466,154,150,149,0.0063063],[346,466,155,150,149,0.0062612],[518,466,155,150,149,0.006202],[690,466,155,150,149,0.0061011],[862,466,154,150,149,0.006087],[1034,466,155,150,149,0.0060536],[1206,466,155,150,149,0.006087]]],
 "h8-1":[1376,618,[[2,2,155,148,147,0.0060825],[174,2,154,149,148,0.0060475],[346,2,156,149,148,0.0060475],[518,2,154,148,148,0.0060475],[690,2,156,148,148,0.0060129],[862,2,155,143,142,0.0063396],[1034,2,153,147,146,0.0062268],[1206,2,155,138,138,0.0065779],[2,155,155,151,150,0.0058333],[174,155,154,151,150,0.0061314],[346,155,155,151,150,0.0061783],[518,155,155,151,150,0.0061892],[690,155,155,151,150,0.0061747],[862,155,154,151,150,0.0060466],[1034,155,155,151,150,0.0059914],[1206,155,155,151,150,0.0059507],[2,310,155,152,151,0.0060051],[174,310,154,152,151,0.0060466],[346,310,155,152,151,0.0060606],[518,310,155,152,151,0.0061171],[690,310,155,152,151,0.0061892],[862,310,168,152,151,0.0062185],[1034,310,152,152,151,0.0063234],[1206,310,144,151,150,0.006354],[2,466,155,150,149,0.0063234],[174,466,154,150,149,0.0063387],[346,466,155,150,149,0.0062931],[518,466,155,150,149,0.006263],[690,466,155,150,149,0.0061747],[862,466,154,150,149,0.0061314],[1034,466,155,150,149,0.0061656],[1206,466,155,150,149,0.0060432]]],
 "h9":[2368,683,[[2,2,177,149,148,0.0062407],[298,2,177,148,147,0.006278],[594,2,177,148,147,0.0063158],[890,2,178,148,147,0.006354],[1186,2,177,148,147,0.0063158],[1482,2,177,148,147,0.006354],[1778,2,177,148,147,0.006354],[2,2,177,149,148,0.0062407],[2,155,156,154,154,0.006],[298,155,155,154,154,0.0061638],[594,155,156,154,154,0.0062931],[890,155,155,154,153,0.0063291],[1186,155,156,154,153,0.0063291],[1482,155,156,154,153,0.0063291],[1778,155,155,154,154,0.0062537],[2074,155,156,154,154,0.0062241],[2,313,145,151,149,0.0063907],[298,313,175,150,149,0.0063907],[594,313,151,150,149,0.0064378],[890,313,151,150,149,0.0065015],[1186,313,156,150,149,0.0064695],[1482,313,156,150,149,0.0065748],[1778,313,155,150,149,0.0065666],[2074,313,156,150,149,0.0064122],[2,468,220,213,212,0.0041584],[298,468,219,213,212,0.0041816],[594,468,220,212,211,0.004284],[890,468,220,213,211,0.0043384],[1186,468,191,213,212,0.0041996],[1482,468,292,212,211,0.004365],[1778,468,176,213,212,0.004329],[2074,468,220,213,212,0.0042]]],
 "h9-0":[1424,597,[[2,2,170,146,145,0.0061404],[180,2,159,146,145,0.0061404],[358,2,160,145,145,0.0061404],[536,2,161,145,144,0.006213],[714,2,165,146,145,0.0061404],[892,2,159,144,143,0.006213],[1070,2,162,144,143,0.006213],[1248,2,160,138,138,0.0064024],[2,152,162,150,149,0.0062222],[180,152,162,150,149,0.0063177],[358,152,162,150,149,0.0062724],[536,152,162,150,149,0.006191],[714,152,162,150,149,0.0062057],[892,152,162,150,149,0.006191],[1070,152,162,150,149,0.0061047],[1248,152,162,150,150,0.0059795],[2,306,162,143,142,0.0062057],[180,306,162,142,141,0.0062649],[358,306,154,142,141,0.0062649],[536,306,161,141,140,0.0063253],[714,306,162,142,141,0.0063869],[892,306,158,143,142,0.006295],[1070,306,163,142,141,0.0063559],[1248,306,174,143,142,0.0064024],[2,453,162,141,140,0.0062057],[180,453,162,141,140,0.0062057],[358,453,162,141,140,0.006162],[536,453,162,141,140,0.0061475],[714,453,162,141,140,0.006162],[892,453,162,141,140,0.0061529],[1070,453,162,141,140,0.0061421],[1248,453,162,142,141,0.006]]],
 "h9-1":[1424,601,[[2,2,170,147,146,0.0061047],[180,2,159,147,146,0.0061404],[358,2,161,146,145,0.0061765],[536,2,159,145,145,0.0061765],[714,2,164,147,146,0.0061404],[892,2,162,145,144,0.0061765],[1070,2,161,145,144,0.0061765],[1248,2,160,138,137,0.0064417],[2,153,162,151,150,0.0063158],[180,153,162,151,150,0.0063406],[358,153,162,151,150,0.0063425],[536,153,162,151,150,0.0062837],[714,153,162,151,150,0.0062837],[892,153,162,151,150,0.0062537],[1070,153,162,151,150,0.0061801],[1248,153,162,151,151,0.0060519],[2,308,162,144,143,0.0062687],[180,308,162,144,143,0.0062987],[358,308,154,143,142,0.0063291],[536,308,162,142,141,0.0063907],[714,308,161,144,143,0.0064536],[892,308,157,144,143,0.0063598],[1070,308,164,144,143,0.0064378],[1248,308,174,143,142,0.0064855],[2,456,162,142,141,0.0062837],[180,456,162,142,141,0.0063139],[358,456,162,142,141,0.0062537],[536,456,162,142,141,0.0062389],[714,456,162,142,141,0.0062537],[892,456,162,142,141,0.0062444],[1070,456,162,142,141,0.0062333],[1248,456,162,143,142,0.0061765]]],
 "h10":[2176,652,[[2,2,177,149,148,0.0060086],[274,2,177,149,148,0.0060086],[546,2,177,150,149,0.0060086],[818,2,178,149,148,0.0060432],[1090,2,177,149,148,0.0060781],[1362,2,177,149,148,0.0060781],[1634,2,177,149,148,0.0060432],[2,2,177,149,148,0.0060086],[2,156,156,142,141,0.0064615],[274,156,155,142,141,0.0065056],[546,156,156,142,141,0.0065523],[818,156,155,142,140,0.0065924],[1090,156,156,142,141,0.0065106],[1362,156,156,142,140,0.0064785],[1634,156,155,141,140,0.0064945],[1906,156,156,141,140,0.0064467],[2,302,123,131,130,0.0064785],[274,302,214,130,129,0.0065431],[546,302,142,130,129,0.0065594],[818,302,154,130,129,0.0065924],[1090,302,145,130,129,0.006609],[1362,302,156,130,129,0.006633],[1634,302,155,131,129,0.0066624],[1906,302,156,131,130,0.0064615],[2,437,220,213,212,0.0041176],[274,437,219,213,212,0.0041741],[546,437,220,213,212,0.0042017],[818,437,204,213,212,0.0042527],[1090,437,218,213,212,0.0041064],[1362,437,189,213,212,0.004257],[1634,437,268,213,212,0.0041741],[1906,437,220,213,212,0.0041379]]],
 "h10-0":[1344,625,[[2,2,158,148,147,0.0061224],[170,2,155,149,148,0.006087],[338,2,154,145,144,0.0062315],[506,2,155,139,139,0.006422],[674,2,155,148,147,0.0061224],[842,2,154,148,147,0.0063444],[1010,2,152,148,147,0.0063063],[1178,2,155,147,146,0.0063063],[2,155,155,159,158,0.0059155],[170,155,154,159,158,0.006038],[338,155,155,158,157,0.0059659],[506,155,155,158,157,0.00596],[674,155,155,157,156,0.0059735],[842,155,154,158,157,0.0058799],[1010,155,155,158,157,0.0058537],[1178,155,155,158,157,0.0058148],[2,318,155,150,149,0.0060146],[170,318,154,149,148,0.0060423],[338,318,148,149,148,0.0060146],[506,318,149,150,149,0.0059872],[674,318,164,150,148,0.0060423],[842,318,155,150,149,0.0061993],[1010,318,156,150,149,0.0062139],[1178,318,157,150,148,0.0062435],[2,472,155,146,145,0.0061847],[170,472,154,149,148,0.0061412],[338,472,155,148,147,0.0061557],[506,472,155,148,147,0.0061269],[674,472,155,149,148,0.0060702],[842,472,154,150,149,0.0060781],[1010,472,155,151,150,0.0060051],[1178,472,155,150,149,0.0060432]]],
 "h10-1":[1352,621,[[2,2,159,147,146,0.0061629],[171,2,155,148,147,0.0061269],[340,2,152,145,144,0.0062733],[509,2,155,139,139,0.0064665],[678,2,156,148,147,0.0061269],[847,2,154,147,146,0.0063878],[1016,2,152,147,146,0.0063878],[1185,2,155,147,146,0.006311],[2,154,155,157,156,0.0059574],[171,154,154,156,155,0.0060327],[340,154,155,156,155,0.0059339],[509,154,155,156,154,0.0059727],[678,154,155,156,155,0.0059188],[847,154,154,156,155,0.0058791],[1016,154,155,156,155,0.0058398],[1185,154,155,156,155,0.005814],[2,315,155,150,148,0.0060137],[171,315,154,149,148,0.0060137],[340,315,148,149,148,0.0059863],[509,315,150,149,148,0.0059863],[678,315,165,149,148,0.0059863],[847,315,153,149,148,0.0062278],[1016,315,158,149,148,0.006213],[1185,315,155,149,148,0.0062278],[2,469,155,146,145,0.0061692],[171,469,154,148,147,0.006126],[340,469,155,148,147,0.006126],[509,469,155,148,147,0.006126],[678,469,155,149,148,0.0060694],[847,469,154,150,148,0.0060905],[1016,469,155,150,149,0.0060327],[1185,469,155,150,149,0.0059574]]],
 "h11":[2392,670,[[2,2,177,148,147,0.0061856],[301,2,177,148,147,0.0062222],[600,2,177,148,147,0.0062222],[899,2,178,148,147,0.0062222],[1198,2,177,148,147,0.0061856],[1497,2,177,148,147,0.0062222],[1796,2,177,148,147,0.0061856],[2,2,177,148,147,0.0061856],[2,154,156,147,146,0.0059574],[301,154,155,147,146,0.0062426],[600,154,156,147,146,0.0062426],[899,154,155,146,145,0.0062733],[1198,154,156,147,146,0.0061412],[1497,154,156,147,146,0.0061412],[1796,154,155,147,146,0.0060146],[2095,154,156,147,146,0.0059465],[2,305,133,143,142,0.0060009],[301,305,194,144,143,0.0059735],[600,305,146,144,143,0.0061557],[899,305,159,144,143,0.0062139],[1198,305,146,144,143,0.0061847],[1497,305,156,144,143,0.0061947],[1796,305,155,144,143,0.0060711],[2095,305,156,144,143,0.0059155],[2,453,220,215,214,0.0041379],[301,453,219,215,213,0.0041584],[600,453,198,214,213,0.0043605],[899,453,207,214,213,0.0043659],[1198,453,218,215,214,0.0040872],[1497,453,295,215,214,0.004291],[1796,453,181,215,214,0.004355],[2095,453,220,215,214,0.0041584]]],
 "h11-0":[1328,592,[[2,2,158,146,145,0.0065625],[168,2,157,146,145,0.0067742],[334,2,158,146,145,0.0067742],[500,2,158,146,145,0.0067742],[666,2,158,146,145,0.0069079],[832,2,161,146,146,0.0068627],[998,2,154,146,145,0.0067308],[1164,2,158,147,146,0.0065217],[2,153,158,146,145,0.0064615],[168,153,157,146,145,0.0066079],[334,153,158,146,145,0.0066836],[500,153,158,146,145,0.0066131],[666,153,158,146,144,0.0065309],[832,153,157,146,145,0.0065309],[998,153,158,146,145,0.0064985],[1164,153,158,146,144,0.0064034],[2,303,158,142,141,0.0065147],[168,303,157,142,141,0.0065147],[334,303,158,142,141,0.0066466],[500,303,158,142,141,0.0066131],[666,303,156,142,141,0.0066131],[832,303,156,142,141,0.0065965],[998,303,157,142,141,0.0065309],[1164,303,162,142,141,0.0065147],[2,449,158,141,139,0.0065309],[168,449,157,141,140,0.0064985],[334,449,158,141,140,0.00658],[500,449,158,141,140,0.00658],[666,449,158,141,140,0.00658],[832,449,157,141,140,0.0065748],[998,449,158,141,140,0.0066079],[1164,449,158,141,140,0.0065116]]],
 "h11-1":[1328,598,[[2,2,158,147,146,0.0065116],[168,2,157,147,146,0.0066773],[334,2,158,147,146,0.0067633],[500,2,158,147,146,0.0066351],[666,2,158,147,146,0.0068071],[832,2,161,147,146,0.0068071],[998,2,154,147,146,0.0067633],[1164,2,158,147,146,0.0065116],[2,153,158,148,147,0.0064122],[168,153,157,148,147,0.0066142],[334,153,158,148,146,0.0066142],[500,153,158,148,147,0.0066142],[666,153,158,148,147,0.006581],[832,153,157,148,146,0.0065157],[998,153,158,148,147,0.0064835],[1164,153,158,148,147,0.0063733],[2,305,158,144,143,0.0065319],[168,305,157,144,143,0.0065157],[334,305,158,144,143,0.0066646],[500,305,158,144,143,0.0066309],[666,305,157,144,143,0.0066142],[832,305,156,144,143,0.0065319],[998,305,156,144,143,0.0064995],[1164,305,162,144,143,0.0065157],[2,453,158,142,141,0.0065646],[168,453,157,143,142,0.0065157],[334,453,158,143,142,0.0065975],[500,453,158,143,142,0.0065975],[666,453,158,143,142,0.0065975],[832,453,157,143,142,0.0066142],[998,453,158,143,142,0.0066142],[1164,453,158,143,142,0.0064122]]],
 "h12":[1792,674,[[2,2,177,141,140,0.0064615],[226,2,177,141,139,0.0064615],[450,2,177,141,140,0.006422],[674,2,178,141,140,0.006422],[898,2,177,141,140,0.006422],[1122,2,177,141,140,0.0064615],[1346,2,177,141,140,0.0064615],[2,2,177,141,140,0.0064615],[2,147,156,154,153,0.0060432],[226,147,155,153,152,0.0062612],[450,147,156,152,151,0.0065036],[674,147,155,153,152,0.006672],[898,147,156,153,152,0.0069181],[1122,147,156,153,152,0.0066382],[1346,147,155,152,151,0.0063956],[1570,147,156,153,152,0.0060984],[2,305,164,150,149,0.0064427],[226,305,162,151,149,0.0064427],[450,305,152,150,149,0.0065228],[674,305,144,151,149,0.0065553],[898,305,156,150,149,0.0065882],[1122,305,156,150,149,0.0065831],[1346,305,155,150,149,0.0065584],[1570,305,156,150,149,0.0065625],[2,460,220,212,211,0.0041584],[226,460,219,212,211,0.0042831],[450,460,220,211,210,0.0045455],[674,460,220,212,211,0.0042369],[898,460,220,212,211,0.0042029],[1122,460,219,212,211,0.0041592],[1346,460,220,212,211,0.004385],[1570,460,220,212,211,0.004264]]],
 "h12-0":[1368,603,[[2,2,160,147,146,0.0060606],[173,2,161,146,145,0.0061314],[344,2,160,146,146,0.0061314],[515,2,161,144,143,0.0062407],[686,2,160,146,145,0.0062038],[857,2,162,139,138,0.0064319],[1028,2,159,146,145,0.0061314],[1199,2,161,146,145,0.0060958],[2,153,160,148,147,0.0061314],[173,153,161,147,146,0.00625],[344,153,160,147,146,0.006278],[515,153,161,146,145,0.0063167],[686,153,160,146,145,0.0063167],[857,153,161,147,146,0.0062865],[1028,153,160,146,145,0.0063016],[1199,153,161,145,144,0.0063016],[2,305,160,149,148,0.0062715],[173,305,161,148,147,0.0063016],[344,305,159,148,147,0.0063473],[515,305,151,148,147,0.0062715],[686,305,167,148,147,0.0062416],[857,305,166,148,147,0.0062416],[1028,305,162,149,148,0.0062715],[1199,305,158,149,148,0.006332],[2,458,160,143,142,0.0063473],[173,458,161,142,141,0.0063473],[344,458,160,142,141,0.0063473],[515,458,161,141,140,0.0063627],[686,458,160,141,140,0.0063627],[857,458,161,140,140,0.0064536],[1028,458,160,142,141,0.0064319],[1199,458,161,142,141,0.0064615]]],
 "h12-1":[1368,599,[[2,2,160,146,145,0.006065],[173,2,161,145,144,0.0061002],[344,2,160,145,144,0.0061359],[515,2,161,143,142,0.0062084],[686,2,160,145,144,0.0062084],[857,2,162,137,136,0.0064765],[1028,2,159,145,144,0.0061719],[1199,2,161,146,145,0.006065],[2,152,160,146,145,0.0061765],[173,152,161,146,145,0.0062149],[344,152,160,146,145,0.006278],[515,152,161,146,145,0.0062865],[686,152,160,146,145,0.0062715],[857,152,161,146,145,0.0062715],[1028,152,160,145,144,0.0063016],[1199,152,161,145,144,0.0062865],[2,302,160,148,147,0.0063016],[173,302,161,147,146,0.0063167],[344,302,159,148,147,0.0063473],[515,302,151,147,146,0.0063016],[686,302,167,147,146,0.0063016],[857,302,165,148,147,0.0062715],[1028,302,163,149,147,0.0063473],[1199,302,158,148,147,0.0063473],[2,455,160,142,141,0.006332],[173,455,161,141,140,0.0063627],[344,455,160,141,140,0.0063627],[515,455,161,141,140,0.0063627],[686,455,160,140,139,0.0063781],[857,455,161,139,138,0.0064795],[1028,455,160,140,139,0.0064695],[1199,455,161,141,140,0.0064615]]],
 "h13":[1792,679,[[2,2,177,141,139,0.0060432],[226,2,177,140,139,0.0060432],[450,2,177,140,139,0.0060432],[674,2,178,139,138,0.0060781],[898,2,177,140,139,0.0060432],[1122,2,177,140,139,0.0060781],[1346,2,177,140,139,0.0060432],[2,2,177,141,139,0.0060432],[2,147,156,160,159,0.0057931],[226,147,155,158,157,0.0061332],[450,147,156,160,159,0.0064496],[674,147,155,160,159,0.0067427],[898,147,159,160,159,0.0070129],[1122,147,153,160,159,0.0065738],[1346,147,155,160,160,0.0063665],[1570,147,156,160,159,0.0061144],[2,311,176,149,148,0.0065086],[226,311,108,149,148,0.0065903],[450,311,201,149,149,0.0066069],[674,311,137,149,149,0.0066741],[898,311,156,149,149,0.0067082],[1122,311,156,149,148,0.0068027],[1346,311,155,149,149,0.006772],[1570,311,156,149,148,0.0069421],[2,464,220,213,212,0.0040777],[226,464,219,213,212,0.0040976],[450,464,220,213,212,0.004305],[674,464,220,213,212,0.0040976],[898,464,220,213,212,0.0040912],[1122,464,219,213,212,0.0040872],[1346,464,220,213,212,0.0041592],[1570,464,220,213,212,0.0040976]]],
 "h13-0":[1312,628,[[2,2,155,152,151,0.0059914],[166,2,154,150,149,0.0060958],[330,2,155,149,149,0.0060606],[494,2,155,141,141,0.006278],[658,2,155,152,151,0.0060958],[822,2,154,153,152,0.0061674],[986,2,155,153,152,0.0062407],[1150,2,155,150,149,0.006354],[2,159,155,152,151,0.0058741],[166,159,154,152,151,0.0059949],[330,159,155,152,151,0.006012],[494,159,155,152,151,0.0060129],[658,159,155,151,150,0.0060685],[822,159,154,152,150,0.0060545],[986,159,155,152,151,0.0059991],[1150,159,155,152,151,0.0059718],[2,315,155,153,152,0.0059855],[166,315,154,153,152,0.0059991],[330,315,155,153,152,0.0059991],[494,315,155,153,152,0.0059855],[658,315,155,153,152,0.0059855],[822,315,160,153,152,0.0059855],[986,315,149,153,152,0.0059855],[1150,315,155,153,152,0.0059855],[2,472,155,153,152,0.0060129],[166,472,154,154,153,0.0059718],[330,472,155,154,153,0.0059855],[494,472,155,153,152,0.0060267],[658,472,155,154,153,0.0059991],[822,472,154,153,152,0.0060345],[986,472,155,153,152,0.0059625],[1150,472,155,153,152,0.0059574]]],
 "h13-1":[1304,627,[[2,2,155,153,152,0.0059701],[165,2,154,150,149,0.0061448],[328,2,155,149,149,0.0060738],[491,2,155,141,140,0.0063301],[654,2,155,153,151,0.0061448],[817,2,154,153,152,0.0062547],[980,2,155,153,152,0.0062921],[1143,2,155,150,149,0.0063685],[2,159,155,152,151,0.0059574],[165,159,154,152,151,0.0060711],[328,159,155,152,151,0.0060554],[491,159,155,152,151,0.0060423],[654,159,155,152,151,0.0060843],[817,159,154,152,151,0.0060562],[980,159,155,152,151,0.0060146],[1143,159,155,152,151,0.0060009],[2,315,155,153,152,0.0060146],[165,315,154,153,152,0.0060284],[328,315,155,153,152,0.0060146],[491,315,155,153,152,0.0060146],[654,315,155,153,152,0.0060284],[817,315,159,153,152,0.0060146],[980,315,150,153,152,0.0060146],[1143,315,155,153,152,0.0060284],[2,472,155,153,152,0.0060423],[165,472,154,153,152,0.0060009],[328,472,155,153,152,0.0060423],[491,472,155,153,152,0.0060562],[654,472,155,153,152,0.0060423],[817,472,154,153,152,0.0060554],[980,472,155,153,152,0.0059727],[1143,472,155,153,152,0.0059574]]],
 "h14":[1792,665,[[2,2,177,144,143,0.0058906],[226,2,177,144,143,0.0059238],[450,2,177,144,143,0.0059238],[674,2,178,144,143,0.0059574],[898,2,177,144,143,0.0059574],[1122,2,177,144,143,0.0060258],[1346,2,177,144,143,0.0060258],[2,2,177,144,143,0.0058906],[2,150,156,149,148,0.0062687],[226,150,155,148,147,0.0063082],[450,150,156,148,147,0.0066079],[674,150,155,149,148,0.0068482],[898,150,156,149,148,0.0070886],[1122,150,156,149,148,0.0066741],[1346,150,155,149,148,0.0063976],[1570,150,156,149,148,0.0062752],[2,303,163,143,141,0.0063665],[226,303,114,142,141,0.0064447],[450,303,202,142,141,0.0065248],[674,303,143,143,141,0.0066236],[898,303,156,142,141,0.0066572],[1122,303,156,142,141,0.0066079],[1346,303,155,142,141,0.00661],[1570,303,156,142,141,0.0066142],[2,450,220,213,212,0.004058],[226,450,219,212,211,0.0040777],[450,450,220,212,211,0.0042493],[674,450,220,212,211,0.0040777],[898,450,220,212,211,0.0040777],[1122,450,219,212,211,0.0040777],[1346,450,220,213,211,0.0040777],[1570,450,220,213,211,0.0040777]]],
 "h14-0":[1344,622,[[2,2,155,148,147,0.0060958],[170,2,154,145,145,0.0062038],[338,2,155,144,144,0.0060958],[506,2,155,145,145,0.0061314],[674,2,164,146,145,0.0061314],[842,2,151,151,150,0.0060606],[1010,2,152,153,152,0.0062407],[1178,2,152,153,152,0.0061314],[2,159,155,149,148,0.0058333],[170,159,154,149,148,0.0058692],[338,159,155,149,148,0.0058431],[506,159,155,150,149,0.0058341],[674,159,155,150,149,0.0058341],[842,159,154,150,149,0.0058733],[1010,159,155,150,149,0.0058865],[1178,159,155,150,149,0.0058733],[2,313,155,150,149,0.0058733],[170,313,154,150,149,0.0058865],[338,313,155,150,149,0.0058997],[506,313,160,153,152,0.0058471],[674,313,160,153,152,0.0058471],[842,313,149,150,149,0.0058865],[1010,313,150,149,148,0.005913],[1178,313,155,152,151,0.005913],[2,470,155,149,148,0.0058471],[170,470,154,150,149,0.0058471],[338,470,155,149,149,0.0058602],[506,470,155,150,149,0.0058341],[674,470,155,149,148,0.0058471],[842,470,154,150,149,0.0058011],[1010,470,155,146,145,0.0059322],[1178,470,155,146,145,0.0059574]]],
 "h14-1":[1344,622,[[2,2,155,148,147,0.0061002],[170,2,154,145,145,0.0062084],[338,2,155,144,144,0.0061002],[506,2,155,145,145,0.0061719],[674,2,164,146,145,0.0061359],[842,2,151,151,150,0.006065],[1010,2,152,153,151,0.0062827],[1178,2,152,153,152,0.0061719],[2,159,155,149,148,0.0058333],[170,159,154,149,148,0.0058333],[338,159,155,149,148,0.0058333],[506,159,155,150,149,0.0058204],[674,159,155,150,149,0.0058204],[842,159,154,150,149,0.0058463],[1010,159,155,150,150,0.0058594],[1178,159,155,150,149,0.0058594],[2,313,155,150,149,0.0058594],[170,313,154,150,149,0.0058725],[338,313,155,150,149,0.0058725],[506,313,160,153,152,0.0058333],[674,313,161,153,152,0.0058333],[842,313,148,151,151,0.0058463],[1010,313,150,149,148,0.0059255],[1178,313,155,151,151,0.0058989],[2,470,155,149,148,0.0058333],[170,470,154,149,149,0.0058463],[338,470,155,149,148,0.0058594],[506,470,155,150,149,0.0058204],[674,470,155,148,147,0.0058463],[842,470,154,149,149,0.0057915],[1010,470,155,146,145,0.0059272],[1178,470,155,146,145,0.0059574]]],
 "h15":[1792,661,[[2,2,177,146,145,0.0058496],[226,2,177,146,145,0.0059155],[450,2,177,146,145,0.0059155],[674,2,178,146,145,0.0059155],[898,2,177,146,145,0.005949],[1122,2,177,146,145,0.0059829],[1346,2,177,146,145,0.0058496],[2,2,177,146,145,0.0058496],[2,152,156,143,142,0.0061765],[226,152,155,143,142,0.0062149],[450,152,156,143,142,0.0066667],[674,152,155,144,142,0.0067906],[898,152,156,144,143,0.0069525],[1122,152,156,144,143,0.0065207],[1346,152,155,143,142,0.006332],[1570,152,156,144,143,0.0061828],[2,300,171,142,141,0.0062268],[226,300,158,142,141,0.0062416],[450,300,156,143,142,0.006425],[674,300,137,143,142,0.0064885],[898,300,156,142,141,0.0065207],[1122,300,156,142,141,0.0065056],[1346,300,155,143,142,0.0064695],[1570,300,156,143,142,0.0065625],[2,447,220,212,211,0.0040191],[226,447,219,211,210,0.0040431],[450,447,220,212,211,0.0042169],[674,447,220,212,211,0.0040455],[898,447,220,212,210,0.0040643],[1122,447,219,212,211,0.004058],[1346,447,220,212,210,0.0040729],[1570,447,220,212,210,0.0040976]]],
 "h15-0":[1368,615,[[2,2,155,151,150,0.0060172],[173,2,154,151,150,0.006087],[344,2,155,150,149,0.0061224],[515,2,157,150,150,0.0060172],[686,2,164,150,149,0.006087],[857,2,156,150,149,0.0062315],[1028,2,142,148,147,0.0061947],[1199,2,155,151,150,0.0060519],[2,157,155,149,148,0.0059155],[173,157,154,149,148,0.0059138],[344,157,155,149,148,0.0060432],[515,157,155,149,148,0.0060432],[686,157,155,149,148,0.0060852],[857,157,154,148,147,0.0060293],[1028,157,155,149,148,0.0060017],[1199,157,155,149,148,0.0060155],[2,310,155,151,150,0.005988],[173,310,154,151,150,0.005988],[344,310,155,151,150,0.0059744],[515,310,155,151,150,0.005988],[686,310,151,151,150,0.0060017],[857,310,167,150,149,0.005988],[1028,310,146,151,150,0.0059744],[1199,310,155,151,149,0.0060017],[2,465,155,147,146,0.0060432],[173,465,154,147,146,0.0060571],[344,465,155,147,146,0.0060293],[515,465,155,147,146,0.0060571],[686,465,155,147,146,0.0060571],[857,465,154,148,147,0.0060432],[1028,465,155,148,147,0.0060432],[1199,465,155,146,145,0.0061314]]],
 "h15-1":[1344,615,[[2,2,155,151,150,0.0060519],[170,2,154,151,150,0.006087],[338,2,155,150,149,0.0060519],[506,2,157,150,150,0.0060172],[674,2,164,149,149,0.006087],[842,2,156,150,149,0.0061947],[1010,2,142,148,147,0.0062315],[1178,2,155,150,149,0.0061224],[2,157,155,149,148,0.0060432],[170,157,154,149,148,0.0060536],[338,157,155,149,148,0.006087],[506,157,155,149,148,0.0061153],[674,157,155,149,148,0.0061439],[842,157,154,149,147,0.0061011],[1010,157,155,149,148,0.0060172],[1178,157,155,150,148,0.0060449],[2,311,155,151,150,0.0060172],[170,311,154,151,150,0.006031],[338,311,155,151,150,0.0060449],[506,311,155,151,150,0.0060172],[674,311,159,151,149,0.006031],[842,311,160,151,150,0.0060172],[1010,311,145,151,150,0.006031],[1178,311,155,151,150,0.0060172],[2,466,155,147,146,0.006087],[170,466,154,147,146,0.0060729],[338,466,155,147,146,0.006087],[506,466,155,147,146,0.0061011],[674,466,155,147,146,0.006087],[842,466,154,147,146,0.006087],[1010,466,155,147,146,0.006087],[1178,466,155,145,144,0.0061765]]],
 "g1":[1280,1120,[[2,2,156,156,147.1667,0.006156],[162,2,156,156,147.1667,0.006156],[322,2,156,156,147.1667,0.006156],[482,2,156,156,147.1667,0.006156],[642,2,156,156,147.1667,0.006156],[802,2,156,156,147.1667,0.006156],[962,2,156,156,147.1667,0.006156],[1122,2,156,156,147.1667,0.006156],[2,162,156,156,147.1667,0.006156],[162,162,156,156,147.1667,0.006156],[322,162,156,156,147.1667,0.006156],[482,162,156,156,147.1667,0.006156],[642,162,156,156,147.1667,0.006156],[802,162,156,156,147.1667,0.006156],[962,162,156,156,147.1667,0.006156],[1122,162,156,156,147.1667,0.006156],[2,322,156,156,147.1667,0.006156],[162,322,156,156,147.1667,0.006156],[322,322,156,156,147.1667,0.006156],[482,322,156,156,147.1667,0.006156],[642,322,156,156,147.1667,0.006156],[802,322,156,156,147.1667,0.006156],[962,322,156,156,147.1667,0.006156],[1122,322,156,156,147.1667,0.006156],[2,482,156,156,147.1667,0.006156],[162,482,156,156,147.1667,0.006156],[322,482,156,156,147.1667,0.006156],[482,482,156,156,147.1667,0.006156],[642,482,156,156,147.1667,0.006156],[802,482,156,156,147.1667,0.006156],[962,482,156,156,147.1667,0.006156],[1122,482,156,156,147.1667,0.006156],[2,642,156,156,147.1667,0.006156],[162,642,156,156,147.1667,0.006156],[322,642,156,156,147.1667,0.006156],[482,642,156,156,147.1667,0.006156],[642,642,156,156,147.1667,0.006156],[802,642,156,156,147.1667,0.006156],[962,642,156,156,147.1667,0.006156],[1122,642,156,156,147.1667,0.006156],[2,802,156,156,147.1667,0.006156],[162,802,156,156,147.1667,0.006156],[322,802,156,156,147.1667,0.006156],[482,802,156,156,147.1667,0.006156],[642,802,156,156,147.1667,0.006156],[802,802,156,156,147.1667,0.006156],[962,802,156,156,147.1667,0.006156],[1122,802,156,156,147.1667,0.006156],[2,962,156,156,147.1667,0.006156],[162,962,156,156,147.1667,0.006156],[322,962,156,156,147.1667,0.006156],[482,962,156,156,147.1667,0.006156],[642,962,156,156,147.1667,0.006156],[802,962,156,156,147.1667,0.006156],[962,962,156,156,147.1667,0.006156],[1122,962,156,156,147.1667,0.006156]]],
 "g2":[1792,1210,[[2,2,155,146,145,0.0064765],[226,2,154,145,144,0.0065986],[450,2,155,147,146,0.0064368],[674,2,155,147,146,0.0065167],[898,2,155,147,146,0.0065167],[1122,2,154,147,146,0.0065574],[1346,2,155,147,146,0.0065574],[1570,2,155,147,146,0.0065574],[2,153,156,155,155,0.0061765],[226,153,155,155,154,0.0063025],[450,153,156,155,154,0.0064122],[674,153,155,155,154,0.0064755],[898,153,156,155,153,0.0066225],[1122,153,156,154,153,0.0064596],[1346,153,155,155,154,0.0063656],[1570,153,156,155,154,0.006171],[2,312,156,151,150,0.0064437],[226,312,155,151,150,0.0066393],[450,312,161,151,150,0.00669],[674,312,152,150,149,0.0066393],[898,312,154,151,150,0.0066393],[1122,312,156,151,150,0.0066773],[1346,312,155,151,150,0.0065646],[1570,312,156,151,150,0.0065625],[2,467,220,212,211,0.0042424],[226,467,219,212,211,0.0042424],[450,467,220,212,211,0.0043219],[674,467,220,212,211,0.004298],[898,467,220,212,211,0.0042493],[1122,467,219,212,211,0.0043924],[1346,467,220,212,211,0.0043768],[1570,467,220,212,211,0.0042424],[2,683,156,160,160,0.0069136],[226,683,155,160,159,0.0069136],[450,683,156,160,159,0.0069136],[674,683,155,160,159,0.0069136],[898,683,156,156,156,0.0069136],[1122,683,156,155,155,0.0069136],[1346,683,155,150,150,0.0069136],[1570,683,156,142,142,0.0069136],[2,847,154,146,145,0.0069136],[226,847,157,146,145,0.0069136],[450,847,171,145,144,0.0069136],[674,847,142,144,144,0.0069136],[898,847,154,145,144,0.0069136],[1122,847,156,144,143,0.0069136],[1346,847,155,145,144,0.0069136],[1570,847,156,146,144,0.0069136],[2,997,220,210,209,0.0042211],[226,997,219,210,210,0.0042211],[450,997,220,209,208,0.0042211],[674,997,220,210,209,0.0042211],[898,997,220,211,210,0.0042211],[1122,997,219,209,208,0.0042211],[1346,997,220,211,210,0.0042211],[1570,997,220,208,207,0.0042211]]],
 "g3":[1968,1185,[[2,2,155,144,143,0.0067416],[248,2,154,143,142,0.0067851],[494,2,155,144,143,0.006874],[740,2,155,144,143,0.0068293],[986,2,155,144,143,0.0068293],[1232,2,154,144,143,0.0068293],[1478,2,155,145,144,0.0068293],[1724,2,155,143,142,0.0069193],[2,151,156,147,146,0.0066142],[248,151,155,147,146,0.006816],[494,151,156,147,146,0.0068898],[740,151,155,147,146,0.0067742],[986,151,156,147,146,0.0067394],[1232,151,156,147,146,0.006705],[1478,151,155,147,146,0.0065217],[1724,151,156,147,146,0.0064735],[2,302,156,146,145,0.0065543],[248,302,155,146,145,0.0067394],[494,302,158,146,145,0.0067742],[740,302,154,146,145,0.0068627],[986,302,162,146,145,0.0068627],[1232,302,149,146,145,0.0069193],[1478,302,155,146,145,0.0068583],[1724,302,156,146,145,0.00672],[2,452,220,210,209,0.0042857],[248,452,217,210,209,0.0043442],[494,452,222,209,208,0.0044435],[740,452,212,209,208,0.004287],[986,452,232,209,208,0.0043366],[1232,452,242,209,208,0.0045952],[1478,452,193,210,209,0.0043614],[1724,452,220,211,210,0.0042424],[2,667,156,150,149,0.0064368],[248,667,155,149,148,0.0064368],[494,667,156,148,147,0.0064368],[740,667,155,148,147,0.0064368],[986,667,156,147,146,0.0064368],[1232,667,156,147,145,0.0064368],[1478,667,155,137,135,0.0064368],[1724,667,156,139,139,0.0064368],[2,821,154,141,141,0.0064368],[248,821,123,149,148,0.0064368],[494,821,170,148,147,0.0064368],[740,821,181,149,148,0.0064368],[986,821,156,148,147,0.0064368],[1232,821,150,146,145,0.0064368],[1478,821,155,147,146,0.0064368],[1724,821,156,145,144,0.0064368],[2,974,220,209,208,0.0042748],[248,974,219,208,207,0.0042748],[494,974,220,197,196,0.0042748],[740,974,220,207,206,0.0042748],[986,974,211,208,207,0.0042748],[1232,974,195,207,206,0.0042748],[1478,974,236,206,206,0.0042748],[1724,974,237,208,207,0.0042748]]],
 "g6":celestialCels(),
 "g0":[1280,1120,[[2,2,156,156,147.1667,0.00636],[162,2,156,156,147.1667,0.00636],[322,2,156,156,147.1667,0.00636],[482,2,156,156,147.1667,0.00636],[642,2,156,156,147.1667,0.00636],[802,2,156,156,147.1667,0.00636],[962,2,156,156,147.1667,0.00636],[1122,2,156,156,147.1667,0.00636],[2,162,156,156,147.1667,0.00636],[162,162,156,156,147.1667,0.00636],[322,162,156,156,147.1667,0.00636],[482,162,156,156,147.1667,0.00636],[642,162,156,156,147.1667,0.00636],[802,162,156,156,147.1667,0.00636],[962,162,156,156,147.1667,0.00636],[1122,162,156,156,147.1667,0.00636],[2,322,156,156,147.1667,0.00636],[162,322,156,156,147.1667,0.00636],[322,322,156,156,147.1667,0.00636],[482,322,156,156,147.1667,0.00636],[642,322,156,156,147.1667,0.00636],[802,322,156,156,147.1667,0.00636],[962,322,156,156,147.1667,0.00636],[1122,322,156,156,147.1667,0.00636],[2,482,156,156,147.1667,0.00636],[162,482,156,156,147.1667,0.00636],[322,482,156,156,147.1667,0.00636],[482,482,156,156,147.1667,0.00636],[642,482,156,156,147.1667,0.00636],[802,482,156,156,147.1667,0.00636],[962,482,156,156,147.1667,0.00636],[1122,482,156,156,147.1667,0.00636],[2,642,156,156,147.1667,0.00636],[162,642,156,156,147.1667,0.00636],[322,642,156,156,147.1667,0.00636],[482,642,156,156,147.1667,0.00636],[642,642,156,156,147.1667,0.00636],[802,642,156,156,147.1667,0.00636],[962,642,156,156,147.1667,0.00636],[1122,642,156,156,147.1667,0.00636],[2,802,156,156,147.1667,0.00636],[162,802,156,156,147.1667,0.00636],[322,802,156,156,147.1667,0.00636],[482,802,156,156,147.1667,0.00636],[642,802,156,156,147.1667,0.00636],[802,802,156,156,147.1667,0.00636],[962,802,156,156,147.1667,0.00636],[1122,802,156,156,147.1667,0.00636],[2,962,156,156,147.1667,0.00636],[162,962,156,156,147.1667,0.00636],[322,962,156,156,147.1667,0.00636],[482,962,156,156,147.1667,0.00636],[642,962,156,156,147.1667,0.00636],[802,962,156,156,147.1667,0.00636],[962,962,156,156,147.1667,0.00636],[1122,962,156,156,147.1667,0.00636]]],
 "g5":[1280,1120,[[2,2,156,156,147.1667,0.00636],[162,2,156,156,147.1667,0.00636],[322,2,156,156,147.1667,0.00636],[482,2,156,156,147.1667,0.00636],[642,2,156,156,147.1667,0.00636],[802,2,156,156,147.1667,0.00636],[962,2,156,156,147.1667,0.00636],[1122,2,156,156,147.1667,0.00636],[2,162,156,156,147.1667,0.00636],[162,162,156,156,147.1667,0.00636],[322,162,156,156,147.1667,0.00636],[482,162,156,156,147.1667,0.00636],[642,162,156,156,147.1667,0.00636],[802,162,156,156,147.1667,0.00636],[962,162,156,156,147.1667,0.00636],[1122,162,156,156,147.1667,0.00636],[2,322,156,156,147.1667,0.00636],[162,322,156,156,147.1667,0.00636],[322,322,156,156,147.1667,0.00636],[482,322,156,156,147.1667,0.00636],[642,322,156,156,147.1667,0.00636],[802,322,156,156,147.1667,0.00636],[962,322,156,156,147.1667,0.00636],[1122,322,156,156,147.1667,0.00636],[2,482,156,156,147.1667,0.00636],[162,482,156,156,147.1667,0.00636],[322,482,156,156,147.1667,0.00636],[482,482,156,156,147.1667,0.00636],[642,482,156,156,147.1667,0.00636],[802,482,156,156,147.1667,0.00636],[962,482,156,156,147.1667,0.00636],[1122,482,156,156,147.1667,0.00636],[2,642,156,156,147.1667,0.00636],[162,642,156,156,147.1667,0.00636],[322,642,156,156,147.1667,0.00636],[482,642,156,156,147.1667,0.00636],[642,642,156,156,147.1667,0.00636],[802,642,156,156,147.1667,0.00636],[962,642,156,156,147.1667,0.00636],[1122,642,156,156,147.1667,0.00636],[2,802,156,156,147.1667,0.00636],[162,802,156,156,147.1667,0.00636],[322,802,156,156,147.1667,0.00636],[482,802,156,156,147.1667,0.00636],[642,802,156,156,147.1667,0.00636],[802,802,156,156,147.1667,0.00636],[962,802,156,156,147.1667,0.00636],[1122,802,156,156,147.1667,0.00636],[2,962,156,156,147.1667,0.00636],[162,962,156,156,147.1667,0.00636],[322,962,156,156,147.1667,0.00636],[482,962,156,156,147.1667,0.00636],[642,962,156,156,147.1667,0.00636],[802,962,156,156,147.1667,0.00636],[962,962,156,156,147.1667,0.00636],[1122,962,156,156,147.1667,0.00636]]],
 "g7":celestialCels(),
 "g4":[1280,1120,[[2,2,156,156,147.1667,0.00636],[162,2,156,156,147.1667,0.00636],[322,2,156,156,147.1667,0.00636],[482,2,156,156,147.1667,0.00636],[642,2,156,156,147.1667,0.00636],[802,2,156,156,147.1667,0.00636],[962,2,156,156,147.1667,0.00636],[1122,2,156,156,147.1667,0.00636],[2,162,156,156,147.1667,0.00636],[162,162,156,156,147.1667,0.00636],[322,162,156,156,147.1667,0.00636],[482,162,156,156,147.1667,0.00636],[642,162,156,156,147.1667,0.00636],[802,162,156,156,147.1667,0.00636],[962,162,156,156,147.1667,0.00636],[1122,162,156,156,147.1667,0.00636],[2,322,156,156,147.1667,0.00636],[162,322,156,156,147.1667,0.00636],[322,322,156,156,147.1667,0.00636],[482,322,156,156,147.1667,0.00636],[642,322,156,156,147.1667,0.00636],[802,322,156,156,147.1667,0.00636],[962,322,156,156,147.1667,0.00636],[1122,322,156,156,147.1667,0.00636],[2,482,156,156,147.1667,0.00636],[162,482,156,156,147.1667,0.00636],[322,482,156,156,147.1667,0.00636],[482,482,156,156,147.1667,0.00636],[642,482,156,156,147.1667,0.00636],[802,482,156,156,147.1667,0.00636],[962,482,156,156,147.1667,0.00636],[1122,482,156,156,147.1667,0.00636],[2,642,156,156,147.1667,0.00636],[162,642,156,156,147.1667,0.00636],[322,642,156,156,147.1667,0.00636],[482,642,156,156,147.1667,0.00636],[642,642,156,156,147.1667,0.00636],[802,642,156,156,147.1667,0.00636],[962,642,156,156,147.1667,0.00636],[1122,642,156,156,147.1667,0.00636],[2,802,156,156,147.1667,0.00636],[162,802,156,156,147.1667,0.00636],[322,802,156,156,147.1667,0.00636],[482,802,156,156,147.1667,0.00636],[642,802,156,156,147.1667,0.00636],[802,802,156,156,147.1667,0.00636],[962,802,156,156,147.1667,0.00636],[1122,802,156,156,147.1667,0.00636],[2,962,156,156,147.1667,0.00636],[162,962,156,156,147.1667,0.00636],[322,962,156,156,147.1667,0.00636],[482,962,156,156,147.1667,0.00636],[642,962,156,156,147.1667,0.00636],[802,962,156,156,147.1667,0.00636],[962,962,156,156,147.1667,0.00636],[1122,962,156,156,147.1667,0.00636]]],
 "e0":[1288,548,[[2,2,155,129,129,0.007439],[163,2,154,130,129,0.007439],[324,2,155,129,128,0.007439],[485,2,155,129,128,0.007439],[646,2,156,130,129,0.007439],[807,2,153,130,129,0.007439],[968,2,155,130,129,0.007439],[1129,2,155,130,129,0.007439],[2,136,155,130,129,0.0070115],[163,136,154,130,129,0.0070115],[324,136,155,131,130,0.0070115],[485,136,155,130,129,0.0070115],[646,136,155,130,129,0.0070115],[807,136,154,132,131,0.0070115],[968,136,155,131,130,0.0070115],[1129,136,155,131,130,0.0070115],[2,272,157,133,132,0.0067778],[163,272,153,134,133,0.0067778],[324,272,154,133,132,0.0067778],[485,272,155,131,130,0.0067778],[646,272,155,133,133,0.0067778],[807,272,154,134,133,0.0067778],[968,272,155,133,132,0.0067778],[1129,272,155,134,133,0.0067778],[2,410,155,136,135,0.0069318],[163,410,154,135,134,0.0069318],[324,410,155,136,135,0.0069318],[485,410,155,135,135,0.0069318],[646,410,155,136,136,0.0069318],[807,410,154,136,135,0.0069318],[968,410,155,134,134,0.0069318],[1129,410,155,133,132,0.0069318]]],
 "e1":[1272,617,[[2,2,155,148,146,0.0062205],[161,2,154,147,146,0.0062205],[320,2,155,147,146,0.0062205],[479,2,155,147,146,0.0062205],[638,2,155,147,146,0.0062205],[797,2,154,146,145,0.0062205],[956,2,155,146,145,0.0062205],[1115,2,155,146,145,0.0062205],[2,154,155,148,147,0.0058955],[161,154,154,148,147,0.0058955],[320,154,155,147,146,0.0058955],[479,154,155,149,148,0.0058955],[638,154,155,149,148,0.0058955],[797,154,154,147,146,0.0058955],[956,154,155,149,148,0.0058955],[1115,154,155,149,148,0.0058955],[2,307,155,150,149,0.0066109],[161,307,154,149,148,0.0066109],[320,307,155,150,149,0.0066109],[479,307,155,151,150,0.0066109],[638,307,155,151,150,0.0066109],[797,307,154,149,148,0.0066109],[956,307,155,148,147,0.0066109],[1115,307,155,148,147,0.0066109],[2,462,155,152,151,0.006124],[161,462,154,151,150,0.006124],[320,462,155,153,152,0.006124],[479,462,155,151,150,0.006124],[638,462,155,152,151,0.006124],[797,462,154,153,152,0.006124],[956,462,155,153,152,0.006124],[1115,462,155,153,152,0.006124]]],
 "e2":[1288,630,[[2,2,155,150,149,0.0060498],[163,2,154,150,149,0.0060498],[324,2,155,150,149,0.0060498],[485,2,155,150,149,0.0060498],[646,2,153,149,147,0.0060498],[807,2,156,148,147,0.0060498],[968,2,155,148,147,0.0060498],[1129,2,155,148,147,0.0060498],[2,156,155,153,152,0.0057823],[163,156,154,152,151,0.0057823],[324,156,155,152,151,0.0057823],[485,156,155,153,152,0.0057823],[646,156,155,153,152,0.0057823],[807,156,154,153,152,0.0057823],[968,156,155,153,152,0.0057823],[1129,156,155,153,152,0.0057823],[2,313,155,157,156,0.0064394],[163,313,154,157,157,0.0064394],[324,313,155,157,156,0.0064394],[485,313,155,157,156,0.0064394],[646,313,155,157,156,0.0064394],[807,313,152,157,156,0.0064394],[968,313,157,157,156,0.0064394],[1129,313,155,156,155,0.0064394],[2,474,155,154,153,0.0059441],[163,474,154,153,152,0.0059441],[324,474,155,153,152,0.0059441],[485,474,155,154,153,0.0059441],[646,474,155,154,153,0.0059441],[807,474,154,153,152,0.0059441],[968,474,155,153,152,0.0059441],[1129,474,155,154,153,0.0059441]]],
 "e3":[1312,569,[[2,2,155,133,132,0.0074419],[166,2,154,133,133,0.0074419],[330,2,155,132,132,0.0074419],[494,2,155,132,132,0.0074419],[658,2,152,133,133,0.0074419],[822,2,157,132,132,0.0074419],[986,2,155,134,134,0.0074419],[1150,2,155,133,133,0.0074419],[2,140,155,137,136,0.0066667],[166,140,154,138,137,0.0066667],[330,140,155,137,136,0.0066667],[494,140,155,137,136,0.0066667],[658,140,155,136,135,0.0066667],[822,140,154,137,136,0.0066667],[986,140,155,137,136,0.0066667],[1150,140,155,136,134,0.0066667],[2,282,155,141,140,0.0069945],[166,282,154,142,141,0.0069945],[330,282,160,141,140,0.0069945],[494,282,150,141,141,0.0069945],[658,282,149,141,140,0.0069945],[822,282,160,141,140,0.0069945],[986,282,155,141,141,0.0069945],[1150,282,155,141,140,0.0069945],[2,428,155,133,133,0.0065306],[166,428,154,129,129,0.0065306],[330,428,155,133,132,0.0065306],[494,428,155,134,133,0.0065306],[658,428,155,137,137,0.0065306],[822,428,154,139,138,0.0065306],[986,428,155,138,138,0.0065306],[1150,428,155,138,138,0.0065306]]],
 "e4":[1304,484,[[2,2,155,107,106,0.0067725],[165,2,154,108,107,0.0067725],[328,2,155,109,108,0.0067725],[491,2,155,108,107,0.0067725],[654,2,155,107,106,0.0067725],[817,2,154,108,107,0.0067725],[980,2,159,108,107,0.0067725],[1143,2,151,106,106,0.0067725],[2,115,155,111,110,0.0068085],[165,115,154,112,111,0.0068085],[328,115,155,112,111,0.0068085],[491,115,155,112,111,0.0068085],[654,115,155,111,110,0.0068085],[817,115,154,111,110,0.0068085],[980,115,156,111,110,0.0068085],[1143,115,154,112,111,0.0068085],[2,231,156,118,116,0.007191],[165,231,153,120,119,0.007191],[328,231,155,120,119,0.007191],[491,231,155,118,117,0.007191],[654,231,155,118,117,0.007191],[817,231,154,117,117,0.007191],[980,231,156,118,117,0.007191],[1143,231,154,116,116,0.007191],[2,355,156,120,119,0.0067368],[165,355,153,119,118,0.0067368],[328,355,155,127,127,0.0067368],[491,355,155,119,118,0.0067368],[654,355,155,121,121,0.0067368],[817,355,156,121,121,0.0067368],[980,355,154,119,118,0.0067368],[1143,355,154,118,118,0.0067368]]],
 "e5":[1328,633,[[2,2,155,149,148,0.0059722],[168,2,154,148,148,0.0059722],[334,2,155,149,148,0.0059722],[500,2,155,146,145,0.0059722],[666,2,155,148,147,0.0059722],[832,2,147,147,146,0.0059722],[998,2,162,147,146,0.0059722],[1164,2,155,147,146,0.0059722],[2,155,155,150,149,0.0057912],[168,155,154,151,150,0.0057912],[334,155,155,152,151,0.0057912],[500,155,155,151,150,0.0057912],[666,155,155,150,149,0.0057912],[832,155,154,152,151,0.0057912],[998,155,155,149,148,0.0057912],[1164,155,155,149,148,0.0057912],[2,311,155,153,152,0.0065649],[168,311,154,153,153,0.0065649],[334,311,159,153,152,0.0065649],[500,311,151,153,153,0.0065649],[666,311,155,153,153,0.0065649],[832,311,153,153,153,0.0065649],[998,311,156,153,153,0.0065649],[1164,311,155,153,153,0.0065649],[2,468,155,163,162,0.006121],[168,468,154,163,162,0.006121],[334,468,155,163,162,0.006121],[500,468,155,163,163,0.006121],[666,468,155,163,162,0.006121],[832,468,154,163,162,0.006121],[998,468,155,162,162,0.006121],[1164,468,155,163,162,0.006121]]],
 "e6":[1288,624,[[2,2,155,152,151,0.0061194],[163,2,154,152,151,0.0061194],[324,2,155,154,153,0.0061194],[485,2,155,154,153,0.0061194],[646,2,155,154,153,0.0061194],[807,2,154,153,152,0.0061194],[968,2,155,152,151,0.0061194],[1129,2,155,151,150,0.0061194],[2,160,155,138,137,0.0060294],[163,160,154,139,138,0.0060294],[324,160,155,141,140,0.0060294],[485,160,155,140,138,0.0060294],[646,160,155,138,137,0.0060294],[807,160,154,140,138,0.0060294],[968,160,155,140,139,0.0060294],[1129,160,155,140,139,0.0060294],[2,305,156,161,160,0.0066129],[163,305,149,161,159,0.0066129],[324,305,157,161,160,0.0066129],[485,305,157,161,160,0.0066129],[646,305,155,161,159,0.0066129],[807,305,154,161,160,0.0066129],[968,305,155,160,159,0.0066129],[1129,305,155,160,159,0.0066129],[2,470,155,151,150,0.0062835],[163,470,154,151,150,0.0062835],[324,470,155,152,151,0.0062835],[485,470,155,151,150,0.0062835],[646,470,155,152,151,0.0062835],[807,470,154,152,151,0.0062835],[968,470,155,152,151,0.0062835],[1129,470,155,152,151,0.0062835]]],
 "e7":[1360,639,[[2,2,155,151,150,0.0060284],[172,2,154,152,151,0.0060284],[342,2,155,151,150,0.0060284],[512,2,155,151,150,0.0060284],[682,2,155,151,150,0.0060284],[852,2,150,151,150,0.0060284],[1022,2,166,150,149,0.0060284],[1192,2,148,151,150,0.0060284],[2,158,155,141,140,0.0061151],[172,158,154,143,142,0.0061151],[342,158,155,141,140,0.0061151],[512,158,155,144,143,0.0061151],[682,158,155,143,142,0.0061151],[852,158,154,140,139,0.0061151],[1022,158,155,143,142,0.0061151],[1192,158,155,140,139,0.0061151],[2,306,155,166,165,0.0061818],[172,306,154,166,165,0.0061818],[342,306,155,166,165,0.0061818],[512,306,155,166,166,0.0061818],[682,306,155,166,165,0.0061818],[852,306,154,166,165,0.0061818],[1022,306,155,166,165,0.0061818],[1192,306,155,166,166,0.0061818],[2,476,155,160,159,0.0062044],[172,476,158,160,159,0.0062044],[342,476,158,160,159,0.0062044],[512,476,148,161,160,0.0062044],[682,476,155,160,159,0.0062044],[852,476,154,160,160,0.0062044],[1022,476,155,161,160,0.0062044],[1192,476,155,160,159,0.0062044]]],
};
