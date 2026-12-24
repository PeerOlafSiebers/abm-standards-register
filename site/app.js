// UI wiring. Globals D and BY are also read by card.js.
let D=[], BY={}, META={}, qvecFn=null, runId=0, RES=[];
const $ = s => document.querySelector(s);
const FS = {kind:'Type', dom:'Domain', fn:'Function', b:'Binding', m:'Machine-readable', v:'Verification', g:'Asks about GenAI use'};
const fv = {};
const EXAMPLES = ['mandatory checklist for health','machine-readable schema','validate an agent-based model','share code and data','prove my results can be reproduced','describe agent decision making'];

function buildFilters(){
  let h='';
  for(const k in FS){ if(k==='kind'){ h+='<select data-k="kind" aria-label="Type"><option value="">Type: any</option><option value="Standard">Standards</option><option value="Guideline">Guidelines</option></select>'; continue; } const vals=k==='g'?['Yes','Partial','No']:[...new Set(D.map(r=>r[k]))].sort(); h+=`<select data-k="${k}"><option value="">${FS[k]}: any</option>${vals.map(v=>`<option>${esc(v)}</option>`).join('')}</select>`; }
  h+='<select id="so"><option value="i">Sort: ID</option><option value="r">Relevance</option><option value="y">Newest first</option><option value="c">Most cited</option></select>';
  $('#fl').innerHTML=h;
  $('#fl').onchange=e=>{ if(e.target.dataset.k) fv[e.target.dataset.k]=e.target.value; run(); };
}

async function run(){
  const id=++runId, q=$('#q').value.trim(); let qvec=null;
  $('#qc').hidden=!$('#q').value;
  if(qvecFn&&q){ try{ qvec=await qvecFn(q); }catch(e){} }
  if(id!==runId) return;                                   // a newer keystroke superseded this run
  const {x,relaxed,results}=rank(q,D,{meta:META,qvec,filter:r=>Object.entries(fv).every(([k,v])=>!v||r[k]===v)});
  const cmp={y:(a,b)=>b.r.year-a.r.year, c:(a,b)=>b.r.cn-a.r.cn, i:(a,b)=>a.r.id.localeCompare(b.r.id)}[$('#so').value];
  if(cmp) results.sort(cmp); else if(!x.terms.length) results.sort((a,b)=>b.r.cn-a.r.cn);
  // "understood as" appears only when the search differs from the words typed: logic, filters or related words
  const chip=t=>`<span class="u">${esc(t)}</span>`, syn=t=>(SYN[t]||[]).slice(0,3).join(', ');
  const und=x.bool ? x.groups.map(g=>g.map(chip).join(' and ')).join(' or ')
    : [...x.f.map(f=>f.l), ...x.terms.filter(syn).map(t=>t+' (+'+syn(t)+')')].map(chip).join('');
  $('#info').innerHTML=`<b>${results.length}</b> of ${D.length} entries`+(und?` · understood as ${und}`:'')+(relaxed&&results.length?' · no exact match for every word, showing partial matches':'');
  // pointer for searches about things that have no card
  RES.filter(s=>q&&s.terms.some(t=>new RegExp('\\b'+t,'i').test(q))).forEach(s=>$('#info').insertAdjacentHTML('beforeend',`<span class="ptr">Looking to deposit or find guidance? See <button class="lk" data-res="${s.key}">${esc(s.short)}</button></span>`));
  $('#g').innerHTML=results.map(({r,hit,via})=>`<button class="c" data-id="${r.id}"><div class="top"><span class="id">${r.id}</span>${kindBadge(r)}</div><h3>${esc(r.short)}</h3><div class="fn">${esc(r.name)}</div><div><span class="bd dom">${esc(r.dom)}</span><span class="bd">${esc(r.fn)}</span><span class="bd ${r.b}">${r.b}</span>${r.m!=='No'?`<span class="bd ${r.m}">machine-readable: ${r.m}</span>`:''}</div>${q&&via?`<div class="via">${via==='semantic'?'semantic match · related meaning, not the same words':'matched in: '+esc(hit.slice(0,4).join(', '))+(via==='keyword + semantic'?' · + semantic':'')}</div>`:''}<div class="ft"><span>${r.year}</span><span>${esc(r.cites?(/^\d[\d,]*\s*\(/.test(r.cites)?r.cites.match(/^\d[\d,]*/)[0]+' (sum)':r.cites):'–')} citations</span><span class="bd ${r.v}">${r.v}</span></div></button>`).join('')||'<p>No matches. Try fewer words or clear the filters.</p>';
}

function openAbout(){
  $('#dc').innerHTML=renderAbout({count:D.length,unverified:D.filter(r=>r.v!=='Verified').length,built:META.built}); openDlg(); $('#dsc').scrollTop=0;
  try{ history.replaceState(null,'','#about'); }catch(e){}
}
function openRes(key){
  if($('#dlg').open) $('#dlg').close();
  selectTab($('#tab-h')); document.getElementById('res-'+key).scrollIntoView();
}
function openCard(id){
  $('#dc').innerHTML=card(BY[id]); hlCard($('#dc'),$('#q').value); openDlg(); $('#dsc').scrollTop=0;
  try{ history.replaceState(null,'','#'+id); }catch(e){}
}

