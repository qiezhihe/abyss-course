"use strict";
const $=(q:string)=>document.querySelector<HTMLElement>(q),modal=$("#modal") as HTMLDialogElement,page=$("#page");
const webArt=(path)=>abyssWebMedia.url("assets/"+path+".webp");
function actorPortrait(path,index){
 const [width,height,cells]=actorCels[path.slice(7)];
 const [x,y,w,h]=cells[index];
 const bg="background-image:url('"+webArt(path)+"');background-size:"+width/w*100+"% "+height/h*100+"%;background-position:"+x/(width-w)*100+"% "+y/(height-h)*100+"%";
 return '<span class="art" style="'+bg+'"></span>';
}
const art=(n,i=0,cols=4,rows=4)=>n.startsWith("actors/")?actorPortrait(n,i):cols===1?
 '<span class="art" style="background:url(\''+webArt(n)+'\') center/contain no-repeat"></span>':cols===8&&rows!==8?
 '<span class="art" style="background:url(\''+webArt("portraits/"+n+"-"+i)+'\') center 20%/cover no-repeat"></span>':
 '<span class="art" style="background-image:url(\''+webArt(n)+'\');background-size:'+cols*100+'% '+rows*100+'%;background-position:'+i%cols*100/(cols-1)+'% '+Math.floor(i/cols)*100/Math.max(1,rows-1)+'%"></span>';
const btn=(label,fn,cl="")=>`<button class="${cl}" onclick="${fn}">${label}</button>`;
const card=(img,title,desc,fn)=>`<button class="card" onclick="${fn}">${img}<b>${title}</b><small>${desc}</small></button>`;
const cards=a=>'<div class="cards">'+a.join("")+'</div>',who=id=>s.heroes.find(h=>h.uid===id),hn=heroName;
const skillName=b=>`<span style="color:${colors[quality[b.id]]}">${rarity[quality[b.id]]} · ${books[b.id]} · Lv.${b.l}</span>`;
const skillTag=b=>skillName(b)+`<small class="skill-desc">${skillDescription(b)}</small>`;
const hs=h=>(h.god!=null?"神话":rarity[h.r])+" · "+roles[h.c]+" · Lv."+level(h)+(h.path!=null?" · "+promotionName(h)+" "+tier(h)+"转":"");
const roleOption=(role,r,fn)=>btn('<b>'+role+'</b><small>'+rarity[r]+'</small>',fn,'role-option');
const roleList=options=>'<div class="role-list">'+options.join("")+'</div>';

