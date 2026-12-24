// Run: python scripts/build.py && node --test tests/*.test.js   (Node >= 18, no dependencies)
const test = require('node:test'), assert = require('node:assert');
const fs = require('fs'), path = require('path'), vm = require('vm');
const S = require('../site/search.js');
const root = path.join(__dirname, '..');
const data = JSON.parse(fs.readFileSync(path.join(process.env.DIST || path.join(root, 'dist'), 'data/standards.json'), 'utf8'));
const D = S.prepare(data.records), meta = data.meta;
const ids = (q, n = 99) => S.rank(q, D, { meta }).results.slice(0, n).map(o => o.r.id);

test('JS query embedding matches the vectors Python stored (build/browser parity)', () => {
  assert.equal(meta.backend, 'lsa');
  for (const r of D) assert.ok(S.cosine(S.embedLSA(S.docText(r), meta), r.vec) > 0.99, r.id);
});
test('"ODD" surfaces the ODD (2020) standard near the top', () => assert.ok(ids('ODD', 6).includes('SR-003')));
test('natural language filters: "mandatory checklist for health"', () => {
  const res = S.rank('mandatory checklist for health', D, { meta }).results;
  assert.ok(res.length >= 1);                                              // hedged "required or encouraged" entries are not Required; clinical checklists were removed from the register
  assert.ok(res.every(o => o.r.b === 'Required' && (o.r.dom + o.r.other).toLowerCase().includes('health')));
  assert.ok(res.some(o => o.r.id === 'SR-091'));                          // CHEERS
});
test('"machine-readable schema" returns only machine-readable entries', () => {
  const res = S.rank('machine-readable schema', D, { meta }).results;
  assert.ok(res.every(o => o.r.m !== 'No'));
  assert.ok(['SR-065', 'SR-057'].every(i => res.some(o => o.r.id === i)));
});
test('synonym expansion: "validation" finds the V&V framework first', () => assert.ok(ids('validation', 3).includes('SR-024')));
test('semantic: "how do agents make decisions" finds ODD+D', () => assert.ok(ids('how do agents make decisions', 5).includes('SR-004')));
test('semantic: "publishing rules for journals" finds TOP and AEA', () => {
  const r = ids('publishing rules for journals'); assert.ok(r.includes('SR-073') && r.includes('SR-075'));
});
test('nonsense query returns nothing', () => assert.equal(ids('zzzqqq').length, 0));
test('KNOWN WEAKNESS: paraphrase query should reach reproducibility standards (needs neural vectors)',
  { todo: 'LSA over about 60 short docs is too weak; expected to pass with --backend minilm' }, () => {
    const r = ids('prove my results can be reproduced by others', 8);
    assert.ok(['SR-071', 'SR-072', 'SR-073', 'SR-075'].some(i => r.includes(i)));
  });

