const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'auction-arena-test-'));
process.env.ARENA_DATA_FILE=path.join(dir,'rooms.json');
const {server,rules}=require('./server');
let base;

test('bid increment boundaries and squad purse limits',()=>{
  assert.equal(rules.nextBid(9.8),10);
  assert.equal(rules.nextBid(9.9),10);
  assert.equal(rules.nextBid(9.95),10);
  assert.equal(rules.nextBid(10),10.25);
  assert.equal(rules.nextBid(10.25),10.5);
  assert.equal(rules.nextBid(20),20.25);
  assert.equal(rules.nextBid(20.25),20.75);
  const players=require('./players.json'),foreign=players.filter(p=>p.country!=='India').map(p=>p.id);
  for(const [size,limit] of [[15,6],[20,8],[25,8]]){
    const r={squadSize:size,current:foreign[20],squads:{MI:foreign.slice(0,limit-1)},balances:{MI:150}};
    assert.equal(rules.overseasLimit(r),limit);
    assert.equal(rules.canBid(r,'MI',2),true);
    r.squads.MI.push(foreign[limit-1]);
    assert.equal(rules.canBid(r,'MI',2),false);
    r.current=players.find(p=>p.country==='India').id;r.balances.MI=1;
    assert.equal(rules.canBid(r,'MI',2),false);
  }
});

test('bot declines RTM when the final offer cannot be afforded',()=>{
  const p=require('./players.json').find(p=>p.country==='India');
  const r={squadSize:15,current:p.id,squads:{MI:[]},balances:{MI:8}};
  const q={stage:'final',team:'MI',final:9};
  assert.equal(rules.botRtmAction(r,q,true,()=>0),'decline');
  r.balances.MI=120;
  assert.equal(rules.botRtmAction(r,q,true,()=>0),'accept');
  r.squads.MI=Array(15).fill(p.id);
  assert.equal(rules.botRtmAction(r,q,true,()=>0),'decline');
});

test('the full remaining purse is available without a reserve',()=>{
  const p=require('./players.json').find(p=>p.country==='India');
  const r={squadSize:20,current:p.id,squads:{MI:[]},balances:{MI:1.25}};
  assert.equal(rules.canBid(r,'MI',1.25),true);
  assert.equal(rules.canBid(r,'MI',1.26),false);
  assert.equal(rules.canBid(r,'missing',1),false);
  assert.equal(rules.canBid(r,'MI',NaN),false);
});

test('an error in one room does not stop other auction ticks',t=>{
  const errors=t.mock.method(console,'error',()=>{});
  let visited=false;
  rules.tickRooms([{code:'bad',get phase(){throw Error('bad room')}},
    {get phase(){visited=true;return 'lobby'}}],()=>{});
  assert.equal(errors.mock.callCount(),1);
  assert.equal(visited,true);
});

test('retention prices follow capped selection order',()=>{
  const p=require('./players.json'),c=p.filter(x=>x.team==='CSK'&&x.status==='Capped'),
    u=p.filter(x=>x.team==='CSK'&&x.status==='Uncapped');
  const quote=rules.retentionQuote([c[0].id,u[0].id,...c.slice(1,5).map(x=>x.id)]);
  assert.deepEqual([c[0],u[0],...c.slice(1,5)].map(x=>quote.prices[x.id]),[18,4,14,11,18,14]);
  assert.equal(quote.total,79);
  assert.throws(()=>rules.retentionQuote(c.slice(0,6).map(x=>x.id)));
  assert.throws(()=>rules.retentionQuote(u.slice(0,3).map(x=>x.id)));
});