const hexIcon=i=>i>=20?art("gear-seals",i-20,2,2):art("hex-badges",i,4,5);
function hexRack(){
 const slots=seq(hexLimit).map(k=>{
  const id=s.hex[k];
  if(id==null&&k===s.hex.length&&s.spare!=null)return btn(hexIcon(s.spare), "hexPage()", "hex-slot hex-spare").replace("<button ",'<button title="备用组件" aria-label="备用组件" ');
  return id==null?'<span class="hex-slot hex-empty" aria-hidden="true"></span>':
   btn(hexIcon(id), "hexPage()", "hex-slot").replace('<button ', '<button data-hex="'+id+'" title="'+hexx[id]+' · '+hexInfo[id]+'" aria-label="'+hexx[id]+'" ');
 }).join("");
 const shift=s.hex.includes(reelShiftHex)?"移列 "+reelShiftsRemaining()+" 次":"移列未解锁";
 return '<div class="hex-panel"><div class="hex-caption">'+(mythCount()||godRanks().some(Boolean)?btn("神位","divineGallery()","mini"):"")+btn("海克斯 "+(s.hex.length+(s.spare!=null?1:0))+"/"+hexLimit,"hexPage()","mini")+'<span id="hex-live" role="status">'+shift+'</span></div><div class="hex-slots">'+slots+'</div></div>';
}
async function playHexes(ids,token){
 const live=$("#hex-live");
 const status=live?.textContent;
 const used=new Map();
 for(const id of ids){
  if(spinTimer!==token||!live?.isConnected)return;
  const slots=document.querySelectorAll('.hex-slot[data-hex="'+id+'"]');
  const index=used.get(id)??0;
  const slot=slots[index%slots.length];
  used.set(id,index+1);
  if(!slot)continue;
  live.textContent=hexx[id]+" 发动";
  const effect=document.createElement("span");
  effect.className="hex-burst";
  effect.setAttribute("aria-hidden","true");
  effect.textContent="✦";
  slot.append(effect);
  slot.classList.add("hex-active");
  tavernAudio.play("gear");
  await new Promise(resolve=>setTimeout(resolve,380));
  effect.remove();
  slot.classList.remove("hex-active");
 }
 if(live)live.textContent=status;
}
let selected=null,spinTimer=null,feedback="";
function msg(t){tavernAudio.play("warn");$("#toast").textContent=t;$("#toast").classList.add("on");clearTimeout(msg.timer);msg.timer=setTimeout(()=>$("#toast").classList.remove("on"),2100)}
modal.addEventListener("click",e=>{
 if(!(e.target as Node).isConnected)return;
 if(!modal.classList.contains("hero-open")&&!modal.classList.contains("battle-person"))return;
 const surfaces=modal.classList.contains("hero-open")?page.querySelectorAll(".hero-rail,.hero-imprint"):[page];
 const inside=Array.from<Element>(surfaces).some(el=>{const r=el.getBoundingClientRect();return e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom});
 if(e.detail&& !inside)closePage()
});
let backPanel=null;
function closePage(){backPanel=null;modal.close()}function pop(title,body,closable=true){backPanel=null;modal.dataset.closable=String(closable);modal.classList.remove('hero-open','battle-person');page.style.setProperty('--frame',stationFrame(title));page.innerHTML='<div class="head"><h2>'+title+'</h2>'+(closable?btn("返回","backPanel?backPanel():closePage()"):"")+'</div>'+body;if(!modal.open)modal.showModal();modal.oncancel=e=>{if(!closable)e.preventDefault()}}
function update(){save();draw()}function done(){closePage();update()}
function wallet(){return [[4,s.gold,"金币"],[5,s.ticket,"酒馆券"],[6,s.bell,"摇铃券"]].map(([i,v,t])=>'<span class="currency" title="'+t+'">'+art("icons",i)+v+' <small>'+t+'</small></span>').join("")}
function reelSymbol(c){
 if(c===WILD)return '<b class="wild-symbol" title="代替任意兵种">✦</b>';
 return '<img class="reel-symbol" src="'+webArt(c===MYTH?"astral-seal":"reels/role-"+c)+'" alt="'+(c===MYTH?"神印":roles[c])+'" draggable="false">';
}
function reels(g,anim=false,a=wins(g)){let hot=new Set(a.flatMap(i=>lines[i]));return g.map((c,i)=>'<div class="reel '+(hot.has(i)?"hit":"")+'" title="'+(roles[c]||(c===MYTH?'神印':'万能牌'))+'"><span class="'+(anim?"slip":"")+'" style="display:contents">'+reelSymbol(c)+'</span></div>').join("")+'<svg viewBox="0 0 300 300" preserveAspectRatio="none">'+a.map(i=>{let [p,,q]=lines[i];return '<line x1="'+(p%3*100+50)+'" y1="'+(Math.floor(p/3)*100+50)+'" x2="'+(q%3*100+50)+'" y2="'+(Math.floor(q/3)*100+50)+'" stroke="#e8c178" stroke-opacity=".65" stroke-width="2"/>'}).join("")+'</svg>'}
function recruitFigure(h){
 return '<canvas class="seat-figure" data-figure="'+h.uid+'" width="128" height="128" aria-hidden="true"></canvas>';
}
function showRecruit(h){
 const legendary=h.r===3;
 const duration=legendary?1360:720;
 const panel=$("#mapPanel");
 const seat=h.pos<15?null:panel.querySelector(h.pos===99?'[data-hero="'+h.uid+'"]':'[data-position="'+h.pos+'"]');
 const effect=document.createElement("span");
 effect.className="recruit-arrival"+(legendary?" legendary-arrival":"");
 if(!legendary)effect.style.setProperty("--arrival-color",colors[h.r]);
 effect.setAttribute("aria-hidden","true");
 effect.innerHTML=legendary?
  '<span class="legendary-beam"></span><span class="legendary-crown"></span><i></i><i></i><i></i>':
  '<i></i><i></i><i></i>';
 if(seat){
  seat.classList.remove("awaiting-recruit");
  const figure=seat.querySelector(".seat-figure");
  if(!matchMedia("(prefers-reduced-motion: reduce)").matches){
   figure?.animate([{opacity:0,filter:"brightness(1.8)"},{opacity:1,filter:"brightness(1)"}],{duration:legendary?400:280,easing:"ease-out"});
  }
  figure.parentElement.append(effect);
 }else{
  const foot=mountMap.revealRecruit(h);
  const canvas=$("#field");
  effect.style.left=100*foot.x/canvas.clientWidth+"%";
  effect.style.top=100*foot.y/canvas.clientHeight+"%";
  effect.classList.add("field-arrival");
  $("#field-arrivals").append(effect);
 }
 tavernAudio.play("voice"+idOf(h));
 tavernAudio.play(legendary?"legendaryArrival":"heroArrival",legendary?0:[-3,0,3][h.r]);
 setTimeout(()=>effect.remove(),duration-20);
 return duration;
}
function benchCard(h){
 const face=recruitFigure(h);
 return '<span class="bench-face">'+face+'</span><span class="bench-caption"><b>'+hn(h)+'</b><small>'+(h.god!=null?"神话":rarity[h.r])+' · '+(mastery(h)?mastery(h)+' 转':roles[h.c])+'</small></span>';
}
function spot(pos){let h=s.heroes.find(x=>x.pos===pos);return btn(h?(pos>=15?benchCard(h):art(...portrait(h))+'<label>'+hn(h)+'</label>'):pos<15?'<span class="empty">＋</span>':'空席','cellClick('+pos+')','cell '+(selected&&h?.uid===selected?'sel':''))}
function draw(){ setTimeout(showGearAlerts,0); $("#game").classList.remove("roll-busy");bindDevourDrag.cancel?.();let start=s.phase==="start";$("#wallet").innerHTML=wallet()+tavernAudio.button();$("#banner").innerHTML='<span class="k">THE STORMBOUND CHRONICLES</span><h2>'+(start?"雨夜 · 酒馆初会":"第 "+String(s.wave).padStart(2,"0")+" 波　"+(s.wave%5?"地窖来客":"首领之夜"))+'</h2><small>'+(start?"挑选同行者，开启这次远征。":"玩家等级 "+s.level+"　·　经验 "+s.xp+"　·　最高通关 "+profile.best+" 波")+'</small>';
 let counts=classCounts(active());
 $("#game").innerHTML='<div class="columns"><section class="panel"><div class="head"><h2>命运摇奖机</h2>'+btn("招募概率","prob()","mini")+'</div><div class="reels" id="reels">'+reels(s.grid)+'</div><p class="hint">保底油灯 '+(s.pity?"●":"○")+' '+(s.pity===2?"●":"○")+'　·　横、竖或斜向三个同兵种招募一人</p>'+btn("拉下摇杆　"+(s.free?"免费 ×"+s.free:"5 金币"),"spin()","gold wide")+'<p class="hint" id="reveal">'+(s.last?.length?"上盘招募　"+s.last.join("、"):"每盘转动全部九格")+'</p>'+hexRack()+'</section></div><nav>'+[["商店",12,"shop()"],["悬赏",15,"quest()"]].map(([n,i,f])=>btn(art("commands",({"商店":11,"悬赏":10,"海克斯":9})[n])+n,f)).join("")+'</nav><section class="panel head"><div><b>'+(s.q===null?"尚未接单":questNames[s.q])+'</b><p class="hint">'+(s.q===null?"从三张悬赏中挑选一张":questText[s.q]+"　·　"+rewards[s.q])+'　/　满分时限 '+limit()+' 秒</p></div>'+btn('敲钟开战　›'+(s.heroes.some(h=>h.pos===99)?"　临时区 "+s.heroes.filter(h=>h.pos===99).length+" 人":""),"begin()","gold")+'</section>';
 const rail=document.createElement("aside");rail.id="operations";const host=$("#game");rail.append(host.querySelector("nav"),host.querySelector(".columns"));host.prepend(rail);mountMap();rail.insertAdjacentHTML("beforeend",captainPanel());

}
function captainPortrait(id){return '<img class="captain-portrait" src="'+webArt("captain-"+id)+'" alt="'+captains[id][0]+'">'}
function captainSelect(){
 pop("选择远征领队",'<div class="captain-choices">'+captains.map(([name,plus,minus,skill,effect],i)=>'<section>'+captainPortrait(i)+'<h3>'+name+'</h3><p>'+plus+'<br>'+minus+'</p><p>'+skill+' · '+effect+'</p>'+btn("选择"+name,"setCaptain("+i+")")+'</section>').join("")+'</div>',false);
}
function setCaptain(i){if(s.captain!=null||!captains[i])return;s.captain=i;tavernAudio.play("recruit");done();if(s.phase==="prep")prepOffer()}
function honorPage(group=0,selectedId){
 const entries=chronicle.filter(entry=>entry.group===group);
 const entry=entries.find(item=>item.id===selectedId)??entries[0];
 const active=(document.activeElement as HTMLElement)?.dataset.chronicleId;
 const progress=chronicleValue(entry),rank=chronicleRanks(entry);
 const next=entry.targets[rank],limit=entry.targets.at(-1);
 const finished=chronicle.filter(item=>chronicleRanks(item)===item.targets.length).length;
 const earned=chronicle.reduce((sum,item)=>sum+chronicleRanks(item),0);
 const total=chronicle.reduce((sum,item)=>sum+item.targets.length,0);
 const tabs=chronicleGroups.map((name,i)=>'<button type="button" data-chronicle-id="group-'+i+'" aria-pressed="'+(group===i)+'" onclick="honorPage('+i+')">'+name+'</button>').join("");
 const timeline=entries.map(item=>{
  const reached=chronicleRanks(item);
  const status=reached===item.targets.length?"已完成":reached?reached+"/"+item.targets.length+" 阶":"未达成";
  return '<button type="button" class="chronicle-node'+(reached?" earned":"")+'" data-chronicle-id="'+item.id+'" aria-pressed="'+(item===entry)+'" onclick="honorPage('+group+',&quot;'+item.id+'&quot;)"><b>'+item.title+'</b><small>'+status+'</small></button>';
 }).join("");
 const milestones=entry.targets.map((target,i)=>'<li class="'+(i<rank?"earned":"")+'"><span>'+target+'</span><small>'+(i<rank?"已达成":i===rank?"下一阶":"待达成")+'</small></li>').join("");
 const listScroll=page.querySelector(".chronicle-timeline")?.scrollTop??0;
 pop("远征纪事",'<div class="chronicle"><p class="chronicle-summary">成就完成 '+finished+'/'+chronicle.length+'　·　里程碑 '+earned+'/'+total+'　·　最高通关 '+profile.best+' 波</p>'+'<div class="chronicle-tabs" aria-label="成就类别">'+tabs+'</div><div class="chronicle-layout"><section class="chronicle-detail"><h3>'+entry.title+'</h3><p>'+entry.goal+'</p><p class="chronicle-progress">纪录 '+progress+(next?"　/　下一阶 "+next:"　·　已完成")+'</p><progress aria-label="当前成就进度" max="'+(next??limit)+'" value="'+Math.min(progress,next??limit)+'"></progress><ol class="chronicle-milestones">'+milestones+'</ol>'+(rank&&entry.story?'<blockquote>'+entry.story+'</blockquote>':"")+(entry.reward?'<p class="chronicle-reward">'+entry.reward+'</p>':"")+'</section><div class="chronicle-timeline" aria-label="成就时间线">'+timeline+'</div></div></div>');
 if(selectedId)page.querySelector(".chronicle-timeline").scrollTop=listScroll;
 if(active)page.querySelector<HTMLElement>('[data-chronicle-id="'+active+'"]')?.focus({preventScroll:true});
}
function captainPanel(){
 if(s.captain==null)return btn("选择领队","captainSelect()");
 const [name,plus,minus,skill,effect]=captains[s.captain];
 return '<section class="captain-panel">'+captainPortrait(s.captain)+'<div><b>'+name+'</b><small>'+plus+' · '+minus+'</small><small>'+effect+'</small><b>'+orderStatus()+'</b>'+btn(skill,"captainOrder()")+' '+btn("成就","honorPage()")+'</div></section>';
}
function captainOrder(){
 if(s.phase!=="prep"||s.captain==null||s.pendingRoll)return;
 const merchant=s.captain===1;
 if(merchant&&s.wager!=null)return msg("已押"+roles[s.wager]+"，摇一次普通盘即可开奖");
 const options=merchant?roles.map((r,i)=>btn("押"+r,"pickOrder("+i+")")):active().map(h=>btn(hn(h)+" · "+roles[h.c],"pickOrder("+h.uid+")"));
 pop(captains[s.captain][3],'<p>'+captains[s.captain][4]+'</p>'+options.join(" "));
}
function pickOrder(value){
 const result=applyCaptainOrder(value);
 if(result===true)done();else if(result)msg(result);
}
function prepOffer(){
 if(s.openingGift&&s.wave===1){pop("启程赠抽",'<p>每局仅一次。免费招募一名英雄：史诗 65%，传说 20%，稀有 15%。</p>'+btn("免费抽一次","claimOpening()","gold"),false);return}
 if(s.q===null)quest();
}
function claimOpening(){if(spinTimer)return;const result=openingRoll();if(result)animateRoll(result)}
function prob(){pop("招募铭牌",'<p>玩家等级 '+s.level+'　·　每条线独立抽取</p>'+odds().map((n,i)=>'<p>'+rarity[i]+'　'+n.toFixed(1)+'%</p>').join("")+'<p>普通盘连续两盘落空，第三盘保底。特别招募独立保底。以上为等级基础概率，普通盘的海克斯加成在最终连线确认后计入。</p>')}
function quest(){if(s.q!==null){pop("悬赏板",'<p>'+questNames[s.q]+" · "+questText[s.q]+'</p><p>交单奖励　'+rewards[s.q]+'</p>'+btn("换单 · 1 酒馆券","changeQuest()"));return}pop("挑选一张悬赏",cards(s.choices.map((q,i)=>card(art("quest-emblems",q,4,5),["稳妥","挑战","冒险"][i]+" · "+questNames[q],questText[q]+"<br>报酬　"+rewards[q],"takeQuest("+q+")"))))}
function changeQuest(){
 if(s.ticket<1)return msg("需要 1 张酒馆券");
 const old=s.q;
 if(!s.exchangeOffers||s.exchangeOffers.from!==old){
  quests();s.exchangeOffers={from:old,ids:s.choices.filter(q=>q!==old)};save();
 }
 const describe=q=>questNames[q]+" · "+questText[q]+"<br>奖励："+rewards[q];
 pop("更换悬赏 · 1 酒馆券",s.exchangeOffers.ids.map(q=>btn(compareEffects(describe(old),describe(q)),"exchangeQuest("+q+")")).join("")+btn("保留当前悬赏","quest()"));
}
function exchangeQuest(q){
 if(s.ticket<1||s.exchangeOffers?.from!==s.q||!s.exchangeOffers.ids.includes(q))return;
 s.ticket--;delete s.exchangeOffers;takeQuest(q);
}
function takeQuest(q){tavernAudio.play("quest");s.questBench=s.heroes.filter(h=>[15,16].includes(h.pos)).map(h=>h.uid);s.q=q;done()}
function spin(){if(spinTimer)return endSpin();const result=roll();if(!result)return msg("每盘需要 5 金币");animateRoll(result)}
function endSpin(){
 if(spinTimer?.stage!=="spinning")return;
 const result=s.pendingRoll,token={stage:"stopped"};
 spinTimer=token;
 const board=$("#reels");
 board.onclick=null;
 board.innerHTML=reels(result.grid,false,[]);
 finishSpin(result,token);
}
function offerReelShift(token){
 token.stage="choosing";
 const board=$("#reels");
 delete board.dataset.payout;
 $("#reveal").textContent="原盘奖励已发放 · 移动一列，经过该列的中奖线再结算一次";
 const preview=(col,direction)=>{
  if(!hexN(17))return "";
  const grid=s.pendingRoll.grid;
  return " +"+reelShiftLines(shiftedGrid(grid,col,direction),col).length;
 };
 const controls=seq(3).map(col=>'<div><small>第 '+(col+1)+' 列</small>'+
  '<button aria-label="第 '+(col+1)+' 列向上" onclick="chooseReelShift('+col+',-1)">↑'+preview(col,-1)+'</button>'+
  '<button aria-label="第 '+(col+1)+' 列向下" onclick="chooseReelShift('+col+',1)">↓'+preview(col,1)+'</button></div>').join("");
 board.insertAdjacentHTML("afterend",'<div class="reel-shift">'+controls+btn("结束本盘","chooseReelShift()","mini")+'</div>');
}
async function chooseReelShift(col,direction){
 const token=spinTimer;
 if(token?.stage!=="choosing")return;
 const result=s.pendingRoll;
 if(col==null){
  settleRoll();completeSpin(result);return;
 }
 if(!shiftRoll(col,direction))return;
 token.stage="stopped";
 $(".reel-shift").remove();
 const board=$("#reels");
 board.innerHTML=reels(result.grid,false,[]);
 for(const [index,cell] of [...board.querySelectorAll(".reel")].entries()){
  if(index%3===col&&!matchMedia("(prefers-reduced-motion: reduce)").matches){
   cell.firstElementChild.firstElementChild.animate(
    [{transform:"translateY("+(-direction*38)+"%)",opacity:.25},{transform:"translateY(0)",opacity:1}],
    {duration:300,easing:"ease-out"}
   );
  }
 }
 await playHexes([reelShiftHex],token);
 if(spinTimer===token)finishSpin(result,token);
}
function lockRollControls(){
 const game=$("#game");
 game.classList.add("roll-busy");
 for(const button of game.querySelectorAll("button"))button.disabled=true;
 const map=$("#mapPanel");
 if(map)map.inert=true;
}
function completeSpin(result){
 spinTimer=null;draw();
 if(result.ninefold)$("#reveal").append(" · 九格同调 · 八线齐发");
 const gold=(result.baseGold??0)+(!result.basePaid||result.extraLines!=null?(result.hexGold??0):0);
 if(gold)$("#reveal").append(" · 海克斯 +"+gold+" 金币");
 const ticket=Number(!!result.baseTicketPaid)+(!result.basePaid||result.extraLines!=null?(result.hexTicket??0):0);
 if(ticket)$("#reveal").append(" · 酒馆券 +"+ticket);
 finishRecruitment(result);
}
async function finishSpin(result,token){
 token.stage="settling";
 resolveRoll(result);
 save();
 await playHexes(result.postHexes??[],token);
 if(spinTimer!==token)return;
 if(result.canShift)payBaseRoll(result);
 else settleRoll();
 token.stage="revealing";
 token.waiting=new Set(result.recruited.map(h=>h.uid));
 draw();
 lockRollControls();
 const board=$("#reels"),hint=$("#reveal"),won=result.extraLines??wins(result.grid);
 const caption=document.createElement("span");
 hint.replaceChildren(caption);
 let index=0;
 function next(){
  if(spinTimer!==token)return;
  if(index===won.length){
   delete token.waiting;
   if(result.canShift)offerReelShift(token);
   else completeSpin(result);
   return;
  }
  const h=result.recruited[index],line=won[index];index++;
  board.dataset.payout=String(index);
  board.style.setProperty("--line-glow",(3+index*1.5)+"px");
  board.innerHTML=reels(result.grid,false,[line]);
  if(h.god!=null){
   caption.textContent="神位降临 · "+pantheon[h.god].name;
   divineShow(h.god,true);tavernAudio.play("legendaryArrival");setTimeout(next,1250);return;
  }
  caption.textContent=(result.ninefold?"九格同调 · ":"")+((result.extraLines?"额外连线 ":"连线 ")+index+" / "+won.length+"　·　"+(h.god!=null?"神话":rarity[h.r])+" "+names[idOf(h)]+" · Lv."+level(h));
  token.waiting.delete(h.uid);
  setTimeout(next,showRecruit(h));
 }
 next();
}
function finishRecruitment(result){
 if(result.source==="reward")advance();
 if(result.source==="opening")pop("启程招募结果","<p>"+rarity[result.recruited[0].r]+" · "+s.last[0]+"</p>"+btn("继续备战","closePage();prepOffer()"),false);
 if(result.source==="writ")pop("精锐招募令",'<p>'+s.last.join("、")+'</p>'+btn("收下英雄","closePage();prepOffer()"),false);
}
async function animateRoll(result){
 if(!result||spinTimer)return;
 closePage();draw();
 const token={stage:"charging"};
 spinTimer=token;
 lockRollControls();
 if(!result.basePaid)await playHexes(result.preHexes??[],token);
 if(spinTimer!==token)return;
 if(result.basePaid){
  $("#reels").innerHTML=reels(result.grid,false,[]);
  if(result.canShift)offerReelShift(token);
  else finishSpin(result,token);
  return;
 }
 tavernAudio.play("lever");
 const board=$("#reels");
 token.stage="spinning";
 $("#reveal").textContent="转轮滚动中 · 点盘面跳过";
 board.onclick=endSpin;
 board.innerHTML=s.grid.map(()=>'<div class="reel spin-cell"><div class="spin-track"></div></div>').join("");
 // Each column shares one sequence, viewed through three adjacent windows.
 const tracks=[...board.querySelectorAll(".spin-track")];
 const animations=[];
 for(let col=0;col<3;col++){
  const symbols=[...seq(3).map(row=>s.grid[row*3+col]),...seq(8+col*3).map(()=>pick(seq(4))),...seq(3).map(row=>result.grid[row*3+col])];
  for(let row=0;row<3;row++){
   const track=tracks[row*3+col],steps=symbols.length-3;
   track.innerHTML=symbols.slice(row,row+steps+1).map(c=>'<div class="spin-face">'+reelSymbol(c)+'</div>').join("");
   const anim=track.animate([{transform:"translateY(0)"},{transform:"translateY(-"+steps*100+"%)"}],{duration:1500+col*350,easing:"cubic-bezier(.22,.6,.32,1)",fill:"forwards"});
   animations.push(anim.finished);
   if(row===0)anim.onfinish=()=>{if(spinTimer===token)tavernAudio.play("stop")};
  }
 }
 Promise.all(animations).then(()=>{if(spinTimer===token)endSpin()}).catch(()=>{});
}
function intel(){
 const encounter=bossEncounter(s.wave),fs=foes();
 const grid=seq(30).map(i=>{
  const y=Math.floor(i/3),x=i%3,f=fs.find(e=>e.x===x&&e.y===y),h=active().find(h=>h.pos===i-15);
  return '<div class="cell" style="text-align:center;height:46px">'+(f?art(...enemyPortrait(f)):h?art(...portrait(h)):"")+'</div>';
 }).join("");
 const briefing=encounter?'<p><b>'+encounter.title+' · '+encounter.epithet+'</b></p><ul>'+bossGuide(s.wave).map(text=>'<li>'+text+'</li>').join("")+'</ul>':'<p>地窖弩手瞄准后排。铁闩护卫挡住首次命中，裂烛祭徒为附近的敌人治疗。</p>';
 pop(encounter?"首领情报":"敌情与站位",briefing+'<div class="grid3" style="grid-template-columns:repeat(3,1fr)">'+grid+'</div>');
}
function cellClick(p){let h=s.heroes.find(x=>x.pos===p);if(selected){let a=who(selected);if(!a){selected=null;return draw()}if(p<15&&a.pos>=15&&!h&&active().length>=deploymentLimit())return msg("上阵已满，请选择一名英雄交换");if(h)h.pos=a.pos;a.pos=p;tavernAudio.play("place");selected=null;update();return}if(h)heroPage(h.uid);else msg("先点英雄，选择调整位置")}
function mythDetails(h,attributes){
 const id=h.god,g=pantheon[id],sheet=id<4?"ascended":"mythic";
 return `<section style="display:flex;gap:16px;align-items:center">
 <div role="img" aria-label="${g.name}立绘" style="flex:none;width:min(34vw,${id<4?23:30}dvh);aspect-ratio:${id<4?'3/8':'1/2'};background:url(${webArt(sheet)}) ${id%4*100/3}% center/400% 100% no-repeat"></div>
 <div style="flex:1;min-width:0"><strong style="color:${g.color}">${g.seat} · 神话 · Lv.${level(h)}</strong>
 <p>经验 ${h.xp%2}/2　可吸收英雄升级</p>${attributes}
 <h3 style="color:${g.color}">${g.skill}</h3><p>${g.text}</p><small>冷却 ${g.cd} 秒 · 无技能槽</small></div></section>`;
}
function showGearAlerts(){
 if(!s?.gearAlerts?.length||document.hidden||document.body.classList.contains("title-screen")||document.querySelector(".gear-unlock"))return;
 const a=nextGearAlert(),el=document.createElement("div");
 el.className="gear-unlock";el.setAttribute("role","status");
 el.innerHTML=(a.seal==null?gearArt(12):hexIcon(a.seal))+"<div><b>"+a.title+"</b><br>"+a.body+"</div>";
 (modal.open?modal:document.body).append(el);
 tavernAudio.play("gearStack");
 setTimeout(()=>{el.remove();showGearAlerts()},3400);
}
function gearArt(id){return art(id<12?"armory":"growth",id%12,4,3)}
function showArmory(uid=null,group=0,id=null,receipt=""){
 setTimeout(showGearAlerts,0);
 const h=uid==null?null:who(uid),bag=syncArmory();
 if(!bag||s.phase!=="prep"||(uid!=null&&!h))return;
 const title=(h?heroName(h)+" · ":"")+armoryLabel(h);
 const link=(g,i=null)=>"showArmory("+uid+","+g+","+i+")";
 let content="";
 if(id==null){
  const tabs=armoryGroups.map(([name,ids],i)=>{
   const n=ids.filter(v=>gearOffer(v,h).actions.includes("卸下")).length;
   return btn(name+(n?" · "+n:""),link(i),group===i?"gold":"");
  }).join("");
  const tiles=armoryGroups[group][1].map(i=>{
   const r=gearOffer(i,h),status=r.actions.includes("卸下")?"已穿戴":r.free?"库存 ×"+r.free:"";
   return btn(gearArt(i)+"<b>"+r.name+"</b><span>"+r.price+" 券</span><small>"+status+"</small>",link(group,i),"equipment-tile");
  }).join("");
  content='<nav>'+tabs+'</nav><div class="equipment-grid">'+tiles+'</div><footer>选择装备查看效果与海克斯联动　'+btn("规则",link(group,-1))+'</footer>';
 }else if(id===-1){
  content="<h3>装备商城规则</h3><p>"+armoryRules+"</p><p>"+wearRules+"</p><p>买入适配装备后，联动海克斯加入本局首领奖励池，卖出不影响资格。</p>"+Object.values(gearHex).map(i=>'<p>'+hexx[i]+' · '+sealState(i)+'</p>').join("");
 }else{
  const r=gearOffer(id,h),seal=matchingSeal(id);
  const actions=r.actions.map(a=>btn(a+(a==="买入"?" · "+r.price+" 券":a==="卖出"?" · "+r.resale+" 券":""),"armoryAction("+uid+","+group+","+id+",'"+a+"')",a==="穿戴"||a==="买入"?"gold":"")).join("");
  content=`<div class="equipment-detail"><aside>${gearArt(id)}<b>${r.name}</b><small>${r.price} 券　库存 ×${r.free}</small></aside>
   <section><strong>${r.effect}</strong><p>${r.trait}</p>
   <div class="equipment-seal">${hexIcon(seal)}<div><b>${hexx[seal]} · ${sealState(seal)}</b><br>${hexInfo[seal]}</div></div>
   <p role="status">${receipt}${gearHint(h,r)}</p><div>${actions}</div></section></div>`;
 }
 pop(title+'　<span style="color:#e7bf74">'+bag.tickets+' 装备券</span>', '<div class="equipment-shop">'+content+'</div>');
 backPanel=id!=null?()=>showArmory(uid,group):()=>h?heroPage(uid):(closePage(),shop());
 modal.oncancel=e=>{e.preventDefault();backPanel()};
}
function armoryAction(uid,group,id,action){
 const h=uid==null?null:who(uid);
 if((uid==null||h)&&tradeGear(h,id,action)){
  tavernAudio.play(action==="买入"||action==="卖出"?"coin":"gear");
  draw();showArmory(uid,group,id,"已"+action+"　");
 }
}
function heroPage(id, slot = -1) {
 const h = who(id);
 if (!h) return;
 const b = h.bs[slot];
 const stats=active().includes(h)?makeWorld().allies.find(u=>u.h===h):null;
 const values=stats||heroCombatStats(h);
 const attributes='<dl class="hero-attributes" aria-label="'+(stats?'开战属性':'基础属性')+'">'+
   [["生命",stats?.max??values.hp],["攻击",values.atk],["护甲",values.armor],["射程",values.range+" 格"]]
     .map(([label,value])=>'<div><dt>'+label+'</dt><dd>'+ (typeof value==="number"?Math.round(value):value)+'</dd></div>').join("")+'</dl>'+
   (s.phase!=="prep"?"":armoryOpen()?btn(armoryLabel(h),"showArmory("+id+")","gold")+
    '<small>'+(gearSlots(h)?wornGear(h).map(i=>personalGear[i].name).join(" · "):"四转可穿 3 件")+'</small>':'<small>'+armoryLabel(h)+'</small>');
 if(h.god!=null){
  const g=pantheon[h.god];
  pop(g.name,mythDetails(h,attributes));return;
 }
 const rows = h.bs.map((book, i) => btn(art("books", book.id===16?14:book.id) + books[book.id] + " · " + book.l + "级",
   "heroPage("+id+","+ (i === slot ? -1 : i) +")", i === slot ? "hero-skill sel" : "hero-skill")).join("");
 const avatar=mastery(h)?promotionImage(h,"hero-role-avatar"):art(...portrait(h));
 const sidebar = '<section class="hero-rail"><header>'+avatar+'<b>'+hn(h)+'</b>'+btn("关闭","closePage()")+'</header>'+
   '<strong>Lv. '+level(h)+'</strong> <span style="color:'+colors[h.r]+'">'+(h.god!=null?"神话":rarity[h.r])+'</span><label class="hero-xp">经验 <progress max="2" value="'+h.xp%2+'"></progress> '+h.xp%2+'/2</label>'+
   attributes+'<p class="promotion-status">当前转职 · '+promotionStatus(h)+'</p>'+
   (mastery(h)?btn("查看转职","promote("+id+")"):s.phase==="prep"&&canPromote(h)?btn("选择转职","promote("+id+")","gold"):'<small>英雄 Lv. '+firstPromotionLevel+' 解锁转职</small>')+
   rows+'<details><summary>角色特性</summary><small>'+talents[idOf(h)]+'</small></details></section>';
 let popup = "";
 if(b)popup='<aside class="hero-imprint"><small>绑定技能</small><b>'+books[b.id]+' · '+b.l+'级</b><p>'+skillDescription(b)+'</p>'+btn("收起","heroPage("+id+")")+'</aside>';
 pop(hn(h), "");
 modal.classList.add("hero-open");if(slot>=0)backPanel=()=>heroPage(id);
 page.innerHTML = sidebar + popup;
}
function moveHero(id){s.dragMode="move";selected=id;done();msg("点击棋桌或候补席上的目标位置")}

