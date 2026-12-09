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
  assert.ok(res.length >= 5);                                              // hedged "required or encouraged" entries are no longer Required
  assert.ok(res.every(o => o.r.b === 'Required' && (o.r.dom + o.r.other).toLowerCase().includes('health')));
  assert.ok(res.some(o => o.r.id === 'SR-082'));                          // CONSORT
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
  { todo: 'LSA over 66 short docs is too weak; expected to pass with --backend minilm' }, () => {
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
  assert.ok(html.includes('Choose one') && html.includes('Do in this order') && html.includes('not yet independently verified'));
  const seps = g.routes.flatMap(r => r.steps).filter(x => x.mode === 'one').reduce((n, x) => n + x.picks.length - 1, 0) + g.jobs.filter(x => x.mode === 'one').reduce((n, x) => n + x.picks.length - 1, 0);
  assert.equal((html.match(/class="or"/g) || []).length, seps);  // alternatives are visibly separated by "or"
  assert.equal((html.match(/class="why"/g) || []).length, (html.match(/class="op"/g) || []).length);  // every option carries its own description
});

test('card: primary link in the header, calm unverified note, no placeholder box', () => {
  const ctx = vm.createContext({ D, BY: Object.fromEntries(D.map(r => [r.id, r])) });
  const card = vm.runInContext(fs.readFileSync(path.join(root, 'site/card.js'), 'utf8') + ';card', ctx);
  for (const r of D) {
    const h = card(r);
    assert.ok(h.indexOf('Open the standard') < h.indexOf('class="cb"') || !r.url, r.id);   // action sits in the header, above the body
    assert.ok(!h.includes('Placeholder'), `${r.id} shows the TODO placeholder`);
    assert.ok(!h.includes('class="bd Voluntary"'), `${r.id} shows a Voluntary badge`);
    assert.equal(h.includes('class="bd Required"') || h.includes('class="bd Encouraged"'), r.b === 'Required' || r.b === 'Encouraged', r.id);
    assert.ok(h.includes('Related standards') === (/SR-\d{3}/.test(r.rel) || h.includes('Similar')), r.id);
    assert.ok(!h.includes('More like this') && !/<p>[^<]*SR-\d{3}/.test(h.split('Related standards')[1] || ''), `${r.id} shows raw IDs in the related text`);
    assert.ok(h.indexOf('More details') > 0 && h.indexOf('More details') < h.indexOf('Method focus') && h.indexOf('Key facts') < h.indexOf('More details'), r.id);
    assert.ok(!/(\S+) \(\1\)/.test((h.split('Related standards')[1] || '').split('</p>')[0]), `${r.id} repeats a name in the related text`);
    assert.ok(h.includes('How to cite this standard') && h.includes('data-copyref'), r.id);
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
  for (const s of ['Peer-Olaf Siebers', 'data-reveal', 'creativecommons.org/licenses/by/4.0/legalcode', 'CC BY 4.0', 'Google Scholar does not allow scraping', 'unverified prototype', `${unv} of ${D.length} entries`, '(2026)']) assert.ok(h.includes(s), s);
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
    assert.equal((h.match(/<li>/g) || []).length, lines.length, r.id);
    const notes = lines.filter(l => /^No /.test(l) && !/https?:\/\//.test(l));
    assert.equal((h.match(/class="ucl"/g) || []).length, lines.length - notes.length, `${r.id}: one link button per use case`);
    assert.ok(lines.every(l => notes.includes(l) || /https?:\/\/\S+$/.test(l)), `${r.id}: every use case needs a link (or is a "No ..." note)`);
    assert.ok(!/<li>[^<]*https?:\/\//.test(h), `${r.id}: raw URL shown as text`);
  }
  assert.ok(n >= 5);
});
