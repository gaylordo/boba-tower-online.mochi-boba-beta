import {matchSettings,DARK_TEA_TIMING} from './match-settings.mjs';
// Shared by the Cloudflare adapter and the local development server.
// Casual friend matches: the server owns seats, timing, casts and outcomes;
// each client owns its own Matter simulation. This is not ranked anti-cheat.
export const PROTOCOL=6;
const EMOTES=new Set(['nice','oops','sorry','angry']);
const emptyStats=()=>({bestHeight:0,falls:0,spellsUsed:0,landings:0,seconds:0});
function countryRoute(fixed=[]){const choices=Array.from({length:31},(_,i)=>i+1).filter(n=>!fixed.includes(n));for(let i=choices.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[choices[i],choices[j]]=[choices[j],choices[i]]}return Array.from({length:3},(_,i)=>fixed[i]||choices.pop())}
function newSeries(firstCountry,preset='standard'){const route=countryRoute(Number.isInteger(firstCountry)&&firstCountry>=1&&firstCountry<=31?[firstCountry]:[]);return {preset,rule:'tower',rules:ruleSettings(preset),baseLevel:route[0],route,round:1,wins:[0,0],over:false,champion:null,history:[],totals:[emptyStats(),emptyStats()]}}
function ruleSettings(preset){return {...matchSettings(preset),type:'tower'}}
const DARK=new Set(['autoRotate','bubble','large','fastBrick','mist','ice','mystery','rotated','slowDown','ghosts','super','superDuper']);
const LIGHT=new Set(['shield','extraLife','ivy','towerPiece','petrify','undo','autoBuild']);
const SHAPES=new Set(['I','O','T','S','Z','J','L']);
const finite=(v,min,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
export function cleanSnapshot(s){
  if(!s||!finite(s.seq,0,1e12)||!Number.isInteger(s.seq)||!finite(s.height,0,100000)||!Number.isInteger(s.lives)||s.lives<0||s.lives>5||!finite(s.stable,0,10)||!finite(s.camera,-100000,2000)||!finite(s.viewport,400,2000)||(s.next!==null&&!SHAPES.has(s.next))||!Array.isArray(s.spells)||s.spells.length!==2||s.spells.some(k=>k!==null&&!DARK.has(k)&&!LIGHT.has(k))||!Array.isArray(s.cells)||s.cells.length>900)return null;
  if(s.active!==null&&(!Number.isSafeInteger(s.active)||s.active<0))return null;
  if(s.finishTarget!=null&&(!Number.isSafeInteger(s.finishTarget)||s.finishTarget<0))return null;
  if(s.packed!=null&&(!Number.isInteger(s.packed)||!finite(s.packed,0,10000)))return null;const stats={bestHeight:s.bestHeight??s.height,falls:s.falls??Math.max(0,3-s.lives),spellsUsed:s.spellsUsed??0,landings:s.landings??0};
  if(!finite(stats.bestHeight,0,100000)||!['falls','spellsUsed','landings'].every(k=>Number.isInteger(stats[k])&&finite(stats[k],0,10000)))return null;
  const cells=[];
  for(const c of s.cells){if(!Array.isArray(c)||c.length!==7||!finite(c[0],-1000,1500)||!finite(c[1],-100000,2000)||!finite(c[2],-1e6,1e6)||!SHAPES.has(c[3])||!finite(c[4],.1,3)||!Number.isInteger(c[5])||c[5]<0||c[5]>7||typeof c[6]!=='boolean')return null;cells.push(c)}
  return {packed:s.packed??0,seq:s.seq,height:s.height,lives:s.lives,stable:s.stable,camera:s.camera,viewport:s.viewport,next:s.next,active:s.active,finishTarget:s.finishTarget??null,spells:s.spells.slice(),...stats,cells};
}
export class Room{
  constructor(state=null,io){this.state=state;this.io=io;this.snapshots=[null,null];this.lastFrames=[[],[]];this.pending=new Map(state?.pending||[]);this.lastAction=[0,0];if(state){state.attackReadyAt??=[0,0];state.shields??=[false,false];state.showdown??=false;state.series??=newSeries(state.level);if(state.series.rule!=='tower'){state.series=newSeries(state.series.baseLevel||state.level,state.series.preset);state.phase='lobby';state.ready=[false,false];state.pending=[];this.pending.clear()}if(!state.series.route){const fixed=[];for(const row of state.series.history)if(row.round>=1&&row.round<=3)fixed[row.round-1]=row.level;fixed[state.series.round-1]=state.level;state.series.route=countryRoute(fixed);state.series.baseLevel=state.series.route[0]}state.emoteAt??=[0,0];state.holdNotBefore??=[0,0];state.roundStats??=[emptyStats(),emptyStats()]}}
  now(){return this.io.now()}
  persist(){if(this.state)this.state.pending=[...this.pending];this.io.save(this.state)}
  send(seat,msg){this.io.send(seat,{...msg,serverNow:this.now()})}
  broadcast(msg){for(let seat=0;seat<2;seat++)this.send(seat,msg)}
  create(level,token,preset='standard'){if(this.state)return {error:'Room already exists.',status:409};const series=newSeries(level,preset);this.state={shields:[false,false],showdown:false,level:series.route[0],series,roundStats:[emptyStats(),emptyStats()],emoteAt:[0,0],holdNotBefore:[0,0],phase:'lobby',tokens:[token,null],ready:[false,false],away:[false,false],match:0,startAt:0,deadline:0,created:this.now(),expires:this.now()+86400000};this.persist();this.io.alarm(this.state.expires);return {seat:0,token}}
  join(token){const s=this.state;if(!s||this.now()>s.expires)return {error:'Room not found or expired. Ask your friend for a new code.',status:404};if(s.tokens[1])return {error:'This room already has two players.',status:409};if(s.phase!=='lobby')return {error:'This match has already started.',status:409};s.tokens[1]=token;this.persist();this.lobby();return {seat:1,token,level:s.level}}
  seat(token){return this.state?.tokens.findIndex(t=>t&&t===token)??-1}
  lobby(){const s=this.state;this.broadcast({type:'lobby',level:s.level,series:s.series,ready:s.ready,connected:[this.io.connected(0),this.io.connected(1)],match:s.match})}
  result(){const s=this.state;return {type:'result',winner:s.winner,reason:s.reason,series:s.series,summary:s.summary,match:s.match}}
  connect(seat){const s=this.state;if(!s)return;this.send(seat,{type:'welcome',protocol:PROTOCOL,seat,level:s.level,series:s.series,phase:s.phase,match:s.match,startAt:s.startAt,shields:s.shields,showdown:s.showdown});if(this.snapshots[1-seat])this.send(seat,{type:'snapshot',snapshot:this.snapshots[1-seat],match:s.match});if(s.phase==='lobby'||s.phase==='ended'){this.lobby();if(s.phase==='ended')this.send(seat,this.result())}else if(s.phase==='paused'){this.send(seat,{type:'paused',deadline:s.deadline,match:s.match});this.tryResume()}else this.send(seat,{type:'start',match:s.match,startAt:s.startAt,level:s.level,series:s.series,seed:s.seed,shields:s.shields,showdown:s.showdown,resume:true});}
  begin(){const s=this.state;if(s.phase==='ended'){if(s.series.over)s.series=newSeries(s.series.baseLevel,s.series.preset,s.series);else if(s.winner!==null)s.series.round++}s.series.rule='tower';s.series.rules=ruleSettings(s.series.preset);s.level=s.series.route[s.series.round-1];s.shields=[false,false];s.recoverUntil=[0,0];s.attackReadyAt=[0,0];s.showdown=false;s.match++;s.seed=((this.now()^Math.floor(Math.random()*0xffffffff))>>>0)||1;s.phase='playing';s.ready=[false,false];s.away=[false,false];s.startAt=this.now()+3000;s.playedMs=0;s.roundStats=[emptyStats(),emptyStats()];s.liveAt=s.startAt;s.holdNotBefore=[0,0];s.emoteAt=[0,0];s.deadline=0;s.winner=undefined;this.snapshots=[null,null];this.lastFrames=[[],[]];this.pending.clear();this.persist();this.broadcast({type:'start',match:s.match,startAt:s.startAt,level:s.level,series:s.series,seed:s.seed,resume:false});this.io.alarm(s.expires)}
  reject(seat,text){this.send(seat,{type:'error',message:text})}
  message(seat,m){
    const s=this.state;if(!s||!m||typeof m!=='object')return;
    if(m.type==='ping'){this.send(seat,{type:'pong',sent:m.sent});return}
    if(m.type==='leave'){this.leave(seat);return}
    if(m.type==='ready'){
      if(!['lobby','ended'].includes(s.phase))return;
      s.ready[seat]=!!m.ready;this.persist();this.lobby();if(s.ready.every(Boolean)&&this.io.connected(0)&&this.io.connected(1))this.begin();return;
    }
    if(m.match!==s.match)return;
    if(m.type==='away'){s.away[seat]=!!m.away;if(s.away[seat])this.pause();else this.tryResume();this.persist();return}
    if(s.phase!=='playing'||this.now()<s.startAt)return;
    if(m.type==='emote'){if(!EMOTES.has(m.key)||this.now()-(s.emoteAt[seat]||0)<3000)return;s.emoteAt[seat]=this.now();this.persist();this.broadcast({type:'emote',seat,key:m.key,match:s.match});return}
    for(const [id,cast]of this.pending)if(this.now()-cast.at>2500){this.send(cast.from,{type:'cast-result',id:cast.clientId,ok:false,match:s.match});this.pending.delete(id)}
    if(m.type==='snapshot'){
      const times=this.lastFrames[seat],now=this.now();while(times.length&&times[0]<now-1000)times.shift();if(times.length>=25)return;times.push(now);
      const snap=cleanSnapshot(m.snapshot);if(!snap||snap.seq<=(this.snapshots[seat]?.seq??-1))return;const previous=this.snapshots[seat],floor=s.roundStats[seat];for(const key of ['bestHeight','falls','spellsUsed','landings'])snap[key]=Math.max(snap[key],previous?.[key]||0,floor[key]);snap.bestHeight=Math.max(snap.bestHeight,snap.height);this.snapshots[seat]=snap;this.send(1-seat,{type:'snapshot',snapshot:snap,match:s.match});
      const rules=s.series.rules||{},complete=snap.height>=(rules.targetHeight??(600+(s.level-1)*50));
      if(!s.showdown&&snap.lives>0&&snap.height>=(rules.targetHeight??(600+(s.level-1)*50))*.7){s.showdown=true;this.persist();this.broadcast({type:'showdown',match:s.match})}
      if(snap.lives===0)this.end(1-seat,'hearts');else if(complete&&snap.stable>=3&&this.now()-s.startAt>=3000&&this.now()>=(s.holdNotBefore[seat]||0)&&![...this.pending.values()].some(c=>c.from!==seat))this.end(seat,'height');return;
    }
    if(m.type==='cast'){
      const own=this.snapshots[seat],other=this.snapshots[1-seat],now=this.now();
      if(DARK.has(m.key)&&now<(s.recoverUntil?.[1-seat]||0)){this.send(seat,{type:'cast-result',id:m.id,ok:false,recovering:true,retryAfterMs:s.recoverUntil[1-seat]-now,match:s.match});return}
      if(DARK.has(m.key)&&now<(s.attackReadyAt?.[seat]||0)){this.send(seat,{type:'cast-result',id:m.id,ok:false,cooldown:true,retryAfterMs:s.attackReadyAt[seat]-now,match:s.match});return}
      for(const [id,cast]of this.pending)if(now-cast.at>2500){this.send(cast.from,{type:'cast-result',id:cast.clientId,ok:false,match:s.match});this.pending.delete(id)}
      if(m.key==='shield'){
        const valid=typeof m.id==='string'&&/^\d{1,12}$/.test(m.id)&&[0,1].includes(m.slot)&&own?.spells[m.slot]==='shield'&&!s.shields[seat]&&now-this.lastAction[seat]>=250&&![...this.pending.values()].some(c=>c.from===seat);
        if(valid){s.shields[seat]=true;this.lastAction[seat]=now;this.consumeSpell(seat,m.slot);this.persist();this.broadcast({type:'shield-state',seat,active:true,match:s.match})}this.send(seat,{type:'cast-result',id:m.id,ok:!!valid,match:s.match});return;
      }
      const finishing=other?.stable>0&&other.height>=(s.series.rules?.targetHeight??(600+(s.level-1)*50))&&other.finishTarget!=null;
      const target=finishing?other.finishTarget:other?.active;
      if(typeof m.id!=='string'||!/^\d{1,12}$/.test(m.id)||this.pending.has(m.id+':'+seat)||!DARK.has(m.key)||![0,1].includes(m.slot)||own?.spells[m.slot]!==m.key||target==null||target!==m.target||now-this.lastAction[seat]<250||[...this.pending.values()].some(c=>c.from===seat)){this.send(seat,{type:'cast-result',id:m.id,ok:false,match:s.match});return}
      
      if(s.shields[1-seat]){s.shields[1-seat]=false;s.recoverUntil??=[0,0];s.recoverUntil[1-seat]=now+DARK_TEA_TIMING.recovery*1000;s.attackReadyAt??=[0,0];s.attackReadyAt[seat]=now+DARK_TEA_TIMING.cooldown*1000;this.lastAction[seat]=now;this.consumeSpell(seat,m.slot);this.persist();this.broadcast({type:'shield-state',seat:1-seat,active:false,blocked:m.key,match:s.match});this.send(seat,{type:'cast-result',id:m.id,ok:true,blocked:true,match:s.match});return}
      this.send(seat,{type:'cast-launched',id:m.id,key:m.key,match:s.match});const id=m.id+':'+seat;this.pending.set(id,{from:seat,key:m.key,slot:m.slot,at:now,clientId:m.id,finishing,spellsBefore:own.spellsUsed});this.lastAction[seat]=now;this.persist();const trailing=other.height-own.height>=100||own.height<other.height&&own.lives<other.lives,effectKey=!trailing&&m.key==='super'?'fastBrick':!trailing&&m.key==='superDuper'?'mystery':m.key;this.send(1-seat,{type:'attack',id,key:effectKey,target:m.target,finishing,match:s.match});return;
    }
    if(m.type==='attack-ack'){
      const cast=this.pending.get(m.id);if(!cast||cast.from===seat)return;this.pending.delete(m.id);if(m.ok){s.recoverUntil??=[0,0];s.recoverUntil[seat]=this.now()+DARK_TEA_TIMING.recovery*1000;s.attackReadyAt??=[0,0];s.attackReadyAt[cast.from]=this.now()+DARK_TEA_TIMING.cooldown*1000;s.roundStats[cast.from].spellsUsed=Math.max(s.roundStats[cast.from].spellsUsed,this.snapshots[cast.from]?.spellsUsed||cast.spellsBefore||0)+1;if(this.snapshots[cast.from]){this.snapshots[cast.from].spells[cast.slot]=null;this.snapshots[cast.from].spellsUsed=s.roundStats[cast.from].spellsUsed;}if(cast.finishing){s.holdNotBefore[seat]=this.now()+3000;if(this.snapshots[seat])this.snapshots[seat].stable=0;this.broadcast({type:'hold-interrupted',seat,match:s.match})}}this.persist();this.send(cast.from,{type:'cast-result',id:cast.clientId,ok:!!m.ok,match:s.match});return;
    }
  }
  consumeSpell(seat,slot){const s=this.state,snap=this.snapshots[seat];s.roundStats[seat].spellsUsed=Math.max(s.roundStats[seat].spellsUsed,snap?.spellsUsed||0)+1;if(snap){snap.spells[slot]=null;snap.spellsUsed=s.roundStats[seat].spellsUsed}}
  pause(){const s=this.state;if(!['playing','paused'].includes(s.phase))return;if(s.phase!=='paused'){for(const [id,cast]of this.pending)this.send(cast.from,{type:'cast-result',id:cast.clientId,ok:false,cancelled:true,match:s.match});this.pending.clear();s.pauseAt=this.now();s.playedMs=(s.playedMs||0)+Math.max(0,this.now()-(s.liveAt??this.now()));s.liveAt=null;s.phase='paused';s.deadline=this.now()+20000;this.persist();this.broadcast({type:'paused',deadline:s.deadline,match:s.match});this.io.alarm(s.deadline)}}
  disconnect(seat){if(!this.state)return;if(this.state.phase==='lobby'||this.state.phase==='ended'){this.state.ready[seat]=false;this.persist();this.lobby()}else this.pause()}
  tryResume(){const s=this.state;if(s.phase!=='paused'||s.away.some(Boolean)||!this.io.connected(0)||!this.io.connected(1))return;const pausedAt=s.pauseAt??this.now(),shift=Math.max(0,this.now()-pausedAt)+1000;for(const key of ['attackReadyAt','recoverUntil'])if(s[key])s[key]=s[key].map(until=>until>pausedAt?until+shift:until);s.pauseAt=null;s.phase='playing';s.deadline=0;s.startAt=this.now()+1000;s.liveAt=s.startAt;this.persist();this.broadcast({type:'start',match:s.match,level:s.level,series:s.series,seed:s.seed,shields:s.shields,showdown:s.showdown,startAt:s.startAt,resume:true});this.io.alarm(s.expires)}
  leave(seat){const s=this.state;if(!s)return;if(['playing','paused'].includes(s.phase))this.end(1-seat,'left');else if(seat===0){s.phase='closed';this.broadcast({type:'closed',message:'The host closed this room.'});this.io.close(0);this.io.close(1)}else{s.tokens[1]=null;s.ready=[false,false];this.io.close(1);this.lobby()}this.persist()}
  end(winner,reason){
    const s=this.state;if(!['playing','paused'].includes(s.phase))return;
    const seconds=Math.max(0,Math.round(((s.playedMs||0)+(s.phase==='playing'?Math.max(0,this.now()-(s.liveAt??this.now())):0))/1000));
    const stats=[0,1].map(seat=>{const snap=this.snapshots[seat];return {bestHeight:Math.round(snap?.bestHeight||snap?.height||0),falls:snap?.falls||0,spellsUsed:Math.max(snap?.spellsUsed||0,s.roundStats[seat].spellsUsed),landings:snap?.landings||0,seconds}});
    for(let seat=0;seat<2;seat++){const total=s.series.totals[seat],row=stats[seat];total.bestHeight=Math.max(total.bestHeight,row.bestHeight);for(const k of ['falls','spellsUsed','landings','seconds'])total[k]+=row[k]}
    if(winner!==null)s.series.wins[winner]++;
    if(winner!==null&&['left','disconnected'].includes(reason))s.series.wins[winner]=2;
    s.series.over=s.series.wins.some(n=>n>=2);s.series.champion=s.series.over?s.series.wins.findIndex(n=>n>=2):null;
    s.series.history.push({round:s.series.round,level:s.level,winner,reason,stats});s.series.history=s.series.history.slice(-12);
    s.summary={round:s.series.round,level:s.level,stats,seconds};s.phase='ended';s.winner=winner;s.reason=reason;s.ready=[false,false];s.deadline=0;this.pending.clear();this.persist();this.broadcast(this.result());this.io.alarm(s.expires);
  }
  alarm(){const s=this.state;if(!s)return;if(this.now()>=s.expires){s.phase='closed';this.persist();this.broadcast({type:'closed',message:'This room expired. Create a new tower date.'});this.io.close(0);this.io.close(1);return}if(s.phase==='paused'&&this.now()>=s.deadline){const missing=[0,1].filter(i=>!this.io.connected(i)||s.away[i]);this.end(missing.length===1?1-missing[0]:null,'disconnected')}else this.io.alarm(s.expires)}
}
