
"use strict";
const abyssEntryLoader=(()=>{
 const opening=["scene","courtyard-clean","machine","table","items","commands","hex-badges","quest-emblems","reels/role-0","reels/role-1","reels/role-2","reels/role-3"];
 const combat=["combat-phases","enemy-combat-phases","frames/den0","actors/e0"];
 function lists(state,existingFoes=[]){
  const images=[...opening,...combat];
  if(!state||state.captain==null||Number.isInteger(state.introStep))images.push("captain-0","captain-1","captain-2");
  else images.push("captain-"+state.captain);
  if(state){
   const heroes=(state.heroes??[]).filter(h=>h.pos>=0&&h.pos<15).slice(0,12);
   for(const h of heroes){
    if(typeof actorKey!=="function")continue;
    images.push("actors/"+actorKey(h));
    if(h.god!=null){
     images.push("divine-fx",h.god<4?"ascended":"mythic");
     if(typeof mythSequences!=="undefined"&&mythSequences[h.god]?.art)images.push(mythSequences[h.god].art);
     if(h.god===1||h.god===2||h.god===6)images.push(({1:"moonfall",2:"meteor",6:"phoenix-flight"})[h.god]);
    }
   }
   for(const u of existingFoes.slice(0,12)){
    if(u.variant)images.push("enemies/new-"+u.variant+"-motion");
    else if(u.boss)images.push("motion/"+(16+u.icon));
    else if(u.shooter)images.push("enemies/16-motion");
    else images.push("actors/e"+u.icon);
   }
  }
  return [...new Set(images)];
 }
 function allowed(paths,available){
  return [...new Set(paths)].filter(p=>!available||Object.prototype.hasOwnProperty.call(available,"assets/"+p+".webp"));
 }
 function imageReady(image,ms){
  const canDecode=typeof image?.decode==="function";
  if(image?.naturalWidth&&!canDecode)return Promise.resolve(true);
  if(!image||(image.complete&&!image.naturalWidth))return Promise.resolve(false);
  return new Promise<boolean>(resolve=>{
   let timer,done=false;
   const end=ok=>{
    if(done)return;
    done=true;clearTimeout(timer);
    image.removeEventListener?.("load",onLoad);image.removeEventListener?.("error",fail);
    resolve(ok);
   };
   const okLoad=()=>end(Boolean(image.naturalWidth)),fail=()=>end(false);
   const onLoad=()=>{if(!canDecode)okLoad()};
   image.addEventListener?.("load",onLoad);image.addEventListener?.("error",fail);
   timer=setTimeout(fail,ms);
   // decode warms the bitmap, not just the URL/HTTP cache, where the browser exposes it.
   if(canDecode)image.decode().then(okLoad,()=>{
    if(image.complete)okLoad();
   });
   if(image.complete&&!canDecode)okLoad();
  });
 }
 function afterPaint(frame){
  return new Promise<void>(resolve=>{
   let seen=false;
   const done=()=>{if(seen)return;seen=true;clearTimeout(fallback);resolve()};
   const fallback=setTimeout(done,120);
   if(typeof frame==="function")frame(()=>frame(done));
  });
 }
 async function run(paths,options){
  let next=0,checked=0,loaded=0,stopped=false,timedOut=false;
  const total=paths.length,limit=options.workers??2;
  const post=()=>options.progress?.({checked,loaded,total,timedOut});
  post();
  let timer;
  async function job(){
   while(!stopped&&next<total){
    const path=paths[next++];
    let ok=false;
    try{ok=await imageReady(options.image(path),options.perImage??2400)}catch{}
    if(!stopped){checked++;loaded+=Number(ok);post()}
   }
  }
  await Promise.race([Promise.all(Array.from({length:Math.min(limit,total)},job)),new Promise<void>(resolve=>{
   timer=setTimeout(()=>{timedOut=true;resolve()},options.timeout??5200);
  })]);
  stopped=true;clearTimeout(timer);
  return {checked,loaded,total,timedOut};
 }
 function primeBoss(state){
  if(typeof prepareBossVfx==="function")prepareBossVfx();
 }
 const runes=[[[[16,6],[21,14],[19,22],[16,25],[11,22],[10,18],[13,13],[14,17],[16,6]],[[16,19],[18,23],[16,25],[14,23],[16,19]]],[[[9,10],[23,10],[21,17],[18,20],[14,20],[11,17],[9,10]],[[16,20],[16,25]],[[12,25],[20,25]],[[11,14],[21,14]]],[[[16,8],[19,9],[21,12],[20,16],[18,18],[20,25],[12,25],[14,18],[12,16],[11,12],[13,9],[16,8]]],[[[16,8],[23,11],[22,20],[16,25],[10,20],[9,11],[16,8]],[[13,16],[16,19],[20,13]]],[[[16,7],[18,13],[25,16],[18,19],[16,25],[13,19],[7,16],[13,13],[16,7]],[[16,14],[16,18]],[[14,16],[18,16]]],[[[7,17],[11,13],[16,11],[22,13],[25,17],[22,21],[16,23],[11,21],[7,17]],[[16,13],[19,17],[16,21],[13,17],[16,13]]],[[[9,25],[9,14],[12,9],[16,7],[20,9],[23,14],[23,25],[9,25]],[[16,12],[16,25]],[[16,18],[19,18]]]];
 function litRunes(loaded,total){return total>0?Math.max(0,Math.min(runes.length,Math.floor(runes.length*loaded/total))):0}
 return {lists,allowed,imageReady,afterPaint,run,primeBoss,runes,litRunes};
})();
