function playerCard(p){
 return '<div class="wish-card"><button class="player-card" data-player="'+p.id+'"><div class="player-image"><span class="player-team">'+esc(p.team)+'</span><img loading="lazy" src="'+esc(p.image)+'" alt="'+esc(p.name)+'"></div><div class="player-info"><span class="tag">'+esc(p.role)+'</span><strong>'+esc(p.name)+'</strong><small>'+esc(p.country)+' · ₹'+fmt(p.base)+' Cr</small></div></button>'+wishButton(p.id)+'</div>';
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
 '<div class="panel version-notice"><b>Auction Arena v2.8</b><span>RTM '+(room.rules?.rtm?(room.rules.rtmCards||1)+' card(s) per team':'off')+' · Quick reactions enabled</span></div>'+
 '<div class="panel lobby-panel"><div class="panel-heading"><div><h3>Room settings</h3><p>Invite friends with a link or share the room code.</p></div><span class="tag green">'+esc(room.visibility.toUpperCase())+'</span></div>'+
 '<div class="setting-grid"><div><small>Auction type</small><b>'+room.mode.toUpperCase()+'</b></div><div><small>Starting purse</small><b>₹'+fmt(room.purse)+' Cr</b></div><div><small>Squad size</small><b>'+room.squadSize+'</b></div><div><small>Bots</small><b>'+(room.bots?'Enabled':'Disabled')+'</b></div></div>'+
 (room.host?'<label class="toggle-row"><input type="checkbox" id="bots-toggle" '+(room.bots?'checked':'')+'> Fill empty franchises with bots</label>':'')+'</div>'+
 '<section class="content-section">'+sectionHead('Choose your franchise','Select any available team. Each manager gets one franchise.')+'<div class="team-grid">'+teams.map(t=>'<button class="team-card '+(t.id===room.myTeam?'chosen':'')+'" style="--team:'+t.color+'" data-pick-team="'+t.id+'" '+(taken.includes(t.id)&&t.id!==room.myTeam?'disabled':'')+'><div class="team-card-top">'+crest(t,48)+'<span class="team-code">'+t.id+'</span></div><strong>'+t.name+'</strong><small>'+(t.id===room.myTeam?'Your franchise':taken.includes(t.id)?'Taken':'Available')+'</small></button>').join('')+'</div></section>'+
 (room.mode==='mini'?'<div class="panel panel-heading"><div><h3>Retained players</h3><p>'+room.retained.length+' / 4 selected · charged at base price</p></div><button class="btn secondary" data-modal="retain">Manage retention</button></div>':'')+
 '<section class="content-section">'+sectionHead('Room members',room.members.length+' manager(s) joined')+'<div class="panel member-list">'+room.members.map(m=>'<div class="member-row">'+crest(T(m.team),35)+'<b>'+esc(m.name)+'</b><span>'+esc(m.team)+'</span>'+(m.host?'<span class="tag">Host</span>':'')+'</div>').join('')+'</div></section>'+
 lobbyChatPanel()+
 (room.host?'<div class="inline-actions"><button class="btn primary" data-action="start">'+icon('hammer',18)+'Start auction</button><span class="muted">Invite another manager or enable bots.</span></div>':'<p class="muted">Waiting for the host to start the auction.</p>');
}
function auctionPage(){
 const p=P(room.current); if(!p)return '';
 const set=boardSets().find(s=>s.id===room.currentSet);
 const min=room.bid?nextBid(room.bid.amount):p.base;
 const leading=room.bid?.team===room.myTeam;
 return roomHeader('Live auction','Lot '+(room.index+1)+' of '+room.total+' · '+room.mode.toUpperCase())+
 '<div class="board-live-note"><i class="pulse"></i> '+esc(set?set.id+' · '+set.name:'Live set')+' <button class="text-btn" data-open-board="sets">View set</button><button class="text-btn" data-open-board="squads">Team squads</button><button class="text-btn" data-open-board="results">Sale results</button></div>'+
 '<div class="auction-layout"><div><div class="auction-stage"><div class="stage-top"><span class="tag orange"><i class="pulse"></i> '+(room.paused?'PAUSED':'LIVE LOT')+'</span><span class="timer">'+icon('clock',23)+' <b id="timer">'+(room.paused?'Paused':'--')+'</b></span></div><div class="timer-track" role="progressbar" aria-label="Auction time remaining" aria-valuemin="0" aria-valuemax="18"><div id="timer-fill"></div></div><div class="stage-player"><img src="'+esc(p.image)+'" alt="'+esc(p.name)+'"><div><span class="eyebrow">ON THE BLOCK</span><h1>'+esc(p.name)+'</h1><p>'+esc(p.role)+' · '+esc(p.country)+'</p><span class="tag">Base ₹'+fmt(p.base)+' Cr</span></div></div></div>'+
 '<div class="panel bid-panel"><div class="bid-value"><small>Current bid</small><strong>₹'+fmt(room.bid?.amount||p.base)+' Cr</strong><span>'+(room.bid?'Leading · '+esc(room.bid.team):'Opening bid')+'</span></div>'+
 '<form id="bid-form" class="bid-form"><label>Bid amount (Cr)<input name="amount" type="number" step="0.01" min="'+min+'" value="'+min+'" required></label><button class="btn primary" '+(leading||room.paused?'disabled':'')+'>'+icon('hammer',18)+(room.paused?'Paused':leading?'You lead':'Place bid')+'</button></form></div>'+
 (room.host?'<section class="panel host-controls"><h3>Host settings</h3><div class="inline-actions"><button class="btn secondary" data-action="'+(room.paused?'resume':'pause')+'">'+(room.paused?'Resume auction':'Pause auction')+'</button><button class="btn secondary" data-action="next" '+(room.paused?'disabled':'')+'>Close lot</button><button class="text-btn" data-modal="end">End auction</button></div><label class="toggle-row"><input type="checkbox" id="live-bots-toggle" '+(room.bots?'checked':'')+'> Bot bidding</label></section>':'')+
 '<section class="content-section">'+sectionHead('Activity log','Bids, sales and host actions')+'<div class="panel activity">'+room.log.slice().reverse().map(l=>'<div><span>'+esc(l.text)+'</span><small>'+new Date(l.time).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})+'</small></div>').join('')+'</div></section></div>'+
 '<aside class="panel purse-panel"><h3>Team purses</h3><p>Your team · '+esc(room.myTeam)+'</p>'+room.members.map(m=>'<div class="purse-row">'+crest(T(m.team),33)+'<div><b>'+esc(m.team)+(m.team===room.myTeam?' · You':'')+'</b><small>'+(room.squads[m.team]?.length||0)+' / '+room.squadSize+' players</small></div><strong>₹'+fmt(room.balances[m.team])+' Cr</strong></div>').join('')+'</aside></div>';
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
 return roomHeader('Build your Playing XI','Select up to 11 players from your auction squad.')+
 '<div class="panel panel-heading"><div><h3>'+esc(T(room.myTeam).name)+'</h3><p>'+selectedXI.size+' / '+requiredXI()+' selected'+(room.rules?.overseas?' · Max 4 overseas':'')+'</p></div><span class="tag">'+(submitted?'Submitted':'Selection open')+'</span></div>'+
 '<div class="player-grid">'+ids.map(id=>P(id)).filter(Boolean).map(p=>'<button class="player-card xi-card '+(selectedXI.has(p.id)?'chosen':'')+'" data-xi="'+p.id+'" '+(submitted?'disabled':'')+'><div class="player-image"><img src="'+esc(p.image)+'" alt=""><span class="select-mark">'+(selectedXI.has(p.id)?icon('check',16):'+')+'</span></div><div class="player-info"><strong>'+esc(p.name)+'</strong><small>'+esc(p.role)+'</small></div></button>').join('')+'</div>'+
 '<div class="inline-actions"><button class="btn primary" data-action="submit-xi" '+(submitted?'disabled':'')+'>Submit Playing XI</button>'+(room.host?'<button class="btn secondary" data-action="finish">Publish standings</button>':'')+'</div><p class="muted">Unsubmitted teams receive an automatic XI when the host publishes standings.</p>';
}
function standingsPage(){
 const rows=room?.standings||[];
 if(!rows.length)return sectionHead('Standings','Final rankings appear after the auction and Playing XI selection.')+'<div class="empty-strip">'+icon('trophy',24)+'<div><b>No standings yet</b><small>Complete an auction to see the winner and team rankings.</small></div><button class="text-btn" data-go="auction">Open auction '+icon('arrow',16)+'</button></div>';
 const winners=rows.filter(r=>r.score===rows[0].score);
 return sectionHead('Final standings','Ranked by player quality and role balance.')+
 '<div class="winner panel"><div class="winner-icon">'+icon('trophy',32)+'</div><div><span class="eyebrow">'+(winners.length>1?'JOINT WINNERS':'AUCTION WINNER')+'</span><h2>'+winners.map(r=>esc(T(r.team).name)).join(' · ')+'</h2><p>'+fmt(rows[0].score)+' points</p></div></div>'+
 '<div class="panel standings">'+rows.map((r,i)=>'<div class="rank-row"><b>#'+(rows.findIndex(x=>x.score===r.score)+1)+'</b>'+crest(T(r.team),36)+'<div><strong>'+esc(T(r.team).name)+'</strong><small>'+esc(r.name)+'</small></div><strong>'+fmt(r.score)+' pts</strong></div>').join('')+'</div>'+
 finalReport()+
 '<section class="content-section">'+sectionHead('Playing XIs','Final team selections')+rows.map(r=>'<details class="panel xi-details"><summary>'+esc(T(r.team).name)+'</summary><p>'+((room.selections[r.team]||[]).map(id=>esc(P(id)?.name||id)).join(' · ')||'No players selected')+'</p></details>').join('')+'</section>';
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
 el.textContent=room.paused?'Paused':seconds+'s';
 if(fill){fill.style.width=Math.min(100,ms/100)+'%';fill.classList.toggle('urgent',seconds<=5&&!room.paused);fill.parentElement.setAttribute('aria-valuenow',Math.min(10,seconds))}
 const topFill=$('#live-time-fill');if(topFill)topFill.style.width=Math.min(100,ms/100)+'%';
 updateCountdownSound(seconds);
}
setInterval(updateTimer,250);
function closeModal(){modal=null;$('#modal-root').innerHTML=''}
function showModal(type,extra){
 modal=type;
 let title='',sub='',body='';
 if(type==='create'){
  title='Create auction room';sub='Set up your auction and invite your friends.';
  body='<form id="create-form" class="modal-form"><label>Room name<input name="name" maxlength="40" placeholder="Friday night auction" required></label><label>Manager name<input name="playerName" maxlength="24" value="'+esc(guest)+'" required></label>'+
  '<div class="form-row"><label>Auction type<select name="mode" id="mode-select"><option value="mega">Mega auction</option><option value="mini">Mini auction</option></select></label><label>Squad size<select name="squadSize"><option>15</option><option selected>20</option><option>25</option></select></label></div>'+
  '<label id="purse-field" hidden>Mini auction purse (Cr)<input name="purse" type="number" min="20" max="120" step="1" value="60"></label>'+
  '<label>Lobby visibility<select name="visibility"><option value="private">Private · code only</option><option value="public">Public · listed in browser</option></select></label>'+
  '<label>Franchise<select name="team">'+teams.map(t=>'<option value="'+t.id+'" '+(t.id==='RCB'?'selected':'')+'>'+t.name+' ('+t.id+')</option>').join('')+'</select></label>'+
  '<label class="toggle-row"><input type="checkbox" name="bots"> Fill empty franchises with bots</label><p class="form-note">Mega auctions start with ₹120 Cr per franchise. Mini auctions allow up to four retained players.</p><button class="btn primary wide">Create room '+icon('arrow',17)+'</button></form>';
 } else if(type==='live-menu'){
  title='Auction menu';sub='Room controls and navigation';
  body='<div class="modal-form">'+
  '<button class="btn secondary" data-open-board="sets" data-close-menu>Player sets</button>'+
  '<button class="btn secondary" data-open-board="squads" data-close-menu>Team squads</button>'+
  '<button class="btn secondary" data-open-board="results" data-close-menu>Sale results</button>'+
  '<button class="btn secondary" data-modal="invite">Room code · '+esc(room.code)+'</button>'+
  '<button class="btn secondary" data-action="sound-toggle">'+(soundEnabled?'Mute sound effects':'Enable sound effects')+'</button>'+
  (room.host?'<hr><h3>Host settings</h3><button class="btn secondary" data-action="'+(room.paused?'resume':'pause')+'">'+(room.paused?'Resume auction':'Pause auction')+'</button><label class="toggle-row"><input type="checkbox" id="live-bots-toggle" '+(room.bots?'checked':'')+'> Bot bidding</label><button class="btn secondary" data-action="next" '+(room.paused?'disabled':'')+'>Close lot</button><button class="btn secondary" data-modal="end">End auction</button>':'')+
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
  body='<div class="guide-steps">'+[['Create or join','Host a public or private room, or enter a friend’s room code.'],['Choose a franchise','Each manager controls one IPL team. The host can fill open teams with bots.'],['Bid for players','Use your virtual purse to bid on each lot. Bids reset the 10-second clock.'],['Right to Match','If another team wins your former player, use an RTM card to match its price within 10 seconds.'],['Overseas limits','When enabled, squads may contain 8 overseas players and the Playing XI may contain 4.'],['Build your Playing XI','After the auction, select 11 players. Rankings combine player quality and role balance.']].map(([a,b],i)=>'<div><b>0'+(i+1)+'</b><span><strong>'+a+'</strong><small>'+b+'</small></span></div>').join('')+'</div><button class="btn primary wide" data-close>Got it</button>';
 } else if(type==='team'){
  const t=T(extra);title=t.name;sub=t.city+' · '+t.id;
  const list=players.filter(p=>p.team===t.id);
  body='<div class="team-modal-head">'+crest(t,60)+'<span>'+list.length+' players in the reference pool</span></div><div class="mini-list">'+list.map(p=>'<button data-player="'+p.id+'"><img src="'+esc(p.image)+'" alt=""><span><b>'+esc(p.name)+'</b><small>'+esc(p.role)+'</small></span>'+icon('chevron',16)+'</button>').join('')+'</div>';
 } else if(type==='player'){
  const p=P(extra);if(!p)return;title=p.name;sub=p.role+' · '+p.country;
  body='<div class="profile-player"><img src="'+esc(p.image)+'" alt="'+esc(p.name)+'"><div><span class="tag">'+esc(p.team)+'</span><h3>₹'+fmt(p.base)+' Cr</h3><small>Base price</small></div></div><div class="setting-grid">'+Object.entries(p.stats||{}).map(([k,v])=>'<div><small>'+esc(k)+'</small><b>'+fmt(v)+'</b></div>').join('')+'</div>';
 } else if(type==='retain'){
  title='Retain players';sub='Select up to four players from your franchise. Their base prices are deducted from your purse.';
  retained=new Set(room.retained);
  body='<div class="mini-list">'+players.filter(p=>p.team===room.myTeam).map(p=>'<button data-retain="'+p.id+'" class="'+(retained.has(p.id)?'chosen':'')+'"><img src="'+esc(p.image)+'" alt=""><span><b>'+esc(p.name)+'</b><small>'+esc(p.role)+' · ₹'+fmt(p.base)+' Cr</small></span><i class="retain-mark">'+(retained.has(p.id)?'✓':'+')+'</i></button>').join('')+'</div><button class="btn primary wide" data-action="save-retain">Save retentions</button>';
 } else if(type==='end'){
  title='End the auction?';sub='The current leading bid will be settled and all teams will move to Playing XI selection.';
  body='<div class="inline-actions"><button class="btn secondary" data-close>Cancel</button><button class="btn primary" data-action="end">End auction</button></div>';
 }
 $('#modal-root').innerHTML='<div class="overlay"><section class="modal" role="dialog" aria-modal="true" aria-label="'+esc(title)+'"><div class="modal-head"><div><h2>'+esc(title)+'</h2><p>'+esc(sub)+'</p></div><button class="icon-btn" data-close aria-label="Close">'+icon('close')+'</button></div>'+body+'</section></div>';
 if(type==='invite') prepareInvite();
 if(type==='live-menu')$('.modal-form').insertAdjacentHTML('beforeend',
  '<button class="btn secondary" data-action="voice-toggle">'+(voiceEnabled?'Disable voice announcements':'Enable voice announcements')+'</button>');
 if(type==='create')$('#create-form .form-note').insertAdjacentHTML('beforebegin',
  '<label class="toggle-row"><input type="checkbox" name="rtm" checked> Right to Match</label>'+
  '<label>RTM cards per franchise<select name="rtmCards"><option value="1">1 card</option><option value="2">2 cards</option></select></label>'+
  '<label class="toggle-row"><input type="checkbox" name="unsold" checked> Unsold second round</label>'+
  '<label class="toggle-row"><input type="checkbox" name="overseas" checked> Overseas limits · 8 squad / 4 XI</label>');
 setTimeout(()=>$('.modal input:not([type=checkbox])')?.focus(),30);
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
 if(next.phase==='finished')sessionStorage.removeItem('arena-session');
 if(previous?.code===next.code&&phase==='auction') checkLotEffects(previous,next);
 if(previous?.code===next.code)roomAnnouncements(previous,next);
 if(next.rtm?.team===next.myTeam&&view!=='auction'){view='auction';location.hash='auction'}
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
   const id=b.dataset.retain;if(retained.has(id))retained.delete(id);else if(retained.size<4)retained.add(id);else {toast('Select up to four players.');return}
   b.classList.toggle('chosen',retained.has(id));b.querySelector('.retain-mark').textContent=retained.has(id)?'✓':'+';return;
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
  if(a==='pause'||a==='resume'){await roomAction(a);if(modal==='live-menu')showModal('live-menu')}
  if(a==='end'){await roomAction('end');closeModal()}
  if(a==='finish')await roomAction('finish');
  if(a==='submit-xi')await roomAction('xi',{ids:[...selectedXI]});
  if(a==='save-retain'){await roomAction('retain',{ids:[...retained]});closeModal()}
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
 if(e.target.id==='live-bots-toggle'){try{await roomAction('settings',{bots:e.target.checked})}catch(err){toast(err.message)}}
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
