
import {describe,expect,it} from "vitest";
import * as game from "../src/logic.js";
describe("mission rules",()=>{
 it("is deterministic, immutable and only accepts the seated player",()=>{
  const initial=game.setup(["alice"]),before=JSON.stringify(initial),action={type:"start",level:7,seed:20261101};
  expect(game.validateAction(initial,"bob",action).ok).toBe(false);
  expect(game.validateAction(initial,"alice",action).ok).toBe(true);
  const a=game.applyAction(initial,"alice",action),b=game.applyAction(initial,"alice",action);
  expect(a).toEqual(b);expect(JSON.stringify(initial)).toBe(before);expect(game.isGameOver(a).over).toBe(false);
  expect(game.validateAction(a,"alice",{type:"unknown"}).ok).toBe(false);
 });
 it("rejects invalid missions and pauses further moves",()=>{
  const s=game.setup(["alice"]);
  expect(game.validateAction(s,"alice",{type:"start",level:99,seed:1}).ok).toBe(false);
  const started=game.applyAction(s,"alice",{type:"start",level:1,seed:1});
  const paused=game.applyAction(started,"alice",{type:"pause",value:true});
  expect(game.validateAction(paused,"alice",{type:"check"}).ok).toBe(false);
  expect(game.validateAction(paused,"alice",{type:"pause",value:false}).ok).toBe(true);
 });
});