function pathDetails(h,p){
 const t=tier(h);
 const {types,passives}=promotionEffects(h);
 const before=heroCombatStats(h,null),after=heroCombatStats(h,p);
 const stats=[["hp","生命"],["atk","攻击"],["armor","护甲"],["range","射程"," 格"],["moveRate","移速","%"],["attackInterval","普攻间隔","%"],["healRate","治疗量","%"]];
 const changes=stats.flatMap(([key,label,unit=""])=>{
  const delta=after[key]-before[key];
  const format=value=>unit==="%"?Number((value*100).toFixed(1))+"%":Math.round(value)+unit;
  return delta?[label+" "+format(before[key])+" → "+format(after[key])]:[];
 });
 const next=t<4?heroCombatStats(h,p,t+1):null;
 const preview=next?'<p><b>'+ (t+1)+' 转提升（同等级对比）</b>　生命 '+Math.round(after.hp)+' → '+Math.round(next.hp)+' · 攻击 '+Math.round(after.atk)+' → '+Math.round(next.atk)+'</p>':'';
 return '<small>'+types[h.c][p]+'</small><p><b>转职属性</b>　'+changes.join(" · ")+'</p>'+preview+'<p><b>转职被动</b>　'+passives[h.c][p]+'</p>'+masteryText[h.c*2+p].map((text,i)=>'<p><b>'+promotionName(h,p,i+2)+' · '+(i+2)+' 转 · '+(t>=i+2?'生效':'自动解锁')+'</b>　'+text+'</p>').join('');
}
function compareEffects(before,after){
 return '<span class="effect-pair"><span><small>替换前</small>'+before+'</span><span><small>替换后</small>'+after+'</span></span>';
}
function gearChange(old,id){
 return compareEffects(gears[old.id]+' · '+gearInfo[old.id]+'（返还 '+Math.floor(old.price/2)+' 券）',gears[id]+' · '+gearInfo[id]);
}
function hexChange(old,id){
 return compareEffects(old==null?'空位':hexx[old]+' · '+hexInfo[old],id==null?'空位':hexx[id]+' · '+hexInfo[id]);
}
function promotionStatus(h){
 return mastery(h)?promotionName(h)+" · "+mastery(h)+" 转":"未转职 · "+roles[h.c];
}
// Use the same hero / branch / rank key as the WeChat standing portraits.
function promotionImage(h,cls){
 const rank=mastery(h),key=actorKey(h)+"-p"+h.path+"-r"+rank;
 return '<img class="'+cls+'" src="assets/career/'+key+'.png" alt="'+heroName(h)+' · '+promotionName(h)+' · '+rank+'转">';
}
function promotionCard(h,p){
 const color=pathColors[h.c][p];
 return '<div class="promotion-card-art" style="--branch:'+color+'">'+promotionImage(promotionFigure(h,p),"promotion-standing")+'</div>';
}
function promotionFigures(h,p){
 const container=page.querySelector(".promotion-forms");
 const display=page.querySelector(".promotion-card-art");
 const initial=Math.max(1,tier(h));
 function preview(rank){
  const form=promotionFigure(h,p,rank);
  display.innerHTML=promotionImage(form,"promotion-standing")+'<small>'+promotionName(form)+' · '+rank+' 转</small>';
  for(const button of container.children)button.setAttribute("aria-pressed",String(Number(button.getAttribute("data-rank"))===rank));
 }
 for(let rank=1;rank<=4;rank++){
  const form=promotionFigure(h,p,rank),current=mastery(h)===rank&&h.path===p;
  const button=document.createElement("button");
  button.type="button";
  button.dataset.rank=String(rank);
  button.innerHTML=promotionImage(form,"promotion-thumb")+'<span>'+promotionName(form)+'</span><small>'+rank+' 转 · Lv.'+rank*4+(current?' · 当前':'')+'</small>';
  button.onclick=()=>preview(rank);
  container.append(button);
 }
 preview(initial);
}
function promote(id){
 const h=who(id);
 if(!h)return;
 if(mastery(h)){
  pop("查看转职",'<p class="promotion-status">当前转职 · '+promotionStatus(h)+'</p><div class="promotion-overview">'+promotionCard(h,h.path)+'<div class="promotion-forms"></div></div>'+pathDetails(h,h.path));
  backPanel=()=>heroPage(id);
  promotionFigures(h,h.path);
  return;
 }
 if(s.phase!=="prep"||!canPromote(h))return;
 const options=paths[h.c].map((_,p)=>{
  const name=promotionName(h,p);
  return '<section><small>转职后</small>'+promotionCard(h,p)+'<h3>'+name+'</h3>'+pathDetails(h,p)+btn("查看"+name,"previewPath("+id+","+p+")")+'</section>';
 });
 pop("选择转职方向",'<p class="promotion-status">当前转职 · '+promotionStatus(h)+'</p><p>'+hn(h)+' · Lv.'+level(h)+' · 保留固有被动　'+talents[idOf(h)]+'</p><div class="promotion-options">'+options.join("")+'</div>');
 backPanel=()=>heroPage(id);
}

