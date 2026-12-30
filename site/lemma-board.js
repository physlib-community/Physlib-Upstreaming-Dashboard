import {setup,scope,taskKey,wavePage,workstreams,rankStreams} from './lemma-plan.js';
import {draw,label} from './atlas.js';
import {csvCell} from './plan.js';

const $=id=>document.getElementById(id);
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const planner=!!$('board'),params=new URLSearchParams(location.search);
const statuses=['To do','In progress','In review','On hold','Done'];
const filters=['field','tier','rank','streamOrder','stream'],trail=[],saved=new Map();
let page=1,streams;
function streamOptions(value){
 const select=$('stream');
 select.replaceChildren(new Option('All workstreams ('+streams.size+')','',true,true));
 for(const s of rankStreams([...streams.values()],$('streamOrder').value)){
   const text='Stream '+s.number+' · '+s.size+' tasks · '+s.waves+' waves · '+s.ready+' ready · '+s.impact+' unlocks · '+s.id;
   select.add(new Option(text,s.id));
 }
 if(value&&!streams.has(value))select.add(new Option('Workstream unavailable in this revision',value));
 select.value=value;
}
function streamNumber(u){return streams.get(u.stream).number}

let units,index,revision,plan,rows,wave,overview,target=params.get('target')||'';
const name=u=>u.files.join(' + ');
const flag=u=>u.blocked?'Review required':u.members.some(n=>n.prs.length)?'PR overlap':'';
function meta(u){
 if(!saved.has(u.i)){
   let m;
   try{m=JSON.parse(localStorage.getItem(taskKey(u)))}catch{}
   saved.set(u.i,statuses.includes(m?.status)?m:{owner:'',status:statuses[0],notes:''});
 }
 return saved.get(u.i);
}
function url(page,id=target){
 const q=new URLSearchParams();
 if(id)q.set('target',id);
 for(const k of filters)if($(k).selectedIndex>0)q.set(k,$(k).value);
 if(id&&index.has(id))q.set('stream',index.get(id).stream);
 return 'lemma-'+page+'.html?'+q;
}
function card(u){
 const m=meta(u);
 return '<button class="ticket" data-task="'+u.i+'"><span class="row"><b>Stream '+streamNumber(u)+' · Wave '+u.wave+' · '+(plan.roots.has(u.i)?'Goal':'Prerequisite')+'</b><small>'+esc(m.status)+'</small></span><strong>'+esc(name(u))+'</strong><small>'+u.deps.length+' required · '+u.score+' unlocked · '+esc(m.owner||u.credits.join(', '))+'</small><span class="flag">'+flag(u)+'</span></button>';
}
function fill(el,group,offset=0){
 el.insertAdjacentHTML('beforeend',group.slice(offset,offset+40).map(card).join(''));
 if(offset+40<group.length){
   const more=document.createElement('button');
   more.className='button secondary more';more.textContent='Show more · '+(group.length-offset-40)+' remaining';
   more.onclick=()=>{more.remove();fill(el,group,offset+40)};
   el.append(more);
 }
}
function graph(){
 const group=plan.waves[(wave||1)-1]||[];
 const view=wavePage(group,page);
 page=view.current;
 const paged=wave>0&&!overview;
 const visible=paged?rows.filter(u=>view.ids.has(u.i)):rows;
 draw({rows:visible,wave:wave||null,lemma:true},units,undefined,overview,esc);
 $('wave-pages').hidden=view.pages===1;
 $('wave-range').textContent='Wave '+(wave||1)+' · '+(view.offset+1)+'–'+(view.offset+view.tasks.length)+' of '+group.length+' tasks';
 $('wave-page').value=page;
 $('wave-page').max=view.pages;
 $('wave-total').textContent='of '+view.pages;
 $('wave-prev').disabled=page===1;
 $('wave-next').disabled=page===view.pages;
 if(paged)$('legend').textContent='Wave '+wave+' · Scroll left for prerequisites. Select a task for all dependencies.'+
   (view.omitted?' '+view.omitted+' prerequisite nodes omitted from this preview.':'');
 if(overview)$('legend').textContent='Dots show the proportion of dependency-ready tasks in green. Field totals are exact. Select a field to filter goals.';
 $('order').textContent='Wave '+(wave||1)+' · '+group.length+' tasks';
 $('cards').replaceChildren();
 fill($('cards'),view.tasks);
 const peak=Math.max(1,...group.map(u=>u.score));
 $('heat-title').textContent='Wave '+(wave||1)+' · Unlocks by area · page '+page;
 $('tiles').innerHTML=Object.entries(view.tasks.reduce((areas,u)=>{
   (areas[u.fields[0]]??=[]).push(u);
   return areas;
 },Object.create(null))).map(([field,items])=>
   '<div><b>'+esc(label(field))+' <small>'+items.length+'</small></b><div>'+items.map(u=>
     '<button data-task="'+u.i+'" title="'+esc(name(u))+'" aria-label="'+esc(name(u))+' · '+u.score+' unlocked" style="background:hsl(214 70% '+(96-56*u.score/peak)+'%);color:'+(u.score/peak>.6?'white':'#10274a')+'">'+u.score+'</button>').join('')+'</div></div>').join('');
}
function choose(k){
 wave=k;page=1;
 for(const b of $('strip').children)b.setAttribute('aria-pressed',String(Number(b.dataset.wave)===k));
 if(planner)$('board').children[k-1]?.scrollIntoView({block:'nearest',inline:'start'});
 else{overview=!k&&rows.length>350;graph()}
}
function render(){
 $('suggestions').replaceChildren();
 $('query').value=target;
 const stream=$('stream').value,s=streams.get(stream);
 $('stream-info').textContent=s?'Entire stream '+s.number+' · '+s.goals+' lemma goals · '+s.size+' tasks · '+s.waves+' waves · '+s.ready+' ready · '+s.impact+' immediate unlocks':
   stream?'This workstream is absent. Reset to see all streams.':'Independent groups include shared prerequisites. Immediate unlocks count tasks with exactly one prerequisite that is ready now.';
 plan=scope(units,{target,stream,field:$('field').value,tier:$('tier').value,rank:$('rank').value});
 rows=plan.waves.flat().map(u=>({...u,level:u.wave,pending:u.deps,unlocks:u.score,ready:!u.blocked&&!u.deps.length}));
 $('target').textContent=target?(index.has(target)?'Target · ':'Target absent from this revision · ')+target:'';
 if(target&&s){
   const expand=document.createElement('button');expand.className='button secondary';expand.textContent='Show full stream '+s.number;
   expand.onclick=()=>{target='';$('tier').value=$('field').value='';render()};
   $('target').append(' ',expand);
 }
 if(!rows.length&&!target)$('target').textContent='No matching lemmas. Try clearing filters.';
 $('counts').textContent=plan.roots.size+(plan.roots.size===1?' goal + ':' goals + ')+(rows.length-plan.roots.size)+' prerequisite group'+(rows.length-plan.roots.size===1?'':'s');
 $('summary').innerHTML=[[new Set(rows.map(u=>u.stream)).size,'workstreams'],[rows.length,'tasks'],[plan.waves.length,'waves'],[rows.filter(u=>u.ready).length,'dependency-ready'],[rows.filter(u=>u.blocked).length,'need review'],[new Set(rows.flatMap(u=>u.members.map(n=>n.path).filter(Boolean))).size,'source files']].map(([n,s])=>'<span><b>'+n.toLocaleString('en-GB')+'</b>'+s+'</span>').join('');
 $('switch').href=url(planner?'roadmaps':'planner');
 $('switch').textContent=planner?'← Lemma roadmap':'Plan this for upstreaming →';
 $('export').disabled=!rows.length;
 history.replaceState(null,'',url(planner?'planner':'roadmaps'));
 const max=Math.max(1,...plan.waves.map(g=>g.length));
 $('strip').innerHTML=plan.waves.map((g,i)=>'<button data-wave="'+(i+1)+'"><strong>Wave '+(i+1)+'</strong><span>'+g.length+' tasks</span><i style="width:'+100*g.length/max+'%"></i></button>').join('');
 $('strip').scrollLeft=0;
 page=1;wave=0;overview=rows.length>350;
 if(!planner){graph();return}
 $('board').replaceChildren();
 for(const [i,g] of plan.waves.entries()){
   const lane=document.createElement('section');lane.className='lane';
   lane.innerHTML='<h2>Wave '+(i+1)+' <small>'+g.length+'</small></h2>';
   fill(lane,g);$('board').append(lane);
 }
 $('board').scrollLeft=0;
}
function focus(id){
 $('task').close();target=id;
 $('field').value=$('tier').value='';
 $('stream').value=index.get(id)?.stream||'';
 render();
}
function links(ids){
 return ids.map(id=>'<button class="ref" data-task="'+index.get(id).i+'">Wave '+index.get(id).wave+' · '+esc(id)+'</button>').join('')||'None';
}
function inspect(u){
 if(trail.at(-1)!==u.i)trail.push(u.i);
 $('previous').hidden=trail.length<2;
 const m=meta(u);
 $('content').innerHTML='<div class="breadcrumb">Stream '+streamNumber(u)+' · Wave '+u.wave+' · '+u.score+' unlocked</div><h2 id="title">'+esc(name(u))+'</h2>'+
 '<a class="button" href="'+esc(url(planner?'roadmaps':'planner',u.files[0]))+'">'+(planner?'View graph':'Open planner')+'</a> <button class="button secondary" id="isolate">Focus this task</button>'+
 (u.blocked?'<p class="flag">Review this task or a prerequisite before moving it.</p>':'')+
 (u.count>1?'<p>Mutually dependent declarations must move together.</p>':'')+
 '<form id="edit"><label>Assigned to<input id="owner" maxlength="120"></label><label>Status<select id="status">'+statuses.map(s=>'<option>'+s+'</option>').join('')+'</select></label><label>Notes<textarea id="notes" maxlength="4000"></textarea></label><small id="saved">Saved locally. Status does not change dependency order.</small></form>'+
 u.members.map(n=>'<h3>'+esc(n.id)+'</h3><p class="flag">'+esc(n.risks.join(', '))+'</p>'+
 (n.path?'<a href="https://github.com/leanprover-community/physlib/blob/'+revision+'/'+n.path.split('/').map(encodeURIComponent).join('/')+(n.line?'#L'+n.line:'')+'">'+esc(n.path)+' ↗</a>':'')+
 '<p>'+esc(n.author||'Uncredited')+' · '+esc(n.map||label(n.field))+'</p>'+
 n.prs.map(p=>'<a href="https://github.com/leanprover-community/physlib/pull/'+Number(p)+'">File overlap #'+Number(p)+'</a> ').join('')+
 (n.risks.length?'':'<a href="./?result='+encodeURIComponent(n.id)+'">Inspect declaration</a>')+
 '<h3>Statement prerequisites</h3>'+links(n.statement)+'<h3>Proof or definition prerequisites</h3>'+links(n.proof)).join('')+
 '<h3>Unlocks after earlier waves</h3>'+links(u.unlock.map(i=>units[i].files[0]))+
 '<h3>Direct dependants</h3>'+links(u.out.map(i=>units[i].files[0]));
 $('owner').value=m.owner;$('status').value=m.status;$('notes').value=m.notes;
 $('edit').onsubmit=e=>e.preventDefault();
 $('edit').oninput=()=>{
   Object.assign(m,{owner:$('owner').value,status:$('status').value,notes:$('notes').value});
   try{localStorage.setItem(taskKey(u),JSON.stringify(m));$('saved').textContent='Saved in this browser.'}catch{$('saved').textContent='Storage unavailable. Export before leaving.'}
   const tile=document.querySelector('.ticket[data-task="'+u.i+'"]');if(tile)tile.outerHTML=card(u);
 };
 $('isolate').onclick=()=>focus(u.files[0]);
 if(!$('task').open)$('task').showModal();
 $('task').scrollTop=0;
}
function download(){
 const lines=[['Stream','Stream anchor','Wave','Role','Declaration','Source','Line','Author','Statement needs','Proof or definition needs','Review','PRs','Owner','Status','Notes','Revision']];
 for(const u of rows)for(const n of u.members){
   const m=meta(u);
   lines.push([streamNumber(u),u.stream,u.wave,plan.roots.has(u.i)?'Goal':'Prerequisite',n.id,n.path,n.line,n.author,n.statement.join(' | '),n.proof.join(' | '),n.risks.join(', ')||flag(u),n.prs.join(', '),m.owner,m.status,m.notes,revision]);
 }
 const a=document.createElement('a');
 a.href=URL.createObjectURL(new Blob([lines.map(row=>row.map(csvCell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
 a.download='lemma-plan-'+revision.slice(0,10)+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
async function start(){
 const response=await fetch('data/lemma-roadmaps.json',{cache:'no-cache'});
 if(!response.ok)throw Error('Snapshot unavailable');
 ({units,revision}=await response.json());
 if(!units?.length||!/^[a-f0-9]{40}$/.test(revision))throw Error('Invalid snapshot');
 index=setup(units);
 streams=new Map(workstreams(units).map(s=>[s.id,s]));
 for(const f of [...new Set(units.flatMap(u=>u.fields))].sort())$('field').add(new Option(label(f),f));
 for(const k of filters){
   if(k==='stream')streamOptions(index.get(target)?.stream||params.get(k)||'');
   else $(k).value=params.get(k)||'';
   if($(k).selectedIndex<0)$(k).selectedIndex=0;
   $(k).onchange=()=>{
     if(k==='streamOrder')streamOptions($('stream').value);
     else if(k!=='rank')target='';
     render();
   };
 }
 $('source').textContent='Physlib '+revision.slice(0,12)+' · Full statement and proof dependencies · Six-hour refresh';
 $('query').oninput=()=>{
   const q=$('query').value.trim().toLowerCase();
   if(!q){$('suggestions').replaceChildren();return}
   const found=units.filter(u=>!$('stream').value||u.stream===$('stream').value).flatMap(u=>u.members).filter(n=>n.id.toLowerCase().includes(q)||n.path?.toLowerCase().includes(q));
   found.sort((a,b)=>Number(b.id.toLowerCase()===q)-Number(a.id.toLowerCase()===q)||Number(!!b.status)-Number(!!a.status)||a.id.localeCompare(b.id));
   $('suggestions').innerHTML=found.slice(0,10).map(n=>'<button class="ref" data-goal="'+esc(n.id)+'">'+esc(n.id)+' · '+(n.status?'Lemma':'Helper')+'</button>').join('')||'No matching declaration';
 };
 $('filters').onsubmit=e=>{e.preventDefault();$('suggestions').querySelector('button')?.click()};
 $('filters').onreset=()=>setTimeout(()=>{streamOptions('');focus('')},0);
 $('export').onclick=download;
 $('previous').onclick=()=>{trail.pop();inspect(units[trail.at(-1)])};
 $('close').onclick=()=>$('task').close();
 $('task').onclose=()=>trail.length=0;
 document.addEventListener('click',e=>{
   const el=e.target.closest('[data-task],[data-goal],[data-wave],[data-node],[data-area]');
   if(!el)return;
   const d=el.dataset;
   if(d.goal)focus(d.goal);
   else if(d.wave)choose(Number(d.wave));
   else if(d.area){target='';$('field').value=d.area;render()}
   else inspect(units[Number(d.task??d.node)]);
 });
 if(!planner){
   const scene=$('scene');
   let resize;
   window.addEventListener('resize',()=>{clearTimeout(resize);resize=setTimeout(graph,120)});
   scene.onkeydown=e=>{if(['Enter',' '].includes(e.key)&&e.target.matches('[data-area],[data-node]')){e.preventDefault();e.target.dispatchEvent(new MouseEvent('click',{bubbles:true}))}};
   $('overview').onclick=()=>{overview=true;graph()};
   $('all-waves').onclick=()=>choose(0);
   function browse(next){
     page=next;overview=false;wave=wave||1;
     for(const b of $('strip').children)b.setAttribute('aria-pressed',String(Number(b.dataset.wave)===wave));
     graph();
   }
   $('wave-pages').onsubmit=e=>{e.preventDefault();browse(Number($('wave-page').value))};
   $('wave-prev').onclick=()=>browse(page-1);
   $('wave-next').onclick=()=>browse(page+1);
   for(const [id,factor] of [['plus',1.4],['minus',1/1.4],['fit',0]])$(id).onclick=()=>{
     if(!factor)delete scene.dataset.zoom;
     else{
       scene.dataset.zoom='1';
       scene.dataset.scale=Math.max(.02,Math.min(4,Number(scene.dataset.scale||1)*factor));
     }
     graph();
   };
 }
 render();
}
start().catch(error=>{$('source').textContent='Lemma plan unavailable. Check the latest dashboard build.';console.error(error)});