// Optional neural query embeddings (only when the build used --backend minilm). Needs network access to the
// jsDelivr CDN and Hugging Face hub, so it works on GitHub Pages; falls back to keyword-only if unavailable.
async function loadMiniLM(){
  try{
    const {pipeline}=await import('https://cdn.jsdelivr.net/npm/@xenova/transformers@2.17.2');
    const ex=await pipeline('feature-extraction','Xenova/all-MiniLM-L6-v2');
    qvecFn=async q=>Array.from((await ex(q,{pooling:'mean',normalize:true})).data);
    run();
  }catch(e){ console.warn('semantic model unavailable; keyword only',e); }
}

function setTheme(t){
  document.documentElement.dataset.theme=t;
  document.querySelectorAll('[data-th]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.th===t));
  try{ localStorage.setItem('abm-theme',t); }catch(e){}
}

async function init(){
  let saved='beige'; try{ saved=localStorage.getItem('abm-theme')||'beige'; }catch(e){}
  setTheme(saved);
  const data=window.__DATA__||await (await fetch('data/standards.json')).json();
  META=data.meta; D=prepare(data.records); BY=Object.fromEntries(D.map(r=>[r.id,r]));
  RES=data.guidance.resources||[];
  $('#ex').innerHTML=EXAMPLES.map(s=>`<button>${s}</button>`).join('');
  $('#ex').onclick=e=>{ if(e.target.tagName==='BUTTON'){ $('#q').value=e.target.textContent; run(); } };
  $('#q').oninput=run; $('#qc').onclick=()=>{ $('#q').value=''; run(); $('#q').focus(); }; buildFilters(); run();
  $('#h').innerHTML=renderHelp(data.guidance);
  bindHelp($('#h'),data.guidance);
  const h=location.hash.slice(1); const fromHash=()=>{ const k=location.hash.slice(1); if(k==='about') openAbout(); else if(Object.hasOwn(BY,k)) openCard(k); else if(RES.some(s=>s.retired===k)) openRes(RES.find(s=>s.retired===k).key); else if(!k&&$('#dlg').open) $('#dlg').close(); };
  fromHash(); addEventListener('hashchange',fromHash);
  if(META.backend==='minilm') loadMiniLM();
}
function openDlg(){ const d=$('#dlg'); if(!d.open) d.showModal(); document.documentElement.classList.add('lock'); }
$('#dlg').addEventListener('close',()=>{  // fires on Esc, X and backdrop click
  document.documentElement.classList.remove('lock');
  try{ history.replaceState(null,'',location.pathname+location.search); }catch(e){}  // back to the plain host URL
});
function selectTab(t){
  document.querySelectorAll('.tab').forEach(x=>{ x.setAttribute('aria-selected',x===t); x.tabIndex=x===t?0:-1; });
  ['b','h'].forEach(k=>$('#'+k).hidden=t.dataset.t!==k);
}
document.addEventListener('keydown',e=>{
  const t=e.target.closest&&e.target.closest('.tab'); if(!t) return;
  const tabs=[...document.querySelectorAll('.tab')], i=tabs.indexOf(t);
  const n={ArrowRight:i+1,ArrowLeft:i-1,Home:0,End:tabs.length-1}[e.key];
  if(n===undefined) return;
  e.preventDefault(); const nt=tabs[(n+tabs.length)%tabs.length]; selectTab(nt); nt.focus();
});
document.addEventListener('click',e=>{
  const rv=e.target.closest('[data-reveal]'); if(rv){ e.preventDefault(); revealEmail(rv); }
  const ab=e.target.closest('[data-about]'); if(ab){ e.preventDefault(); openAbout(); }
  const b=e.target.closest('[data-id]'); if(b) openCard(b.dataset.id);
  const rs=e.target.closest('[data-res]'); if(rs) openRes(rs.dataset.res);
  const cp=e.target.closest('[data-copy],[data-copyref]');
  if(cp){ const text=cp.dataset.copyref?BY[cp.dataset.copyref].ref:location.href.split('#')[0]+'#'+cp.dataset.copy, label=cp.dataset.t||(cp.dataset.t=cp.textContent),
      done=m=>{ cp.textContent=m; setTimeout(()=>cp.textContent=label,1500); };
    (navigator.clipboard?navigator.clipboard.writeText(text):Promise.reject()).then(()=>done(cp.dataset.copyref?'Citation copied':'Link copied'),()=>done('Copy failed')); }
  const t=e.target.closest('.tab');
  if(t) selectTab(t);
  const g=e.target.closest('[data-go]'); if(g) document.getElementById(g.dataset.go).scrollIntoView({behavior:'smooth'});
  const th=e.target.closest('[data-th]'); if(th) setTheme(th.dataset.th);
});
$('#cl').onclick=()=>$('#dlg').close();
{ const f=typeof suggestUrl==='function'?suggestUrl():'', g=typeof issueUrl==='function'?issueUrl():'';
  $('#fb').innerHTML=['<a href="#about" data-about>About</a>', f&&`<a href="${esc(f)}" target="_blank" rel="noopener">Suggest a change or send a message</a>`, g&&`<a href="${esc(g)}" target="_blank" rel="noopener">${f?'or open a GitHub issue':'Open a GitHub issue'}</a>`].filter(Boolean).join(' · '); }
$('#dlg').addEventListener('click',e=>{ const r=$('#dlg').getBoundingClientRect(); if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom) $('#dlg').close(); });  // backdrop click only
init();