function previewPath(id,p){
 const h=who(id);if(s.phase!=="prep"||!canPromote(h)||!paths[h.c][p])return;
 pop("确认转职",'<p class="promotion-status">当前转职 · '+promotionStatus(h)+'</p><h3>转职后 · '+promotionName(h,p)+' · '+tier(h)+' 转</h3><div class="promotion-overview">'+promotionCard(h,p)+'<div class="promotion-forms"></div></div>'+pathDetails(h,p)+btn("确认转职","choosePath("+id+","+p+")","gold"));
 backPanel=()=>promote(id);
 promotionFigures(h,p);
}
function choosePath(id,p){
 const h=who(id);
 if(s.phase!=="prep"||!canPromote(h)||!paths[h.c][p])return;
 tavernAudio.play("recruit");
 h.path=p;
 update();heroPage(id);
}
function gearIcon(id){const i=gearArtCells[id-4];return id<4?art("items",id):art("hex-"+Math.floor(i/20),i%20,4,5)}
function shop(){dockShop("酒馆柜台",(armoryOpen()?btn("装备商城 · "+syncArmory().tickets+" 装备券","showArmory()","gold"):"<small>"+armoryLabel()+"</small>")+'<p>酒馆券 '+s.ticket+'　·　每三波换货　·　免费预留一件</p>'+cards(s.stock.map((o,i)=>o?'<div class="card">'+(o.kind==="gear"?gearIcon(o.id):art("books",o.id===16?14:o.id))+'<b>'+(o.kind==="gear"?gears[o.id]:books[o.id])+'</b><small>'+(o.kind==="gear"?gearInfo[o.id]:skillTag({id:o.id,l:1}))+'</small>'+btn("买入 · "+o.price+" 券","buy("+i+")")+btn(s.held===i?"取消预留":"预留","reserve("+i+")")+'</div>':'<div class="card muted">已售出</div>'))+'<p>'+btn("敲铃换货 · 1 摇铃券","refreshShop()")+'</p><h3>共用装备架　'+s.equipment.length+'/'+equipmentLimit+' · 上阵 '+active().length+'/'+deploymentLimit()+'</h3>'+s.equipment.map((e,i)=>btn(gears[e.id]+" · 卖回 "+Math.floor(e.price/2)+" 券","sell("+i+")")).join(" "))}
function reserve(i){s.held=s.held===i?-1:i;update();shop()}
function refreshShop(){if(!s.bell)return msg("击败首领可得摇铃券");s.bell--;tavernAudio.play("bell");restock();update();shop()}
function sell(i){if(!s.equipment[i]||!canChangeEquipment(i))return;tavernAudio.play("coin");s.ticket+=Math.floor(s.equipment.splice(i,1)[0].price/2);update();shop()}
function canChangeEquipment(slot,item?){
 const next=s.equipment.filter((_,i)=>i!==slot);
 if(item)next.push(item);
 if(active().length<=deploymentLimit(next))return true;
 msg("请先将超编英雄移到备战席，再换下扩编装备");
 return false;
}
function buy(i,k=-1){let o=s.stock[i];if(!o)return;if(o.kind==="gear"&&s.equipment.length>=equipmentLimit&&k<0){pop("选择折价换下的装备",s.equipment.map((e,k)=>btn(gearChange(e,o.id),"buy("+i+","+k+")")).join(" "));return}if(k>=0&&(!s.equipment[k]||!canChangeEquipment(k,o)))return;let refund=k<0?0:Math.floor(s.equipment[k].price/2);if(s.ticket+refund<o.price)return msg("酒馆券不足");if(k>=0)s.equipment.splice(k,1);tavernAudio.play("coin");s.ticket+=refund-o.price;s.equipment.push(o);if(o.kind==="gear")recordChronicle("purchases");s.stock[i]=null;if(s.held===i)s.held=-1;update();shop()}
function ninefoldInfo(){
 const count=ninefoldHexes.filter(hexN).length;
 return '<p class="hint"><b>九格同调 · '+count+'/3'+(s.ninefoldWave===s.wave?" · 本波已触发":"")+'</b><br>同时装备锁纹齿轮、百搭刻印和群星刻度。普通盘中心为普通兵种，至少 6 格与中心同兵种且该兵种已有 2 条中奖线时，符合条件的盘面有 30% 概率变成九格同兵种，结算 8 条线。每波最多触发一次。</p>';
}
function hexPage(){if(spinTimer)return;pop("海克斯徽章架",btn("八神之座 · 查看神话卡","divineGallery()")+ninefoldInfo()+'<p>本波已储存：'+roles.map((name,i)=>name+' ×'+s.resonance[i]).join('　')+'</p>'+'<p>共用 '+(s.hex.length+(s.spare!==null?1:0))+'/'+hexLimit+' 个名额 · 生效组件 '+s.hex.filter(i=>i<2).length+'/'+componentLimit+'</p>'+cards(s.hex.map((i,k)=>card(hexIcon(i),hexx[i],hexInfo[i],i<2?"previewSpare("+k+")":"msg(\'已生效\')")))+'<p>备用位　'+(s.spare===null?"空":hexx[s.spare])+'</p>'+(s.spare!==null?btn("装上备用组件","previewSpare(-1)"):""))}
function previewSpare(k){
 if(k<0&&s.hex.filter(i=>i<2).length>=componentLimit)return msg("点选已安装组件进行交换");
 pop("调整生效组件",hexChange(k<0?null:s.hex[k],s.spare)+btn("确认调整","swapSpare("+k+")")+btn("返回徽章架","hexPage()"));
 backPanel=hexPage;
}
function swapSpare(k){if(k<0){if(s.hex.filter(i=>i<2).length>=componentLimit)return msg("点选已安装组件进行交换");s.hex.push(s.spare);s.spare=null}else{let old=s.hex[k];if(s.spare===null)s.hex.splice(k,1);else s.hex[k]=s.spare;s.spare=old}tavernAudio.play("gear");update();hexPage()}
function begin(){if(spinTimer)return endSpin();if(s.q===null)return quest();if(!active().length)return msg("至少派一名英雄上阵");let n=s.heroes.filter(h=>h.pos===99).length;if(n){pop("临时区还有 "+n+" 名人选",'<p>敲钟后，这些临时英雄及其技能将离开。</p>'+btn("返回布阵","closePage()")+" "+btn("确认敲钟","goFight()","gold"));return}goFight()}
function goFight(){
 if(enteringWeb)return;
 closePage();
 tavernAudio.play(s.wave%5?"bell":"boss");selected=null;s.heroes=s.heroes.filter(h=>h.pos!==99);launchBattle();
}
function report(){tavernAudio.setTheme("folk_round");let r=s.report;pop(r.win?"战后账本 · 胜利":"远征结束",'<p>第 '+s.wave+' 波　·　'+r.time+' 秒　·　存活 '+r.alive+'/'+r.total+'</p>'+(godReport(r)?'<p>神位伤害　'+godReport(r)+'</p>':'')+(r.win?'<h3>'+r.score+' / 12 分</h3><p>用时 '+r.timePts+'/4　存活 '+r.lifePts+'/4　悬赏 '+r.qPts+'/4</p><p>玩家经验 +'+(r.xpGain??r.score+1)+'　·　胜利 +1 酒馆券　·　'+r.reward+'</p>'+((r.chronicle||[]).length?'<p>纪事更新 · '+r.chronicle.join('、')+'</p>':""):"<p>最高通关 "+profile.best+" 波</p>")+r.stats.map(a=>'<details class="ledger"><summary>'+a.name+'</summary>伤害 '+Math.round(a.dmg)+'　承伤 '+Math.round(a.taken)+'　治疗 '+(Math.round(a.heal??0)+Math.round(a.shield??0))+'（回血 '+Math.round(a.heal??0)+' · 护盾 '+Math.round(a.shield??0)+'）'+'<p>'+Object.entries(a.skills).map(([id,n])=>(books[id]??id)+' ×'+n).join("　")+'</p></details>').join("")+'<details class="ledger"><summary>治疗与护盾排行</summary>'+combatRows(r.stats,"heal")+'</details>'+btn(r.win?"领取奖励并继续":"重新开局",r.win?"advance()":"restart()","wide gold"),false)}
function restart(){selected=null;startFresh()}
function advance(){let p=s.pending[0];if(!p){nextWave();done();prepOffer();return}
 if(p.type==="special"){pop("特别招募",'<p>红蜡招募令 · 至少获得一条线，稀有度按当前玩家等级抽取。</p>'+btn("免费拉杆","specialReward()","gold"),false);return}
 if(p.type==="revealed"){pop("特别招募 · 开奖",'<div class="reels">'+reels(s.grid)+'</div><p>'+s.last.join("、")+'</p>'+btn("收下英雄","takeReward()","gold"),false);return}
 if(p.type==="boss"){pop("首领战利品",'<p>已获得 1 张摇铃券。选择一件装备，或从三枚海克斯中领取一枚。</p>'+cards([card(gearIcon(p.eq),gears[p.eq],gearInfo[p.eq],"bossGear()"),...p.ids.map(i=>card(hexIcon(i),hexx[i],hexInfo[i],"gainHex("+i+")"))]),false)}}

