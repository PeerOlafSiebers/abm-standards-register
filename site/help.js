// Renders the "Which standard should I use?" tab from data/guidance.json. Needs globals BY and esc.
// Step and job modes: one = alternatives for the same job (pick one); do = a single standard;
// seq = several standards used in the order shown; each = different artefacts, use each that applies.
function renderHelp(g){
  if(!g) return '<p>No guidance data.</p>';
  const MODE={one:'Choose one',do:'Do this',seq:'Do in this order',each:'Use each that applies'};
  const MEANS={one:'The options do the same job. Pick one, not all of them.',do:'One standard for this step. No choice needed.',seq:'Several standards that build on each other. Use them in the order shown.',each:'Different things you may release. Use the ones that apply to you.'};
  const mode=m=>MODE[m]?`<span class="md ${m}">${MODE[m]}</span>`:'';
  // One option = one self-contained block: name and badge on the first line, its own description underneath.
  const opt=([id,why],n)=>{ const r=BY[id]; if(!r) return ''; const bd=(r.b==='Required'||r.b==='Encouraged')?`<span class="bd ${r.b}">${r.b}</span>`:'';
    return `<div class="op"><div class="top">${n?`<span class="sq">${n}.</span>`:''}<button class="lk" data-id="${id}">${esc(r.short)}</button>${bd}</div><div class="why">${esc(why||'')}</div></div>`; };
  const opts=(list,m)=>{ const h=list.map((p,i)=>opt(p,m==='seq'?i+1:0)).filter(Boolean); return `<div class="opg">${h.join(m==='one'?'<div class="or">or</div>':'')}</div>`; };
  const step=s=>`<li><div class="sh"><b>${esc(s.title)}</b>${mode(s.mode)}${s.optional?'<span class="md opt">Optional</span>':''}</div>${opts(s.picks,s.mode)}${s.extra&&s.extra.length?`<div class="gl">Also, if it applies</div>${opts(s.extra,'each')}`:''}</li>`;
  const route=r=>`<details class="rt"${r.open?' open':''}><summary><span class="ti"><span>${r.icon||''}</span> ${esc(r.title)}<span class="n">${r.steps.length} ${r.steps.length===1?'step':'steps'}</span></span><span class="flow">${r.steps.map(s=>esc(s.title)).join(' › ')}</span></summary><ol class="stp">${r.steps.map(step).join('')}</ol>${r.note?`<p class="mt">${esc(r.note)}</p>`:''}</details>`;
  const job=j=>`<details class="rt"><summary><span class="ti">${esc(j.title)} ${mode(j.mode)}<span class="n">${j.picks.length} options</span></span><span class="flow">${esc(j.ask)}</span></summary><div class="jb">${opts(j.picks,j.mode)}</div></details>`;
  const ids=[...new Set(JSON.stringify(g).match(/"SR-\d{3}"/g)||[])].map(s=>s.slice(1,-1)).filter(i=>BY[i]);
  const unv=ids.filter(i=>BY[i].v!=='Verified').length;
  const nav=[['hs-routes','Pick your route'],['hs-jobs','Compare options by job'],...(g.reading&&g.reading.length?[['hs-read','Background reading']]:[]),['hs-how','Labels and badges']];
  const read=(g.reading&&g.reading.length)?`<section class="hs" id="hs-read"><h2>Background reading</h2><details class="rt"><summary><span class="ti">Context papers, not standards<span class="n">${g.reading.length} papers</span></span><span class="flow">They explain why standards matter or how to use them. They offer no checklist or template and are not independently verified.</span></summary><div class="jb"><ul class="rd">${g.reading.map(x=>`<li>${x.url?`<a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.cite)}</a>`:esc(x.cite)}: ${esc(x.title)}. <span class="mt">${esc(x.why)}</span></li>`).join('')}</ul></div></details></section>`:'';
  const legend=[['Required','Many venues expect or mandate it. Check your target journal, funder or regulator.'],['Encouraged','Venues encourage it but do not enforce it.'],['Verified','Source details independently checked.'],['Unverified','Carried over or added without a check. Confirm before citing.'],['Check','Corrected after an automated extraction. Re-check before citing.'],['Yes','Machine-readable: tools can validate or process it. “Partial” means some parts can be.']];
  return `<div class="hn">${nav.map(([i,t])=>`<button class="chip" data-go="${i}">${t}</button>`).join('')}</div>
<p class="lead">Not sure what to pick? Open the route that fits you and work through its steps in order. Click any name to open its card.</p>
<div class="callout"><b>${esc(g.rules[0])}</b>${unv?`<span>${unv} of the ${ids.length} standards on this page are not yet independently verified. Check the banner on a card before you cite it.</span>`:''}</div>
<section class="hs" id="hs-routes"><h2>Pick your route</h2>${g.routes.map(route).join('')}</section>
<section class="hs" id="hs-jobs"><h2>Compare options by job</h2><p class="mt">Already know the job? These are the standards that compete for it, or that follow each other.</p>${g.jobs.map(job).join('')}</section>
${read}<section class="hs" id="hs-how"><h2>Labels and badges</h2><div class="gc"><dl class="lg">${Object.keys(MODE).map(m=>`<dt>${mode(m)}</dt><dd>${MEANS[m]}</dd>`).join('')}<dt><span class="md opt">Optional</span></dt><dd>Skip it if you are short on time.</dd>${legend.map(([b,t])=>`<dt><span class="bd ${b}">${b==='Yes'?'machine-readable':b}</span></dt><dd>${esc(t)}</dd>`).join('')}</dl><p class="mt">A standard with no Required or Encouraged badge is voluntary: good practice that nobody enforces.</p><ol class="rl rl2">${g.rules.slice(1).map(r=>`<li>${esc(r)}</li>`).join('')}</ol></div></section>`;
}
