const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const os = require('node:os');
const players = require('./players.json');
const legacyPlayers = require('./legacy-players.json');
const teams = require('./teams.json');
const root = path.join(__dirname,'public');
const saveFile = process.env.ARENA_DATA_FILE || path.join(__dirname,'rooms.json');
const rooms = new Map();
try { for (const r of JSON.parse(fs.readFileSync(saveFile,'utf8'))) {
  r.clients = new Set(); rooms.set(r.code,r);
} } catch {}
const persist = () => {
  const data = [...rooms.values()].map(({clients,...r})=>r);
  fs.writeFileSync(saveFile+'.tmp',JSON.stringify(data));
  fs.renameSync(saveFile+'.tmp',saveFile);
};
const money = n => Math.round(n*100)/100;
const nextBid = n => money(n<1?Math.min(1,n+0.05):n<2?Math.min(2,n+0.10):
  n<10?Math.min(10,n+0.20):n<20?Math.min(20,n+0.25):n+0.50);
const overseasLimit = r => r.squadSize===15?6:8;
const token = () => crypto.randomBytes(24).toString('hex');
const code = () => crypto.randomBytes(4).toString('hex').slice(0,6).toUpperCase();
const playerMap = new Map([...legacyPlayers,...players].map(p=>[p.id,p]));
const teamMap = new Map(teams.map(t=>[t.id,t]));
// Each room gets its own fixed order when the auction starts.
function buildAuctionSets() {
  const marquee=[
    ['virat-kohli','rohit-sharma','ms-dhoni','jasprit-bumrah','shubman-gill','rishabh-pant','suryakumar-yadav','rashid-khan'],
    ['shreyas-iyer','hardik-pandya','ravindra-jadeja','kl-rahul','pat-cummins','axar-patel','yashasvi-jaiswal','ruturaj-gaikwad']
  ];
  const used=new Set(marquee.flat()),sets=marquee.map((ids,i)=>({
    id:'M'+(i+1),name:'Marquee '+(i+1),role:'Marquee',status:'Capped',players:ids.filter(id=>playerMap.has(id))
  }));
  const roles=['Batter','Bowler','All-rounder','Wicketkeeper'],labels=['BAT','BOWL','AR','WK'];
  const ranked=(a,b)=>(b.rating||0)-(a.rating||0)||a.name.localeCompare(b.name);
  for(const status of ['Capped','Uncapped']){const byRole=[];for(let i=0;i<roles.length;i++){
    byRole[i]=[];
    const role=roles[i],group=players.filter(p=>p.status===status&&p.role===role&&!used.has(p.id)).sort(ranked);
    let order;
    if(status==='Capped'){
      const n=group.length;
      const levels=[group.slice(0,Math.ceil(n/3)),group.slice(Math.ceil(n/3),Math.ceil(2*n/3)),group.slice(Math.ceil(2*n/3))].map(g=>shuffle(g));
      order=[];
      while(levels.some(g=>g.length))for(const level of levels)if(level.length)order.push(level.pop());
    }else order=shuffle(group);
    for(let n=1;order.length;n++)byRole[i].push({
      id:(status==='Capped'?'C':'U')+labels[i]+n,name:status+' '+role+' set '+n,
      role,status,players:order.splice(0,8).map(p=>p.id)
    });
  }
  for(let n=0;byRole.some(g=>g[n]);n++)for(const g of byRole)if(g[n])sets.push(g[n]);
  }
  return sets;
}
const auctionSets=buildAuctionSets();
function shuffle(ids) {
  const out=[...ids];
  for(let i=out.length-1;i>0;i--) {
    const j=crypto.randomInt(i+1);[out[i],out[j]]=[out[j],out[i]];
  }
  return out;
}
function ensureAuctionData(r) {
  if(r.phase==='lobby'||r.sales)return;
  // Older saved rooms did not store sale prices separately. Recover only known prices.
  r.sets ||= auctionSets;
  r.sales=[];
  for(const [team,ids] of Object.entries(r.squads||{})) for(const id of ids) {
    const p=playerMap.get(id);
    const prefix=p?.name+' sold to '+team+' for ₹';
    const entry=(r.log||[]).find(l=>l.text.startsWith(prefix));
    const amount=entry?Number(entry.text.slice(prefix.length).replace(' Cr','')):null;
    r.sales.push({player:id,team,amount:Number.isFinite(amount)?amount:null,status:'sold',source:'legacy'});
  }
}
const member = (r,t) => r.members.find(m=>m.token===t);
const fail = (message,status=400) => { const e=new Error(message); e.status=status; throw e; };
function networkAddresses(port) {
  const addresses=Object.values(os.networkInterfaces()).flat()
    .filter(x=>x&&!x.internal&&(x.family==='IPv4'||x.family===4))
    .map(x=>'http://'+x.address+':'+port);
  return [...new Set(addresses)];
}
function publicOrigin() {
  try {
    const u=new URL(process.env.PUBLIC_URL);
    return ['http:','https:'].includes(u.protocol)?u.origin:null;
  } catch {return null;}
}
function publicState(r,t) {
  ensureAuctionData(r);
  const me=member(r,t);
  const referenced=new Set([r.current,...(r.sets||[]).flatMap(s=>s.players),...Object.values(r.squads||{}).flat()]);
  return {
    legacyPlayers:legacyPlayers.filter(p=>referenced.has(p.id)),
    serverNow:Date.now(), bidHistory:r.bidHistory||[], bidSeconds:r.bidSeconds||10, ephemeralHost:!!process.env.RENDER&&!process.env.ARENA_DATA_FILE,
    code:r.code, name:r.name, visibility:r.visibility, mode:r.mode, squadSize:r.squadSize,
    purse:r.purse, overseasLimit:overseasLimit(r), bots:r.bots, phase:r.phase, host:me?.host||false, myTeam:me?.team||null,
    members:r.members.map(({name,team,host,bot,retentionConfirmed})=>({name,team,host,bot:!!bot,retentionConfirmed:!!retentionConfirmed})),
    squads:r.squads, balances:r.balances, current:r.current, bid:r.bid, deadline:r.deadline, paused:!!r.pausedRemaining, remaining:r.pausedRemaining||null,
    index:r.index, total:r.order?.length||0, log:r.log, standings:r.standings||[],
    selections:r.phase==='finished'?r.selections||{}:(me&&r.selections?.[me.team]?{[me.team]:r.selections[me.team]}:{}), autoPicked:r.phase==='finished'?r.autoPicked||[]:[],
    trades:me?(r.trades||[]).filter(q=>q.from===me.team||q.to===me.team):[],
    tradeOpen:r.phase==='selection'&&!!r.tradeOpen, tradeDone:r.tradeDone||[],
    xiSubmitted:r.members.filter(x=>!x.bot&&r.selections?.[x.team]).map(x=>x.team),
    retained:me?r.squads[me.team]||[]:[],
    retentionConfirmed:!!me?.retentionConfirmed,retentionPrices:me?r.retentionPrices?.[me.team]||{}:{},
    sets:r.sets||auctionSets, sales:r.sales||[], round:r.round||1,
    rtm:r.rtm||null, rules:{rtm:!!r.rules?.rtm,rtmCards:r.rules?.rtmCards||1,unsold:!!r.rules?.unsold,overseas:!!r.rules?.overseas},
    rtmRemaining:Object.fromEntries(r.members.map(m=>[m.team,Math.max(0,(r.rules?.rtmCards||1)-Number(r.rtmUsed?.[m.team]||0))])),
    chat:r.chat||[],
    currentSet:r.round===2?'UNS':(r.sets||auctionSets).find(s=>s.players.includes(r.current))?.id||null,
  };
}
function publish(r) {
  persist();
  for(const c of r.clients) {
    try { c.res.write('data: '+JSON.stringify(publicState(r,c.token))+'\n\n'); } catch {}
  }
}
function addMember(r,name,team,host=false,bot=false) {
  if(!teamMap.has(team)) fail('Choose a valid franchise.');
  if(r.members.some(m=>m.team===team)) fail('That franchise is already taken.');
  const m={name:String(name||'Guest').trim().slice(0,24)||'Guest',team,host,bot,token:token()};
  r.members.push(m); r.squads[team]=[]; r.balances[team]=r.purse; return m;
}
const cappedRetentionPrices=[18,14,11,18,14];
function retentionQuote(ids){
  let capped=0,uncapped=0,total=0;const prices={};
  for(const id of ids){
    const p=playerMap.get(id);
    if(!p||!['Capped','Uncapped'].includes(p.status))fail('Invalid retention player.');
    const price=p.status==='Capped'?cappedRetentionPrices[capped++]:4;
    if(p.status==='Uncapped')uncapped++;
    if(capped>5||uncapped>2)fail('Maximum five capped and two uncapped retentions.');
    prices[id]=price;total+=price;
  }
  return {prices,total};
}
function setRetention(r,m,ids){
  if(!Array.isArray(ids)||new Set(ids).size!==ids.length||ids.length>6||ids.length>r.squadSize)
    fail('Select up to six unique players within squad size.');
  if(ids.some(id=>playerMap.get(id)?.team!==m.team||
    (!players.some(p=>p.id===id)&&!(r.sets||[]).some(s=>s.players.includes(id)))))
    fail('Only last season’s players for your team can be retained.');
  if(ids.filter(overseas).length>overseasLimit(r))fail('Retention exceeds the overseas limit.');
  const {prices,total}=retentionQuote(ids);
  if(total>r.purse)fail('Retention exceeds your purse.');
  r.retentionPrices ||= {};r.retentionPrices[m.team]=prices;
  r.squads[m.team]=ids;r.balances[m.team]=money(r.purse-total);m.retentionConfirmed=true;
}
function botRetention(r,m){
  const candidates=players.filter(p=>p.team===m.team).sort((a,b)=>
    (b.rating||0)-(a.rating||0)||b.base-a.base||(b.stats?.Matches||0)-(a.stats?.Matches||0)||a.name.localeCompare(b.name));
  const ids=[];let capped=0,uncapped=0,foreign=0;
  for(const p of candidates){
    if(ids.length>=6||ids.length>=r.squadSize)break;
    if(p.status==='Capped'&&capped>=5||p.status==='Uncapped'&&uncapped>=2||
       overseas(p.id)&&foreign>=overseasLimit(r))continue;
    if(!['Capped','Uncapped'].includes(p.status))continue;
    ids.push(p.id);if(p.status==='Capped')capped++;else uncapped++;if(overseas(p.id))foreign++;
  }
  setRetention(r,m,ids);
}
function log(r,text) {r.log.push({text,time:Date.now()});}
function startPlayer(r) {
  const available=r.members.some(m=>r.squads[m.team].length<r.squadSize && r.balances[m.team]>0);
  while(r.index<r.order.length && Object.values(r.squads).some(s=>s.includes(r.order[r.index]))) r.index++;
  if(available&&r.index>=r.order.length&&r.rules?.unsold&&r.round!==2) {
    const ids=(r.sales||[]).filter(s=>s.status==='unsold').map(s=>s.player);
    if(ids.length) {
      r.round=2;r.order=shuffle(ids);r.index=0;
      r.sets=[...(r.sets||auctionSets),{id:'UNS',name:'Unsold round',role:'Unsold',players:ids}];
      log(r,'Unsold round started.');
    }
  }
  if(!available || r.index>=r.order.length) {
    r.phase='selection'; r.current=null; r.bid=null; r.deadline=null;
    log(r,'Auction complete. Select your Playing XI.'); autoSelections(r); return;
  }
  r.current=r.order[r.index]; r.bid=null; r.bidHistory=[]; r.deadline=Date.now()+(r.bidSeconds||10)*1000;
}
function recordLot(r) {
  if(!r.current)return;
  r.sales ||= [];
  r.sales=r.sales.filter(s=>s.player!==r.current);
  if(r.bid) {
    r.squads[r.bid.team].push(r.current);
    r.balances[r.bid.team]=money(r.balances[r.bid.team]-r.bid.amount);
    r.sales.push({player:r.current,team:r.bid.team,amount:r.bid.amount,status:'sold',rtm:!!r.bid.rtm});
    log(r,playerMap.get(r.current)?.name+' sold to '+r.bid.team+' for ₹'+r.bid.amount.toFixed(2)+' Cr');
  } else {
    r.sales.push({player:r.current,team:null,amount:null,status:'unsold'});
    log(r,(playerMap.get(r.current)?.name||'Player')+' went unsold');
  }
}
function finalizeLot(r) {
  r.rtm=null;
  recordLot(r);
  r.index++; startPlayer(r);
}
function settle(r) {
  if(r.phase!=='auction'||r.rtm)return;
  const old=playerMap.get(r.current)?.team;
  const owner=r.members.find(m=>m.team===old);
  if(r.rules?.rtm&&r.bid&&owner&&old!==r.bid.team&&Number(r.rtmUsed?.[old]||0)<(r.rules.rtmCards||1)&&canBid(r,old,r.bid.amount)) {
    r.rtm={team:old,buyer:r.bid.team,amount:r.bid.amount,stage:'owner',deadline:Date.now()+10000,opened:Date.now()};
    r.deadline=null;log(r,old+' may use RTM for '+playerMap.get(r.current).name+'.');return;
  }
  finalizeLot(r);
}
function overseas(id){return playerMap.get(id)?.country!=='India'}
function xiLimit(r,team) {
  const ids=r.squads[team];
  return Math.min(11,ids.filter(id=>!overseas(id)).length+Math.min(4,ids.filter(overseas).length));
}
function decideRtm(r,action,offer) {
  const q=r.rtm;if(!q)return;
  const open=stage=>{q.stage=stage;q.opened=Date.now();q.deadline=q.opened+(stage==='owner'?10000:30000);};
  if(q.stage==='owner'){
    if(action==='use'){open('buyer');log(r,q.team+' requested RTM. '+q.buyer+' may set the final offer.');return;}
    log(r,q.team+' passed on RTM.');finalizeLot(r);return;
  }
  if(q.stage==='buyer'){
    const amount=action==='raise'?Number(offer):q.amount;
    if(action==='raise'){let step=nextBid(q.amount);while(step<amount&&step<1000)step=nextBid(step);if(step!==amount)fail('Choose a raise from the list.');}
    if(!Number.isFinite(amount)||money(amount)!==amount||amount<q.amount||!canBid(r,q.buyer,amount))fail('Final offer exceeds purse or squad limits.');
    q.final=amount;r.bid={team:q.buyer,amount};open('final');
    log(r,q.buyer+' set the final offer at ₹'+amount.toFixed(2)+' Cr.');return;
  }
  if(q.stage==='final'){
    if(action==='accept'){
      if(!canBid(r,q.team,q.final))fail('RTM exceeds purse or squad limits.');
      r.rtmUsed ||= {};r.rtmUsed[q.team]=Number(r.rtmUsed[q.team]||0)+1;
      r.bid={team:q.team,amount:q.final,rtm:true};log(r,q.team+' accepted RTM at ₹'+q.final.toFixed(2)+' Cr.');
    }else log(r,q.team+' declined the final RTM offer.');
    finalizeLot(r);
  }
}
function canBid(r,team,amount) {
  if(!r.squads[team]||!Number.isFinite(amount)||amount<0||!Number.isFinite(r.balances[team]))return false;
  const slots=r.squadSize-r.squads[team].length;
  if(overseas(r.current)&&r.squads[team].filter(overseas).length>=overseasLimit(r))return false;
  return slots>0 && amount<=r.balances[team];
}
// Bot "manager brain": what a player is worth to this team right now, in crores.
const BOT_PRICES=[[55,0.3],[65,0.8],[72,1.8],[78,3.5],[84,6.5],[88,9],[92,13],[95,16],[98,20]];
function botValue(r,team,id=r.current) {
  const p=playerMap.get(id); if(!p)return 0;
  const rating=p.rating||60, squad=(r.squads?.[team]||[]).map(x=>playerMap.get(x)).filter(Boolean);
  const balance=Number(r.balances?.[team])||0, size=r.squadSize||20;
  let value=BOT_PRICES[0][1];
  for(let i=1;i<BOT_PRICES.length;i++) {
    const [x1,y1]=BOT_PRICES[i-1],[x2,y2]=BOT_PRICES[i];
    if(rating>=x1) value=y1+(y2-y1)*Math.min(1,(rating-x1)/(x2-x1));
  }
  // Role need: chase what the squad lacks, ease off when a role is full.
  const share={Batter:0.3,Bowler:0.35,'All-rounder':0.22,Wicketkeeper:0.13}[p.role]||0.25;
  const have=squad.filter(x=>x.role===p.role).length;
  if(have>=Math.ceil(share*size)) value*=0.5; else if(have<(p.role==='Wicketkeeper'?1:3)) value*=1.2;
  // Spending pace: spend more when rich for the places left, save when short.
  const core=Math.min(size,18), left=Math.max(1,core-squad.length);
  const pace=(balance/left)/((r.purse||120)/core);
  value*=Math.max(0.6,Math.min(1.5,pace));
  // Each bot has its own taste, fixed for this player so it does not change mid-bidding.
  let h=0; for(const c of String(r.code||'')+team+id) h=(h*31+c.charCodeAt(0))>>>0;
  value*=0.8+(h%1000)/2500;
  if(squad.length<11) value=Math.max(value,p.base||0);
  // Keep money back to complete at least 15 players.
  const reserve=0.5*Math.max(0,Math.min(size,15)-squad.length-1);
  return Math.max(0,Math.min(value,balance-reserve));
}
function botRtmAction(r,q,bot,random=Math.random){
  if(q.stage==='owner')return bot&&botValue(r,q.team)>=q.amount?'use':'pass';
  if(q.stage==='buyer')return bot&&canBid(r,q.buyer,nextBid(q.amount))&&botValue(r,q.buyer)>nextBid(q.amount)*1.1&&random()<.7?'raise':'keep';
  return bot&&canBid(r,q.team,q.final)&&botValue(r,q.team)>=q.final*(0.85+random()*0.3)?'accept':'decline';
}
function bid(r,team,amount) {
  if(r.rtm) fail('Waiting for the RTM decision.');
  if(r.pausedRemaining) fail('The host has paused the auction.');
  if(r.phase!=='auction'||!r.current||Date.now()>=r.deadline) fail('Bidding is closed.');
  const min=r.bid?nextBid(r.bid.amount):playerMap.get(r.current).base;
  if(r.bid?.team===team) fail('Your team already leads.');
  if(!Number.isFinite(amount)||Math.abs(amount-min)>0.000001) fail('Next bid is ₹'+min.toFixed(2)+' Cr.');
  if(amount>r.balances[team])fail('Not enough balance.');
  if(!canBid(r,team,amount)) fail('Squad or overseas limit reached.');
  r.bidHistory=[{team,amount},...(r.bidHistory||[])].slice(0,4);
  r.bid={team,amount}; r.deadline=Date.now()+(r.bidSeconds||10)*1000;
  log(r,team+' bid ₹'+amount.toFixed(2)+' Cr for '+playerMap.get(r.current).name);
}
function autoXI(r,team) {
  const ids=[...r.squads[team]].sort((a,b)=>(playerMap.get(b)?.rating||0)-(playerMap.get(a)?.rating||0)); const groups=['Wicketkeeper','Batter','All-rounder','Bowler'];
  const selected=[];
  for(const role of groups) {
    const count=role==='Bowler'?3:role==='Batter'?3:1;
    selected.push(...ids.filter(id=>playerMap.get(id)?.role===role).slice(0,count));
  }
  const ordered=[...new Set([...selected,...ids])];
  if(!r.rules?.overseas)return ordered.slice(0,11);
  const xi=[];let foreign=0;
  for(const id of ordered){if(overseas(id)&&foreign>=4)continue;xi.push(id);if(overseas(id))foreign++;if(xi.length===11)break;}
  return xi;
}
// Trade window: open after the auction, until a team submits its Playing XI.
function trade(r,m,b) {
  if(r.phase!=='selection') fail('The trade window is closed.');
  r.trades ||= [];
  if(!r.tradeOpen) fail('The trade window is closed.');
  const close=()=>{r.tradeOpen=false;for(const q of r.trades)if(q.status==='pending')q.status='expired';log(r,'Trade window closed. Select your Playing XI.');};
  if(b.op==='close') { if(!m.host) fail('Only the host can close the trade window.',403); close(); return; }
  if(b.op==='done') {
    if(!r.tradeDone.includes(m.team)) r.tradeDone.push(m.team);
    if(r.members.every(x=>x.bot||r.tradeDone.includes(x.team))) close();
    return;
  }
  if(r.tradeDone.includes(m.team)) fail('You already finished trading.');
  const human=t=>r.members.find(x=>x.team===t&&!x.bot);
  const check=q=>{
    for(const t of [q.from,q.to]) if(human(t)&&r.selections[t]) fail(t+' has already submitted a Playing XI.');
    if(!r.squads[q.from].includes(q.give)||!r.squads[q.to].includes(q.get)) fail('One of these players has already moved.');
    for(const [t,out,into,pay] of [[q.from,q.give,q.get,q.cash],[q.to,q.get,q.give,-q.cash]]) {
      if(r.squads[t].filter(id=>id!==out).concat(into).filter(overseas).length>overseasLimit(r)) fail(t+' would exceed the overseas limit.');
      if(money(r.balances[t]-pay)<0) fail(t+' does not have enough purse.');
    }
  };
  const apply=q=>{
    check(q);
    const swap=(t,out,into)=>r.squads[t]=r.squads[t].map(id=>id===out?into:id);
    swap(q.from,q.give,q.get);swap(q.to,q.get,q.give);
    r.balances[q.from]=money(r.balances[q.from]-q.cash);r.balances[q.to]=money(r.balances[q.to]+q.cash);
    for(const s of r.sales||[]) { if(s.player===q.give&&s.team===q.from)s.team=q.to; else if(s.player===q.get&&s.team===q.to)s.team=q.from; }
    for(const t of [q.from,q.to]) if(!human(t)&&r.selections[t]) r.selections[t]=autoXI(r,t);
    q.status='accepted';
    log(r,'Trade: '+q.from+' gave '+playerMap.get(q.give).name+' to '+q.to+' for '+playerMap.get(q.get).name+(q.cash?' plus ₹'+q.cash.toFixed(2)+' Cr':'')+'.');
  };
  if(b.op==='offer') {
    const q={id:token().slice(0,8),from:m.team,to:String(b.to),give:String(b.give),get:String(b.get),cash:money(Number(b.cash)||0),status:'pending'};
    const other=r.members.find(x=>x.team===q.to);
    if(!other||q.to===q.from) fail('Choose another team.');
    if(q.cash<0) fail('Cash cannot be negative.');
    if(r.trades.filter(x=>x.from===m.team&&x.status==='pending').length>=3) fail('You already have three pending offers.');
    check(q);r.trades.push(q);
    if(other.bot) {
      const rating=id=>playerMap.get(id)?.rating||60;
      if(rating(q.give)+q.cash*2>=rating(q.get)) apply(q); else q.status='rejected';
    }
  } else {
    const q=r.trades.find(x=>x.id===b.id&&x.status==='pending');
    if(!q) fail('This offer is no longer open.');
    if(b.op==='cancel'&&q.from===m.team) q.status='cancelled';
    else if(b.op==='reject'&&q.to===m.team) q.status='rejected';
    else if(b.op==='accept'&&q.to===m.team) apply(q);
    else fail('You cannot do that with this offer.');
  }
}
function autoSelections(r) {
  r.selections={}; r.tradeOpen=true; r.tradeDone=[];
  for(const m of r.members) if(m.bot) r.selections[m.team]=autoXI(r,m.team);
}
function score(r,team) {
  const ids=r.selections[team]||autoXI(r,team);
  const ps=ids.map(id=>playerMap.get(id)).filter(Boolean);
  const roles=Object.fromEntries(['Wicketkeeper','Batter','All-rounder','Bowler'].map(k=>[k,ps.filter(p=>p.role===k).length]));
  const quality=ps.reduce((sum,p)=>{
    const s=p.stats||{}, matches=Math.max(1,s.Matches||1);
    const batting=Math.min(1,(s.Runs||0)/matches/35);
    const bowling=Math.min(1,(s.Wickets||0)/matches/1.5);
    const performance=p.role==='Bowler'?bowling:p.role==='All-rounder'?(batting+bowling)/2:batting;
    return sum+Math.min(7,3+Math.min(2,p.base)+performance*2);
  },0);
  const balance=Math.min(1,roles.Wicketkeeper)*5+Math.min(3,roles.Batter)*2+Math.min(2,roles['All-rounder'])*3+Math.min(3,roles.Bowler)*2;
  return Math.round((quality+balance)*10)/10;
}
function finish(r) {
  r.autoPicked=r.members.filter(m=>!m.bot&&!r.selections[m.team]).map(m=>m.team);
  for(const m of r.members) if(!r.selections[m.team]) r.selections[m.team]=autoXI(r,m.team);
  r.standings=r.members.map(m=>({team:m.team,name:m.name,score:score(r,m.team)})).sort((a,b)=>b.score-a.score);
  r.phase='finished'; log(r,'Final standings published.');
}
function tickRooms(activeRooms=rooms.values(),notify=publish){
  for(const r of activeRooms) {
   try {
    if(r.phase==='auction'&&r.rtm) {
      const q=r.rtm,actor=r.members.find(m=>m.team===(q.stage==='buyer'?q.buyer:q.team));
      if(Date.now()>=q.deadline||(actor?.bot&&Date.now()-q.opened>3000)) {
        const bot=!!actor?.bot&&Date.now()<q.deadline,raised=nextBid(q.amount);
        const action=botRtmAction(r,q,bot);
        decideRtm(r,action,raised);notify(r);
      }
      continue;
    }
    if(r.phase!=='auction'||r.pausedRemaining) continue;
    const now=Date.now(); let changed=false;
    if(now>=r.deadline) {settle(r);changed=true;}
    else if(r.bots) {
      const lot=r.current+':'+(r.bid?.amount||0), span=(r.bidSeconds||10)*1000;
      // Think for a human-like moment after each new player or bid, always before the clock runs out.
      if(r.botLot!==lot) { r.botLot=lot; r.nextBot=now+Math.min(span-1800,700+Math.random()*Math.random()*5000); }
      if(now>=r.nextBot) {
        const min=r.bid?nextBid(r.bid.amount):playerMap.get(r.current)?.base;
        const keen=r.members.filter(m=>m.bot&&m.team!==r.bid?.team&&canBid(r,m.team,min)&&botValue(r,m.team)>=min);
        if(keen.length) try{bid(r,keen[Math.floor(Math.random()*keen.length)].team,min);changed=true;}catch{}
        r.nextBot=Infinity;
      }
    }
    if(changed) notify(r);
   } catch(err) {
    console.error('Auction update failed for room '+r.code+':',err.message);
   }
  }
}
setInterval(tickRooms,1000).unref();
function api(route,b,t,remoteAddress) {
  if(route==='/api/catalog') return {players,teams,sets:auctionSets};
  if(route==='/api/health') return {online:true,serverNow:Date.now()};
  if(route==='/api/rooms') return [...rooms.values()].filter(r=>r.visibility==='public'&&r.phase==='lobby').map(r=>({code:r.code,name:r.name,mode:r.mode,squadSize:r.squadSize,members:r.members.length,bots:r.bots}));
  if(route==='/api/create') {
    if(!['mega','mini'].includes(b.mode)||![15,20,25].includes(Number(b.squadSize))) fail('Invalid auction settings.');
    let c; do{c=code()}while(rooms.has(c));
    const size=Number(b.squadSize);
    const megaPurse=Number(b.megaPurse??b.purse??120);
    if(b.mode==='mega'&&size===25&&![120,150].includes(megaPurse))fail('Choose a 120 or 150 Cr mega purse.');
    const purse=b.mode==='mega'?(size===25?megaPurse:120):120;
    if(!Number.isFinite(purse)||purse<20||purse>(b.mode==='mega'&&size===25?150:120))fail('Invalid purse.');
    const r={code:c,name:String(b.name||'Auction room').trim().slice(0,40)||'Auction room',visibility:b.visibility==='public'?'public':'private',mode:b.mode,squadSize:Number(b.squadSize),purse,bots:!!b.bots,rules:{rtm:!!b.rtm,rtmCards:Number(b.rtmCards)===2?2:1,unsold:!!b.unsold,overseas:!!b.overseas},phase:'lobby',members:[],squads:{},balances:{},log:[],chat:[],clients:new Set()};
    r.rules.overseas=true;
    const m=addMember(r,b.playerName,b.team||'RCB',true); rooms.set(c,r); log(r,m.name+' created the room');publish(r);
    return {token:m.token,room:publicState(r,m.token)};
  }
  const r=rooms.get(String(b.code||'').toUpperCase()); if(!r) fail('Room not found.',404);
  if(route==='/api/join') {
    if(r.phase!=='lobby') fail('This auction has already started.');
    const team=b.team||teams.find(x=>!r.members.some(m=>m.team===x.id))?.id;
    const m=addMember(r,b.playerName,team);log(r,m.name+' joined the room');publish(r);
    return {token:m.token,room:publicState(r,m.token)};
  }
  const m=member(r,t); if(!m) fail('Session expired. Join the room again.',403);
  if(route==='/api/state') return publicState(r,t);
  if(route==='/api/chat') {
    const text=String(b.text||'').trim().slice(0,240);
    if(!text)fail('Enter a message.');
    r.chat ||= [];r.chat.push({name:m.name,team:m.team,text,time:Date.now()});r.chat=r.chat.slice(-100);
    publish(r);return publicState(r,t);
  }
  if(route==='/api/reaction') {
    const allowed=['🔥','👏','😂','😮','💸','🏏'];
    if(!allowed.includes(b.reaction))fail('Invalid reaction.');
    if(m.lastReaction&&Date.now()-m.lastReaction<1000)fail('Wait a moment before reacting.');
    m.lastReaction=Date.now();r.chat ||= [];
    r.chat.push({name:m.name,team:m.team,text:b.reaction,reaction:true,time:m.lastReaction});
    r.chat=r.chat.slice(-100);publish(r);return publicState(r,t);
  }
  if(route==='/api/network') return {
    publicOrigin:publicOrigin(),
    lanUrls:process.env.NODE_ENV!=='production'&&!publicOrigin()&&/^(::1|127\.|::ffff:127\.)/.test(remoteAddress||'')
      ?networkAddresses(server.address()?.port||Number(process.env.PORT)||3000):[]
  };
  if(route==='/api/team') {
    if(r.phase!=='lobby') fail('Team selection is closed.');
    if(!teamMap.has(b.team)||r.members.some(x=>x.team===b.team&&x!==m)) fail('Team unavailable.');
    if(b.team!==m.team) {delete r.squads[m.team];delete r.balances[m.team];if(r.retentionPrices)delete r.retentionPrices[m.team];m.team=b.team;m.retentionConfirmed=false;r.squads[m.team]=[];r.balances[m.team]=r.purse;}
  } else if(route==='/api/settings') {
    if(!m.host||r.phase!=='lobby')fail('Bot settings are available in the lobby only.',403);
    r.bots=!!b.bots;
    log(r,'Host '+(r.bots?'enabled':'disabled')+' bot bidding.');
  } else if(route==='/api/timer') {
    if(!m.host||r.phase!=='auction') fail('Only the host can change the timer.',403);
    if(![5,7,10,15,20].includes(Number(b.seconds))) fail('Choose 5, 7, 10, 15 or 20 seconds.');
    r.bidSeconds=Number(b.seconds);log(r,'Host set the bidding timer to '+r.bidSeconds+' seconds.');
  } else if(route==='/api/skip-set') {
    if(!m.host||r.phase!=='auction') fail('Only the host can skip a set.',403);
    if(r.pausedRemaining||r.rtm) fail('Resume the auction or finish RTM first.');
    if(r.bid) fail('A bid is active. Skip the set after this player is sold.');
    if(r.round===2) fail('Sets cannot be skipped in the unsold round.');
    const set=r.sets.find(s=>s.players.includes(r.current));
    if(!set) fail('No set to skip.');
    r.sales=r.sales||[];
    while(r.index<r.order.length&&set.players.includes(r.order[r.index])) {
      const id=r.order[r.index++];
      if(!Object.values(r.squads).some(s=>s.includes(id))) r.sales.push({player:id,team:null,amount:null,status:'unsold'});
    }
    log(r,'Host skipped '+set.name+'.');startPlayer(r);
  } else if(route==='/api/pause') {
    if(!m.host||r.phase!=='auction'||r.pausedRemaining||r.rtm) fail('Cannot pause auction.',403);
    r.pausedRemaining=Math.max(1,r.deadline-Date.now());r.deadline=null;log(r,'Host paused the auction.');
  } else if(route==='/api/resume') {
    if(!m.host||r.phase!=='auction'||!r.pausedRemaining) fail('Cannot resume auction.',403);
    r.deadline=Date.now()+r.pausedRemaining;r.pausedRemaining=null;log(r,'Host resumed the auction.');
  } else if(route==='/api/retain') {
    if(r.phase!=='lobby'||r.mode!=='mini') fail('Retention is available in mini auction lobbies.');
    setRetention(r,m,b.ids);
  } else if(route==='/api/start') {
    if(!m.host||r.phase!=='lobby') fail('Host only.',403);
    if(r.mode==='mini'&&r.members.some(x=>!x.bot&&!x.retentionConfirmed))
      fail('Every manager must confirm retention or choose no retention.');
    if(r.bots) for(const team of teams) if(!r.members.some(x=>x.team===team.id)) addMember(r,team.id+' Bot',team.id,false,true);
    if(r.mode==='mini')for(const bot of r.members.filter(x=>x.bot&&!x.retentionConfirmed))botRetention(r,bot);
    if(r.members.length<2) fail('Invite another member or enable bots.');
    r.phase='auction';r.index=0;
    const retainedIds=new Set(Object.values(r.squads).flat());
    r.sales=Object.entries(r.squads).flatMap(([team,ids])=>ids.map(id=>({
      player:id,team,amount:r.retentionPrices?.[team]?.[id]??playerMap.get(id)?.base??null,status:'retained'
    })));
    r.sets=buildAuctionSets();
    r.order=r.sets.flatMap(s=>s.players.filter(id=>!retainedIds.has(id)));
    log(r,'Auction started');
    for(const s of r.sales)log(r,playerMap.get(s.player).name+' retained by '+s.team+' for ₹'+s.amount.toFixed(2)+' Cr');
    startPlayer(r);
  } else if(route==='/api/bid') {
    bid(r,m.team,Number(b.amount));
  } else if(route==='/api/rtm') {
    const q=r.rtm,actions={owner:['use','pass'],buyer:['keep','raise'],final:['accept','decline']};
    if(!q||Date.now()>=q.deadline||m.team!==(q.stage==='buyer'?q.buyer:q.team)||!actions[q.stage]?.includes(b.action))fail('This RTM decision is unavailable.',403);
    decideRtm(r,b.action,b.amount);
  } else if(route==='/api/next') {
    if(!m.host||r.phase!=='auction') fail('Host only.',403);
    if(r.pausedRemaining||r.rtm) fail('Resume or resolve RTM first.');
    settle(r);
  } else if(route==='/api/end') {
    if(!m.host||r.phase!=='auction') fail('Host only.',403);
    if(r.rtm)fail('Resolve the RTM decision first.');
    r.rtm=null;recordLot(r);
    r.phase='selection';r.current=null;r.bid=null;r.deadline=null;r.pausedRemaining=null;autoSelections(r);log(r,'Host closed the auction.');
  } else if(route==='/api/trade') {
    trade(r,m,b);
  } else if(route==='/api/xi') {
    if(r.phase!=='selection') fail('Playing XI selection is closed.');
    if(r.tradeOpen) fail('Finish the trade window before selecting your XI.');
    const ids=Array.isArray(b.ids)?[...new Set(b.ids)]:[];
    if(ids.length!==xiLimit(r,m.team)||ids.some(id=>!r.squads[m.team].includes(id))) fail('Select the required number of squad players.');
    if(ids.filter(overseas).length>4)fail('Playing XI allows at most four overseas players.');
    r.selections[m.team]=ids;
    if(r.members.every(x=>r.selections[x.team])) finish(r);
  } else if(route==='/api/finish') {
    if(!m.host||r.phase!=='selection') fail('Host only.',403);finish(r);
  } else fail('Unknown action.',404);
  publish(r);return publicState(r,t);
}
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.avif':'image/avif','.webp':'image/webp','.svg':'image/svg+xml'};
const server=http.createServer(async(req,res)=>{
  const u=new URL(req.url,'http://localhost');
  if(u.pathname==='/api/events') {
    const r=rooms.get(u.searchParams.get('code'));const t=u.searchParams.get('token');
    if(!r||!member(r,t)){res.writeHead(403);res.end();return;}
    res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-cache','Connection':'keep-alive','X-Accel-Buffering':'no'});
    const c={res,token:t};r.clients.add(c);res.write('data: '+JSON.stringify(publicState(r,t))+'\n\n');
    const ping=setInterval(()=>res.write(': heartbeat\n\n'),20000);
    req.on('close',()=>{clearInterval(ping);r.clients.delete(c)});return;
  }
  if(u.pathname.startsWith('/api/')) {
    try {
      let raw=''; for await(const chunk of req){raw+=chunk;if(raw.length>20000) fail('Request too large.',413);}
      const body=raw?JSON.parse(raw):{};
      const result=api(u.pathname,body,req.headers.authorization?.replace(/^Bearer /,''),req.socket.remoteAddress);
      res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify(result));
    } catch(e){res.writeHead(e.status||400,{'Content-Type':'application/json'});res.end(JSON.stringify({error:e.message}));}
    return;
  }
  let file;
  try {file=path.resolve(root,'.'+decodeURIComponent(u.pathname));}
  catch {res.writeHead(400);res.end('Invalid path');return;}
  if(!file.startsWith(root+path.sep)&&file!==root){res.writeHead(403);res.end();return;}
  if(file===root) file=path.join(root,'index.html');
  fs.readFile(file,(err,data)=>{
    if(err){res.writeHead(404);res.end('Not found');return;}
    res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream',
      'Cache-Control':'no-store'});res.end(data);
  });
});
if(require.main===module) {
  const port=Number(process.env.PORT)||3000;
  server.on('error',err=>{
    console.error('Could not start Auction Arena:',err.message);
    console.error('If the port is in use, set PORT to another number and try again.');
    process.exitCode=1;
  });
  server.listen(port,'0.0.0.0',()=>{
    const url='http://localhost:'+port;
    console.log('Auction Arena running at '+url);
    for(const address of networkAddresses(port)) console.log('Network address: '+address);
    console.log('Keep this window open while playing. Press Ctrl+C to stop.');
    if(process.argv.includes('--open')&&process.platform==='win32') {
      require('node:child_process').exec('start "" "'+url+'"',{windowsHide:true},err=>{
        if(err)console.log('Open '+url+' in your browser.');
      });
    }
  });
}
module.exports={server,rules:{nextBid,overseasLimit,canBid,auctionSets,buildAuctionSets,retentionQuote,botRetention,setRetention,botRtmAction,botValue,tickRooms}};
