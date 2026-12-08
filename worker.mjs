import {Room} from './room.mjs';
const json=(value,status=200)=>Response.json(value,{status,headers:{'Cache-Control':'no-store','Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'Content-Type','Access-Control-Allow-Methods':'GET,POST,OPTIONS'}});
const randomToken=()=>crypto.randomUUID()+crypto.randomUUID();
const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export default {
  async fetch(request,env){
    const url=new URL(request.url);
    if(request.method==='OPTIONS')return json({});
    if(url.pathname==='/api/health')return json({ok:true,protocol:6});
    if(url.pathname==='/api/rooms'&&request.method==='POST'){
      let body;try{body=await request.json()}catch{return json({error:'Choose a country first.'},400)}
      if(!body||typeof body!=='object'||Array.isArray(body)||!Number.isInteger(body.level)||body.level<1||body.level>31)return json({error:'Invalid country.'},400);
      for(let attempt=0;attempt<5;attempt++){
        const code=Array.from(crypto.getRandomValues(new Uint8Array(6)),v=>alphabet[v%alphabet.length]).join('');
        const stub=env.ROOMS.get(env.ROOMS.idFromName(code));
        const res=await stub.fetch(new Request('https://room/create',{method:'POST',body:JSON.stringify({level:body.level,preset:body.preset,token:randomToken()})}));
        if(res.ok)return json({code,...await res.json()});
      }return json({error:'Please try creating your room again.'},503);
    }
    const match=url.pathname.match(/^\/api\/rooms\/([A-Z2-9]{6})\/(join|socket)$/);
    if(match){const stub=env.ROOMS.get(env.ROOMS.idFromName(match[1]));if(match[2]==='join'&&request.method==='POST'){const res=await stub.fetch(new Request('https://room/join',{method:'POST',body:JSON.stringify({token:randomToken()})}));return json(await res.json(),res.status)}if(match[2]==='socket'&&request.headers.get('Upgrade')?.toLowerCase()==='websocket')return stub.fetch(request)}
    if(url.pathname.startsWith('/api/'))return json({error:'Not found.'},404);
    return env.ASSETS.fetch(request);
  }
};
export class TowerRoom{
  constructor(ctx){
    this.ctx=ctx;
    this.ready=ctx.blockConcurrencyWhile(async()=>{this.room=new Room(await ctx.storage.get('room')||null,{
      now:()=>Date.now(),save:s=>ctx.storage.put('room',s),alarm:at=>ctx.storage.setAlarm(at),
      connected:seat=>this.sockets(seat).length>0,
      send:(seat,m)=>{for(const ws of this.sockets(seat))try{ws.send(JSON.stringify(m))}catch{}},
      close:seat=>{for(const ws of this.sockets(seat))try{ws.close(1000,'Room closed')}catch{}}
    })});
  }
  sockets(seat){return this.ctx.getWebSockets('seat'+seat).filter(ws=>ws.readyState===1)}
  async fetch(request){
    await this.ready;const url=new URL(request.url);
    if(url.pathname==='/create'||url.pathname==='/join'){
      const b=await request.json(),result=url.pathname==='/create'?this.room.create(b.level,b.token,b.preset):this.room.join(b.token);return json(result,result.status||200);
    }
    const seat=this.room.seat(url.searchParams.get('token'));if(seat<0||this.room.state.phase==='closed'||Date.now()>=this.room.state.expires)return json({error:'Invalid or expired room session.'},403);
    for(const old of this.sockets(seat))old.close(1000,'Replaced by your new connection');
    const pair=new WebSocketPair(),[client,server]=Object.values(pair);this.ctx.acceptWebSocket(server,['seat'+seat]);server.serializeAttachment({seat});this.room.connect(seat);return new Response(null,{status:101,webSocket:client});
  }
  async webSocketMessage(ws,data){await this.ready;if(typeof data!=='string'||data.length>65536){ws.close(1009,'Message too large');return}let m;try{m=JSON.parse(data)}catch{return}this.room.message(ws.deserializeAttachment().seat,m)}
  async webSocketClose(ws){await this.ready;const seat=ws.deserializeAttachment().seat;try{ws.close()}catch{}if(!this.sockets(seat).length)this.room.disconnect(seat)}
  async webSocketError(ws){await this.webSocketClose(ws)}
  async alarm(){await this.ready;this.room.alarm()}
}
