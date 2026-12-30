"use strict";
// Download packed media once per tab. Keep compressed bytes; bitmaps are
// allowed to leave the encounter cache on memory-constrained phones.
const mediaLoader=(()=> {
 const slots=(n,fn)=>Array.from({length:n},(_,i)=>fn(i));
 const variants=["brewer","guard","ritual","summoner"];
 const clipKeys=[...variants,"e16"];
 const motionPaths=[
  ...variants.map(v=>"enemies/new-"+v+"-motion"),"enemies/16-motion","enemies/16-walk",
  ...clipKeys.flatMap(k=>["stride/"+k,"stride/attack-"+k])
 ];
 const art=[
  "gear-seals","growth","armory","scene","courtyard-clean","machine","table","items","commands","icons","books","ledger","shop",
  "hex-badges","hex-0","hex-1","quest-emblems","astral-seal","echo-bell","enemy",
  "divine-fx","ascended","mythic","moonfall","meteor","phoenix-flight","moon-stag","lion-king","eclipse","star-koi",
  "combat-phases","enemy-combat-phases","frames/den0","frames/fx0","frames/fx1","frames/fx2","frames/surf",
  ...slots(16,i=>"station-"+i),...slots(3,i=>"captain-"+i),...slots(4,i=>"reels/role-"+i),
  ...slots(16,i=>"actors/h"+i),...slots(8,i=>"actors/g"+i),...slots(8,i=>"actors/e"+i),
  "enemies/16-portrait",...variants.map(v=>"enemies/new-"+v),
  ...["reviewed-motion/h2-p0-r4-walk", "reviewed-motion/h2-p0-r4-attack", "reviewed-motion/h5-p0-r4-walk", "reviewed-motion/h5-p0-r4-attack", "reviewed-motion/h13-p0-r4-walk", "reviewed-motion/h13-p0-r4-attack"],
  ...motionPaths,...motionPaths.map(p=>"lining/"+p.replace("/","-"))
 ];
 const songs=["cellar_clash",...slots(8,i=>"boss_"+String(i+8).padStart(2,"0"))];
 const entries=[...new Set([
  ...art.map(key=>"assets/"+key+".webp"),
  ...songs.map(key=>"assets/music/"+key+".ogg"),
  // Use the same definitions as playback, so a new game cue cannot be missed.
  ...(tavernAudio?.files??[])
 ])];
 const bank=new Map();
 const url=key=>bank.get(key)??key;
 async function load(progress){
  // The installed desktop shell opens file://. Its assets are already local
  // and Chromium does not allow a file:// fetch for these paths.
  if(globalThis.location?.protocol==="file:"){
   for(const path of entries)bank.set(path,path);
   progress(entries.length,entries.length);
   return [];
  }
  const queue=entries.filter(path=>!bank.has(path));
  const failed=[];
  progress(bank.size,entries.length);
  let index=0;
  async function worker(){
   while(index<queue.length){
    const path=queue[index++];
    const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),45000);
    try{
     const response=await fetch(path,{signal:controller.signal,cache:"force-cache"});
     if(!response.ok)throw Error("HTTP "+response.status);
     const blob=await response.blob();
     if(!blob.size)throw Error("Empty media");
     bank.set(path,URL.createObjectURL(blob));
    }catch{failed.push(path)}
    finally{clearTimeout(timeout)}
    progress(bank.size,entries.length);
   }
  }
  await Promise.all(slots(Math.min(queue.length,globalThis.abyssMobileBuild?3:5),worker));
  return failed;
 }
 return {entries,url,load,ready:()=>bank.size===entries.length};
})();

globalThis.abyssWebMedia=mediaLoader;
