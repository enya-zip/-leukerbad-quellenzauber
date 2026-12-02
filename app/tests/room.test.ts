
import { SELF } from "cloudflare:test";
import { describe, expect, it } from "vitest";
import { meta } from "../src/logic.js";
let seq=0;
async function open(room:string){
 const res=await SELF.fetch("https://game.test/ws/"+room,{headers:{Upgrade:"websocket"}});
 expect(res.status).toBe(101);
 const ws=res.webSocket!;ws.accept();
 const frames:any[]=[];ws.addEventListener("message",(e:MessageEvent)=>{if(typeof e.data==="string"&&e.data!=="__pong")try{frames.push(JSON.parse(e.data))}catch{}});
 return {ws,frames,send:(m:unknown)=>ws.send(JSON.stringify(m)),next:async(pred:(f:any)=>boolean)=>{for(let i=0;i<150;i++){const j=frames.findIndex(pred);if(j>=0)return frames.splice(j,1)[0];await scheduler.wait(10);}throw Error("No matching frame: "+JSON.stringify(frames));}};
}
const unique=()=> "solo-test-"+(++seq)+"-"+crypto.randomUUID().slice(0,8);
describe("single-player room protocol",()=>{
 it("starts a private seat and persists the chosen mission across reconnects",async()=>{
  const room=unique(),a=await open(room);
  a.send({type:"join",playerId:"alice"});
  const first=await a.next(f=>f.type==="state");expect(first.seats).toEqual(["alice"]);expect(first.status).toBe("playing");expect(first.meta.game).toBe(meta.game);
  a.send({type:"action",action:{type:"start",level:3,seed:319}});
  const started=await a.next(f=>f.type==="state"&&f.view?.phase==="play");expect(started.view.level).toBe(3);
  a.ws.close();
  const b=await open(room);b.send({type:"join",playerId:"alice"});
  const resumed=await b.next(f=>f.type==="state");expect(resumed.seats).toEqual(["alice"]);expect(resumed.view.level).toBe(3);b.ws.close();
 });
 it("rejects actions from a spectator and allows the owner to reset",async()=>{
  const room=unique(),a=await open(room);a.send({type:"join",playerId:"alice"});await a.next(f=>f.type==="state");
  const b=await open(room);b.send({type:"join",playerId:"bob"});const spectator=await b.next(f=>f.type==="state");expect(spectator.seats).toEqual(["alice"]);
  b.send({type:"action",action:{type:"start",level:1,seed:2}});const denied=await b.next(f=>f.type==="error");expect(denied.error).toBe("spectators cannot act");
  a.send({type:"action",action:{type:"start",level:2,seed:2}});await a.next(f=>f.type==="state"&&f.view?.level===2);
  a.send({type:"reset"});const reset=await a.next(f=>f.type==="state"&&f.view?.phase==="lobby");expect(reset.view.level).toBe(1);a.ws.close();b.ws.close();
 });
 it("requires a websocket upgrade",async()=>{expect((await SELF.fetch("https://game.test/ws/room")).status).toBe(426)});
});
