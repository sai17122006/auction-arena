let soundEnabled=localStorage.getItem('arena-sound')!=='off',audioContext=null,liveSquadTeam=null,liveTeamsTeam=null;
function lobbyChatPanel(){
 return '<section class="content-section">'+sectionHead('Room chat','Send a message or quick reaction.')+
 '<div class="panel"><div class="live-chat-log">'+(room.chat||[]).slice(-30).map(c=>'<div><b>'+esc(c.team)+' · '+esc(c.name)+'</b><span>'+esc(c.text)+'</span></div>').join('')+'</div>'+
 '<div class="quick-reactions">'+['🔥','👏','😂','😮','💸','🏏'].map(r=>'<button type="button" data-reaction="'+r+'">'+r+'</button>').join('')+'</div>'+
 '<form id="chat-form" class="live-chat-form"><input name="text" maxlength="240" placeholder="Message friends…" required><button class="btn secondary">Send</button></form></div></section>';
}
function unlockAudio(){
 if(!soundEnabled)return;
 try {
  const AC=window.AudioContext||window.webkitAudioContext;
  if(!AC)return;
  audioContext ||= new AC();
  if(audioContext.state==='suspended')audioContext.resume().catch(()=>{});
 }catch{}
}
document.addEventListener('pointerdown',unlockAudio,{passive:true});
document.addEventListener('keydown',unlockAudio);
function toggleSound(){
 soundEnabled=!soundEnabled;localStorage.setItem('arena-sound',soundEnabled?'on':'off');
 if(soundEnabled)unlockAudio();
 toast(soundEnabled?'Sound effects enabled.':'Sound effects muted.');
}
function playHammer(){
 if(!soundEnabled||!audioContext||audioContext.state!=='running')return;
 const ctx=audioContext,t=ctx.currentTime,frames=Math.floor(ctx.sampleRate*.16);
 const buffer=ctx.createBuffer(1,frames,ctx.sampleRate),data=buffer.getChannelData(0);
 for(let i=0;i<frames;i++)data[i]=(Math.random()*2-1)*Math.exp(-i/(ctx.sampleRate*.025));
 const noise=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain();
 noise.buffer=buffer;filter.type='bandpass';filter.frequency.value=950;filter.Q.value=.7;
 gain.gain.value=.32;noise.connect(filter).connect(gain).connect(ctx.destination);noise.start(t);
 const thud=ctx.createOscillator(),g=ctx.createGain();thud.type='sine';
 thud.frequency.setValueAtTime(190,t);thud.frequency.exponentialRampToValueAtTime(65,t+.09);
 g.gain.setValueAtTime(.24,t);g.gain.exponentialRampToValueAtTime(.001,t+.13);
 thud.connect(g).connect(ctx.destination);thud.start(t);thud.stop(t+.14);
}
function playLotSound(sold){
 if(!soundEnabled||!audioContext||audioContext.state!=='running')return;
 const ctx=audioContext,t=ctx.currentTime;
 function tone(freq,start,duration,type,volume,endFreq){
  const osc=ctx.createOscillator(),gain=ctx.createGain();
  osc.type=type;osc.frequency.setValueAtTime(freq,t+start);
  if(endFreq)osc.frequency.exponentialRampToValueAtTime(endFreq,t+start+duration);
  gain.gain.setValueAtTime(0.001,t+start);
  gain.gain.exponentialRampToValueAtTime(volume,t+start+0.025);
  gain.gain.exponentialRampToValueAtTime(0.001,t+start+duration);
  osc.connect(gain).connect(ctx.destination);osc.start(t+start);osc.stop(t+start+duration+0.02);
 }
 if(sold){
  [523.25,659.25,783.99,1046.5].forEach((f,i)=>tone(f,i*0.105,i===3?0.55:0.2,'triangle',0.13));
 }else{
  tone(240,0,0.32,'sawtooth',0.06,150);tone(145,0.28,0.5,'triangle',0.12,85);
 }
}
function confettiBurst(sale){
 const canvas=document.createElement('canvas');canvas.className='confetti-canvas';document.body.append(canvas);
 const ctx=canvas.getContext('2d'),w=window.innerWidth,h=window.innerHeight,dpr=Math.min(devicePixelRatio||1,2);
 canvas.width=w*dpr;canvas.height=h*dpr;ctx.scale(dpr,dpr);
 const colors=['#ff895e','#ffd35d','#50d7ed','#e481f4','#8eeb9d','#fff1c3'];
 const pieces=[];
 for(const side of [1,-1])for(let i=0;i<95;i++)pieces.push({
  x:side===1?0:w,y:h*(0.42+Math.random()*0.35),vx:side*(4+Math.random()*10),
  vy:-5-Math.random()*12,rot:Math.random()*6,spin:(Math.random()-.5)*.25,
  color:colors[Math.floor(Math.random()*colors.length)],size:4+Math.random()*6
 });
 const banner=document.createElement('div');banner.className='lot-result sold-result';
 banner.innerHTML='<small>SOLD</small><strong>'+esc(P(sale.player)?.name||'Player')+'</strong><span>'+esc(sale.team)+' · ₹'+formatPrice(sale.amount)+' Cr</span>';
 document.body.append(banner);
 let frame=0;
 function draw(){
  ctx.clearRect(0,0,w,h);frame++;
  for(const p of pieces){
   p.x+=p.vx;p.y+=p.vy;p.vy+=.22;p.vx*=.994;p.rot+=p.spin;
   ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.rot);ctx.fillStyle=p.color;
   ctx.globalAlpha=Math.max(0,Math.min(1,(160-frame)/35));ctx.fillRect(-p.size/2,-p.size/3,p.size,p.size*.65);ctx.restore();
  }
  if(frame<160)requestAnimationFrame(draw);else canvas.remove();
 }
 requestAnimationFrame(draw);setTimeout(()=>banner.remove(),2400);
}
function checkLotEffects(previous,next){
 if(previous.current===next.current&&next.bid&&
  (previous.bid?.team!==next.bid.team||previous.bid?.amount!==next.bid.amount)){
  shortSound('bid');
 }
 const old=new Set((previous.sales||[]).map(s=>s.player));
 const oldStatus=new Map((previous.sales||[]).map(s=>[s.player,s.status]));
 const added=(next.sales||[]).filter(s=>(!old.has(s.player)||oldStatus.get(s.player)!==s.status)&&s.status!=='retained');
 if(!added.length)return;
 const sale=added[added.length-1];
 if(sale.status==='sold')playHammer();
 playLotSound(sale.status==='sold');
 if(sale.status==='sold'){
  announce((P(sale.player)?.name||'Player')+' sold to '+sale.team+' for '+sale.amount+' crore.');
  if(sale.amount>10)crowdCheer();
 }
 if(sale.status==='sold')confettiBurst(sale);
 else {
  const banner=document.createElement('div');banner.className='lot-result unsold-result';
  banner.innerHTML='<small>UNSOLD</small><strong>'+esc(P(sale.player)?.name||'Player')+'</strong>';
  document.body.append(banner);setTimeout(()=>banner.remove(),1800);
 }
}
function liveSquadPanel(teamsView=false){
 const selected=teamsView?liveTeamsTeam:liveSquadTeam;
 const team=room.members.some(m=>m.team===selected)?selected:room.myTeam;
 const ids=room.squads[team]||[],sales=saleMap(),spent=room.purse-room.balances[team];
 const groups=['Batter','Wicketkeeper','All-rounder','Bowler'];
 const overseas=ids.filter(id=>P(id)?.country!=='India').length;
 return '<section class="live-squad"><div class="live-squad-head"><div><small>FRANCHISE SQUAD</small><h2 style="color:'+T(team).color+'">'+esc(team)+' SQUAD</h2></div>'+
 '<div class="live-stats"><div><small>PLAYERS</small><b>'+ids.length+'/'+room.squadSize+'</b></div><div><small>OVERSEAS</small><b>'+overseas+'/'+room.overseasLimit+'</b></div><div><small>PURSE LEFT</small><b>₹'+formatPrice(room.balances[team])+' Cr</b></div></div></div>'+
 (teamsView?'':'<label class="live-squad-select">View franchise <select id="live-squad-select">'+room.members.map(m=>'<option value="'+esc(m.team)+'" '+(m.team===team?'selected':'')+'>'+esc(m.team)+(m.team===room.myTeam?' · You':'')+'</option>').join('')+'</select></label>')+
 (teamsView?'':squadWarnings())+
 (ids.length?'<div class="live-role-grid">'+groups.map(role=>{
  const list=ids.filter(id=>P(id)?.role===role);if(!list.length)return '';
  return '<div class="live-role" data-key="'+esc(role)+'"><h3>'+esc(role)+' <small>'+list.length+'</small></h3>'+list.map(id=>{
   const p=P(id),s=sales.get(id),set=setForPlayer(id);
   return '<button class="live-purchased" data-player="'+esc(id)+'"><img src="'+esc(p.image)+'" alt=""><span><b>'+esc(p.name)+'</b>'+(p.country!=='India'?'<small class="overseas-mark">Overseas · '+esc(p.country)+'</small>':'')+'</span><strong>'+(s?.amount!=null?'₹'+formatPrice(s.amount)+' Cr':'—')+'</strong></button>';
  }).join('')+'</div>';
 }).join('')+'</div>':'<p class="live-empty">No players purchased yet.</p>')+'</section>';
}
let rtmChoice={key:'',value:0};
const bidStep=n=>n<0.995?'₹'+Math.round(n*100)+' L':'₹'+n.toFixed(2)+' Cr';
function bidHistoryList(){
 const list=room.bidHistory||[];
 return list.length?'<ol class="bid-history">'+list.map(h=>{const t=T(h.team),m=room.members.find(x=>x.team===h.team);return '<li data-key="'+h.amount+'" style="color:'+t.color+'"><span>● '+esc(h.team)+(m?' ('+esc(m.name)+')':'')+'</span><b>₹'+Number(h.amount).toFixed(2)+' Cr</b></li>'}).join('')+'</ol>':'';
}
const rtmKey=q=>room.code+':'+room.current+':'+q.amount;
function rtmOptions(q){
 const purse=Number(room.balances?.[q.buyer])||0;let out='';
 for(let v=nextBid(q.amount);v<=purse;v=nextBid(v))out+='<option value="'+v+'"'+(rtmChoice.key===rtmKey(q)&&rtmChoice.value===v?' selected':'')+'>₹'+v.toFixed(2)+' Cr</option>';
 return out||'<option value="">Not enough purse to raise</option>';
}
document.addEventListener('change',e=>{if(e.target.classList?.contains('rtm-offer')&&room?.rtm)rtmChoice={key:rtmKey(room.rtm),value:Number(e.target.value)}});
function rtmPhoneSheet(q,actor,p){
 if(!q||actor!==room.myTeam)return '';
 const buttons=q.stage==='owner'?'<button data-rtm="use">Use RTM</button><button data-rtm="pass">Pass</button>':
  q.stage==='buyer'?'<button data-rtm="keep">Keep bid</button><label>Raise to<select id="rtm-sheet-offer" class="rtm-offer">'+rtmOptions(q)+'</select></label><button data-rtm="raise">Raise</button>':
  '<button data-rtm="accept">Accept</button><button data-rtm="decline">Decline</button>';
 return '<section class="rtm-phone-sheet" data-key="rtm-'+esc(q.stage)+'" aria-label="RTM decision"><div class="rtm-sheet-head"><b>RTM decision</b><strong id="rtm-sheet-clock"></strong></div>'+
 '<div class="rtm-sheet-player"><img src="'+esc(p.image)+'" alt=""><span><b>'+esc(p.name)+'</b><small>₹'+formatPrice(q.final??q.amount)+' Cr</small></span></div><div class="rtm-sheet-actions">'+buttons+'</div></section>';
}
function liveAuctionPage(){
 const p=P(room.current);if(!p)return '';
 const set=boardSets().find(s=>s.id===room.currentSet),min=room.bid?nextBid(room.bid.amount):p.base;
 const sales=(room.sales||[]).filter(s=>s.status==='sold'||s.status==='retained').slice().reverse();
 const stats=p.stats||{},myBalance=room.balances[room.myTeam];
 const lotIndex=room.index+1;
 const q=room.rtm,actor=q&&(q.stage==='buyer'?q.buyer:q.team);
 const rtm=q?'<div class="rtm-panel"><b>RTM · '+esc(q.team)+' · <span id="rtm-status-clock"></span></b><p>'+esc(q.stage==='owner'?'Deciding whether to use RTM':q.stage==='buyer'?'Buyer setting final offer':'Old team reviewing ₹'+formatPrice(q.final)+' Cr')+'</p>'+
 (actor===room.myTeam?'<div class="inline-actions">'+(q.stage==='owner'?'<button data-rtm="use">Use RTM</button><button data-rtm="pass">Pass</button>':q.stage==='buyer'?'<button data-rtm="keep">Keep bid</button><label>Raise to<select id="rtm-offer" class="rtm-offer">'+rtmOptions(q)+'</select></label><button data-rtm="raise">Raise</button>':'<button data-rtm="accept">Accept</button><button data-rtm="decline">Decline</button>')+'</div>':'<small>Waiting for '+esc(actor)+'.</small>')+'</div>':'';
 return '<div class="live-room" data-mobile-tab="'+mobileAuctionTab+'"><div class="live-time-line"><div id="live-time-fill"></div></div>'+
 rtmPhoneSheet(q,actor,p)+'<header class="live-header"><div class="live-room-id"><b>'+esc(room.code)+'</b><span>'+esc(set?.name||'Player set')+' · '+lotIndex+'/'+room.total+(room.round===2?' · Round 2':'')+'</span></div>'+
 '<div class="live-header-actions"><span class="live-online">'+room.members.filter(m=>!m.bot).length+' manager(s)</span><button class="live-menu-btn" data-modal="live-menu">Menu</button><span class="live-clock">'+icon('clock',20)+' <b id="timer">--</b></span></div></header>'+
 '<div class="live-grid"><aside class="live-player-panel"><div class="live-portrait"><img src="'+esc(p.image)+'" alt="'+esc(p.name)+'"></div><h1>'+esc(p.name)+'</h1>'+wishButton(p.id)+'<p class="live-role-label">'+esc(p.role)+' · '+(p.country==='India'?'INDIAN':'OVERSEAS')+' · BASE ₹'+Number(p.base).toFixed(2)+' Cr</p>'+
 '<div class="live-stat-box"><small>IPL STATS</small><div class="live-stat-list">'+(Object.entries(stats).filter(([,v])=>v!=null).map(([k,v])=>'<span>'+esc(k)+'</span><strong>'+fmt(v)+'</strong>').join('')||'<span>Unavailable</span>')+'</div></div>'+
 '<div class="live-stat-box"><small>BASE PRICE</small><b class="accent">₹'+Number(p.base).toFixed(2)+' Cr</b></div><div class="live-stat-box"><small>CATEGORY</small><b>'+esc(set?.name||p.role)+'</b></div></aside>'+
 '<main class="live-center"><div class="live-bid-area"><small>'+(room.bid?'CURRENT BID':'BASE PRICE')+'</small><div class="live-price">₹'+Number(room.bid?.amount||p.base).toFixed(2)+' Cr</div>'+
 '<p>'+(room.rtm?'RTM decision':room.paused?'Auction paused':room.bid?'<span class="leading-team" style="color:'+T(room.bid.team).color+'">Leading · '+esc(room.bid.team)+' · '+esc(room.members.find(m=>m.team===room.bid.team)?.name||'')+'</span>':'No bids yet')+'</p>'+bidHistoryList()+rtm+
 '<form id="bid-form" class="live-bid-form"><div class="live-purse"><small>'+esc(room.myTeam)+' purse</small><b>₹'+Number(myBalance).toFixed(2)+' Cr</b><small>RTM cards left · '+(room.rules?.rtm?(room.rtmRemaining?.[room.myTeam]||0):0)+'</small></div>'+
 '<div class="live-bid-controls"><button class="live-bid-button" '+(bidPending||room.paused||room.rtm||room.bid?.team===room.myTeam||min>myBalance?'disabled':'')+'>'+ (bidPending?'Sending…':room.rtm?'RTM in progress':room.paused?'Paused':room.bid?.team===room.myTeam?'You lead':min>myBalance?'Not enough balance':'Bid ₹'+Number(min).toFixed(2)+' Cr'+(room.bid?'<small class="bid-step">+'+bidStep(min-room.bid.amount)+'</small>':''))+'</button><button type="button" class="sets-trigger" data-modal="sets-popup" aria-label="View player sets">⋮</button>'+
 '<input name="amount" type="hidden" value="'+min+'"></div></form>'+(bidFeedback?'<p class="bid-feedback" role="alert">'+esc(bidFeedback)+'</p>':'')+'</div>'+
 '<div class="mobile-auction-tabs">'+[['squad','Squad'],['teams','Teams'],['chat','Chat'],['log','Log']].map(([id,label])=>'<button data-mobile-tab="'+id+'" class="'+(mobileAuctionTab===id?'active':'')+'" aria-pressed="'+(mobileAuctionTab===id)+'">'+label+'</button>').join('')+'</div>'+liveSquadPanel()+'</main>'+
 '<aside class="live-right"><div class="live-team-section"><div class="live-right-title">FRANCHISES</div><div class="live-franchises">'+room.members.map(m=>'<button class="live-franchise" data-live-team="'+esc(m.team)+'">'+crest(T(m.team),28)+'<span><b>'+esc(m.team)+' '+esc(m.name)+'</b><small>'+((room.squads[m.team]||[]).length)+' players'+(m.team===room.myTeam?' · You':'')+'</small></span><strong>₹'+Number(room.balances[m.team]).toFixed(2)+' Cr</strong></button>').join('')+'</div></div>'+
 '<div class="live-team-roster '+(liveTeamsTeam?'selected':'')+'">'+liveSquadPanel(true)+'</div>'+
 '<div class="live-activity-section"><div class="live-right-title">ACTIVITY LOG</div><div class="live-log">'+room.log.slice().reverse().map(l=>'<div class="log-event" data-key="'+esc(l.time+':'+l.text)+'"><span>'+esc(l.text)+'</span><time datetime="'+new Date(l.time).toISOString()+'">'+new Date(l.time).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})+'</time></div>').join('')+'</div></div>'+
 '<div class="live-chat-section"><div class="live-right-title">ROOM CHAT</div><div class="live-chat-log">'+(room.chat||[]).slice(-30).map(c=>'<div data-key="'+esc(c.time+':'+c.team)+'"><b>'+esc(c.team)+' · '+esc(c.name)+'</b><span>'+esc(c.text)+'</span></div>').join('')+'</div>'+
 '<div class="quick-reactions" aria-label="Quick reactions">'+['🔥','👏','😂','😮','💸','🏏'].map(r=>'<button type="button" data-reaction="'+r+'" aria-label="React '+r+'">'+r+'</button>').join('')+'</div>'+
 '<form id="chat-form" class="live-chat-form"><input name="text" maxlength="240" placeholder="Message friends…" required><button class="btn secondary">Send</button></form></div>'+
 '<button class="live-sound" data-action="sound-toggle">'+(soundEnabled?'Sound on':'Sound off')+'</button></aside></div>'+
 '<footer class="live-ticker"><b>SALES</b><div>'+(sales.length?sales.slice(0,12).map(s=>'<span>'+esc(P(s.player)?.name||s.player)+' → <strong>'+esc(s.team)+'</strong> ₹'+formatPrice(s.amount)+' Cr</span>').join(''):'<span>Completed sales will appear here</span>')+'</div></footer></div>';
}
document.addEventListener('change',e=>{
 if(e.target.id==='live-squad-select'){liveSquadTeam=e.target.value;render()}
});
document.addEventListener('click',e=>{
 const tab=e.target.closest('button[data-mobile-tab]');if(tab){mobileAuctionTab=tab.dataset.mobileTab;render()}
 const b=e.target.closest('[data-live-team]');if(b){liveTeamsTeam=b.dataset.liveTeam;render()}
 const r=e.target.closest('[data-rtm]');if(r)roomAction('rtm',{action:r.dataset.rtm,amount:Number((r.closest('.rtm-phone-sheet')?.querySelector('.rtm-offer')||$('#rtm-offer'))?.value)}).catch(err=>toast(err.message));
 const reaction=e.target.closest('[data-reaction]');
 if(reaction)roomAction('reaction',{reaction:reaction.dataset.reaction}).catch(err=>toast(err.message));
});
document.addEventListener('submit',async e=>{
 if(e.target.id!=='chat-form')return;
 e.preventDefault();const input=e.target.elements.text,text=input.value.trim();if(!text)return;
 input.value='';try{await roomAction('chat',{text})}catch(err){input.value=text;toast(err.message)}
});
