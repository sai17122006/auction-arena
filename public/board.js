let catalogSets=[], boardTab='sets', boardSetId=null, boardTeam='all', boardStatus='all';
let boardQuery='';
function boardSets(){return room?.sets||catalogSets}
function saleMap(){return new Map((room?.sales||[]).map(s=>[s.player,s]))}
function setForPlayer(id){return boardSets().find(s=>s.players.includes(id))}
function playerStatus(id,sales){
 const sale=sales.get(id);
 if(sale)return sale.status;
 if(room?.current===id&&room.phase==='auction')return 'live';
 if(room&&['selection','finished'].includes(room.phase))return 'unreached';
 return 'upcoming';
}
function statusLabel(status){
 return {sold:'Sold',retained:'Retained',unsold:'Unsold',live:'On the block',upcoming:'Upcoming',unreached:'Not reached'}[status]||status;
}
function statusTag(status){return '<span class="board-status '+status+'">'+statusLabel(status)+'</span>'}
function boardRow(id,sales,showSet=false){
 const p=P(id);if(!p)return '';
 const sale=sales.get(id),status=playerStatus(id,sales),set=setForPlayer(id);
 const price=sale?.amount!=null?'₹'+formatPrice(sale.amount)+' Cr':sale&&sale.amount==null?'Price unavailable':status==='live'&&room?.bid?'₹'+formatPrice(room.bid.amount)+' Cr':'Base ₹'+formatPrice(p.base)+' Cr';
 const team=sale?.team||(status==='live'?room?.bid?.team:null);
 return '<div class="board-row"><button class="board-player" data-player="'+esc(id)+'"><img src="'+esc(p.image)+'" alt=""><span><b>'+esc(p.name)+'</b><small>'+esc(p.role)+' · '+esc(p.country)+(showSet&&set?' · '+esc(set.id):'')+'</small></span></button>'+
 '<div class="board-owner">'+(team?crest(T(team),27)+'<b>'+esc(team)+'</b>':'<span>—</span>')+'</div><div class="board-price"><b>'+price+'</b></div>'+statusTag(status)+'</div>';
}
function boardSetsView(){
 const sets=boardSets();if(!sets.length)return '<p class="muted">Loading player sets…</p>';
 const active=sets.find(s=>s.id===boardSetId)||sets.find(s=>s.id===room?.currentSet)||sets[0];
 const sales=saleMap(),count=active.players.filter(id=>sales.has(id)).length;
 const liveIndex=sets.findIndex(s=>s.id===room?.currentSet),next=liveIndex>=0?sets[liveIndex+1]:null;
 if(boardQuery){
  const matches=players.filter(p=>(p.name+' '+p.role+' '+p.country).toLowerCase().includes(boardQuery.toLowerCase()));
  return '<div class="board-toolbar"><label>Search players<input id="board-search" value="'+esc(boardQuery)+'" placeholder="Name, role or country"></label></div>'+
  '<div class="panel board-panel">'+matches.map(p=>boardRow(p.id,sales,true)).join('')+(!matches.length?'<p class="squad-empty">No matches.</p>':'')+'</div>';
 }
 return '<div class="panel board-panel"><div class="board-toolbar"><label>Player set<select id="board-set-select">'+sets.map(s=>'<option value="'+esc(s.id)+'" '+(s.id===active.id?'selected':'')+'>'+esc(s.id+' · '+s.name)+'</option>').join('')+'</select></label>'+
 '<label>Search players<input id="board-search" placeholder="Name, role or country"></label>'+
 '<button class="btn secondary" data-action="follow-set">'+icon('bolt',16)+'Follow live set</button>'+
 (next?'<button class="btn secondary" data-next-set="'+esc(next.id)+'">Next set · '+esc(next.name)+'</button>':'')+'</div>'+
 '<div class="board-set-head"><div><span class="eyebrow">'+esc(active.id)+'</span><h3>'+esc(active.name)+'</h3></div><span class="tag">'+(room&&room.phase!=='lobby'?count+' / '+active.players.length+' completed':active.players.length+' players')+'</span></div>'+
 (room?.currentSet===active.id?'<div class="board-live-note"><i class="pulse"></i> Live set · '+esc(P(room.current)?.name||'')+' is on the block</div>':'')+
 '<div class="board-columns"><span>Player</span><span>Team</span><span>Price</span><span>Status</span></div>'+
 '<p class="board-order-note">Players are called in random order within each set. Upcoming players are marked Upcoming.</p>'+
 [...active.players].sort((a,b)=>(P(a)?.name||'').localeCompare(P(b)?.name||'')).map(id=>boardRow(id,sales)).join('')+'</div>';
}
document.addEventListener('input',e=>{
 if(e.target.id==='board-search'){
  boardQuery=e.target.value;const pos=e.target.selectionStart;render();
  const input=$('#board-search');if(input){input.focus();input.setSelectionRange(pos,pos)}
 }
});
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-next-set]');if(b){boardSetId=b.dataset.nextSet;boardQuery='';render()}
});
function boardSquadsView(){
 if(!room)return '<div class="empty-strip">Create or join a room to see franchise squads.</div>';
 const sales=saleMap();
 const members=room.members.filter(m=>boardTeam==='all'||m.team===boardTeam);
 return '<div class="board-toolbar"><label>Franchise<select id="board-team-select"><option value="all">All franchises</option>'+room.members.map(m=>'<option value="'+esc(m.team)+'" '+(boardTeam===m.team?'selected':'')+'>'+esc(T(m.team).name)+'</option>').join('')+'</select></label></div>'+
 members.map(m=>{
  const ids=room.squads[m.team]||[],spent=Math.round((room.purse-room.balances[m.team])*100)/100;
  return '<details class="panel squad-panel" '+(boardTeam===m.team||m.team===room.myTeam?'open':'')+'><summary>'+crest(T(m.team),38)+'<span><b>'+esc(T(m.team).name)+(m.team===room.myTeam?' · You':'')+'</b><small>'+esc(m.name)+' · '+ids.length+' / '+room.squadSize+' players</small></span><span class="squad-totals"><b>₹'+formatPrice(spent)+' Cr spent</b><small>₹'+formatPrice(room.balances[m.team])+' Cr left</small></span></summary>'+
 (ids.length?ids.map(id=>{
  // In a mini lobby, retained players are charged at their base price.
  const map=new Map(sales);if(!map.has(id)&&room.phase==='lobby')map.set(id,{player:id,team:m.team,amount:P(id)?.base,status:'retained'});
  return boardRow(id,map,true);
 }).join(''):'<p class="muted squad-empty">No players purchased yet.</p>')+'</details>';
 }).join('');
}
function boardResultsView(){
 if(!room)return '<div class="empty-strip">Create or join a room to see auction results.</div>';
 const sales=saleMap();
 const list=(room.sales||[]).slice().reverse().filter(s=>boardStatus==='all'||s.status===boardStatus);
 return '<div class="board-toolbar"><label>Result filter<select id="board-status-select">'+[['all','All results'],['sold','Sold'],['retained','Retained'],['unsold','Unsold']].map(([v,n])=>'<option value="'+v+'" '+(boardStatus===v?'selected':'')+'>'+n+'</option>').join('')+'</select></label><span class="muted">'+list.length+' results</span></div>'+
 '<div class="panel board-panel">'+(list.length?'<div class="board-columns"><span>Player</span><span>Team</span><span>Price</span><span>Status</span></div>'+list.map(s=>boardRow(s.player,sales,true)).join(''):'<p class="muted squad-empty">No matching results yet. Completed lots appear here live.</p>')+'</div>';
}
function boardPage(){
 return sectionHead('Auction board','Browse player sets, franchise squads and live purchase results.')+
 '<div class="board-tabs">'+[['sets','Player sets'],['squads','Team squads'],['results','Sale results']].map(([id,label])=>'<button data-board-tab="'+id+'" class="'+(boardTab===id?'active':'')+'">'+label+'</button>').join('')+'</div>'+
 (boardTab==='sets'?boardSetsView():boardTab==='squads'?boardSquadsView():boardResultsView());
}
