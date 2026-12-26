let voiceEnabled=localStorage.getItem('arena-voice')==='on',lastTickKey='';
let bidPending=false,bidFeedback='';
let mobileAuctionTab='squad';
// Refresh the offset periodically to account for device clock changes.
setInterval(()=>{if(session&&online){clockSampleRTT=Infinity;api('health').catch(()=>{})}},30000);
// Reconcile the live view in place so image elements and scroll containers survive updates.
function patchLiveScreen(root,html){
 const template=document.createElement('template');template.innerHTML=html;
 if(!root.querySelector('.live-room')){root.replaceChildren(template.content);return}
 function key(n){
  if(n.nodeType!==1)return '';
  for(const a of ['id','data-player','data-live-team','data-reaction','data-wish','data-action','data-modal','data-open-board','data-rtm','data-key','src'])
   if(n.hasAttribute(a))return n.tagName+':'+a+':'+n.getAttribute(a);
  return n.tagName+':'+(n.getAttribute('class')||'');
 }
 function update(old,fresh){
  if(old.nodeType===3){if(old.nodeValue!==fresh.nodeValue)old.nodeValue=fresh.nodeValue;return}
  if(old.nodeType!==1)return;
  for(const a of [...old.attributes])if(!fresh.hasAttribute(a.name)&&a.name!=='open')old.removeAttribute(a.name);
  for(const a of [...fresh.attributes]){
   if(a.name==='value'&&old===document.activeElement)continue;
   if(old.getAttribute(a.name)!==a.value)old.setAttribute(a.name,a.value);
  }
  const wanted=[...fresh.childNodes];let cursor=old.firstChild;
  for(const child of wanted){
   const k=key(child);
   let match=cursor;
   if(!match||match.nodeType!==child.nodeType||key(match)!==k){
    match=[...old.childNodes].find(n=>n!==cursor&&n.nodeType===child.nodeType&&key(n)===k&&
      (cursor===null||!!(cursor.compareDocumentPosition(n)&Node.DOCUMENT_POSITION_FOLLOWING)));
    if(match)old.insertBefore(match,cursor);
    else {match=child.cloneNode(true);old.insertBefore(match,cursor)}
   }
   update(match,child);cursor=match.nextSibling;
  }
  while(cursor){const next=cursor.nextSibling;cursor.remove();cursor=next}
 }
 update(root.firstElementChild,template.content.firstElementChild);
}
function toggleVoice(){
 voiceEnabled=!voiceEnabled;localStorage.setItem('arena-voice',voiceEnabled?'on':'off');
 if(!voiceEnabled&&window.speechSynthesis)window.speechSynthesis.cancel();
}
function announce(text){
 if(!voiceEnabled||!window.speechSynthesis||!window.SpeechSynthesisUtterance)return;
 const speech=new SpeechSynthesisUtterance(text);speech.lang='en-IN';speech.rate=1.05;
 const local=window.speechSynthesis.getVoices().find(v=>v.localService&&v.lang.startsWith('en'));
 if(local)speech.voice=local;
 window.speechSynthesis.speak(speech);
}
function shortSound(kind){
 if(!soundEnabled||!audioContext||audioContext.state!=='running')return;
 const ctx=audioContext,t=ctx.currentTime;
 function beep(freq,start,duration,volume){
  const o=ctx.createOscillator(),g=ctx.createGain();o.type='sine';o.frequency.value=freq;
  g.gain.setValueAtTime(.001,t+start);g.gain.exponentialRampToValueAtTime(volume,t+start+.005);
  g.gain.exponentialRampToValueAtTime(.001,t+start+duration);o.connect(g).connect(ctx.destination);
  o.start(t+start);o.stop(t+start+duration+.01);
 }
 if(kind==='outbid'){beep(280,0,.11,.12);beep(240,.15,.14,.12)}
 else if(kind==='tick')beep(720,0,.035,.035);
 else beep(1050,0,.055,.07);
}
function updateCountdownSound(seconds){
 if(view!=='auction'||room?.phase!=='auction'||room.paused||room.rtm||seconds>5||seconds<=0){lastTickKey='';return}
 const key=room.current+':'+room.deadline+':'+seconds;
 if(key!==lastTickKey){
  lastTickKey=key;shortSound('tick');
  if(seconds<=3)setTimeout(()=>{if(room?.deadline&&Math.ceil((room.deadline-serverTime())/1000)===seconds)shortSound('tick')},350);
 }
}
function crowdCheer(){
 if(!soundEnabled||!audioContext||audioContext.state!=='running')return;
 const ctx=audioContext,t=ctx.currentTime,d=1.2,n=Math.floor(ctx.sampleRate*d);
 const b=ctx.createBuffer(1,n,ctx.sampleRate),a=b.getChannelData(0);
 for(let i=0;i<n;i++)a[i]=(Math.random()*2-1)*Math.sin(Math.PI*i/n);
 const s=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain();
 s.buffer=b;f.type='bandpass';f.frequency.value=700;f.Q.value=.5;g.gain.value=.19;
 s.connect(f).connect(g).connect(ctx.destination);s.start(t);
}
function roomAnnouncements(previous,next){
 if(next.phase==='auction'&&next.current&&previous?.current!==next.current){
  const p=P(next.current);if(p){announce('Next player, '+p.name+'.');
   if(wishlist.has(p.id))toast('⭐ Wishlist player: '+p.name+' is on the block!')}
 }
 if(next.rtm&&previous?.rtm?.team!==next.rtm.team)announce('Right to match. '+next.rtm.team+'.');
}
function squadWarnings(){
 if(!room)return '';
 const ids=room.squads[room.myTeam]||[],foreign=ids.filter(id=>P(id)?.country!=='India').length;
 const warnings=[];
 if(!ids.some(id=>P(id)?.role==='Wicketkeeper'))warnings.push('Your squad has no wicketkeeper.');
 if(room.rules?.overseas&&foreign>=6)warnings.push('Overseas squad slots: '+foreign+'/8 used.');
 return warnings.length?'<div class="squad-warnings">'+warnings.map(w=>'<p>⚠ '+esc(w)+'</p>').join('')+'</div>':'';
}
function reconnectNotice(show){
 let el=$('#reconnect-notice');
 if(!show){el?.remove();return}
 if(!el){el=document.createElement('div');el.id='reconnect-notice';el.setAttribute('role','status');el.textContent='Connection lost. Reconnecting to your team…';document.body.append(el)}
}
function finalReport(){
 if(!room?.standings?.length)return '';
 return '<section class="content-section">'+sectionHead('Final report','Best value uses player quality divided by purchase price.')+
 '<div class="report-grid">'+room.standings.map(row=>{
  const buys=(room.sales||[]).filter(s=>s.team===row.team&&s.amount!=null&&s.amount>0);
  const quality=s=>{const p=P(s.player),m=Math.max(1,p?.stats?.Matches||1);
   const perf=p?.role==='Bowler'?Math.min(1,(p?.stats?.Wickets||0)/m/1.5):Math.min(1,(p?.stats?.Runs||0)/m/35);
   return (3+Math.min(2,p?.base||0)+2*perf)/s.amount};
  const best=[...buys].sort((a,b)=>quality(b)-quality(a))[0];
  const costly=[...buys].sort((a,b)=>b.amount-a.amount)[0];
  const label=s=>s?esc(P(s.player)?.name||s.player)+' · ₹'+fmt(s.amount)+' Cr':'—';
  return '<div class="panel report-card"><h3>'+esc(T(row.team).name)+'</h3><p><span>Best buy</span><b>'+label(best)+'</b></p><p><span>Costliest player</span><b>'+label(costly)+'</b></p><p><span>Money left</span><b>₹'+fmt(room.balances[row.team])+' Cr</b></p></div>';
 }).join('')+'</div></section>';
}
