// Renders the "Which standard should I use?" tab from data/guidance.json. Needs globals BY and esc.
// Step and job modes: one = alternatives for the same job (pick one); do = a single standard;
// seq = several standards used in the order shown; each = different artefacts, use each that applies.
function renderHelp(g){
  if(!g) return '<p>No guidance data.</p>';
  const MODE={one:'Choose one',do:'Do this',seq:'Do in this order',each:'Use each that applies'};
  const mode=m=>MODE[m]?`<span class="md ${m}">${MODE[m]}</span>`:'';
  const pick=([id,why],n)=>{ const r=BY[id]; return r?`<div class="pk">${n?`<span class="sq">${n}.</span>`:''}<button class="lk" data-id="${id}">${esc(r.short)}</button><span class="bd ${r.b}">${r.b}</span><span class="why">${esc(why||'')}</span></div>`:''; };
  const picks=(list,m)=>list.map((p,i)=>pick(p,m==='seq'?i+1:0)).join('');
  const step=s=>`<li><div class="sh"><b>${esc(s.title)}</b>${mode(s.mode)}${s.optional?'<span class="md opt">Optional</span>':''}</div>${picks(s.picks,s.mode)}${s.extra&&s.extra.length?`<div class="gl">Add if it applies</div>${picks(s.extra)}`:''}</li>`;
  const route=r=>`<details class="rt"${r.open?' open':''}><summary><span>${r.icon||''}</span> ${esc(r.title)}<span class="n">${r.steps.length} ${r.steps.length===1?'step':'steps'}</span></summary><ol class="stp">${r.steps.map(step).join('')}</ol>${r.note?`<p class="mt">${esc(r.note)}</p>`:''}</details>`;
  const job=j=>`<div class="gc"><h3>${esc(j.title)}</h3><p class="mt">${esc(j.ask)}</p><div class="sh">${mode(j.mode)}</div>${picks(j.picks,j.mode)}</div>`;
  const ids=[...new Set(JSON.stringify(g).match(/"SR-\d{3}"/g)||[])].map(s=>s.slice(1,-1)).filter(i=>BY[i]);
  const unv=ids.filter(i=>BY[i].v!=='Verified').length;
  const nav=[['hs-how','How to read'],['hs-routes','Pick your route'],['hs-jobs','Compare options by job'],['hs-read','Reading a card']];
  const legend=[['Required','Many venues expect or mandate it. Check your target journal, funder or regulator.'],['Voluntary','Good practice; nobody enforces it.'],['Encouraged','Venues encourage it but do not enforce it.'],['Verified','Source details independently checked.'],['Unverified','Carried over or added without a check. Confirm before citing.'],['Check','Corrected after an automated extraction. Re-check before citing.'],['Yes','Machine-readable: tools can validate or process it. “Partial” means some parts can be.']];
  return `<div class="hn">${nav.map(([i,t])=>`<button class="chip" data-go="${i}">${t}</button>`).join('')}</div>
<p class="lead">Not sure what to pick? Open the route that fits you and work through its steps in order. Click any name to open its card.</p>
<section class="hs" id="hs-how"><h2>How to read this page</h2><div class="gc"><dl class="lg">${Object.keys(MODE).map(m=>`<dt>${mode(m)}</dt><dd>${{one:'The options do the same job. Pick one, not all of them.',do:'One standard for this step. No choice needed.',seq:'Several standards that build on each other. Use them in the order shown.',each:'Different things you may release. Use the ones that apply to you.'}[m]}</dd>`).join('')}<dt><span class="md opt">Optional</span></dt><dd>Skip it if you are short on time.</dd></dl><ol class="rl rl2">${g.rules.map(r=>`<li>${esc(r)}</li>`).join('')}</ol>${unv?`<p class="mt">${unv} of the ${ids.length} standards on this page are not yet independently verified. Check the banner on a card before you cite it.</p>`:''}</div></section>
<section class="hs" id="hs-routes"><h2>Pick your route</h2>${g.routes.map(route).join('')}</section>
<section class="hs" id="hs-jobs"><h2>Compare options by job</h2><p class="mt">Already know the job? Here are the standards that compete for it, or follow each other.</p><div class="gg">${g.jobs.map(job).join('')}</div></section>
<section class="hs" id="hs-read"><h2>Reading a card</h2><div class="gc"><dl class="lg">${legend.map(([b,t])=>`<dt><span class="bd ${b}">${b==='Yes'?'machine-readable':b}</span></dt><dd>${esc(t)}</dd>`).join('')}</dl></div></section>`;
}
