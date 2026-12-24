// Renders the "Which standard should I use?" tab from data/guidance.json plus the register records (BY).
// Needs globals BY and esc. renderHelp(g) returns HTML; bindHelp(root, g) wires up the interactive parts.
// Step and job modes: one = alternatives for the same job (pick one); do = a single standard;
// seq = several standards used in the order shown; each = different artefacts, use each that applies.
const HELP_MODE={one:'Choose one',do:'Do this',seq:'Do in this order',each:'Use each that applies'};
const HELP_MEANS={one:'The options do the same job. Pick one, not all of them.',do:'One entry for this step. No choice needed.',seq:'Several entries that build on each other. Use them in the order shown.',each:'Different things you may release. Use the ones that apply to you.'};
const HELP_VICON={'Climate Science':'🌍','Data Science':'📊','Economics':'📈','General Science':'🔬','Health Economics':'💶','Health/Medical Science':'🏥','Systems Biology':'🧬','Social Simulation':'👥','Operations Research (OR)':'🏭','Ecology':'🌿','Land Use Science':'🌾','Computer Science':'💻'};
function renderHelp(g){
  if(!g) return '<p>No guidance data.</p>';
  const MODE=HELP_MODE, MEANS=HELP_MEANS;
  const mode=m=>MODE[m]?`<span class="md ${m}">${MODE[m]}</span>`:'';
  const idsOf=o=>[...new Set(JSON.stringify(o).match(/"SR-\d{3}"/g)||[])].map(s=>s.slice(1,-1)).filter(i=>BY[i]);
  const clip=(s,n)=>s.length>n?s.slice(0,n-1).trimEnd()+'…':s;
  // One option = one self-contained block: name and badges on the first line, its own description underneath,
  // then the current version, artefact type and verification status.
  // repositories and libraries have no card: the name jumps to their entry further down, the arrow opens the website
  const RS=Object.fromEntries((g.resources||[]).map(s=>['res:'+s.key,s]));
  const ext=s=>`<a class="ext" href="${esc(s.url)}" target="_blank" rel="noopener" aria-label="Open the ${esc(s.short)} website in a new tab" title="Open website">↗</a>`;
  const opt=([id,why],n)=>{ const r=BY[id]; if(!r){ const s=RS[id]; return s?`<div class="op res"><div class="top">${n?`<span class="sq">${n}.</span>`:''}<button class="lk" data-go="res-${s.key}">${esc(s.short)}</button>${ext(s)}</div><div class="why">${esc(why||'')}</div><div class="meta">Repository or library · no card</div></div>`:''; }
    const bd=(r.b==='Required'||r.b==='Encouraged')?`<span class="bd ${r.b}">${r.b}</span>`:'';
    const gen=(r.g==='Yes'||r.g==='Partial')?`<span class="bd gen" title="Asks about GenAI use: ${r.g}">GenAI items</span>`:'';
    const ok=r.v==='Verified', meta=[r.cv||r.year,r.type].filter(Boolean).join(' · ');
    const vs=ok?'<span class="vs ok" title="Source details independently checked">✓ Verified</span>':'<span class="vs no" title="Not yet independently verified. Check the original before relying on it.">Not yet verified</span>';
    return `<div class="op"><div class="top">${n?`<span class="sq">${n}.</span>`:''}<button class="lk" data-id="${id}">${esc(r.short)}</button>${bd}${gen}</div><div class="why">${esc(why||'')}</div><div class="meta">${vs}<span aria-hidden="true">·</span><span>${esc(meta)}</span></div></div>`;
  };
  const opts=(list,m)=>{ const h=list.map((p,i)=>opt(p,m==='seq'?i+1:0)).filter(Boolean); return `<div class="opg ${m}">${h.join(m==='one'?'<div class="or">or</div>':'')}</div>`; };
  const step=s=>`<li${s.optional?' class="opt"':''}><div class="sh"><b>${esc(s.title)}</b>${mode(s.mode)}${s.optional?'<span class="md opt">Optional</span>':''}</div>${opts(s.picks,s.mode)}${s.extra&&s.extra.length?`<div class="xtra"><div class="gl">Also, if it applies</div>${opts(s.extra,'each')}</div>`:''}</li>`;
  const nStd=r=>idsOf(r).length;
  // ---- routes: one unfolding card per route (same pattern as the jobs), grouped under its "group" heading
  const groups=[...new Set(g.routes.map(r=>r.group||'Routes'))];
  const route=(r,i)=>`<details class="rt rp"><summary><span class="ti"><span aria-hidden="true">${r.icon||''}</span> ${esc(r.title)}<span class="n">${r.steps.length} ${r.steps.length===1?'step':'steps'} · ${nStd(r)} entries</span></span><span class="flow">${esc(r.for||'')}</span></summary><div class="jb"><div class="rpa"><label class="sw"><input type="checkbox" class="ess"><span class="knob" aria-hidden="true"></span><span>Essentials only</span></label><button class="btn cc" data-i="${i}">Copy checklist</button></div><ol class="stp">${r.steps.map(step).join('')}</ol>${r.note?`<p class="rn">${esc(r.note)}</p>`:''}</div></details>`;
  const routes=groups.map(gr=>`<div class="rg"><h3 class="gh">${esc(gr)}</h3>${g.routes.map((r,i)=>(r.group||'Routes')===gr?route(r,i):'').join('')}</div>`).join('');
  // ---- jobs
  const job=j=>`<details class="rt"><summary><span class="ti">${esc(j.title)}<span class="n">${j.picks.length} options</span></span><span class="flow">${esc(j.ask)}</span></summary><div class="jb"><p class="jm">${mode(j.mode)}</p>${opts(j.picks,j.mode)}</div></details>`;
  const ids=idsOf(g);
  // ---- data-driven: what venues require or encourage, straight from the register; same unfolding cards as the routes
  const all=Object.values(BY);
  const ven=all.filter(r=>r.b==='Required'||r.b==='Encouraged'), vdoms=[...new Set(ven.map(r=>r.dom))].sort();
  const inField=d=>ven.filter(r=>r.dom===d).sort((a,b)=>(a.b==='Required'?0:1)-(b.b==='Required'?0:1)||a.short.localeCompare(b.short));
  const vcard=d=>{ const l=inField(d), nr=l.filter(r=>r.b==='Required').length, ne=l.length-nr, sub=[nr?`${nr} required`:'',ne?`${ne} encouraged`:''].filter(Boolean).join(' · ');
    return `<details class="rt vp"><summary><span class="ti"><span aria-hidden="true">${HELP_VICON[d]||'📌'}</span> ${esc(d)}<span class="n">${sub}</span></span><span class="flow">${esc(clip(l.map(r=>r.short).join(', '),110))}</span></summary><div class="jb"><p class="vn">Entries the register records as required or encouraged in this field. Your venue's own instructions always come first.</p><div class="vl">${l.map(r=>`<div class="vr"><button class="lk chp" data-id="${r.id}">${esc(r.short)}</button><span class="bd ${r.b}">${r.b}</span><span class="vv">${esc(r.cv||r.year)}</span><span class="vt">${esc(r.bind||'')}</span></div>`).join('')}</div></div></details>`; };
  const venue=ven.length?`<section class="hs" id="hs-venue"><h2>What venues expect</h2><p class="mt">Pick a field to see which standards and guidelines its journals, funders or repositories require or encourage. If your venue is on the list, that choice is already made.</p>${vdoms.map(vcard).join('')}</section>`:'';
  // ---- repositories and libraries (no cards), always visible
  const deposit=(g.resources||[]).length?`<section class="hs" id="hs-deposit"><h2>Where to deposit and find guidance</h2>${g.resources.map(s=>`<div class="dep" id="res-${s.key}"><div class="ti">${esc(s.short)}</div><div class="mt">${esc(s.name)}</div><p>${esc(s.text)}</p>${s.note?`<p class="mt">${esc(s.note)}</p>`:''}<a href="${esc(s.url)}" target="_blank" rel="noopener">Open website ↗</a></div>`).join('')}</section>`:'';
  // ---- data-driven catch-all: every standard that no route or job mentions, so none is hidden
  const used=new Set(ids), rest=all.filter(r=>!used.has(r.id));
  const fns=[...new Set(rest.map(r=>r.fn))].sort();
  const more=rest.length?`<section class="hs" id="hs-more"><h2>More in the register</h2><details class="rt"><summary><span class="ti">Not on a route yet<span class="n">${rest.length} ${rest.length===1?'entry':'entries'}</span></span><span class="flow">Superseded versions and entries the routes above do not (yet) recommend. Browse them by job, or search the register.</span></summary><div class="jb">${fns.map(f=>`<div class="mg"><h4>${esc(f||'Other')}</h4>${rest.filter(r=>r.fn===f).map(r=>`<button class="lk chp" data-id="${r.id}">${esc(r.short)}</button>`).join(' ')}</div>`).join('')}</div></details></section>`:'';
  const nav=[['hs-routes','Pick your route'],...(ven.length?[['hs-venue','What venues expect']]:[]),['hs-jobs','Compare by job'],...((g.resources||[]).length?[['hs-deposit','Where to deposit']]:[]),...(rest.length?[['hs-more','More entries']]:[]),...(g.reading&&g.reading.length?[['hs-read','Background reading']]:[]),['hs-how','Labels and badges']];
  const read=(g.reading&&g.reading.length)?`<section class="hs" id="hs-read"><h2>Background reading</h2><details class="rt"><summary><span class="ti">Context papers, not standards or guidelines<span class="n">${g.reading.length} papers</span></span><span class="flow">They explain why standards matter or how to use them. They offer no checklist or template and are not independently verified.</span></summary><div class="jb"><ul class="rd">${g.reading.map(x=>`<li>${x.url?`<a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.cite)}</a>`:esc(x.cite)}: ${esc(x.title)}. <span class="mt">${esc(x.why)}</span></li>`).join('')}</ul></div></details></section>`:'';
  const legend=[['Required','Many venues expect or mandate it. Check your target journal, funder or regulator.'],['Encouraged','Venues encourage it but do not enforce it.'],['gen','Asks about GenAI use: at least one item asks which parts of the work were AI-generated.']];
  return `<div class="hn">${nav.map(([i,t])=>`<button class="chip" data-go="${i}">${t}</button>`).join('')}</div>
<div class="hero"><h2>Which standard should I use?</h2><p class="lead">Pick what you are doing. Each route is a short list of standards and guidelines, in the order to use them. Click a name to open its card; repositories and libraries jump to “Where to deposit and find guidance”.</p></div>
<div class="callout"><b>The following are suggestions, not approved pathways.</b><span>These routes were largely generated with the help of AI and have so far received only a high-level review. Treat them as a starting point, and confirm your choice against your venue's requirements and the original standards before relying on it.</span></div>
<section class="hs" id="hs-routes"><h2>Pick your route</h2>${routes}</section>
${venue}<section class="hs" id="hs-jobs"><h2>Compare options by job</h2><p class="mt">Already know the job? These are the standards and guidelines that compete for it, or that follow each other.</p>${g.jobs.map(job).join('')}</section>
${deposit}${more}${read}<section class="hs" id="hs-how"><h2>Labels and badges</h2><details class="rt"><summary><span class="ti">What the labels mean</span><span class="flow">Step labels, badges and verification marks, plus a few rules of thumb.</span></summary><div class="jb"><dl class="lg">${Object.keys(MODE).map(m=>`<dt>${mode(m)}</dt><dd>${MEANS[m]}</dd>`).join('')}<dt><span class="md opt">Optional</span> <span class="sn dash" aria-hidden="true">3</span></dt><dd>Skip it if you are short on time. A dashed step number marks an optional step, and “Essentials only” hides optional steps and extras.</dd>${legend.map(([b,t])=>`<dt><span class="bd ${b}">${b==='gen'?'GenAI items':b}</span></dt><dd>${esc(t)}</dd>`).join('')}<dt><span class="vs ok">✓ Verified</span></dt><dd>Source details independently checked.</dd><dt><span class="vs no">Not yet verified</span></dt><dd>Carried over, added or corrected without an independent check. Confirm against the original before relying on it.</dd></dl><p class="mt">An entry with no Required or Encouraged badge is voluntary: good practice that nobody enforces. The year or version under each option is the current version where the register gives one.</p><ol class="rl rl2">${g.rules.slice(1).map(r=>`<li>${esc(r)}</li>`).join('')}</ol></div></details></section>`;
}
// Plain-text checklist for one route, for pasting into notes or a project plan.
function helpChecklist(g,i,essentials,base){
  const r=g.routes[i], L=[r.title, r.for||'', ''];
  r.steps.filter(s=>!(essentials&&s.optional)).forEach((s,n)=>{
    L.push(`${n+1}. ${s.title} (${HELP_MODE[s.mode]}${s.optional?', optional':''})`);
    const line=(p,pre)=>{ const b=BY[p[0]], s=(g.resources||[]).find(x=>'res:'+x.key===p[0]); if(s) L.push(`   - [ ] ${pre}${s.short} - ${p[1]} ${s.url}`); if(b) L.push(`   - [ ] ${pre}${b.short} (${b.cv||b.year}) - ${p[1]} ${base}#${p[0]}`); };
    s.picks.forEach(p=>line(p,'')); if(!essentials) (s.extra||[]).forEach(p=>line(p,'If it applies: '));
  });
  if(r.note) L.push('', r.note);
  L.push('', 'Suggestions only, not an approved pathway. From the ABM Documentation Standards Register: '+base);
  return L.join('\n');
}
function bindHelp(root,g){
  if(!root||!g) return;
  root.addEventListener('click',e=>{
    const cc=e.target.closest('.cc'); if(cc){ const p=cc.closest('.rp'), text=helpChecklist(g,+cc.dataset.i,p.classList.contains('ess'),location.href.split('#')[0]), label=cc.dataset.t||(cc.dataset.t=cc.textContent), done=m=>{ cc.textContent=m; setTimeout(()=>{ cc.textContent=label; },1600); };
      (navigator.clipboard?navigator.clipboard.writeText(text):Promise.reject()).then(()=>done('Checklist copied'),()=>done('Copy failed')); }
  });
  root.addEventListener('change',e=>{ if(e.target.classList&&e.target.classList.contains('ess')) e.target.closest('.rp').classList.toggle('ess',e.target.checked); });
}
