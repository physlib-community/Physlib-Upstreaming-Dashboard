import test from 'node:test';
import assert from 'node:assert/strict';
import {lemmaRoadmaps} from '../scripts/lemma-roadmaps.mjs';
import {setup,scope,taskKey} from '../site/lemma-plan.js';
const module='PhyslibAlpha.A';
const ref=id=>({id,module});
const row=(id,type=[],value=[])=>({id,module,type:type.map(ref),value:value.map(ref),valueAvailable:true});
function fixture(native){
 const graph=lemmaRoadmaps({source:{revision:'abc'},modules:[{id:module,path:'PhyslibAlpha/A.lean',area:'A',prs:[{number:7}]}]},
 {revision:'abc',rows:['L','A','B','C'].map(ref)},{revision:'abc',rows:[{id:'L',status:'statement'}]},native);
 const index=setup(graph.units);
 return {index,units:graph.units,plan:scope(graph.units,{target:'L'})};
}
test('same-file definitions and proof helpers precede goals in parallel waves',()=>{
 const {index,units,plan}=fixture([row('L',['C'],['B','C']),row('C',['A']),row('A'),row('B'),row('unused')]);
 assert.deepEqual(plan.waves.map(g=>g.map(u=>u.files[0]).sort()),[['A','B'],['C'],['L']]);
 assert.deepEqual(index.get('L').members[0].proof,['B','C']);
 assert.equal(index.get('L').blocked,false);
 assert.deepEqual(index.get('L').members[0].prs,[7]);
 assert.equal(index.get('C').score,1);
 assert.equal(scope(units,{tier:'candidate'}).included.size,0);
 assert.equal(scope(units,{field:'A'}).included.size,4);
 assert.equal(scope(units,{target:'missing'}).included.size,0);
 assert(!index.has('unused'));
});
test('unregistered helpers are traversed and flag consumers for review',()=>{
 const {index}=fixture([row('L',[],['hidden']),row('hidden',['A','missing']),row('A')]);
 assert(index.get('L').blocked);
 assert(index.get('missing').blocked);
 assert.equal(index.get('A').wave,1);
 assert.equal(index.get('L').wave,3);
});
test('mutual groups share an isolated storage key and placeholder flags propagate',()=>{
 const {index}=fixture([row('L',['A']),row('A',['B']),row('B',['A'],['C']),{...row('C'),hasSorry:true}]);
 assert.equal(index.get('A'),index.get('B'));
 assert.equal(index.get('L').blocked,true);
 assert.equal(taskKey(index.get('A')),taskKey({files:['B','A']}));
 assert(!taskKey(index.get('A')).startsWith('physlib-plan:'));
});
import {wavePage} from '../site/lemma-plan.js';
test('wave previews include every task once, limit context and count shared omissions once',()=>{
 const group=Array.from({length:121},(_,i)=>({i:i+100,deps:Array.from({length:50},(_,j)=>j)}));
 const first=wavePage(group,0);
 assert.equal(first.ids.size,36);
 assert.equal(first.omitted,26);
 assert.equal(wavePage(group,999).current,11);
 assert.deepEqual(Array.from({length:first.pages},(_,i)=>wavePage(group,i+1).tasks).flat(),group);
});
import {workstreams,rankStreams} from '../site/lemma-plan.js';
test('shared helpers connect goals across fields without merging isolated or blocked goals',()=>{
 const units=['Z','A','helper','B','C'].map((id,i)=>({
   i,members:[{id,status:i===2?undefined:'proof',field:String(i)}],
   deps:i<2?[2]:[],out:i===2?[0,1]:[],wave:i<2?2:1,blocked:i===4
 }));
 setup(units);
 const streams=workstreams(units);
 assert.deepEqual(streams.map(s=>s.id),['A','B','C']);
 assert.deepEqual(streams[0],{id:'A',number:1,goals:2,size:3,ready:1,waves:2,impact:2});
 assert.equal(streams[2].ready,0);
 assert.deepEqual([...scope(units,{field:'0',stream:'A'}).included],[0,2]);
 assert.equal(scope(units,{stream:'B'}).included.size,1);
 assert.equal(scope(units,{stream:'missing'}).included.size,0);
 assert.equal(rankStreams(streams,'impact')[0].id,'A');
 assert.equal(rankStreams(streams,'size')[0].size,3);
 assert.equal(rankStreams(streams,'ready').at(-1).id,'C');
});