function specialReward(){animateRoll(roll("reward"))}
function takeReward(){s.pending.shift();save();advance()}
function bossGear(k=-1){if(k===-1&&s.equipment.length>=equipmentLimit){pop("换下哪件装备？",s.equipment.map((e,i)=>btn(gearChange(e,s.pending[0].eq),"bossGear("+i+")")).join("")+btn("返回选择","advance()"),false);return}if(k>=0&&(!s.equipment[k]||!canChangeEquipment(k,{id:s.pending[0].eq})))return;if(k>=0)s.ticket+=Math.floor(s.equipment.splice(k,1)[0].price/2);tavernAudio.play("recruit");s.equipment.push({id:s.pending[0].eq,price:prices[s.pending[0].eq]});takeReward()}
function gainHex(i,k=-2){
 const offer=s.pending[0];
 if(offer?.type!=="boss"||!offer.ids.includes(i))return;
 if(!sealReady(i))return msg(sealRequirements[i]+"后解锁");
 if(ownsHex(i))return msg("已持有该徽章");
 if(k===-2&&s.hex.length+Number(s.spare!==null)>=hexLimit){
  const replacements=s.hex.map((x,j)=>btn(hexChange(x,i),"gainHex("+i+","+j+")")).join("");
  const spare=s.spare!==null?btn("备用位"+hexChange(s.spare,i),"gainHex("+i+",-1)"):"";
  pop("徽章架已满 · 选择替换",replacements+spare+btn("放弃新徽章","takeReward()"),false);
  return;
 }
 if(k>=s.hex.length||k===-1&&s.spare===null)return;
 if(k===-1)s.spare=null;
 if(k>=0)s.hex.splice(k,1);
 if(i<2&&s.hex.filter(x=>x<2).length>=componentLimit)s.spare=i;else s.hex.push(i);
 tavernAudio.play("gear");
 takeReward();
}
showStartMenu();


