// Renders the "Which standard should I use?" tab from data/guidance.json plus the register records (BY).
// Needs globals BY and esc. renderHelp(g) returns HTML; bindHelp(root, g) wires up the interactive parts.
// Step and job modes: one = alternatives for the same job (pick one); do = a single standard;
// seq = several standards used in the order shown; each = different artefacts, use each that applies.
const HELP_MODE={one:'Choose one',do:'Do this',seq:'Do in this order',each:'Use each that applies'};
const HELP_MEANS={one:'The options do the same job. Pick one, not all of them.',do:'One standard for this step. No choice needed.',seq:'Several standards that build on each other. Use them in the order shown.',each:'Different things you may release. Use the ones that apply to you.'};
function renderHelp(g){
  if(!g) return '<p>No guidance data.</p>';
  const MODE=HELP_MODE, MEANS=HELP_MEANS;
  const mode=m=>MODE[m]?`<span class="md ${m}">${MODE[m]}</span>`:'';
  const idsOf=o=>[...new Set(JSON.stringify(o).match(/"SR-\d{3}"/g)||[])].map(s=>s.slice(1,-1)).filter(i=>BY[i]);
  // One option = one self-contained block: name and badges on the first line, its own description underneath.
  const opt=([id,why],n)=>{ const r=BY[id]; if(!r) return '';
    const bd=(r.b==='Required'||r.b==='Encouraged')?`<span class="bd ${r.b}">${r.b}</span>`:'';
    const gen=(r.g==='Yes'||r.g==='Partial')?`<span class="bd gen" title="Asks about GenAI use: ${r.g}">GenAI items</span>`:'';
    const ok=r.v==='Verified', meta=[r.year,r.type].filter(Boolean).join(' · ');
    const vd=`<span class="vd ${ok?'ok':'no'}" role="img" title="${ok?'Source details independently checked':'Not yet independently verified'}" aria-label="${ok?'Verified':'Not yet verified'}"></span>`;
    return `<div class="op"><div class="top">${n?`<span class="sq">${n}.</span>`:''}<button class="lk" data-id="${id}">${esc(r.short)}</button>${bd}${gen}</div><div class="why">${esc(why||'')}</div><div class="meta">${vd}${esc(meta)}</div></div>`;
  };
  const opts=(list,m)=>{ const h=list.map((p,i)=>opt(p,m==='seq'?i+1:0)).filter(Boolean); return `<div class="opg ${m}">${h.join(m==='one'?'<div class="or">or</div>':'')}</div>`; };
  const step=s=>`<li${s.optional?' class="opt"':''}><div class="sh"><b>${esc(s.title)}</b>${mode(s.mode)}${s.optional?'<span class="md opt">Optional</span>':''}</div>${opts(s.picks,s.mode)}${s.extra&&s.extra.length?`<div class="xtra"><div class="gl">Also, if it applies</div>${opts(s.extra,'each')}</div>`:''}</li>`;
  const nStd=r=>idsOf(r).length;
  // ---- routes: a grid of tiles, one panel per route (all rendered; one shown at a time)
  const groups=[...new Set(g.routes.map(r=>r.group||'Routes'))];
  const tile=(r,i)=>`<button class="tile" data-route="${i}" aria-controls="rp-${i}" aria-expanded="false"><span class="ic" aria-hidden="true">${r.icon||''}</span><span class="tt">${esc(r.title)}</span><span class="fr">${esc(r.for||'')}</span><span class="ct">${r.steps.length} ${r.steps.length===1?'step':'steps'} · ${nStd(r)} standards</span></button>`;
  const panel=(r,i)=>`<section class="rp" id="rp-${i}" data-route="${i}" aria-label="${esc(r.title)}" hidden><div class="rph"><div><h3><span aria-hidden="true">${r.icon||''}</span> ${esc(r.title)}</h3>${r.for?`<p class="fr">${esc(r.for)}</p>`:''}</div><div class="rpa"><label class="sw"><input type="checkbox" class="ess"><span class="knob" aria-hidden="true"></span><span>Essentials only</span></label><button class="btn cc" data-route="${i}">Copy checklist</button><button class="btn o bk" data-route="${i}">All routes</button></div></div><ol class="stp">${r.steps.map(step).join('')}</ol>${r.note?`<p class="rn">${esc(r.note)}</p>`:''}</section>`;
  const routes=groups.map(gr=>{ const rs=g.routes.map((r,i)=>[r,i]).filter(([r])=>(r.group||'Routes')===gr);
    return `<div class="rg"><h3 class="gh">${esc(gr)}</h3><div class="tg">${rs.map(([r,i])=>tile(r,i)).join('')}</div></div>`; }).join('')+g.routes.map(panel).join('');
  // ---- jobs
  const job=j=>`<details class="rt"><summary><span class="ti">${esc(j.title)} ${mode(j.mode)}<span class="n">${j.picks.length} options</span></span><span class="flow">${esc(j.ask)}</span></summary><div class="jb">${opts(j.picks,j.mode)}</div></details>`;
  const ids=idsOf(g), unv=ids.filter(i=>BY[i].v!=='Verified').length;
  // ---- data-driven: what venues require or encourage, taken straight from the register
  const all=Object.values(BY), clip=s=>s.length>125?s.slice(0,122).trimEnd()+'…':s;
  const ven=all.filter(r=>r.b==='Required'||r.b==='Encouraged');
  const vdoms=[...new Set(ven.map(r=>r.dom))].sort();
  const venue=ven.length?`<section class="hs" id="hs-venue"><h2>What venues expect</h2><p class="mt">Standards the register records as required or encouraged. Check your field here first: if your venue is on this list, that choice is already made.</p><div class="vn">${vdoms.map(d=>`<div class="vg"><h4>${esc(d)}</h4>${ven.filter(r=>r.dom===d).sort((a,b)=>(a.b==='Required'?0:1)-(b.b==='Required'?0:1)||a.short.localeCompare(b.short)).map(r=>`<div class="vr"><button class="lk chp" data-id="${r.id}">${esc(r.short)}</button><span class="bd ${r.b}">${r.b}</span><span class="vt">${esc(clip(r.bind||''))}</span></div>`).join('')}</div>`).join('')}</div></section>`:'';
  // ---- data-driven catch-all: every standard that no route or job mentions, so none is hidden
  const used=new Set(ids), rest=all.filter(r=>!used.has(r.id));
  const fns=[...new Set(rest.map(r=>r.fn))].sort();
  const more=rest.length?`<section class="hs" id="hs-more"><h2>More in the register</h2><details class="rt"><summary><span class="ti">Not on a route yet<span class="n">${rest.length} ${rest.length===1?'standard':'standards'}</span></span><span class="flow">Superseded versions and standards the routes above do not (yet) recommend. Browse them by job, or search the register.</span></summary><div class="jb">${fns.map(f=>`<div class="mg"><h4>${esc(f||'Other')}</h4>${rest.filter(r=>r.fn===f).map(r=>`<button class="lk chp" data-id="${r.id}">${esc(r.short)}</button>`).join(' ')}</div>`).join('')}</div></details></section>`:'';
  const nav=[['hs-routes','Pick your route'],...(ven.length?[['hs-venue','What venues expect']]:[]),['hs-jobs','Compare by job'],...(rest.length?[['hs-more','More standards']]:[]),...(g.reading&&g.reading.length?[['hs-read','Background reading']]:[]),['hs-how','Labels and badges']];
  const read=(g.reading&&g.reading.length)?`<section class="hs" id="hs-read"><h2>Background reading</h2><details class="rt"><summary><span class="ti">Context papers, not standards<span class="n">${g.reading.length} papers</span></span><span class="flow">They explain why standards matter or how to use them. They offer no checklist or template and are not independently verified.</span></summary><div class="jb"><ul class="rd">${g.reading.map(x=>`<li>${x.url?`<a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.cite)}</a>`:esc(x.cite)}: ${esc(x.title)}. <span class="mt">${esc(x.why)}</span></li>`).join('')}</ul></div></details></section>`:'';
  const legend=[['Required','Many venues expect or mandate it. Check your target journal, funder or regulator.'],['Encouraged','Venues encourage it but do not enforce it.'],['gen','Asks about GenAI use: at least one item asks which parts of the work were AI-generated.'],['Verified','Source details independently checked.'],['Unverified','Carried over or added without a check. Confirm before citing.'],['Check','Corrected after an automated extraction. Re-check before citing.']];
  return `<div class="hn">${nav.map(([i,t])=>`<button class="chip" data-go="${i}">${t}</button>`).join('')}</div>
<div class="hero"><h2>Which standard should I use?</h2><p class="lead">Pick what you are doing. Each route is a short list of standards, in the order to use them. Click any name to open its card.</p></div>
<div class="callout"><b>${esc(g.rules[0])}</b>${unv?`<span>${unv} of the ${ids.length} standards on this page are not yet independently verified. Check the banner on a card before you cite it.</span>`:''}</div>
<section class="hs" id="hs-routes"><h2>Pick your route</h2>${routes}</section>
${venue}<section class="hs" id="hs-jobs"><h2>Compare options by job</h2><p class="mt">Already know the job? These are the standards that compete for it, or that follow each other.</p>${g.jobs.map(job).join('')}</section>
${more}${read}<section class="hs" id="hs-how"><h2>Labels and badges</h2><div class="gc"><dl class="lg">${Object.keys(MODE).map(m=>`<dt>${mode(m)}</dt><dd>${MEANS[m]}</dd>`).join('')}<dt><span class="md opt">Optional</span></dt><dd>Skip it if you are short on time. “Essentials only” hides optional steps and extras.</dd>${legend.map(([b,t])=>`<dt><span class="bd ${b}">${b==='gen'?'GenAI items':b}</span></dt><dd>${esc(t)}</dd>`).join('')}<dt><span class="vd ok" aria-hidden="true"></span> <span class="vd no" aria-hidden="true"></span></dt><dd>Green dot: verified. Grey dot: not yet independently verified.</dd></dl><p class="mt">A standard with no Required or Encouraged badge is voluntary: good practice that nobody enforces.</p><ol class="rl rl2">${g.rules.slice(1).map(r=>`<li>${esc(r)}</li>`).join('')}</ol></div></section>`;
}
// Plain-text checklist for one route, for pasting into notes or a project plan.
function helpChecklist(g,i,essentials,base){
  const r=g.routes[i], L=[r.title, r.for||'', ''];
  r.steps.filter(s=>!(essentials&&s.optional)).forEach((s,n)=>{
    L.push(`${n+1}. ${s.title} (${HELP_MODE[s.mode]}${s.optional?', optional':''})`);
    const line=(p,pre)=>{ const b=BY[p[0]]; if(b) L.push(`   - [ ] ${pre}${b.short} (${b.year}) - ${p[1]} ${base}#${p[0]}`); };
    s.picks.forEach(p=>line(p,'')); if(!essentials) (s.extra||[]).forEach(p=>line(p,'If it applies: '));
  });
  if(r.note) L.push('', r.note);
  L.push('', 'From the ABM Documentation Standards Register: '+base);
  return L.join('\n');
}
function bindHelp(root,g){
  if(!root||!g) return;
  const show=i=>{ root.querySelectorAll('.tile').forEach(t=>{ const on=t.dataset.route===String(i); t.classList.toggle('on',on); t.setAttribute('aria-expanded',on); });
    root.querySelectorAll('.rp').forEach(p=>{ p.hidden=p.dataset.route!==String(i); });
    const p=root.querySelector(`.rp[data-route="${i}"]`); if(p){ p.scrollIntoView({behavior:'smooth',block:'start'}); const h=p.querySelector('h3'); h.tabIndex=-1; h.focus({preventScroll:true}); } };
  const hideAll=()=>{ root.querySelectorAll('.tile').forEach(t=>{ t.classList.remove('on'); t.setAttribute('aria-expanded','false'); }); root.querySelectorAll('.rp').forEach(p=>{ p.hidden=true; }); };
  root.addEventListener('click',e=>{
    const t=e.target.closest('.tile'); if(t){ t.getAttribute('aria-expanded')==='true'?hideAll():show(t.dataset.route); return; }
    const bk=e.target.closest('.bk'); if(bk){ hideAll(); const s=root.querySelector('#hs-routes'); s&&s.scrollIntoView({behavior:'smooth',block:'start'}); const tl=root.querySelector(`.tile[data-route="${bk.dataset.route}"]`); tl&&tl.focus({preventScroll:true}); return; }
    const cc=e.target.closest('.cc'); if(cc){ const p=cc.closest('.rp'), text=helpChecklist(g,+cc.dataset.route,p.classList.contains('ess'),location.href.split('#')[0]), label=cc.dataset.t||(cc.dataset.t=cc.textContent), done=m=>{ cc.textContent=m; setTimeout(()=>{ cc.textContent=label; },1600); };
      (navigator.clipboard?navigator.clipboard.writeText(text):Promise.reject()).then(()=>done('Checklist copied'),()=>done('Copy failed')); }
  });
  root.addEventListener('change',e=>{ if(e.target.classList&&e.target.classList.contains('ess')) e.target.closest('.rp').classList.toggle('ess',e.target.checked); });
}