test('pool has unique players and capped sets precede uncapped sets',()=>{
  const players=require('./players.json'),map=new Map(players.map(p=>[p.id,p]));
  assert.equal(players.length,350);
  assert.equal(map.size,players.length);
  assert.equal(new Set(players.map(p=>p.name.toLowerCase())).size,players.length);
  const ids=rules.auctionSets.flatMap(s=>s.players);
  assert.equal(new Set(ids).size,players.length);
  assert.ok(players.every(p=>['Capped','Uncapped'].includes(p.status)));
  assert.ok(players.every(p=>Number.isInteger(p.rating)&&p.rating>=1&&p.rating<=100));
  assert.ok(players.filter(p=>p.base===2).every(p=>p.rating>=95));
  let uncapped=false;
  for(const id of ids){
    const p=map.get(id);if(p.status==='Uncapped')uncapped=true;
    if(p.status==='Capped'){assert.equal(uncapped,false);assert.ok([.5,.75,1,1.25,1.5,2].includes(p.base))}
  }
});
test('player ratings use linked IPL records and preserve important IPL players',()=>{
  const pool=require('./players.json'),byId=new Map(pool.map(p=>[p.id,p]));
  assert.equal(pool.length,350);
  for(const id of ['vaibhav-suryavanshi','priyansh-arya','dewald-brevis','ryan-rickelton','ayush-mhatre'])
    assert.ok(byId.has(id),id);
  for(const p of pool){
    if(p.iplStatsSource)assert.match(p.iplStatsSource,/^https:\/\/www\.iplt20\.com\/players\/[a-f0-9-]+\/[^/]+\/stats$/);
    else assert.ok(p.ratingMissing.length,p.name+' must flag missing official data');
  }
  const vaibhav=byId.get('vaibhav-suryavanshi');
  assert.equal(vaibhav.stats.Matches,23);assert.equal(vaibhav.stats.Runs,1028);
  assert.ok(byId.get('travis-head').rating>=85);
  assert.ok(byId.get('heinrich-klaasen').rating>=90);
  assert.equal(byId.get('travis-head').stats.Runs,1556);
  assert.equal(byId.get('heinrich-klaasen').stats.Runs,2104);
});
test('catalog has unique players and local portraits',()=>{
  const players=require('./players.json');
  assert.ok(players.length>=250);
  assert.equal(new Set(players.map(p=>p.id)).size,players.length);
  for(const p of players) {
    assert.ok(['Batter','Bowler','All-rounder','Wicketkeeper'].includes(p.role),p.name+' role');
    assert.ok(fs.existsSync(path.join(__dirname,'public',p.image)),p.name+' portrait');
  }
});
test('new player portraits include reusable licenses and source attribution',()=>{
  const players=require('./players.json'),licensed=players.filter(p=>p.photoCredit);
  assert.ok(licensed.length>0);
  for(const p of licensed){
    assert.equal(p.image,p.photoCredit.image);
    assert.match(p.photoCredit.source,/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
    assert.match(p.photoCredit.license,/^(CC BY(?:-SA)? [1-4]\.0|Public domain|CC0 1\.0)$/);
    assert.ok(p.photoCredit.author);
    assert.ok(fs.existsSync(path.join(__dirname,'public',p.image)));
  }
});

test('Dhoni base price and official franchise logos',()=>{
  assert.equal(require('./players.json').find(p=>p.id==='ms-dhoni').base,2);
  for(const team of require('./teams.json')){
    const svg=fs.readFileSync(path.join(__dirname,'public','logos',team.id+'.svg'),'utf8');
    assert.match(svg,/<svg\b/);
  }
});
async function call(route,body={},token) {
  const res=await fetch(base+'/api/'+route,{method:'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(body)});
  return {status:res.status,data:await res.json()};
}
test('multiplayer auction lifecycle',async(ctx)=>{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  base='http://127.0.0.1:'+server.address().port;
  try {
    const host=await call('create',{name:'Test arena',playerName:'Host',team:'RCB',mode:'mega',squadSize:15,visibility:'public',bots:false});
    assert.equal(host.status,200);
    const {token,room}=host.data, code=room.code;
    assert.equal(room.purse,120);
    assert.equal((await call('network',{code})).status,403);
    const network=await call('network',{code},token);
    assert.equal(network.status,200);
    assert.ok(Array.isArray(network.data.lanUrls));
    assert.equal((await call('rooms')).data.length,1);
    const events=await fetch(base+'/api/events?code='+code+'&token='+token);
    const reader=events.body.getReader();
    const decode=chunk=>new TextDecoder().decode(chunk.value);
    assert.match(decode(await reader.read()),/Test arena/);
    const guest=await call('join',{code,playerName:'Friend',team:'MI'});
    assert.match(decode(await reader.read()),/Friend/);
    await reader.cancel();
    const friend=guest.data.token;
    assert.equal(guest.data.room.members.length,2);
    assert.equal((await call('start',{code},friend)).status,403);
    let started=await call('start',{code},token);
    assert.equal(started.data.phase,'auction');
    assert.equal(started.data.members.length,2);
    assert.equal(started.data.currentSet,'M1');
    assert.ok(started.data.sets.length>4);
    assert.equal(new Set(started.data.sets.flatMap(s=>s.players)).size,require('./players.json').length);
    assert.equal((await call('pause',{code},friend)).status,403);
    assert.equal((await call('pause',{code},token)).data.paused,true);
    assert.equal((await call('bid',{code,amount:2},friend)).status,400);
    assert.equal((await call('resume',{code},token)).data.paused,false);
    assert.equal((await call('bid',{code,amount:999},friend)).status,400);
    const catalog=(await call('catalog')).data;
    const player=catalog.players.find(p=>p.id===started.data.current);
    let bid=await call('bid',{code,amount:player.base},friend);
    assert.equal(bid.data.bid.team,'MI');
    let next=await call('next',{code},token);
    assert.equal(next.data.squads.MI.length,1);
    assert.equal(next.data.balances.MI,120-player.base);
    assert.equal(next.data.sales[0].team,'MI');
    assert.equal(next.data.sales[0].amount,player.base);
    assert.equal(next.data.sales[0].status,'sold');
    let ended=await call('end',{code},token);
    assert.equal(ended.data.phase,'selection');
    assert.equal((await call('xi',{code,ids:[]},token)).status,200);
    let final=await call('xi',{code,ids:ended.data.squads.MI},friend);
    assert.equal(final.data.phase,'finished');
    assert.equal(final.data.standings.length,2);
    assert.equal(final.data.standings[0].team,'MI');
    assert.equal((await fetch(base+'/')).status,200);
    assert.equal((await fetch(base+'/style.css')).status,200);
    const mini=await call('create',{name:'Mini',playerName:'Host',team:'CSK',mode:'mini',purse:60,squadSize:20,visibility:'private',bots:true});
    assert.equal((await call('rooms')).data.length,0);
    const c=mini.data.room.code, t=mini.data.token;
    assert.equal(mini.data.room.purse,120);
    assert.equal((await call('start',{code:c},t)).status,400);
    const capped=catalog.players.filter(p=>p.team==='CSK'&&p.status==='Capped'),
      uncapped=catalog.players.filter(p=>p.team==='CSK'&&p.status==='Uncapped');
    const foreignTeam=catalog.players.find(p=>p.team!=='CSK'&&p.previousTeams?.includes('CSK'));
    assert.ok(foreignTeam);
    assert.equal((await call('retain',{code:c,ids:[foreignTeam.id]},t)).status,400);
    assert.equal((await call('retain',{code:c,ids:capped.slice(0,6).map(p=>p.id)},t)).status,400);
    assert.equal((await call('retain',{code:c,ids:uncapped.slice(0,3).map(p=>p.id)},t)).status,400);
    const selected=[...capped.slice(0,5),uncapped[0]];
    const fullRetention=await call('retain',{code:c,ids:selected.map(p=>p.id)},t);
    assert.equal(fullRetention.status,200);
    assert.equal(fullRetention.data.balances.CSK,41);
    assert.equal(fullRetention.data.squads.CSK.length,6);
    assert.equal(fullRetention.data.retentionConfirmed,true);
    const bots=await call('start',{code:c},t);
    assert.equal(bots.data.members.length,10);
    assert.equal(bots.data.mode,'mini');
    assert.equal(bots.data.total,catalog.players.length-bots.data.sales.filter(s=>s.status==='retained').length);
    assert.ok(selected.every(p=>bots.data.sets.some(s=>s.players.includes(p.id))));
    assert.deepEqual(selected.map(p=>bots.data.sales.find(s=>s.player===p.id).amount),[18,14,11,18,14,4]);
    assert.ok(!selected.some(p=>bots.data.current===p.id));
    for(const m of bots.data.members.filter(m=>m.bot)){
      assert.equal(m.retentionConfirmed,true);
      const ids=bots.data.squads[m.team],sales=bots.data.sales.filter(s=>s.team===m.team&&s.status==='retained');
      assert.equal(ids.length,sales.length);assert.ok(ids.length<=6);
      assert.equal(bots.data.balances[m.team],120-sales.reduce((sum,s)=>sum+s.amount,0));
      assert.ok(ids.every(id=>catalog.players.find(p=>p.id===id).team===m.team));
    }
    const waiting=await call('create',{mode:'mini',squadSize:15,team:'RCB'});
    const wc=waiting.data.room.code,wt=waiting.data.token;
    const joiner=await call('join',{code:wc,team:'MI'});
    await call('retain',{code:wc,ids:[]},wt);
    assert.equal((await call('start',{code:wc},wt)).status,400);
    assert.equal((await call('retain',{code:wc,ids:[]},joiner.data.token)).status,200);
    assert.equal((await call('start',{code:wc},wt)).data.phase,'auction');
    assert.equal((await call('settings',{code:c,bots:false},t)).status,403);
    const mega25=await call('create',{mode:'mega',squadSize:25,megaPurse:150});
    assert.equal(mega25.data.room.purse,150);
    assert.equal(mega25.data.room.overseasLimit,8);
    assert.equal((await call('create',{mode:'mega',squadSize:25,megaPurse:130})).status,400);
    assert.equal((await call('create',{mode:'mega',squadSize:15})).data.room.overseasLimit,6);
    const chat=await call('chat',{code:c,text:'Ready to bid!'},t);
    assert.equal(chat.data.chat[0].text,'Ready to bid!');
    const pool=require('./players.json');
    await ctx.test('RTM matches the winning bid and consumes one card',async()=>{
    const rtmRoom=await call('create',{name:'RTM test',team:'RCB',mode:'mega',squadSize:15,rtm:true,rtmCards:2,unsold:true,overseas:true});
    const rc=rtmRoom.data.room.code, rt=rtmRoom.data.token;
    assert.equal(rtmRoom.data.room.rtmRemaining.RCB,2);
    const reaction=await call('reaction',{code:rc,reaction:'🔥'},rt);
    assert.equal(reaction.data.chat[0].text,'🔥');
    const opponent=await call('join',{code:rc,team:'MI'});
    const ot=opponent.data.token;
    let state=(await call('start',{code:rc},rt)).data;
    for(let i=0;i<220&&!['RCB','MI'].includes(pool.find(p=>p.id===state.current)?.team);i++)
      state=(await call('next',{code:rc},rt)).data;
    const current=pool.find(p=>p.id===state.current);
    assert.ok(['RCB','MI'].includes(current.team));
    const ownerToken=current.team==='RCB'?rt:ot, bidderToken=current.team==='RCB'?ot:rt;
    await call('bid',{code:rc,amount:current.base},bidderToken);
    state=(await call('next',{code:rc},rt)).data;
    assert.equal(state.rtm.team,current.team);
    assert.ok(state.rtm.deadline-Date.now()<=10000&&state.rtm.deadline-Date.now()>8000);
    assert.equal((await call('rtm',{code:rc,action:'use'},bidderToken)).status,403);
    state=(await call('rtm',{code:rc,action:'use'},ownerToken)).data;
    assert.equal(state.rtm.stage,'buyer');
    assert.ok(state.rtm.deadline-Date.now()>28000&&state.rtm.deadline-Date.now()<=30000);
    assert.equal((await call('rtm',{code:rc,action:'accept'},ownerToken)).status,403);
    assert.equal((await call('rtm',{code:rc,action:'raise',amount:999},bidderToken)).status,400);
    const finalPrice=Math.round((current.base+.2)*100)/100;
    state=(await call('rtm',{code:rc,action:'raise',amount:finalPrice},bidderToken)).data;
    assert.equal(state.rtm.stage,'final');
    assert.ok(state.rtm.deadline-Date.now()>28000&&state.rtm.deadline-Date.now()<=30000);
    state=(await call('rtm',{code:rc,action:'accept'},ownerToken)).data;
    assert.equal(state.sales.find(s=>s.player===current.id).team,current.team);
    assert.equal(state.sales.find(s=>s.player===current.id).amount,finalPrice);
    assert.equal(state.sales.find(s=>s.player===current.id).rtm,true);
    assert.equal(state.rtmRemaining[current.team],1);
    });
    const increments=await call('create',{name:'Bid steps',team:'RCB',mode:'mega',squadSize:15});
    const ic=increments.data.room.code,it=increments.data.token;
    const other=await call('join',{code:ic,team:'MI'});
    const tokens=[it,other.data.token];
    const initial=(await call('start',{code:ic},it)).data;
    let amount=pool.find(p=>p.id===initial.current).base;
    for(let i=0;amount<21;i++){
      if(i)amount=Math.round((amount+(amount<10?.2:amount<=20?.25:.5))*100)/100;
      const result=await call('bid',{code:ic,amount},tokens[i%2]);
      assert.equal(result.status,200);
      assert.ok(result.data.deadline-Date.now()<=10000);
    }
    await ctx.test('overseas cap and unsold second round',async()=>{
      const created=await call('create',{name:'Rules test',team:'RCB',mode:'mega',squadSize:15,unsold:true,overseas:true});
      const code=created.data.room.code,host=created.data.token;
      await call('join',{code,team:'MI'});
      let s=(await call('start',{code},host)).data,foreign=0,capChecked=false;
      for(let i=0;i<pool.length+2&&s.round!==2;i++){
        const p=pool.find(x=>x.id===s.current);
        if(p.country!=='India'){
          const result=await call('bid',{code,amount:p.base},host);
          if(foreign<6){assert.equal(result.status,200);foreign++}
          else {assert.equal(result.status,400);capChecked=true}
        }
        s=(await call('next',{code},host)).data;
      }
      assert.equal(foreign,6);assert.ok(capChecked);
      assert.equal(s.round,2);assert.equal(s.currentSet,'UNS');
      for(let i=0;i<pool.length&&pool.find(x=>x.id===s.current)?.country!=='India';i++)
        s=(await call('next',{code},host)).data;
      const id=s.current,p=pool.find(x=>x.id===id);
      assert.ok(p&&s.sales.some(x=>x.player===id&&x.status==='unsold'));
      assert.equal((await call('bid',{code,amount:p.base},host)).status,200);
      // A second-round sale replaces the unsold result.
      s=(await call('next',{code},host)).data;
      assert.equal(s.sales.filter(x=>x.player===id).length,1);
      assert.equal(s.sales.find(x=>x.player===id).status,'sold');
    });
  } finally {
    await new Promise(resolve=>server.close(resolve));
    if(fs.existsSync(process.env.ARENA_DATA_FILE))fs.unlinkSync(process.env.ARENA_DATA_FILE);
    fs.rmdirSync(dir);
  }
});