function mountMap(){
 mountMap.dispose?.();
 const host=$("#game");
 host.insertAdjacentHTML("afterbegin",'<section class="panel arena" id="mapPanel"><div class="head"><h2>第 '+s.wave+' 波 · 布阵 '+active().length+'/'+deploymentLimit()+'</h2><div id="waveControls"></div></div><canvas id="field"></canvas><p class="hint" id="inspection"></p><div class="bench">'+[15,16].map(spot).join("")+'</div></section>');
 const panel=$("#mapPanel"),c=$("#field"),w=makeWorld();w.prep=true;w.waitingRecruits=spinTimer?.waiting;mountBattleBook(panel,w,false);
 const stage=document.createElement("div");stage.className="field-stage";
 c.before(stage);stage.append(c);
 stage.insertAdjacentHTML("beforeend",'<div id="field-arrivals" aria-hidden="true"></div>');
 const bell=host.querySelector('button[onclick="begin()"]');if(bell)$("#waveControls").append(bell);
 if(bossEncounter(s.wave))$("#waveControls").insertAdjacentHTML("afterbegin",btn("首领情报","intel()","mini"));
 const absorb=s.dragMode==="absorb";
 $("#waveControls").insertAdjacentHTML("afterbegin",'<button aria-label="切换拖动模式" aria-pressed="'+absorb+'" onclick="toggleDragMode()">拖动 · '+(absorb?"吸收":"调位")+'</button>');
 const selectedHero=who(selected);$("#inspection").innerHTML=selectedHero?hn(selectedHero)+' · 点己方落脚圈换位　'+btn("英雄详情","heroPage("+selected+")"): absorb?"将材料英雄拖到接收英雄身上，预览吸收。":"拖到空位布阵，拖到队友身上交换位置。";
 const arena=createArena(c,w);
 let pending=0,disposed=false;
 function paint(){
  if(disposed||pending||!c.isConnected||s.phase==="battle")return;
  pending=requestAnimationFrame(()=>{
   pending=0;
   if(!disposed&&c.isConnected&&s.phase!=="battle")arena.paint(0);
  });
 }
 // Coalesce the first layout, image loads and resize events into one draw.
 const observer=new ResizeObserver(paint);
 observer.observe(c);
 mountMap.repaint=paint;
 mountMap.dispose=()=>{
  disposed=true;observer.disconnect();cancelAnimationFrame(pending);
  arena.dispose();mountMap.dispose=mountMap.repaint=null;
 };
 for(const im of new Set<HTMLImageElement>(w.allies.concat(w.enemies).map(motionImage))){
  for(const layer of [im,im.lining])if(layer&&!layer.complete)layer.addEventListener("load",paint,{once:true});
 }
 paint();
 bindDevourDrag(panel,c,arena);
 mountMap.revealRecruit=h=>{paint();return arena.positionOf(h.pos)};
 for(const figure of panel.querySelectorAll<HTMLElement>("[data-figure]")){
  const h=who(Number(figure.dataset.figure));
  if(w.waitingRecruits?.has(h.uid))figure.closest("button").classList.add("awaiting-recruit");
  arena.drawCarriedHero(figure,h);
 }
 c.onclick=e=>{let p=arena.pickSlot(e),unit=arena.pickUnit(e);if(selected&&p!==null){cellClick(p);return}if(unit?.h){if(selected)cellClick(unit.h.pos);else heroPage(unit.h.uid)}else if(p!==null)cellClick(p)};
}


