function playerCard(p){
 return '<div class="wish-card"><button class="player-card" data-player="'+p.id+'"><div class="player-image"><span class="player-team">'+esc(p.team)+'</span><img loading="lazy" src="'+esc(p.image)+'" alt="'+esc(p.name)+'"></div><div class="player-info"><span class="tag">'+esc(p.role)+'</span><strong>'+esc(p.name)+'</strong><small>'+esc(p.country)+' · '+esc(p.status)+' · ₹'+formatPrice(p.base)+' Cr</small></div></button>'+wishButton(p.id)+'</div>';
}
let playerLimit=48;
function filteredPlayers(){return players.filter(p=>(roleFilter==='All'||p.role===roleFilter)&&(!search||(p.name+' '+p.team+' '+p.country).toLowerCase().includes(search.toLowerCase())))}
function playerResults(){
 const list=filteredPlayers();
 return '<div class="result-count">'+list.length+' players</div><div class="player-grid">'+list.slice(0,playerLimit).map(playerCard).join('')+'</div>'+(list.length>playerLimit?'<button class="btn secondary load-more" data-action="more">Load more players</button>':'')+(!list.length?'<div class="empty-strip">No players match your search.</div>':'');
}
function playerPage(){return sectionHead('Player database','Browse the player pool, roles and base prices.')+'<div class="filters"><label class="search-box">'+icon('search')+'<input id="player-search" placeholder="Search players or teams" value="'+esc(search)+'"></label><select id="role-filter">'+['All','Batter','Wicketkeeper','All-rounder','Bowler'].map(r=>'<option '+(roleFilter===r?'selected':'')+'>'+r+'</option>').join('')+'</select></div><div id="player-results">'+playerResults()+'</div>'}
function teamsPage(){return sectionHead('IPL franchises','Ten franchises compete for the same player pool.')+teamGrid()}
function roomsPage(){
 return sectionHead('Browse rooms','Join a public lobby or create your own auction.','<button class="btn primary" data-modal="create">'+icon('plus',18)+'Create room</button>')+
 '<div class="inline-actions"><button class="btn secondary" data-modal="join">'+icon('code',18)+'Join with code</button><button class="text-btn" data-action="refresh">Refresh rooms</button></div>'+roomCards();
}
function roomHeader(title,sub){return sectionHead(title,sub,'<div class="inline-actions room-header-actions"><button class="btn secondary" data-action="copy-code">'+icon('copy',16)+' '+esc(room.code)+'</button>'+(room.phase==='lobby'?'<button class="btn primary" data-modal="invite">'+icon('users',17)+'Invite friends</button>':'')+'</div>')}
function roomLobby(){
 const taken=room.members.map(m=>m.team);
 return roomHeader(esc(room.name),'Lobby · '+room.mode.toUpperCase()+' auction · '+room.squadSize+' player squads')+
 (room.ephemeralHost?'<div class="panel squad-warnings">This Render server has no persistent data file configured. Rooms can disappear on sleep, restart or redeploy. Finish the auction in one sitting and avoid redeploying during play.</div>':'')+
 '<div class="panel version-notice"><b>Auction Arena v2.15</b><span>RTM '+(room.rules?.rtm?(room.rules.rtmCards||1)+' card(s) per team':'off')+' · Quick reactions enabled</span></div>'+
 '<div class="panel lobby-panel"><div class="panel-heading"><div><h3>Room settings</h3><p>Invite friends with a link or share the room code.</p></div><span class="tag green">'+esc(room.visibility.toUpperCase())+'</span></div>'+
 '<div class="setting-grid"><div><small>Auction type</small><b>'+room.mode.toUpperCase()+'</b></div><div><small>Starting purse</small><b>₹'+formatPrice(room.purse)+' Cr</b></div><div><small>Squad size</small><b>'+room.squadSize+'</b></div><div><small>Overseas limit</small><b>'+room.overseasLimit+'</b></div><div><small>Bots</small><b>'+(room.bots?'Enabled':'Disabled')+'</b></div></div>'+
 (room.host?'<label class="toggle-row"><input type="checkbox" id="bots-toggle" '+(room.bots?'checked':'')+'> Fill empty franchises with bots</label>':'')+'</div>'+
 '<section class="content-section">'+sectionHead('Choose your franchise','Select any available team. Each manager gets one franchise.')+'<div class="team-grid">'+teams.map(t=>'<button class="team-card '+(t.id===room.myTeam?'chosen':'')+'" style="--team:'+t.color+'" data-pick-team="'+t.id+'" '+(taken.includes(t.id)&&t.id!==room.myTeam?'disabled':'')+'><div class="team-card-top">'+crest(t,48)+'<span class="team-code">'+t.id+'</span></div><strong>'+t.name+'</strong><small>'+(t.id===room.myTeam?'Your franchise':taken.includes(t.id)?'Taken':'Available')+'</small></button>').join('')+'</div></section>'+
 (room.mode==='mini'?'<div class="panel panel-heading"><div><h3>Retained players</h3><p>'+room.retained.length+' / 6 selected · ₹'+formatPrice(room.balances[room.myTeam])+' Cr left · '+(room.retentionConfirmed?'Confirmed':'Awaiting confirmation')+'</p></div><div class="inline-actions"><button class="btn secondary" data-modal="retain">Manage retention</button><button class="btn secondary" data-action="skip-retain">No retention</button></div></div>':'')+
 '<section class="content-section">'+sectionHead('Room members',room.members.length+' manager(s) joined')+'<div class="panel member-list">'+room.members.map(m=>'<div class="member-row">'+crest(T(m.team),35)+'<b>'+esc(m.name)+'</b><span>'+esc(m.team)+'</span>'+(m.host?'<span class="tag">Host</span>':'')+(room.mode==='mini'?'<span class="tag">'+(m.bot?'Bot':m.retentionConfirmed?'Confirmed':'Awaiting retention')+'</span>':'')+'</div>').join('')+'</div></section>'+
 lobbyChatPanel()+
 (room.host?'<div class="inline-actions"><button class="btn primary" data-action="start" '+(room.mode==='mini'&&room.members.some(m=>!m.bot&&!m.retentionConfirmed)?'disabled':'')+'>'+icon('hammer',18)+'Start auction</button><span class="muted">'+(room.mode==='mini'?'All managers must confirm retention or choose no retention.':'Invite another manager or enable bots.')+'</span></div>':'<p class="muted">Waiting for the host to start the auction.</p>');
}
function initialXI(){
 const ids=room.squads[room.myTeam]||[];const chosen=[];
 for(const [role,n] of [['Wicketkeeper',1],['Batter',3],['All-rounder',2],['Bowler',3]]) chosen.push(...ids.filter(id=>P(id)?.role===role).slice(0,n));
 const result=[];let foreign=0;
 for(const id of new Set([...chosen,...ids])){
  const overseas=P(id)?.country!=='India';
  if(room.rules?.overseas&&overseas&&foreign>=4)continue;
  result.push(id);if(overseas)foreign++;if(result.length===11)break;
 }
 return new Set(room.selections[room.myTeam]||result);
}
function requiredXI(){
 const ids=room.squads[room.myTeam]||[],foreign=ids.filter(id=>P(id)?.country!=='India').length;
 return Math.min(11,room.rules?.overseas?ids.length-foreign+Math.min(4,foreign):ids.length);
}
function selectionPage(){
 const ids=room.squads[room.myTeam]||[];const submitted=!!room.selections[room.myTeam];
 const foreign=[...selectedXI].filter(id=>P(id)?.country!=='India').length;
 const roles=[['Batter','Batters'],['Wicketkeeper','Wicketkeepers'],['All-rounder','All-rounders'],['Bowler','Bowlers']];
 if(room.tradeOpen)return roomHeader('Trade window','Finish trading first. Playing XI selection opens after this.')+tradeWindow();
 return roomHeader('Build your Playing XI','Select up to 11 players from your auction squad.')+
 '<div class="panel panel-heading"><div><h3>'+esc(T(room.myTeam).name)+'</h3><p>'+selectedXI.size+' / 11 selected · '+foreign+' / 4 overseas</p></div><span class="tag">'+(submitted?'Submitted':'Selection open')+'</span></div>'+
 roles.map(([role,label])=>{const group=ids.map(id=>P(id)).filter(p=>p?.role===role);return '<section class="content-section"><h3>'+label+' · '+group.filter(p=>selectedXI.has(p.id)).length+' selected</h3><div class="player-grid">'+group.map(p=>'<button class="player-card xi-card '+(selectedXI.has(p.id)?'chosen':'')+'" data-xi="'+p.id+'" '+(submitted?'disabled':'')+'><div class="player-image"><img src="'+esc(p.image)+'" alt=""><span class="select-mark">'+(selectedXI.has(p.id)?icon('check',16):'+')+'</span></div><div class="player-info"><strong>'+esc(p.name)+'</strong><small>'+esc(p.role)+' · ★ '+p.rating+(p.country!=='India'?' · Overseas':'')+'</small></div></button>').join('')+'</div></section>'}).join('')+
 '<div class="inline-actions"><button class="btn primary" data-action="submit-xi" '+(submitted?'disabled':'')+'>Submit Playing XI</button>'+(room.host?'<button class="btn secondary" data-action="finish">Publish standings</button>':'')+'</div><p class="muted">Unsubmitted teams receive an automatic XI when the host publishes standings.</p>';
}
let tradeDraft={to:'',give:'',get:'',cash:''};
function tradeWindow(){
 const mine=room.myTeam,done=room.tradeDone||[],locked=done.includes(mine);
 const others=room.members.filter(m=>m.team!==mine&&!done.includes(m.team));
 if(!others.some(m=>m.team===tradeDraft.to))tradeDraft.to=others[0]?.team||'';
 const name=id=>esc(P(id)?.name||id);
 const list=(team,key,label)=>{const ids=room.squads[team]||[];if(!ids.includes(tradeDraft[key]))tradeDraft[key]=ids[0]||'';return '<label>'+label+'<select data-trade="'+key+'">'+ids.map(id=>'<option value="'+esc(id)+'" '+(tradeDraft[key]===id?'selected':'')+'>'+name(id)+' · '+esc(P(id)?.role||'')+'</option>').join('')+'</select></label>'};
 const form=locked?'<p>You finished trading. Waiting for the other managers.</p>':!others.length?'<p>No team is open to trade.</p>':
  '<label>Trade with<select data-trade="to">'+others.map(m=>'<option value="'+m.team+'" '+(tradeDraft.to===m.team?'selected':'')+'>'+esc(T(m.team).name)+' · '+esc(m.name)+'</option>').join('')+'</select></label>'+
  list(mine,'give','You give')+list(tradeDraft.to,'get','You get')+
  '<label>Extra cash you pay (Cr)<input data-trade="cash" type="number" min="0" step="0.25" inputmode="decimal" value="'+esc(tradeDraft.cash)+'" placeholder="0"></label><button class="btn primary" data-trade-op="offer">Send offer</button>';
 const offers=(room.trades||[]).slice().reverse().map(q=>'<div class="trade-offer"><p><b>'+q.from+'</b> gives '+name(q.give)+(q.cash?' + ₹'+q.cash.toFixed(2)+' Cr':'')+' to <b>'+q.to+'</b> for '+name(q.get)+' · '+q.status+'</p>'+(q.status!=='pending'?'':q.to===mine?'<button class="btn primary" data-trade-op="accept" data-id="'+q.id+'">Accept</button><button class="btn secondary" data-trade-op="reject" data-id="'+q.id+'">Reject</button>':'<button class="btn secondary" data-trade-op="cancel" data-id="'+q.id+'">Cancel</button>')+'</div>').join('');
 return '<section class="panel trade-window"><h3>Trade window</h3><p>Swap players now. Your purse: ₹'+Number(room.balances[mine]).toFixed(2)+' Cr</p><div class="trade-form">'+form+'</div>'+offers+'<div class="inline-actions">'+(locked?'':'<button class="btn secondary" data-trade-op="done">Done trading</button>')+(room.host?'<button class="btn primary" data-trade-op="close">Close trade window</button>':'')+'</div></section>';
}
document.addEventListener('input',e=>{const k=e.target.dataset?.trade;if(!k)return;tradeDraft[k]=e.target.value;if(k==='to'){tradeDraft.get='';render()}});
document.addEventListener('click',async e=>{
 const b=e.target.closest?.('[data-trade-op]');if(!b)return;
 const op=b.dataset.tradeOp;b.disabled=true;
 try{await roomAction('trade',op==='offer'?{op,...tradeDraft}:{op,id:b.dataset.id});selectedXI=new Set([...selectedXI].filter(id=>room.squads[room.myTeam].includes(id)));render()}
 catch(err){b.disabled=false;toast(err.message)}
});
document.addEventListener('click',async e=>{
 const b=e.target.closest?.('[data-timer]');if(!b)return;
 try{await roomAction('timer',{seconds:Number(b.dataset.timer)});closeModal();toast('Timer set to '+b.dataset.timer+' seconds.')}catch(err){toast(err.message)}
});
const openXI=new Set();
document.addEventListener('toggle',e=>{const t=e.target.dataset?.xiTeam;if(t)e.target.open?openXI.add(t):openXI.delete(t)},true);
function xiAverage(team){
 const list=(room.selections?.[team]||[]).map(id=>P(id)).filter(p=>Number.isFinite(p?.rating));
 return list.length?(list.reduce((n,p)=>n+p.rating,0)/list.length).toFixed(1):'—';
}
function teamXI(r){
 const ids=room.selections?.[r.team]||[],list=ids.map(id=>P(id)).filter(Boolean),sales=room.sales||[];
 const paid=id=>{const s=sales.filter(s=>s.player===id&&s.team===r.team).pop();return Number.isFinite(s?.amount)?'₹'+s.amount.toFixed(2)+' Cr':'—'};
 const overseas=list.filter(p=>p.country!=='India').length,spent=sales.filter(s=>s.team===r.team).reduce((n,s)=>n+(s.amount||0),0);
 const groups=[['Batter','Batters'],['Wicketkeeper','Wicketkeepers'],['All-rounder','All-rounders'],['Bowler','Bowlers']].map(([role,label])=>{const g=list.filter(p=>p.role===role);return g.length?'<h4>'+label+' · '+g.length+'</h4>'+g.map(p=>'<div class="xi-row"><img src="'+esc(p.image)+'" alt="" loading="lazy"><div><b>'+esc(p.name)+(p.country!=='India'?' ✈':'')+'</b><small>Rating '+p.rating+(p.country!=='India'?' · Overseas':'')+'</small></div><strong>'+paid(p.id)+'</strong></div>').join(''):''}).join('');
 return '<div class="xi-body"><p class="xi-meta">Manager '+esc(r.name)+' · Score '+fmt(r.score)+' · Overseas '+overseas+'/4 · Total spent ₹'+spent.toFixed(2)+' Cr</p>'+((room.autoPicked||[]).includes(r.team)?'<p class="xi-note">XI not submitted. This automatic XI was used for the score.</p>':'')+(groups||'<p class="xi-note">XI not submitted</p>')+'</div>';
}
function standingsPage(){
 const rows=room?.standings||[];
 if(!rows.length)return sectionHead('Standings','Final rankings appear after the auction and Playing XI selection.')+'<div class="empty-strip">'+icon('trophy',24)+'<div><b>No standings yet</b><small>Complete an auction to see the winner and team rankings.</small></div><button class="text-btn" data-go="auction">Open auction '+icon('arrow',16)+'</button></div>';
 const winners=rows.filter(r=>r.score===rows[0].score);
 return sectionHead('Final standings','Ranked by player quality and role balance.')+
 '<div class="winner panel"><div class="winner-icon">'+icon('trophy',32)+'</div><div><span class="eyebrow">'+(winners.length>1?'JOINT WINNERS':'AUCTION WINNER')+'</span><h2>'+winners.map(r=>esc(T(r.team).name)).join(' · ')+'</h2><p>'+fmt(rows[0].score)+' points</p></div></div>'+
 '<div class="panel standings">'+rows.map((r,i)=>'<details class="xi-drop" data-xi-team="'+r.team+'" style="--team:'+T(r.team).color+'" '+(openXI.has(r.team)?'open':'')+'><summary class="rank-row"><b>#'+(rows.findIndex(x=>x.score===r.score)+1)+'</b>'+crest(T(r.team),36)+'<div><strong>'+esc(T(r.team).name)+'</strong><small>'+esc(r.name)+'</small><small>XI average rating '+xiAverage(r.team)+'</small></div><strong>'+fmt(r.score)+' pts</strong></summary>'+teamXI(r)+'</details>').join('')+'</div>'+
 finalReport()+
 '<section class="content-section">'+'</section>';
}
function auctionView(){
 if(!room)return sectionHead('Auction room','Create a room or join a friend to begin.')+'<div class="empty-strip">'+icon('hammer',24)+'<div><b>No active auction room</b><small>Set up your lobby to get started.</small></div><button class="btn primary" data-modal="create">Create room</button><button class="btn secondary" data-modal="join">Join</button></div>';
 return room.phase==='lobby'?roomLobby():room.phase==='auction'?liveAuctionPage():room.phase==='selection'?selectionPage():standingsPage();
}
function render(){
 if(!teams.length)return;
 const pages={lobby,auction:auctionView,board:boardPage,rooms:roomsPage,players:playerPage,teams:teamsPage,standings:standingsPage};
 if(!pages[view])view='lobby';
 if(view==='auction'&&room?.phase==='auction'){
  const chat=$('#chat-form input'),draft=chat?.value||'',focused=document.activeElement===chat;
  patchLiveScreen($('#app'),liveAuctionPage());
  const newChat=$('#chat-form input');if(newChat){newChat.value=draft;if(focused)newChat.focus()}
  updateTimer();return;
 }
 $('#app').innerHTML='<div class="shell">'+sidebar()+'<div class="main">'+topbar()+'<main class="page">'+pages[view]()+'</main><footer>AUCTION ARENA <span>Fan-made cricket simulator · Virtual currency only</span></footer></div></div>';
 updateTimer();
}
function updateTimer(){
 const el=$('#timer'),fill=$('#timer-fill');if(!el||!room)return;
 const ms=room.rtm?Math.max(0,room.rtm.deadline-serverTime()):room.paused?(room.remaining||0):Math.max(0,(room.deadline||0)-serverTime());
 const seconds=Math.ceil(ms/1000);
 for(const id of ['#rtm-sheet-clock','#rtm-status-clock']){const clock=$(id);if(clock)clock.textContent=seconds+'s'}
 el.textContent=room.paused?'Paused':seconds+'s';
 if(fill){fill.style.width=Math.min(100,ms/((room.bidSeconds||10)*10))+'%';fill.classList.toggle('urgent',seconds<=5&&!room.paused);fill.parentElement.setAttribute('aria-valuenow',Math.min(10,seconds))}
 const topFill=$('#live-time-fill');if(topFill)topFill.style.width=Math.min(100,ms/((room.bidSeconds||10)*10))+'%';
 updateCountdownSound(seconds);
}
setInterval(updateTimer,250);
function closeModal(){modal=null;$('#modal-root').innerHTML=''}
function setsPopupContent(){
 const sets=boardSets(),index=sets.findIndex(s=>s.id===room.currentSet),sales=saleMap();
 return '<div class="sets-popup-list">'+sets.map((s,i)=>{
  const done=s.players.every(id=>sales.has(id));
  const label=s.id===room.currentSet?'Current':done?'Finished':i<index?'Finished':'Upcoming';
  return '<details data-set-id="'+esc(s.id)+'" '+(s.id===room.currentSet?'open':'')+'><summary>'+esc(s.name)+' · '+label+'</summary><div class="mini-list">'+s.players.map(id=>P(id)).filter(Boolean).map(p=>{
   const sale=sales.get(p.id);
   const result=sale?.status==='unsold'?'<small>Unsold</small>':sale?.team?'<small style="color:'+T(sale.team).color+'">'+
    (sale.status==='retained'?'Retained by ':'Sold to ')+esc(sale.team)+' · ₹'+formatPrice(sale.amount)+' Cr'+(sale.rtm?' · RTM':'')+'</small>':'';
   return '<div class="set-popup-player"><img src="'+esc(p.image)+'" alt=""><span>'+esc(p.name)+' · '+esc(p.role)+result+'</span></div>';
  }).join('')+'</div></details>';
 }).join('')+'</div>';
}
function refreshSetsPopup(){
 const old=$('.sets-popup-list');if(!old)return;
 const open=new Set([...old.querySelectorAll('details[open]')].map(d=>d.dataset.setId)),scroll=old.scrollTop;
 const wrapper=document.createElement('div');wrapper.innerHTML=setsPopupContent();
 const fresh=wrapper.firstElementChild;
 for(const d of fresh.querySelectorAll('details'))d.open=open.has(d.dataset.setId)||d.dataset.setId===room.currentSet;
 old.replaceWith(fresh);fresh.scrollTop=scroll;
}
function showModal(type,extra){
 modal=type;
 let title='',sub='',body='';
 if(type==='create'){
  title='Create auction room';sub='Set up your auction and invite your friends.';
  body='<form id="create-form" class="modal-form"><label>Room name<input name="name" maxlength="40" placeholder="Friday night auction" required></label><label>Manager name<input name="playerName" maxlength="24" value="'+esc(guest)+'" required></label>'+
  '<div class="form-row"><label>Auction type<select name="mode" id="mode-select"><option value="mega">Mega auction</option><option value="mini">Mini auction</option></select></label><label>Squad size<select name="squadSize"><option>15</option><option selected>20</option><option>25</option></select></label></div>'+
  '<p id="purse-field" class="form-note" hidden>Mini auction starts with ₹120 Cr per franchise.</p>'+
  '<label>Lobby visibility<select name="visibility"><option value="private">Private · code only</option><option value="public">Public · listed in browser</option></select></label>'+
  '<label>Franchise<select name="team">'+teams.map(t=>'<option value="'+t.id+'" '+(t.id==='RCB'?'selected':'')+'>'+t.name+' ('+t.id+')</option>').join('')+'</select></label>'+
  '<label class="toggle-row"><input type="checkbox" name="bots"> Fill empty franchises with bots</label><p class="form-note">Mini auctions allow former players to be retained within squad, overseas and purse limits.</p><button class="btn primary wide">Create room '+icon('arrow',17)+'</button></form>';
 } else if(type==='sets-popup'){
  title='Player sets';sub='Finished, current and upcoming sets. The auction continues while this is open.';
  body=setsPopupContent()+'<button class="btn secondary wide" data-close>Close</button>';
 } else if(type==='live-menu'){
  title='Auction menu';sub='Room controls and navigation';
  body='<div class="modal-form">'+
  '<button class="btn secondary" data-modal="sets-popup">Player sets</button>'+
  '<button class="btn secondary" data-open-board="squads" data-close-menu>Team squads</button>'+
  '<button class="btn secondary" data-open-board="results" data-close-menu>Sale results</button>'+
  '<button class="btn secondary" data-modal="invite">Room code · '+esc(room.code)+'</button>'+
  '<button class="btn secondary" data-action="sound-toggle">'+(soundEnabled?'Mute sound effects':'Enable sound effects')+'</button>'+
  (room.host?'<hr><h3>Host settings</h3><button class="btn secondary" data-action="'+(room.paused?'resume':'pause')+'">'+(room.paused?'Resume auction':'Pause auction')+'</button><p>Bidding timer (from the next bid or player)</p><div class="timer-options">'+[5,7,10,15,20].map(n=>'<button class="btn '+((room.bidSeconds||10)===n?'primary':'secondary')+'" data-timer="'+n+'">'+n+' sec</button>').join('')+'</div><button class="btn secondary" data-action="skip-set" '+(room.paused||room.rtm||room.bid||room.round===2?'disabled':'')+'>Skip set</button><button class="btn secondary" data-action="next" '+(room.paused||room.rtm?'disabled':'')+'>Close lot</button><button class="btn secondary" data-modal="end">End auction</button>':'')+
  '<button class="btn secondary" data-go="lobby">Lobby overview</button></div>';
 } else if(type==='invite'){
  title='Invite friends';sub='Share this link and room code with your friends.';
  body='<div class="invite-panel"><div class="invite-code"><small>ROOM CODE</small><strong>'+esc(room.code)+'</strong></div>'+
  '<label>Connection address<select id="invite-origin"><option value="'+esc(location.origin)+'">'+esc(location.origin)+'</option></select></label>'+
  '<label>Invite link<input id="invite-link" readonly></label><button class="btn primary wide" data-action="copy-invite">'+icon('copy',17)+'Copy invite link</button>'+
  '<p class="form-note" id="invite-note">Friends must be able to reach the same server.</p></div>';
 } else if(type==='join'){
  title='Join an auction';sub='Enter the six-character room code shared by your host.';
  body='<form id="join-form" class="modal-form"><label>Room code<input class="code-input" name="code" maxlength="6" minlength="6" value="'+esc(extra||'')+'" placeholder="ABC123" required></label><label>Manager name<input name="playerName" maxlength="24" value="'+esc(guest)+'" required></label><button class="btn primary wide">Join room '+icon('arrow',17)+'</button></form>';
 } else if(type==='profile'){
  title='Manager profile';sub='Choose the name shown in auction rooms.';
  body='<form id="profile-form" class="modal-form"><label>Manager name<input name="name" maxlength="24" value="'+esc(guest)+'" required></label><button class="btn primary wide">Save name</button></form>';
 } else if(type==='guide'){
  title='How to play';sub='Your guide to Auction Arena.';
  body='<div class="guide-steps">'+[['Create or join','Host a public or private room, or enter a friend’s room code.'],['Choose a franchise','Each manager controls one IPL team. The host can fill open teams with bots.'],['Bid for players','Use your virtual purse to bid on each lot. Bids reset the 10-second clock.'],['Right to Match','The old team can use RTM. The buyer sets a final offer, then the old team accepts or declines.'],['Overseas limits','Squads of 15 allow 6 overseas players; squads of 20 or 25 allow 8. The Playing XI allows 4.'],['Build your Playing XI','After the auction, select 11 players. Rankings combine player quality and role balance.']].map(([a,b],i)=>'<div><b>0'+(i+1)+'</b><span><strong>'+a+'</strong><small>'+b+'</small></span></div>').join('')+'</div><button class="btn primary wide" data-close>Got it</button>';
 } else if(type==='team'){
  const t=T(extra);title=t.name;sub=t.city+' · '+t.id;
  const list=players.filter(p=>p.team===t.id);
  body='<div class="team-modal-head">'+crest(t,60)+'<span>'+list.length+' players in the reference pool</span></div><div class="mini-list">'+list.map(p=>'<button data-player="'+p.id+'"><img src="'+esc(p.image)+'" alt=""><span><b>'+esc(p.name)+'</b><small>'+esc(p.role)+'</small></span>'+icon('chevron',16)+'</button>').join('')+'</div>';
 } else if(type==='player'){
  const p=P(extra);if(!p)return;title=p.name;sub=p.role+' · '+p.country;
  body='<div class="profile-player"><img src="'+esc(p.image)+'" alt="'+esc(p.name)+'"><div><span class="tag">'+esc(p.team)+' · '+esc(p.status)+'</span><h3>₹'+formatPrice(p.base)+' Cr</h3><small>Base price</small></div></div><div class="setting-grid">'+Object.entries(p.stats||{}).filter(([,v])=>v!=null).map(([k,v])=>'<div><small>'+esc(k)+'</small><b>'+fmt(v)+'</b></div>').join('')+'</div>';
 } else if(type==='retain'){
  title='Retain players';sub='Choose up to six last-season players, with at most five capped and two uncapped.';
  retained=new Set(room.retained);
  const available=players.filter(p=>p.team===room.myTeam);
  body='<div class="mini-list">'+available.map(p=>'<button data-retain="'+p.id+'" class="'+(retained.has(p.id)?'chosen':'')+'"><img src="'+esc(p.image)+'" alt=""><span><b>'+esc(p.name)+'</b><small>'+esc(p.role)+' · '+esc(p.status)+' · <span data-retain-price="'+p.id+'"></span></small></span><i class="retain-mark">'+(retained.has(p.id)?'✓':'+')+'</i></button>').join('')+'</div><button class="btn primary wide" data-action="save-retain">Confirm retentions</button><button class="btn secondary wide" data-action="skip-retain">No retention</button>';
 } else if(type==='end'){
  title='End the auction?';sub='The current leading bid will be settled and all teams will move to Playing XI selection.';
  body='<div class="inline-actions"><button class="btn secondary" data-close>Cancel</button><button class="btn primary" data-action="end">End auction</button></div>';
 }
 $('#modal-root').innerHTML='<div class="overlay"><section class="modal" role="dialog" aria-modal="true" aria-label="'+esc(title)+'"><div class="modal-head"><div><h2>'+esc(title)+'</h2><p>'+esc(sub)+'</p></div><button class="icon-btn" data-close aria-label="Close">'+icon('close')+'</button></div>'+body+'</section></div>';
 if(type==='invite') prepareInvite();
 if(type==='retain'){
  $('.modal .mini-list').insertAdjacentHTML('beforebegin','<div id="retention-total" class="form-note"></div>');updateRetentionTotal();
 }
 if(type==='live-menu')$('.modal-form').insertAdjacentHTML('beforeend',
  '<button class="btn secondary" data-action="voice-toggle">'+(voiceEnabled?'Disable voice announcements':'Enable voice announcements')+'</button>');
 if(type==='create')$('#create-form .form-note').insertAdjacentHTML('beforebegin',
  '<label class="toggle-row"><input type="checkbox" name="rtm" checked> Right to Match</label>'+
  '<label>RTM cards per franchise<select name="rtmCards"><option value="1">1 card</option><option value="2">2 cards</option></select></label>'+
  '<label class="toggle-row"><input type="checkbox" name="unsold" checked> Unsold second round</label>'+
  '<p class="form-note">Overseas limit: 6 for 15-player squads, 8 for 20/25. Playing XI: 4.</p>'+
  '<label id="mega-purse-field" hidden>25-player mega purse<select name="megaPurse"><option value="120">₹120 Cr</option><option value="150">₹150 Cr</option></select></label>');
 if(type==='create'){
  const form=$('#create-form'),sync=()=>{$('#mega-purse-field').hidden=!(form.elements.mode.value==='mega'&&form.elements.squadSize.value==='25')};
  form.addEventListener('change',sync);sync();
 }
 setTimeout(()=>$('.modal input:not([type=checkbox])')?.focus(),30);
}
function updateRetentionTotal(){
 const el=$('#retention-total');if(!el)return;
 const tiers=[18,14,11,18,14],prices={};let capped=0,uncapped=0,cost=0;
 for(const id of retained){
  const price=P(id)?.status==='Capped'?tiers[capped++]:4;
  if(P(id)?.status==='Uncapped')uncapped++;
  prices[id]=price||0;cost+=prices[id];
 }
 document.querySelectorAll('[data-retain-price]').forEach(node=>{
  const id=node.dataset.retainPrice,p=P(id);
  const price=prices[id]??(p.status==='Capped'?tiers[capped]:4);
  node.textContent=price==null?'Capped limit reached':'₹'+price+' Cr';
 });
 el.textContent=retained.size+'/6 selected · '+capped+'/5 capped · '+uncapped+'/2 uncapped · ₹'+formatPrice(cost)+' Cr total · ₹'+formatPrice(room.purse-cost)+' Cr left';
 const save=$('[data-action="save-retain"]');
 if(save)save.disabled=cost>room.purse||retained.size>6||capped>5||uncapped>2||[...retained].filter(id=>P(id)?.country!=='India').length>room.overseasLimit;
}
function inviteLink(origin){
 const url=new URL('/',origin);url.searchParams.set('join',room.code);return url.href;
}
async function prepareInvite(){
 const code=room.code, local=['localhost','127.0.0.1','[::1]','0.0.0.0'].includes(location.hostname);
 const select=$('#invite-origin'), input=$('#invite-link'), note=$('#invite-note');
 input.value=inviteLink(select.value);
 try {
  const net=await api('network',{code});
  if(modal!=='invite'||room?.code!==code||!select.isConnected)return;
  const origins=[...new Set([...(net.publicOrigin?[net.publicOrigin]:[]),...(!local?[location.origin]:[]),...(local?net.lanUrls:[])])];
  if(origins.length){
   select.innerHTML=origins.map(o=>'<option value="'+esc(o)+'">'+esc(o)+'</option>').join('');
   input.value=inviteLink(select.value);
  }
  note.textContent=local
   ?(net.publicOrigin?'Use the public address for internet play.':'For same Wi-Fi or LAN, choose a network address. For friends elsewhere, deploy the server to a public host first.')
   :'Friends can join using this server address and the room code.';
 } catch {note.textContent='Could not find network addresses. Use the address through which your friends can reach this server.'}
}
function connectRoom(data){
 if(stream)stream.close();
 session={code:data.room.code,token:data.token};sessionStorage.setItem('arena-session',JSON.stringify(session));
 boardSetId=null;boardTeam='all';boardStatus='all';
 setRoom(data.room);closeModal();go('auction');openStream();
}
function setRoom(next){
 const phase=room?.phase;const previous=room;room=next;
 if(modal==='sets-popup'&&(previous?.currentSet!==next.currentSet||JSON.stringify(previous?.sales)!==JSON.stringify(next.sales))){
  if(next.phase==='auction')refreshSetsPopup();else closeModal();
 }
 if(next.phase==='finished')sessionStorage.removeItem('arena-session');
 if(previous?.code===next.code&&phase==='auction') checkLotEffects(previous,next);
 if(previous?.code===next.code)roomAnnouncements(previous,next);
 if(next.rtm&&(next.rtm.stage==='buyer'?next.rtm.buyer:next.rtm.team)===next.myTeam){
  if(modal)closeModal();
  if(view!=='auction'){view='auction';location.hash='auction'}
 }
 if(next.phase==='selection'&&phase!=='selection')selectedXI=initialXI();
 if(phase&&phase!==next.phase&&(next.phase==='selection'||next.phase==='finished')){view=next.phase==='finished'?'standings':'auction';location.hash=view}
 if(view==='auction'||view==='standings'||view==='board')render();
}
function openStream(){
 if(!session)return;
 stream=new EventSource('/api/events?code='+encodeURIComponent(session.code)+'&token='+encodeURIComponent(session.token));
 stream.onmessage=e=>{online=true;const next=JSON.parse(e.data);syncClock(next.serverNow);setRoom(next)};
 stream.onerror=()=>{online=false;reconnectNotice(true);const el=$('.online');if(el)el.innerHTML='<i></i>Reconnecting'};
 stream.onopen=()=>{online=true;reconnectNotice(false);api('health').catch(()=>{});const el=$('.online');if(el)el.innerHTML='<i></i>Server online'};
}
async function roomAction(action,body={}){
 if(!session)return;
 const next=await api(action,{code:session.code,...body});setRoom(next);
}
document.addEventListener('click',async e=>{
 const b=e.target.closest('button,[data-close]');if(!b||b.disabled)return;
 try{
  if(b.hasAttribute('data-close')){closeModal();return}
  if(b.dataset.wish){toggleWish(b.dataset.wish);render();return}
  if(b.dataset.openBoard){boardTab=b.dataset.openBoard;boardSetId=null;go('board');return}
  if(b.dataset.boardTab){boardTab=b.dataset.boardTab;render();return}
  if(b.dataset.go){go(b.dataset.go);return}
  if(b.dataset.modal){showModal(b.dataset.modal);return}
  if(b.dataset.teamDetail){showModal('team',b.dataset.teamDetail);return}
  if(b.dataset.player){showModal('player',b.dataset.player);return}
  if(b.dataset.joinCode){showModal('join',b.dataset.joinCode);return}
  if(b.dataset.pickTeam){await roomAction('team',{team:b.dataset.pickTeam});return}
  if(b.dataset.xi){
   const id=b.dataset.xi;if(selectedXI.has(id))selectedXI.delete(id);
   else if(room.rules?.overseas&&P(id)?.country!=='India'&&[...selectedXI].filter(x=>P(x)?.country!=='India').length>=4)toast('Maximum four overseas players.');
   else if(selectedXI.size<requiredXI())selectedXI.add(id);else toast('Remove a player first.');
   render();return;
  }
  if(b.dataset.retain){
   const id=b.dataset.retain,status=P(id)?.status;
   if(retained.has(id))retained.delete(id);
   else {
    if(retained.size>=6||[...retained].filter(x=>P(x)?.status===status).length>=(status==='Capped'?5:2)){toast('Maximum six players, five capped and two uncapped.');return}
    retained.add(id);
   }
   b.classList.toggle('chosen',retained.has(id));b.querySelector('.retain-mark').textContent=retained.has(id)?'✓':'+';updateRetentionTotal();return;
  }
  const a=b.dataset.action;
  if(a==='sound-toggle'){toggleSound();render();if(modal==='live-menu')showModal('live-menu');return}
  if(a==='voice-toggle'){toggleVoice();showModal('live-menu');toast(voiceEnabled?'Voice enabled.':'Voice disabled.');return}
  if(a==='follow-set'){boardSetId=null;boardQuery='';render()}
  if(a==='menu'){mobileNav=!mobileNav;render()}
  if(a==='refresh'){await refreshRooms();toast('Room list refreshed.')}
  if(a==='more'){playerLimit+=48;$('#player-results').innerHTML=playerResults()}
  if(a==='copy-code'){
   try{await navigator.clipboard.writeText(room.code);toast('Room code copied.')}catch{toast('Room code · '+room.code)}
  }
  if(a==='copy-invite'){
   const input=$('#invite-link');
   try {await navigator.clipboard.writeText(input.value);toast('Invite link copied.')}
   catch {input.focus();input.select();if(document.execCommand('copy'))toast('Invite link copied.');else toast('Select and copy the invite link.')}
  }
  if(a==='start')await roomAction('start');
  if(a==='next')await roomAction('next');
  if(a==='skip-set'){closeModal();await roomAction('skip-set')}
  if(a==='pause'||a==='resume'){await roomAction(a);if(modal==='live-menu')showModal('live-menu')}
  if(a==='end'){await roomAction('end');closeModal()}
  if(a==='finish')await roomAction('finish');
  if(a==='submit-xi')await roomAction('xi',{ids:[...selectedXI]});
  if(a==='save-retain'){await roomAction('retain',{ids:[...retained]});closeModal()}
  if(a==='skip-retain'){await roomAction('retain',{ids:[]});closeModal();toast('No retention confirmed.')}
 }catch(err){toast(err.message)}
});
document.addEventListener('click',e=>{if(e.target.classList.contains('overlay'))closeModal()});
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeModal()});
document.addEventListener('change',async e=>{
 if(e.target.id==='board-set-select'){boardSetId=e.target.value;render()}
 if(e.target.id==='board-team-select'){boardTeam=e.target.value;render()}
 if(e.target.id==='board-status-select'){boardStatus=e.target.value;render()}
 if(e.target.id==='invite-origin'&&room)$('#invite-link').value=inviteLink(e.target.value);
 if(e.target.id==='mode-select')$('#purse-field').hidden=e.target.value!=='mini';
 if(e.target.id==='role-filter'){roleFilter=e.target.value;playerLimit=48;$('#player-results').innerHTML=playerResults()}
 if(e.target.id==='bots-toggle'){try{await roomAction('settings',{bots:e.target.checked})}catch(err){toast(err.message)}}
});
document.addEventListener('input',e=>{
 if(e.target.id==='player-search'){search=e.target.value;playerLimit=48;$('#player-results').innerHTML=playerResults()}
 if(e.target.name==='code')e.target.value=e.target.value.toUpperCase().replace(/[^A-Z0-9]/g,'');
});
document.addEventListener('submit',async e=>{
 const form=e.target;if(!['create-form','join-form','profile-form','bid-form'].includes(form.id))return;
 e.preventDefault();const data=Object.fromEntries(new FormData(form));
 const btn=form.querySelector('button');if(btn)btn.disabled=true;
 if(form.id==='bid-form'){if(bidPending)return;bidPending=true;bidFeedback='';render()}
 try{
  if(form.id==='create-form'||form.id==='join-form'){
   for(const key of ['bots','rtm','unsold','overseas'])data[key]=!!data[key];
   guest=data.playerName.trim()||guest;localStorage.setItem('arena-name',guest);
   const result=await api(form.id==='create-form'?'create':'join',data);connectRoom(result);toast('Connected to room '+result.room.code);
  } else if(form.id==='profile-form'){guest=data.name.trim()||'Guest manager';localStorage.setItem('arena-name',guest);closeModal();render();toast('Profile saved.')}
  else await roomAction('bid',{amount:Number(data.amount)});
 }catch(err){
  if(form.id==='bid-form')bidFeedback='Bid failed: '+err.message;
  toast(err.message);
 }finally{if(form.id==='bid-form'){bidPending=false;render()}else if(btn)btn.disabled=false}
});
async function init(){
 try{
  const catalog=await api('catalog');players=catalog.players;teams=catalog.teams;catalogSets=catalog.sets||[];
  const heroOrder=['virat-kohli','rohit-sharma','ms-dhoni','jasprit-bumrah'];
  players.sort((a,b)=>(heroOrder.includes(a.id)?heroOrder.indexOf(a.id):10)-(heroOrder.includes(b.id)?heroOrder.indexOf(b.id):10)||a.name.localeCompare(b.name));
  if(session){try{room=await api('state',{code:session.code});
   if(room.phase==='finished'){clearFinishedRoom()}
   else {if(room.phase==='selection')selectedXI=initialXI();openStream()}
  }catch(err){
   if(err.message==='Room not found.'||err.message.startsWith('Session expired.')){session=null;sessionStorage.removeItem('arena-session')}
  }}
  render();refreshRooms();
  const invite=new URLSearchParams(location.search).get('join');
  if(invite&&/^[A-F0-9]{6}$/i.test(invite)){
   const url=new URL(location.href);url.searchParams.delete('join');history.replaceState(null,'',url);
   showModal('join',invite.toUpperCase());
  }
 }catch(err){$('#app').innerHTML='<div class="startup">Unable to connect to the auction server. Please refresh.</div>'}
}
init();
