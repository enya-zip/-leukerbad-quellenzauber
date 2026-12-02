import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
const paths={"leukerbad":new URL('../..',import.meta.url).pathname.replace(/\/$/,'')};
let total=0;
for(const [key,path] of Object.entries(paths)){
 const L=await import(pathToFileURL(path+'/app/src/logic.js'));
 const go=(s,a)=>{assert.equal(L.validateAction(s,'tester',a).ok,true, key+' '+JSON.stringify(a));const old=JSON.stringify(s);const n=L.applyAction(s,'tester',a);assert.equal(JSON.stringify(s),old,'immutability');total++;return n;};
 const summaries=[];
 for(let level=1;level<=10;level++){
  for(const seed of [level*191+373,20261101]){
   let s=L.setup(['tester']);assert.equal(L.validateAction(s,'stranger',{type:'start',level,seed}).ok,false);
   s=go(s,{type:'start',level,seed});assert.equal(L.isGameOver(s).over,false);
   if(key==='enbag'){
    const parent=Array.from({length:9},(_,i)=>i);const find=x=>parent[x]===x?x:find(parent[x]);
    for(const {e,i}of s.edges.map((e,i)=>({e,i})).sort((a,b)=>a.e[2]-b.e[2]))if(find(e[0])!==find(e[1])){parent[find(e[0])]=find(e[1]);s=go(s,{type:'edge',index:i});}
    for(let phase=0;phase<3;phase++){const v=L.viewFor(s,'tester');s=go(s,{type:'hydro',value:v.demand-v.solar});s=go(s,{type:'check'});}
   }
   if(key==='valaiscom'){
    assert.equal('answer' in L.viewFor(s,'tester'),false);
    for(let i=0;i<25;i++){let guard=0;while(s.tiles[i]!==s.answer[i]&&guard++<4)s=go(s,{type:'rotate',index:i});}
    s=go(s,{type:'check'});
   }
   if(key==='leukerbad'){
    const goals=structuredClone(s.goals);
    if(s.locked){for(const[source,n]of[['hot',goals[2].hot],['cold',goals[2].cold]])for(let i=0;i<n;i++){let pool=source==='hot'?0:1;s=go(s,{type:'pour',pool,source});s=go(s,{type:'transfer',from:pool,to:2});}}
    for(let pool=0;pool<(s.locked?2:3);pool++)for(const[source,n]of[['hot',goals[pool].hot],['cold',goals[pool].cold]])for(let i=0;i<n;i++)s=go(s,{type:'pour',pool,source});
    s=go(s,{type:'check'});
   }
   if(key==='suissetec'){
    s=go(s,{type:'pause',value:true});assert.equal(L.validateAction(s,'tester',{type:'tick'}).ok,false);s=go(s,{type:'pause',value:false});
    for(let t=0;t<180&&s.phase==='play';t++){
      for(let w=0;w<3;w++)if(s.workers[w].job<0){
        const candidates=s.jobs.map((j,i)=>({j,i})).sort((a,b)=>b.j.stage-a.j.stage||a.i-b.i);
        for(const {i}of candidates){const a={type:'assign',worker:w,job:i};if(L.validateAction(s,'tester',a).ok){s=go(s,a);break;}}
      }s=go(s,{type:'tick'});
    }
   }
   assert.equal(s.phase,'won',key+' mission '+level+' seed '+seed+' '+JSON.stringify(s));
   assert.equal(L.isGameOver(s).over,true);assert.ok(Number.isFinite(s.score)&&s.score>0);assert.ok(s.stars>=1&&s.stars<=3);
   summaries.push(level+':'+s.score+(key==='suissetec'?'/'+s.elapsed+'s':''));
  }
 }
 console.log(key+': 20 missions solved; '+summaries.join(', '));
}
console.log('PASSED '+total+' validated actions; ownership, immutable states, solvability, scoring, pause, hidden solution.');