function toggleDragMode(){s.dragMode=s.dragMode==="absorb"?"move":"absorb";selected=null;update()}
function absorbPreview(material,receiver){
 const gain=material.r+1+Math.floor(material.xp*.75);
 const choices:{label:string;apply:()=>void;old?:any;skill?:any}[]=[{label:"只获得经验",apply(){}}];
 for(const skill of receiver.god!=null?[]:material.bs){
  if(owners[skill.id]>=0&&owners[skill.id]!==receiver.c)continue;
  const same=receiver.bs.find(b=>b.id===skill.id);
  if(same){if(same.l<4)choices.push({skill:{...same,l:same.l+1},label:"升级",old:same,apply(){same.l++}});continue}
  const inherited={...skill},label="继承";
  if(receiver.bs.length<receiver.r+1)choices.push({skill:inherited,label,apply(){receiver.bs.push(inherited)}});
  else receiver.bs.forEach((old,i)=>choices.push({skill:inherited,label:"替换",old,apply(){receiver.bs[i]=inherited}}));
 }
 const options=choices.map((choice,i)=>'<label class="devour-option"><input type="radio" name="absorbSkill" value="'+i+'" '+(i===0?'checked':'')+'>'+choice.label+(choice.old?compareEffects(skillName(choice.old),skillName(choice.skill)):choice.skill?' · '+skillName(choice.skill):'')+(choice.skill?'<small class="skill-desc">'+skillDescription(choice.skill)+'</small>':'')+'</label>').join("");
 pop("确认吸收",'<p>消耗 '+hn(material)+'，让 '+hn(receiver)+' 获得 '+gain+' 点培养经验。</p>'+options+'<p>未继承的技能随源英雄消失。</p><button id="confirm-absorb" class="gold">确认吸收</button>');
 const confirm=$("#confirm-absorb") as HTMLButtonElement;
 let confirmationPointer=null;
 confirm.onpointerdown=e=>{if(e.isPrimary&&e.button===0)confirmationPointer=e.pointerId};
 confirm.onpointercancel=()=>{confirmationPointer=null};
 confirm.onclick=e=>{
  const intentional=e.detail===0||confirmationPointer!==null;
  confirmationPointer=null;
  if(!intentional||!modal.open||!confirm.isConnected)return;
  if(s.phase!=="prep"||who(material.uid)!==material||who(receiver.uid)!==receiver||material===receiver)return;
  const alreadyEligible=canPromote(receiver);
  const choice=choices[page.querySelector<HTMLInputElement>('input[name="absorbSkill"]:checked')?.value];
  if(!choice)return;
  confirm.disabled=true;
  choice.apply();
  if(choice.skill)recordChronicle("skills");
  if(choice.label==="升级"&&choice.skill.l===4)recordChronicle("skill-master",1,true);
  recordChronicle("training",gain);
  const previousLevel=level(receiver);
  receiver.xp+=gain;
  if(level(receiver)>previousLevel)s.heroLevelWave=s.wave;
  s.heroes=s.heroes.filter(h=>h!==material);selected=null;done();
  if(!alreadyEligible&&canPromote(receiver))promote(receiver.uid);
 };
}
function bindDevourDrag(panel,canvas,arena){
 const bench=[...panel.querySelectorAll(".bench button")];
 bench.forEach((el,i)=>{el.dataset.position=15+i});
 const overflow=s.heroes.filter(h=>h.pos===99);
 if(overflow.length)panel.insertAdjacentHTML("beforeend",'<div class="devour-reserves">临时区 '+overflow.map(h=>'<button onclick="heroPage('+h.uid+')" data-hero="'+h.uid+'"><span class="bench-face">'+recruitFigure(h)+'</span><span>'+hn(h)+'</span></button>').join(" ")+'</div>');
 function at(e,exact=false){
   const el=document.elementFromPoint(e.clientX,e.clientY);
   if(el===canvas){return arena.pickUnit(e)?.h??(exact?null:s.heroes.find(h=>h.pos===arena.pickSlot(e)))}
   const button=el?.closest<HTMLElement>("[data-position],[data-hero]");
   if(button&&panel.contains(button))return button.dataset.hero?who(+button.dataset.hero):s.heroes.find(h=>h.pos===+button.dataset.position)
 }
 function dropAt(e){
   if(s.dragMode==="absorb")return {pos:null,target:at(e,true)};
   const el=document.elementFromPoint(e.clientX,e.clientY);
   if(el===canvas){
     const under=arena.pickUnit(e)?.h;
     if(under&&under!==drag.h)return {pos:under.pos,target:under};
     const rotated=document.documentElement.hasAttribute("data-tavern-rotated");
     const foot=rotated?{clientX:e.clientX-drag.footOffset,clientY:e.clientY}:{clientX:e.clientX,clientY:e.clientY+drag.footOffset};
     const pos=arena.pickSlot(e,.32)??arena.pickSlot(foot)??arena.pickSlot(e);
     return {pos,target:pos===null?null:s.heroes.find(h=>h.pos===pos)}
   }
   const seat=el?.closest<HTMLElement>("[data-position]");
   return {pos:seat&&panel.contains(seat)?Number(seat.dataset.position):null,target:at(e)}
 }
 let drag=null,ghost=null,suppress=false;
 function reset(){
   const hadGhost=!!ghost,source=drag?.source;
   ghost?.remove();ghost=null;drag=null;
   source?.classList.remove("lifted-source");
   window.removeEventListener("blur",reset);
   if(bindDevourDrag.cancel===reset)bindDevourDrag.cancel=null;
   if(hadGhost&&canvas.isConnected)arena.carry(null)
 }
 panel.addEventListener("pointerdown",e=>{
   if(s.phase!=="prep"||modal.open||!e.isPrimary||e.button!==0)return;
   const h=at(e);if(h){bindDevourDrag.cancel?.();bindDevourDrag.cancel=reset;window.addEventListener("blur",reset);drag={h,id:e.pointerId,x:e.clientX,y:e.clientY,source:e.target.closest("button")};e.target.setPointerCapture(e.pointerId)}
 });
 panel.addEventListener("pointermove",e=>{
   if(!drag||drag.id!==e.pointerId)return;
   if(!ghost&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<8)return;
   if(!ghost){
    const h=drag.h,rect=globalThis.tavernRect?.(canvas)??canvas.getBoundingClientRect();
    const size=Math.max(48,Math.min(rect.height*.255,rect.width*.133)*(1+.06*(h.pos<15?h.pos%3:1)));
    drag.footOffset=(heroGround-.55)*size*1.08;
    ghost=document.createElement("div");ghost.className="carried-hero";
    ghost.style.setProperty("--figure",size+"px");
    ghost.style.setProperty("--feet",drag.footOffset+"px");
    const figure=document.createElement("canvas");figure.className="carried-body";
    figure.width=figure.height=Math.ceil(size*Math.max(2,devicePixelRatio||1));
    tavernAudio.play("lift");ghost.append(figure);document.body.append(ghost);
    arena.drawCarriedHero(figure,h);arena.carry(h.uid);drag.source?.classList.add("lifted-source")
   }
   const pointer=globalThis.tavernPointer?.(e.clientX,e.clientY)??{x:e.clientX,y:e.clientY};
   ghost.style.left=pointer.x+"px";ghost.style.top=pointer.y+"px";
   const dest=dropAt(e);ghost.classList.toggle("over-ally",!!dest.target&&dest.target!==drag.h);arena.preview(dest.pos)

 });
 panel.addEventListener("pointerup",e=>{
   if(!drag||drag.id!==e.pointerId)return;
   if(!ghost){reset();return}
   suppress=true;setTimeout(()=>suppress=false,0);
   const hero=drag.h,{target,pos}=dropAt(e);
   reset();
   if(s.dragMode==="absorb"){
    if(target&&target!==hero)setTimeout(()=>{
     if(panel.isConnected&&!modal.open&&s.phase==="prep"&&s.dragMode==="absorb"&&who(hero.uid)===hero&&who(target.uid)===target)absorbPreview(hero,target);
    },0);
    return;
   }
   if(target&&target!==hero){if(target.pos===99){const old=hero.pos;hero.pos=99;target.pos=old;update()}else{selected=hero.uid;cellClick(target.pos)}}
   else if(!target&&pos!==null){selected=hero.uid;cellClick(pos);selected=null}

 });
 panel.addEventListener("pointercancel",reset);panel.addEventListener("lostpointercapture",reset);
 panel.addEventListener("click",e=>{if(suppress){e.preventDefault();e.stopImmediatePropagation()}},true)
}

function dockShop(title,body){
 closePage();const rail=$("#operations");if(!rail)return pop(title,body);
 rail.querySelector<HTMLElement>(".columns").hidden=true;
 let view=rail.querySelector("#shopView");if(!view){view=document.createElement("section");view.id="shopView";view.className="panel";rail.insertBefore(view,rail.querySelector<HTMLElement>(".columns"))}
 view.innerHTML='<div class="head"><h2>'+title+'</h2>'+btn("回摇奖机","returnToReels()")+'</div>'+body
}
function returnToReels(){const rail=$("#operations");rail.querySelector("#shopView")?.remove();rail.querySelector<HTMLElement>(".columns").hidden=false}