test('every card renders cleanly (no undefined/NaN/broken links)', () => {
  const ctx = vm.createContext({ D, BY: Object.fromEntries(D.map(r => [r.id, r])) });
  const card = vm.runInContext(fs.readFileSync(path.join(root, 'site/card.js'), 'utf8') + ';card', ctx);
  for (const r of D) {
    const h = card(r);
    assert.ok(h.includes(r.id), r.id);
    assert.ok(!/undefined|NaN|\[object|href="n\/a/.test(h), `${r.id} has a rendering glitch`);
    if (!r.url) assert.ok(!h.includes('Open the standard'), `${r.id} shows a link it does not have`);
  }
});

test('help tab renders every guidance pick (none silently dropped, nothing broken)', () => {
  const ctx = vm.createContext({ BY: Object.fromEntries(D.map(r => [r.id, r])) });
  vm.runInContext(fs.readFileSync(path.join(root, 'site/card.js'), 'utf8'), ctx);
  const render = vm.runInContext(fs.readFileSync(path.join(root, 'site/help.js'), 'utf8') + ';renderHelp', ctx);
  const g = data.guidance, html = render(g);
  const picks = JSON.stringify(g).match(/\["SR-\d{3}"/g).length;
  assert.equal((html.match(/class="lk" data-id=/g) || []).length, picks);
  assert.ok(!/undefined|NaN|\[object/.test(html));
});

test('filter phrase is removed once only: \"machine-readable schema\" equals \"machine-readable\"', () => assert.equal(ids('machine-readable schema').length, ids('machine-readable').length));
test('plural query terms match singular text', () => assert.equal(ids('checklists').length, ids('checklist').length));
test('\"unverified\" filters to unverified entries only', () => {
  const res = S.rank('unverified', D, { meta }).results; assert.ok(res.length > 0 && res.every(o => o.r.v === 'Unverified'));
});

test('guidance routes are short, ordered and every step declares how to choose', () => {
  const g = data.guidance;
  assert.ok(g.routes.length >= 5);
  for (const r of g.routes) {
    assert.ok(r.steps.length <= 4, r.title);
    for (const s of r.steps) { assert.ok(['one', 'do', 'seq', 'each'].includes(s.mode), s.title); assert.ok(s.picks.length <= 4, s.title); }
  }
  for (const j of g.jobs) assert.ok(['one', 'do', 'seq', 'each'].includes(j.mode) && j.picks.length <= 4, j.title);
  const ctx = vm.createContext({ BY: Object.fromEntries(D.map(r => [r.id, r])) });
  vm.runInContext(fs.readFileSync(path.join(root, 'site/card.js'), 'utf8'), ctx);
  const html = vm.runInContext(fs.readFileSync(path.join(root, 'site/help.js'), 'utf8') + ';renderHelp', ctx)(g);
  assert.ok(html.includes('Choose one') && html.includes('Do in this order'));
  const seps = g.routes.flatMap(r => r.steps).filter(x => x.mode === 'one').reduce((n, x) => n + x.picks.length - 1, 0) + g.jobs.filter(x => x.mode === 'one').reduce((n, x) => n + x.picks.length - 1, 0);
  assert.equal((html.match(/class="or"/g) || []).length, seps);  // alternatives are visibly separated by "or"
  assert.equal((html.match(/class="why"/g) || []).length, (html.match(/class="op( res)?"/g) || []).length);  // every option carries its own description
});

test('card: primary link in the header, calm unverified note, no placeholder box', () => {
  const ctx = vm.createContext({ D, BY: Object.fromEntries(D.map(r => [r.id, r])) });
  const card = vm.runInContext(fs.readFileSync(path.join(root, 'site/card.js'), 'utf8') + ';card', ctx);
  for (const r of D) {
    const h = card(r), word = r.kind === 'Guideline' ? 'guideline' : 'standard';
    assert.ok(h.indexOf(`Open the ${word}`) < h.indexOf('class="cb"') || !r.url, r.id);   // action sits in the header, above the body
    assert.ok(!h.includes('Placeholder'), `${r.id} shows the TODO placeholder`);
    assert.ok(!h.includes('class="bd Voluntary"'), `${r.id} shows a Voluntary badge`);
    assert.equal(h.includes('class="bd Required"') || h.includes('class="bd Encouraged"'), r.b === 'Required' || r.b === 'Encouraged', r.id);
    assert.ok(h.includes('Related entries') === (/SR-\d{3}|CoMSES Net|EQUATOR Network/.test(r.rel) || h.includes('Similar')), r.id);
    assert.ok(!h.includes('More like this') && !/<p>[^<]*SR-\d{3}/.test(h.split('Related entries')[1] || ''), `${r.id} shows raw IDs in the related text`);
    assert.ok(h.indexOf('More details') > 0 && h.indexOf('More details') < h.indexOf('Method focus') && h.indexOf('Key facts') < h.indexOf('More details'), r.id);
    assert.ok(!/(\S+) \(\1\)/.test((h.split('Related entries')[1] || '').split('</p>')[0]), `${r.id} repeats a name in the related text`);
    assert.ok(h.includes(`How to cite this ${word}`) && h.includes('data-copyref'), r.id);
    if (r.v === 'Unverified') assert.ok(h.includes('Not independently verified yet') && !h.includes('⚠'), r.id);
  }
});

test('feedback links: GitHub issue when no form is set, Google Form prefilled once set (independent of the real config)', () => {
  const src = fs.readFileSync(path.join(root, 'site/config.js'), 'utf8');
  const run = extra => vm.runInContext(src + extra + ';[suggestUrl(R), issueUrl(R), suggestUrl()]', vm.createContext({ R: { id: 'SR-003', short: 'ODD (2020)' } }));
  const [f0, g0] = run(";FEEDBACK.formUrl='';FEEDBACK.entry={about:'',kind:''}");
  assert.equal(f0, ''); assert.ok(g0.includes('issues/new?title=Edit%20suggestion%3A%20SR-003'));
  const [f1, , f2] = run(";FEEDBACK.formUrl='https://docs.google.com/forms/d/e/X/viewform';FEEDBACK.entry={about:'entry.111',kind:''}");
  assert.ok(f1.startsWith('https://docs.google.com/forms/d/e/X/viewform?usp=pp_url&entry.111=SR-003%20ODD%20(2020)'));
  assert.equal(f2, 'https://docs.google.com/forms/d/e/X/viewform?usp=pp_url');
});

test('config.js as committed is well-formed (form link and prefill ids, or empty)', () => {
  const c = vm.createContext({}); vm.runInContext(fs.readFileSync(path.join(root, 'site/config.js'), 'utf8') + ';this.F=FEEDBACK', c);
  const F = c.F;
  assert.ok(F.formUrl === '' || /^https:\/\/docs\.google\.com\/forms\/d\/e\/[\w-]+\/viewform$/.test(F.formUrl), 'formUrl must be the responder link ending in /viewform');
  for (const k of ['about', 'kind']) assert.ok(F.entry[k] === '' || /^entry\.\d+$/.test(F.entry[k]), `entry.${k} must look like entry.123456789`);
  assert.ok(!F.entry.kind || F.kindCorrect, 'kindCorrect needed when a type id is set');
});

const ADDR = ['posiebers', 'gmail.com'].join('@');   // built from parts so the address is not stored in clear text in the repo
test('about dialog: maintainer, licence, citation note and honest verification count', () => {
  const ctx = vm.createContext({ D, BY: Object.fromEntries(D.map(r => [r.id, r])) });
  for (const f of ['site/card.js', 'site/config.js', 'site/about.js']) vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), ctx);
  const unv = D.filter(r => r.v !== 'Verified').length;
  const h = vm.runInContext('renderAbout', ctx)({ count: D.length, unverified: unv, built: '2026-12-05' });
  for (const s of ['Peer-Olaf Siebers', 'data-reveal', 'creativecommons.org/licenses/by/4.0/legalcode', 'CC BY 4.0', 'Google Scholar does not allow scraping', 'unverified prototype', 'What is included', 'Advice papers, method papers and tools', 'point by point', `${unv} of ${D.length} entries`, '(2026)']) assert.ok(h.includes(s), s);
  assert.ok(!/undefined|NaN/.test(h));
  assert.ok(!h.includes(ADDR), 'address must not be in the initial About HTML');
  const el = { outerHTML: '' }; vm.runInContext('revealEmail', ctx)(el); assert.equal(el.outerHTML, `<a href="mailto:${ADDR}">${ADDR}</a>`);
  assert.ok(fs.readFileSync(path.join(root, 'site/index.html'), 'utf8').includes('src="about.js"'));
  const cff = fs.readFileSync(path.join(root, 'CITATION.cff'), 'utf8'); assert.ok(cff.includes('license: CC-BY-4.0') && cff.includes('Siebers'));
});

test('the maintainer email address is not stored in clear text in any public file', () => {
  const files = [...fs.readdirSync(path.join(root, 'site')).map(f => 'site/' + f), ...fs.readdirSync(path.join(root, 'data')).map(f => 'data/' + f), 'README.md', 'CITATION.cff'];
  for (const f of files) assert.ok(!fs.readFileSync(path.join(root, f), 'utf8').includes(ADDR), `${f} contains the address`);
});
test('searching by register ID: "SR-012", "sr012", "sr 12" all find SR-012 only', () => {
  for (const q of ['SR-012', 'sr-012', 'sr012', 'sr 12', 'SR_12']) assert.deepEqual(ids(q), ['SR-012'], q);
  assert.deepEqual(ids('sr-012 sr-094').sort(), ['SR-012', 'SR-094']);
  assert.deepEqual(S.parse('SR-012').terms, []);
});

test('use cases render as a bullet list with compact link buttons, and only when present', () => {
  const ctx = vm.createContext({ D, BY: Object.fromEntries(D.map(r => [r.id, r])) });
  const card = vm.runInContext(fs.readFileSync(path.join(root, 'site/card.js'), 'utf8') + ';card', ctx);
  let n = 0;
  for (const r of D) {
    const h = card(r);
    assert.equal(h.includes('Real-world use cases'), !!r.usecases, r.id);
    if (!r.usecases) continue;
    n++; const lines = r.usecases.split('\n').filter(Boolean);
    assert.equal((h.replace(/<ul class="lc">[\s\S]*?<\/ul>/, '').match(/<li>/g) || []).length, lines.length, r.id);
    const notes = lines.filter(l => /^No /.test(l) && !/https?:\/\//.test(l));
    assert.equal((h.match(/class="ucl"/g) || []).length, lines.length - notes.length, `${r.id}: one link button per use case`);
    assert.ok(lines.every(l => notes.includes(l) || /https?:\/\/\S+$/.test(l)), `${r.id}: every use case needs a link (or is a "No ..." note)`);
    assert.ok(!/<li>[^<]*https?:\/\//.test(h), `${r.id}: raw URL shown as text`);
  }
  assert.ok(n >= 5);
});

test('merged entries keep every version and use case; retired IDs are gone', () => {
  const by = Object.fromEntries(D.map(r => [r.id, r]));
  for (const v of ['ODD 2006', 'ODD 2010', 'ODD 2020']) {
    assert.ok(by['SR-003'].ref.includes(v + ':'), v + ' reference');
    assert.ok(by['SR-003'].usecases.split('\n').some(l => l.startsWith(v + ':')), v + ' use case');
  }
  for (const v of ['STRESS-ABS', 'STRESS-DES', 'STRESS-SD']) {
    assert.ok(by['SR-051'].desc.includes(v), v);
    assert.ok(by['SR-051'].usecases.split('\n').some(l => l.includes(v)), v + ' use case');
  }
  assert.ok(by['SR-021'].desc.includes('GenAI') && by['SR-021'].ref.includes('GenAI variant:'));
  assert.ok(by['SR-021'].usecases.split('\n').some(l => l.startsWith('GenAI variant')));
  for (const i of ['SR-001', 'SR-002', 'SR-022', 'SR-043', 'SR-052', 'SR-053', 'SR-054', 'SR-056', 'SR-074', 'SR-081', 'SR-082']) assert.ok(!by[i], i + ' should be retired');
});
test('new topics are searchable: hybrid, synthetic population, qualitative interviews, agent-oriented methodologies', () => {
  assert.ok(['SR-036', 'SR-037'].every(i => ids('hybrid').includes(i)));
  assert.ok(ids('synthetic population').includes('SR-070'));
  assert.ok(ids('qualitative interviews').includes('SR-096'));
  assert.ok(['SR-032', 'SR-033', 'SR-034', 'SR-035'].every(i => ids('agent-oriented methodology').includes(i)));
});
test('help tab shows the background reading list as a collapsed section of plain links', () => {
  const g = data.guidance, ctx = vm.createContext({ BY: Object.fromEntries(D.map(r => [r.id, r])) });
  vm.runInContext(fs.readFileSync(path.join(root, 'site/card.js'), 'utf8'), ctx);
  const html = vm.runInContext(fs.readFileSync(path.join(root, 'site/help.js'), 'utf8') + ';renderHelp', ctx)(g);
  assert.ok(g.reading.length >= 4 && html.includes('id="hs-read"') && html.includes('Context papers, not standards'));
  assert.equal((html.split('id="hs-read"')[1].split('</section>')[0].match(/<li>/g) || []).length, g.reading.length);
  assert.ok(!/undefined|NaN|\[object/.test(html));
});

test('multi-version entries: intro paragraph, one bullet per version, one paragraph per reference', () => {
  const ctx = vm.createContext({ D, BY: Object.fromEntries(D.map(r => [r.id, r])) });
  const card = vm.runInContext(fs.readFileSync(path.join(root, 'site/card.js'), 'utf8') + ';card', ctx);
  const odd = card(D.find(r => r.id === 'SR-003'));
  assert.equal((odd.match(/<li class="v">/g) || []).length, 3);
  for (const v of ['ODD 2006', 'ODD 2010', 'ODD 2020']) assert.ok(odd.includes('<li class="v">' + v), v + ' bullet starts with its version name');
  assert.ok(odd.indexOf('class="lead2"') < odd.indexOf('<ul class="vl">'), 'general explanation comes before the version bullets');
  assert.equal((odd.match(/<div class="ref">[\s\S]*?<\/div>/)[0].match(/<p>/g) || []).length, 3, 'three separate reference paragraphs');
  assert.equal((card(D.find(r => r.id === 'SR-051')).match(/<li class="v">STRESS-/g) || []).length, 3);
});

test('GenAI field is Yes/Partial/No; Multi-Agent Systems and System Dynamics are no longer domains', () => {
  assert.ok(D.every(r => ['Yes', 'Partial', 'No'].includes(r.g)));
  const by = Object.fromEntries(D.map(r => [r.id, r]));
  assert.equal(by['SR-100'].g, 'Partial', 'ODD+LLM asks about persona source and generator models');
  assert.equal(by['SR-101'].g, 'Partial', 'TRIPOD-LLM asks about models involved in labelling');
  assert.ok(!D.some(r => r.dom === 'Multi-Agent Systems' || r.dom === 'System Dynamics'));
  assert.equal(S.parse('llm').f.length, 0, 'no GenAI query rule any more: plain keyword search');
});

test('help tab: every route has a group and a one-line purpose, and can be cut down to essentials', () => {
  for (const r of data.guidance.routes) {
    assert.ok(r.group && r.for, r.title + ' needs a group and a "for" line');
    assert.ok(r.steps.some(st => !st.optional), r.title + ' needs at least one non-optional step');
  }
});

test('help tab: no standard is hidden, and the venue table lists every required or encouraged standard', () => {
  const ctx = vm.createContext({ BY: Object.fromEntries(D.map(r => [r.id, r])) });
  vm.runInContext(fs.readFileSync(path.join(root, 'site/card.js'), 'utf8'), ctx);
  const help = vm.runInContext(fs.readFileSync(path.join(root, 'site/help.js'), 'utf8') + ';({ renderHelp, helpChecklist })', ctx);
  const html = help.renderHelp(data.guidance);
  for (const r of D) assert.ok(html.includes('data-id="' + r.id + '"'), r.id + ' is not reachable from the tab');
  const venue = html.slice(html.indexOf('id="hs-venue"'), html.indexOf('id="hs-jobs"'));
  for (const r of D.filter(r => r.b === 'Required' || r.b === 'Encouraged')) assert.ok(venue.includes('data-id="' + r.id + '"'), r.id + ' missing from the venue table');
  const g = data.guidance, i = g.routes.findIndex(r => r.steps.some(st => st.optional && st.extra));
  const full = help.helpChecklist(g, i, false, 'https://example.org/'), core = help.helpChecklist(g, i, true, 'https://example.org/');
  assert.ok(full.includes('https://example.org/#SR-') && full.includes('- [ ] '));
  assert.ok(core.length <= full.length && !/If it applies:/.test(core) && !/optional\)/.test(core), 'essentials drops optional steps and extras');
});

test('help tab: suggestions notice, plain-word verification, current versions, and unfolding cards', () => {
  const ctx = vm.createContext({ BY: Object.fromEntries(D.map(r => [r.id, r])) });
  vm.runInContext(fs.readFileSync(path.join(root, 'site/card.js'), 'utf8'), ctx);
  const html = vm.runInContext(fs.readFileSync(path.join(root, 'site/help.js'), 'utf8') + ';renderHelp', ctx)(data.guidance);
  assert.ok(html.includes('suggestions, not approved pathways'), 'states that the routes are suggestions');
  assert.equal((html.match(/class="callout"/g) || []).length, 1, 'one combined notice');
  assert.ok(html.includes('Not yet verified') && html.includes('✓ Verified') && !html.includes('class="vd'), 'verification is shown in words, not dots');
  const odd = html.slice(html.indexOf('data-id="SR-003"'), html.indexOf('data-id="SR-003"') + 600);
  assert.ok(odd.includes('2020 version') && !odd.includes('2006'), 'ODD is shown at its current version');
  const domains = new Set(D.filter(r => r.b === 'Required' || r.b === 'Encouraged').map(r => r.dom));
  assert.equal((html.match(/<details class="rt rp">/g) || []).length, data.guidance.routes.length, 'one unfolding card per route');
  assert.equal((html.match(/<details class="rt vp">/g) || []).length, domains.size, 'one unfolding card per field');
  assert.ok(!/<details[^>]*\sopen/.test(html), 'everything starts folded');
  assert.ok((html.match(/<summary>[\s\S]*?<\/summary>/g) || []).every(x => !/class="(md|bd)\b/.test(x)), 'no badges on folded cards');
});


test('search logic: "exact phrase", AND, OR (AND is read before OR)', () => {
  const set = q => new Set(ids(q)), has = (r, re) => re.test(Object.values(r._f).join(' | '));
  const a = set('ethnographic AND qualitative'), o = set('ethnographic OR hybrid');
  assert.ok(a.size > 0 && [...a].every(i => set('ethnographic').has(i) && set('qualitative').has(i)));
  assert.ok([...set('ethnographic'), ...set('hybrid')].every(i => o.has(i)), 'OR keeps everything either word finds');
  for (const i of set('hybrid')) assert.ok(set('hybrid OR zzzqqq').has(i), i);
  assert.equal(ids('hybrid AND zzzqqq').length, 0, 'no partial or semantic fallback');
  const p = S.rank('"data use"', D, { meta }).results;
  assert.ok(p.length > 0 && p.every(x => has(x.r, /\bdata[^a-z0-9]+uses?\b/)));
  assert.equal(ids('“data use”').length, p.length, 'curly quotes from phone keyboards work');
  assert.equal(ids('"use data zzz"').length, 0);
  assert.ok(S.rank('mandatory OR voluntary', D, { meta }).results.every(x => ['Required', 'Voluntary'].includes(x.r.b)));
  assert.ok(set('mandatory OR voluntary').size > set('mandatory AND health').size);
  assert.deepEqual(S.parseBool('a1 b1 OR c1').map(g => g.map(x => x.l)), [['a1', 'b1'], ['c1']]);
  assert.ok(ids('hybrid OR').includes('SR-036'), 'a half-typed query does not fail');
});

test('every entry has a type, which is not turned into an automatic search filter', () => {
  assert.ok(D.every(r => r.kind === 'Standard' || r.kind === 'Guideline'));
  assert.deepEqual(S.parse('standard guideline').f, []);
});

test('repositories and libraries: no card, listed in their own section and linked from routes', () => {
  assert.deepEqual(data.guidance.resources.map(x => x.retired).filter(Boolean), ['SR-074', 'SR-081']);
  const ctx = vm.createContext({ BY: Object.fromEntries(D.map(r => [r.id, r])), esc: String });
  const help = vm.runInContext(fs.readFileSync(path.join(root, 'site/help.js'), 'utf8') + ';({renderHelp, helpChecklist})', ctx);
  const html = help.renderHelp(data.guidance);
  for (const x of data.guidance.resources) assert.ok(html.includes(`id="res-${x.key}"`) && html.includes(x.url), x.key);
  for (const k of ['comses', 'equator']) assert.ok(html.includes(`data-go="res-${k}"`), k);
  assert.ok(help.helpChecklist(data.guidance, 0, false, 'u').includes('CoMSES Net - '));
});
