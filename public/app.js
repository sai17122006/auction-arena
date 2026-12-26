const $=s=>document.querySelector(s);
const paths={
 grid:'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
 hammer:'<path d="m14 4 6 6-3 3-6-6zM8 10l6 6-3 3-6-6zM10 14 3 21m12-4 5 5M5 5l4-4 4 4-4 4"/>',
 rooms:'<path d="M3 7a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
 user:'<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>',
 users:'<path d="M16 21v-2a6 6 0 0 0-12 0v2m15 0v-2a6 6 0 0 0-3-5.2"/><circle cx="10" cy="7" r="4"/><path d="M17 3a4 4 0 0 1 0 8"/>',
 shield:'<path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11z"/>',
 trophy:'<path d="M8 3h8v7a4 4 0 0 1-8 0zM8 5H4v3a4 4 0 0 0 4 4m8-7h4v3a4 4 0 0 1-4 4m-4 2v5m-5 2h10m-8-2h6"/>',
 wallet:'<rect x="3" y="5" width="18" height="15" rx="3"/><path d="M3 8V6a3 3 0 0 1 3-3h12m3 9h-5a2 2 0 0 0 0 4h5"/>',
 plus:'<path d="M12 5v14M5 12h14"/>',
 arrow:'<path d="M4 12h15m-6-6 6 6-6 6"/>',
 chevron:'<path d="m9 18 6-6-6-6"/>',
 code:'<path d="M8 7h8m-9 5h10m-9 5h8M10 3 7 21m10-18-3 18"/>',
 book:'<path d="M12 6c-3-3-7-3-10-2v14c4-1 7 0 10 3 3-3 6-4 10-3V4c-3-1-7-1-10 2zm0 0v15"/>',
 bolt:'<path d="m13 2-9 12h7l-1 8 10-13h-7z"/>',
 clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
 search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
 close:'<path d="m6 6 12 12M18 6 6 18"/>',
 check:'<path d="m5 12 4 4L19 6"/>',
 globe:'<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>',
 sliders:'<path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="2" fill="currentColor"/><circle cx="15" cy="17" r="2" fill="currentColor"/>',
 menu:'<path d="M3 6h18M3 12h18M3 18h18"/>',
 copy:'<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/>'
};
function icon(n,size=20){return '<svg class="icon" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(paths[n]||'')+'</svg>'}
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=n=>Number(n||0).toLocaleString('en-IN',{maximumFractionDigits:2});
const nextBid=n=>Math.round((n+(n<=10?0.20:n<=20?0.25:0.50))*100)/100;
const nav=[['lobby','grid','Lobby overview'],['auction','hammer','Auction room'],['board','sliders','Auction board'],['rooms','rooms','Browse rooms'],['players','user','Player database'],['teams','shield','Franchises'],['standings','trophy','Standings']];
let players=[],teams=[],room=null,stream=null,view=location.hash.slice(1)||'lobby',modal=null,publicRooms=[],online=true,search='',roleFilter='All',selectedXI=new Set(),retained=new Set(),lastRoomPhase='',mobileNav=false;
let session;
try {
 session=JSON.parse(sessionStorage.getItem('arena-session')||'null');
 localStorage.removeItem('arena-session');localStorage.removeItem('arena-saved-rooms');
}catch{}
function clearFinishedRoom(){
 if(room?.phase!=='finished')return;
 if(stream)stream.close();
 stream=null;room=null;session=null;sessionStorage.removeItem('arena-session');
 boardSetId=null;boardTeam='all';boardStatus='all';
}
let guest=localStorage.getItem('arena-name')||'Guest manager';
let serverOffset=0,clockSampleRTT=Infinity;
function serverTime(){return Date.now()+serverOffset}
function syncClock(serverNow,sent,received){
 if(!Number.isFinite(serverNow))return;
 if(Number.isFinite(sent)){
  const rtt=received-sent;
  if(rtt<=clockSampleRTT*1.5){serverOffset=serverNow-(sent+received)/2;clockSampleRTT=rtt}
 }else if(clockSampleRTT===Infinity)serverOffset=serverNow-Date.now();
}
let wishlist;try{wishlist=new Set(JSON.parse(localStorage.getItem('arena-wishlist')||'[]'))}catch{wishlist=new Set()}
function wishButton(id){return '<button type="button" class="wish-btn '+(wishlist.has(id)?'wished':'')+'" data-wish="'+esc(id)+'" aria-label="'+(wishlist.has(id)?'Remove from':'Add to')+' private wishlist" aria-pressed="'+wishlist.has(id)+'">★</button>'}
function toggleWish(id){
 if(wishlist.has(id))wishlist.delete(id);else wishlist.add(id);
 localStorage.setItem('arena-wishlist',JSON.stringify([...wishlist]));toast(wishlist.has(id)?'Added to your private wishlist.':'Removed from wishlist.');
}
const P=id=>players.find(p=>p.id===id);
const T=id=>teams.find(t=>t.id===id)||{id:id||'—',name:id||'Unknown',color:'#ec7941',city:''};
function crest(t,sz=54){
 const c=t.color;
 const marks={
 lion:'<path d="m15 20 5-6 9-3 9 4 5 8-5 9-12 3-7-5 6-2-4-5 7 1 4-5-8 1-5 4z"/><path d="m24 17 7-1 4 3-4 3-6-1z"/>',
 wave:'<path d="M13 25c7-13 15-13 24-7-8-2-13 1-17 6 8-5 15-4 23 1-10-3-17 1-23 7z"/>',
 crown:'<path d="m14 18 8 7 6-12 6 12 9-7-5 15H19z"/><path d="M19 36h19"/>',
 helm:'<path d="m18 19 11-7 12 7-3 13-10 5-11-6z"/><path d="m18 23 11 3 12-5-8 8-8 2z"/>',
 sun:'<circle cx="28" cy="25" r="8"/><path d="M28 11v4m0 20v4m-14-14h4m20 0h4m-24-10 3 4m14 14 3 4m0-22-4 4M18 35l4-4"/>',
 tower:'<path d="M18 34h21l-4-13-7-8-7 8z"/><path d="M23 23h10m-8 11v-7h6v7"/>',
 wing:'<path d="m12 18 16 7 16-7-8 10-8 7-8-7z"/><path d="m15 23 13 6 13-6"/>',
 shield:'<path d="m28 12 13 5v10c0 6-7 10-13 13-6-3-13-7-13-13V17z"/><path d="m22 24 5 5 8-10"/>'
 };
 return '<svg class="crest" width="'+sz+'" height="'+sz+'" viewBox="0 0 56 60" aria-hidden="true"><path d="M28 2 51 9v24c0 11-12 19-23 25C17 52 5 44 5 33V9z" fill="'+c+'" fill-opacity=".12" stroke="'+c+'" stroke-width="1.6"/><path d="M28 6 47 12v20c0 9-10 16-19 21C19 48 9 41 9 32V12z" fill="none" stroke="'+c+'" stroke-opacity=".5"/><g fill="'+c+'" stroke="'+c+'" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">'+(marks[t.mark]||marks.shield)+'</g><path d="M21 43h14" stroke="'+c+'" stroke-width="2"/></svg>';
}
async function api(route,body={}){
 const sent=Date.now();
 const res=await fetch('/api/'+route,{method:'POST',headers:{'Content-Type':'application/json',...(session?.token?{Authorization:'Bearer '+session.token}:{})},body:JSON.stringify(body)});
 const data=await res.json();if(!res.ok)throw Error(data.error||'Request failed');
 syncClock(data.serverNow||data.room?.serverNow,sent,Date.now());return data;
}
let toastTimer;
function toast(msg){$('#toast').textContent=msg;$('#toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').classList.remove('show'),3000)}
function go(v){if(!['auction','standings','board'].includes(v))clearFinishedRoom();view=v;mobileNav=false;location.hash=v;closeModal();if(v==='rooms')refreshRooms();render()}
window.addEventListener('hashchange',()=>{view=location.hash.slice(1)||'lobby';if(!['auction','standings','board'].includes(view))clearFinishedRoom();if(view==='rooms')refreshRooms();render()});
async function refreshRooms(){try{publicRooms=await api('rooms');if(view==='rooms'||view==='lobby')render()}catch{online=false}}
function sidebar(){
 const item=([id,ic,label])=>'<button class="nav-item '+(view===id?'active':'')+'" data-go="'+id+'">'+icon(ic)+'<span>'+label+'</span>'+(id==='auction'&&room?'<i class="nav-dot"></i>':'')+'</button>';
 return '<aside class="sidebar '+(mobileNav?'open':'')+'"><div class="brand"><div class="brand-icon">'+icon('hammer',27)+'</div><div><strong>AUCTION<span>ARENA</span></strong><small>IPL CRICKET SIMULATOR</small></div></div><div class="side-label">PLAY</div><nav>'+nav.slice(0,4).map(item).join('')+'</nav><div class="side-label explore-label">EXPLORE</div><nav>'+nav.slice(4).map(item).join('')+'</nav><div class="side-bottom"><button class="guide-link" data-modal="guide">'+icon('book')+'<span>How to play</span>'+icon('chevron',16)+'</button><div class="season"><div class="season-icon">'+icon('bolt',19)+'</div><div><b>IPL Season 2026</b><small>Fan edition</small></div></div></div></aside>';
}
function topbar(){
 const title=nav.find(n=>n[0]===view)?.[2]||'Lobby overview';
 return '<header class="topbar"><button class="mobile-menu icon-btn" data-action="menu" aria-label="Open navigation">'+icon('menu')+'</button><div class="breadcrumb"><span>Arena</span>'+icon('chevron',14)+'<b>'+title+'</b></div><div class="top-right"><span class="online"><i></i>'+(online?'Server online':'Connecting')+'</span><span class="top-divider"></span><button class="profile-btn" data-modal="profile"><span class="avatar">'+esc(guest.charAt(0).toUpperCase())+'</span><span>'+esc(guest)+'</span></button></div></header>';
}
function hero(){return '<section class="hero"><div class="hero-copy"><div class="eyebrow"><span class="eyebrow-line"></span> IPL AUCTION SIMULATOR</div><h1>Build your <em>dynasty.</em></h1><p>Run the auction. Build your squad. Lead your franchise to the top with friends in a live IPL auction.</p><div class="hero-actions"><button class="btn primary" data-modal="create">'+icon('plus',19)+'Create auction room</button><button class="btn secondary" data-modal="join">'+icon('code',18)+'Join with code</button></div></div><div class="hero-art"><div class="hero-ring"></div><img src="/assets/virat-spotlight.webp" alt="Virat Kohli"><div class="spotlight"><i></i><span><small>PLAYER SPOTLIGHT</small><b>Virat Kohli</b></span></div></div><div class="hero-index">01 / 01</div></section>'}
function metrics(){
 return '<div class="metrics">'+[['shield','10','IPL franchises',''],['wallet','₹120 Cr','Mega auction purse',''],['users','15–25','Squad size options','']].map(([ic,val,label])=>'<div class="metric"><div class="metric-icon">'+icon(ic,23)+'</div><div><strong>'+val+'</strong><small>'+label+'</small></div></div>').join('')+'</div>';
}
function sectionHead(title,sub,action){return '<div class="section-head"><div><h2>'+title+'</h2>'+(sub?'<p>'+sub+'</p>':'')+'</div>'+(action||'')+'</div>'}
function teamCard(t){return '<button class="team-card" style="--team:'+t.color+'" data-team-detail="'+t.id+'"><div class="team-card-top">'+crest(t,48)+'<span class="team-code">'+t.id+'</span></div><strong>'+t.name+'</strong><small>'+t.city+'</small></button>'}
function teamGrid(){return '<div class="team-grid">'+teams.map(teamCard).join('')+'</div>'}
function roomCards(){return publicRooms.length?'<div class="room-grid">'+publicRooms.map(r=>'<div class="panel room-card"><div class="room-card-head"><span class="tag green">PUBLIC LOBBY</span><span>'+r.members+'/10 managers</span></div><h3>'+esc(r.name)+'</h3><p>'+r.mode.toUpperCase()+' auction · '+r.squadSize+' players · '+(r.bots?'Bots on':'Bots off')+'</p><button class="btn secondary" data-join-code="'+r.code+'">Join room '+icon('arrow',16)+'</button></div>').join('')+'</div>':'<div class="empty-strip">'+icon('rooms',22)+'<div><b>No public rooms open yet</b><small>Create a public room and invite your friends to join.</small></div><button class="text-btn" data-modal="create">Create room '+icon('arrow',16)+'</button></div>'}
function lobby(){return hero()+metrics()+'<section class="content-section">'+sectionHead('IPL franchises','Explore all 10 franchises in the auction pool.','<button class="text-btn" data-go="teams">View franchises '+icon('arrow',16)+'</button>')+teamGrid()+'</section><section class="content-section">'+sectionHead('Public rooms','Find an open lobby or host your own.','<button class="text-btn" data-go="rooms">Browse rooms '+icon('arrow',16)+'</button>')+roomCards()+'</section>'}