function musicCredits(){
 pop("音乐署名",'<p>地窖交战及八种首领音乐 · 本作原创</p>');
}
// Prepare the next scene after the visible screen has painted, one image at a time.
function warmScene(files,visible){
 const idle=window.requestIdleCallback?.bind(window)??(fn=>setTimeout(fn,80));
 function next(){
  if(!visible()||!files.length||document.hidden)return;
  const image=new Image();
  image.decoding="async";image.fetchPriority="low";
  image.src=webArt(files.shift());
  if(image.decode)image.decode().then(()=>idle(next),()=>{});
 }
 idle(next);
}
function showStartMenu(){
 mountMap.dispose?.();tavernAudio.setTheme("folk_round");
 document.body.classList.add("title-screen");
 warmScene(["scene"],()=>document.body.classList.contains("title-screen"));
 $("#game").innerHTML='<section class="title-menu"><small>THE ABYSS TAVERN</small><h2>深渊酒馆</h2>'+btn("新游戏","requestNewRun()","gold")+btn("远征成就","honorPage()")+'<button onclick="enterLoadedWeb()" '+(s?'':'disabled')+'>继续游戏'+(s?' · 第 '+s.wave+' 波':'')+'</button>'+btn("远征档案","window.openCourse()")+btn("战术演练","window.openCourse(true)")+tavernAudio.button()+btn("音乐署名","musicCredits()") + '<small class="game-version">v'+document.querySelector<HTMLMetaElement>('meta[name="game-version"]').content+'</small></section>'
}
function requestNewRun(){
 if(s){pop("开始新的远征？","<p>新游戏会替换当前远征。成就与最高通关记录保留。</p>"+btn("开始新游戏","startFresh()","gold"));return}startFresh()
}
let enteringWeb=false;
function showEntryRunes(lit){
 const row=$("#entry-runes"),ns="http://www.w3.org/2000/svg";
 if(!row.childElementCount)for(const lines of abyssEntryLoader.runes){
  const svg=document.createElementNS(ns,"svg");svg.setAttribute("viewBox","0 0 32 32");
  const frame=document.createElementNS(ns,"polygon");frame.setAttribute("points","16,1 31,16 16,31 1,16");
  frame.setAttribute("class","entry-rune-frame");svg.append(frame);
  for(const line of lines){
   const stroke=document.createElementNS(ns,"polyline");
   stroke.setAttribute("points",line.map(p=>p.join(",")).join(" "));svg.append(stroke);
  }
  row.append(svg);
 }
 [...row.children].forEach((svg,i)=>{
  svg.classList.toggle("is-lit",i<lit);
  svg.classList.toggle("is-next",i===lit);
 });
}
// Both Patch layouts enter only after the whole run's packed media is ready.
function enterLoadedWeb(){if(s)return loadWebScene(enterRun)}
async function loadWebScene(onReady){
 if(enteringWeb||!s)return;
 if(abyssWebMedia.ready()){onReady();return}
 const cover=$("#entry-loader"),bar=$("#entry-progress") as HTMLProgressElement,caption=$("#entry-caption");
 const retry=$("#entry-retry"),back=$("#entry-back"),scene=document.querySelector("main"),header=document.querySelector<HTMLElement>("body > header");
 const focus=document.activeElement as HTMLElement;
 enteringWeb=true;
 retry.hidden=back.hidden=true;
 showEntryRunes(0);cover.hidden=false;cover.focus({preventScroll:true});bar.max=1;bar.value=0;
 scene.inert=header.inert=true;
 caption.textContent="正在一次性准备整局资源…";
 let success=false;
 try{
  await abyssEntryLoader.afterPaint(window.requestAnimationFrame.bind(window));
  const failed=await abyssWebMedia.load((ready,total)=>{
   bar.max=total;bar.value=ready;showEntryRunes(abyssEntryLoader.litRunes(ready,total));
   caption.textContent="整局资源 "+ready+" / "+total;
  });
  if(failed.length)throw Error("Media preload incomplete: "+failed.join(", "));
  for(const file of ["scene","courtyard-clean","commands","machine","table","shop","ledger","station-0"])
   document.documentElement.style.setProperty("--abyss-"+file,"url('"+abyssWebMedia.url("assets/"+file+".webp")+"')");
  if(typeof RANK1_REDRAW!=="undefined"){
   const atlases=Object.values(RANK1_REDRAW).flatMap(a=>[rdImage(a.walk.file),rdImage(a.attack.file)]);
   const loaded=await Promise.all(atlases.map(im=>abyssEntryLoader.imageReady(im,12000)));
   if(loaded.includes(false))throw Error("Reviewed character frames could not be decoded");
  }
  abyssEntryLoader.primeBoss(s);
  success=true;
 }catch(error){
  console.warn("进场资源未全部准备好",error);
  caption.textContent="还有资源未加载。请检查网络后重试；已加载的资源不会重复下载。";
  retry.hidden=back.hidden=false;retry.onclick=()=>loadWebScene(onReady);
  back.onclick=()=>{cover.hidden=true;scene.inert=header.inert=false;focus?.focus?.({preventScroll:true})};
  retry.focus({preventScroll:true});
 }finally{enteringWeb=false}
 if(success){cover.hidden=true;scene.inert=header.inert=false;onReady()}
}
function startFresh(){if(enteringWeb)return;closePage();newRun();enterLoadedWeb()}
window.addEventListener("keydown",event=>{
 if(event.key!=="Escape")return;
 event.preventDefault();event.stopImmediatePropagation();
 if(event.repeat||enteringWeb)return;
 const dialog=document.querySelector<HTMLDialogElement>("#menu-confirm");
 if(dialog.open){tavernAudio.play("back");dialog.close();return}
 if(modal.open&&modal.dataset.closable==="true"){tavernAudio.play("back");if(backPanel)backPanel();else closePage();return}
 if(document.body.classList.contains("title-screen"))return;
 if(!modal.open&&$("#shopView")){tavernAudio.play("back");returnToReels();return}
 if(!modal.open&&selected!=null){tavernAudio.play("back");selected=null;draw();return}
 const battle=world,wasPaused=battle?.paused;
 if(battle)battle.paused=true;
 dialog.addEventListener("close",()=>{
  if(dialog.returnValue==="menu")returnToMenu();
  else if(battle&&world===battle)battle.paused=wasPaused;
 },{once:true});
 dialog.returnValue="";dialog.showModal();
},true);
function returnToMenu(){spinTimer=null;cancelAnimationFrame(raf);world=null;selected=null;bindDevourDrag.cancel?.();closePage();save();showStartMenu()}
function enterRun(){document.body.classList.remove("title-screen");if(Number.isInteger(s.introStep)){openingScene();return}if(s.pendingRoll)return animateRoll(s.pendingRoll);draw();if(s.captain==null&&["start","prep"].includes(s.phase)){captainSelect();return}if(s.phase==="prep"&&s.openingGift){prepOffer();return}if(s.phase==="battle")launchBattle();else if(s.phase==="report")report()}
function exitGame(){if(location.protocol==="file:"&&navigator.userAgent.includes("AbyssDesktop")){document.title="ABYSS_EXIT_REQUEST";return}window.close()}





function openingScene(){
 const {i,name,line,lines}=openingDialogue();
 const actions=i===2?btn("我来守。援手从哪儿来？","replyIntro(0)")+" "+btn("把钥匙给我，我守第一班。","replyIntro(1)"):btn(i===lines.length-1?"选领队，去守楼梯":"继续对话","advanceIntro()","gold");
 let scene=$("#opening-film");
 if(!scene){
  warmScene(captains.map((_,i)=>"captain-"+i),()=>!!$("#opening-film"));
  $("#game").innerHTML='<section id="opening-film" aria-label="雨夜来信"><div class="film-tools">'+btn("跳过序章","advanceIntro(true)")+'</div><div class="film-caption" aria-live="polite"></div></section>';
  scene=$("#opening-film");
  scene.onclick=e=>{if(!(e.target as Element).closest("button")&&s.introStep!==2)advanceIntro()};
 }
 scene.querySelector(".film-caption").innerHTML='<b>'+name+'</b><p>'+(i===2?'（门外又传来三短一长的敲门声。）':line)+'</p><div class="film-actions">'+actions+'</div>';
 scene.querySelector<HTMLButtonElement>(".film-actions button").focus({preventScroll:true});
}
function advanceIntro(skip=false){if(!Number.isInteger(s.introStep))return;if(skip||s.introStep===5){delete s.introStep;save();closePage();enterRun();return}s.introStep++;save();openingScene()}

function replyIntro(answer){if(s.introStep!==2)return;s.introReply=answer;advanceIntro()}


function divineShow(id,summon=false){
 const canvas=document.createElement("canvas");
 canvas.style.cssText="position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:99999";
 document.body.append(canvas);
 const scale=Math.min(2,devicePixelRatio||1);
 const w=canvas.width=Math.round(innerWidth*scale),h=canvas.height=Math.round(innerHeight*scale);
 const ctx=canvas.getContext("2d"),start=performance.now();
 function paint(now){
  const frame=Math.max(0,Math.floor((now-start)*60/1000));
  if(frame>=60){canvas.remove();return}
  ctx.clearRect(0,0,w,h);drawDivinity(ctx,w,h,atlasImage(id<4?"ascended":"mythic"),id,frame,summon);
  requestAnimationFrame(paint);
 }
 requestAnimationFrame(paint);
}
function divineGallery(){
 if(spinTimer)return;
 pop("八神之座 · "+mythCount()+"/2 神话摇奖",'<p>两枚海克斯分别有 10% 概率放入两张神印。横、竖、斜三枚真神印相连，随机唤醒一位神祇。万能牌无效。神话英雄占用上阵位，可吸收升级，无技能槽。</p><div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px">'+pantheon.map((g,i)=>'<section style="padding:8px;background:#11191c;border:1px solid #796441"><div style="margin:auto;max-height:30vh;aspect-ratio:1/2;background:url('+webArt(i<4?"ascended":"mythic")+') '+i%4*100/3+'% 0/400% 100%"></div><b style="display:block;color:'+g.color+'">'+g.name+' · '+(godRanks()[i]||"未降临")+'</b><p>'+g.skill+'</p><small>'+g.text+'</small></section>').join("")+'</div>');
}
