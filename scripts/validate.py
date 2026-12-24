"""Validate data/register.csv. Exit 1 on errors. Emits GitHub annotations in CI.
Usage: python scripts/validate.py [path/to/register.csv]"""
import csv, json, datetime, os, re, sys
from collections import Counter
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from common import DATA, GUIDANCE, REQUIRED, ROOT, VOCAB, read_rows

MOJIBAKE = re.compile(r'Ã.|â€|Â\s')
TEXT_COLS = ['Short Name', 'Full Name', 'Description', 'Reference (full)', 'Explicit Exclusions / Scope Limits']


def check_guidance(known, text=None):
    """Every SR-### mentioned in data/guidance.json must exist in the register."""
    text = GUIDANCE.read_text(encoding='utf-8') if text is None else text
    out = [('error', ref, 'guidance.json refers to an unknown entry') for ref in sorted(set(re.findall(r'"(SR-\d{3})"', re.sub(r'"retired"\s*:\s*"SR-\d{3}"', '', text))) - known)]
    try: g = json.loads(text)
    except ValueError: return out
    res = g.get('resources', []) if isinstance(g, dict) else []
    keys = {'res:' + s['key'] for s in res}
    out += [('error', ref, 'guidance.json refers to an unknown resource') for ref in sorted(set(re.findall(r'"(res:\w+)"', text)) - keys)]
    out += [('error', s['retired'], 'retired ID must not be reused') for s in res if s.get('retired') in known]
    for r in (g.get('routes', []) if isinstance(g, dict) else []):  # keep the page short enough to follow
        if len(r['steps']) > 4: out.append(('warning', r['title'], 'guidance.json: route has more than 4 steps'))
        for st in r['steps']:
            if len(st['picks']) > 4: out.append(('warning', st['title'], 'guidance.json: step lists more than 4 standards'))
            if st.get('mode') not in ('one', 'do', 'seq', 'each'): out.append(('error', st['title'], 'guidance.json: step has no valid mode'))
    return out


def validate(path=DATA):
    """Return a list of (level, id, message). level is 'error' or 'warning'."""
    issues = []
    add = lambda lvl, i, m: issues.append((lvl, i, m))
    fields, rows = read_rows(path)
    for c in REQUIRED:
        if c not in fields:
            add('error', '-', f'missing column: {c}')
    if any(i[0] == 'error' for i in issues):
        return issues
    ids = [r['ID'].strip() for r in rows]
    known = set(ids)
    for dup, n in Counter(ids).items():
        if n > 1: add('error', dup, f'duplicate ID ({n} rows)')
    for dup, n in Counter(r['Short Name'].strip() for r in rows).items():
        if n > 1: add('warning', '-', f'short name used {n} times: {dup!r} (disambiguate, e.g. 2015a/2015b)')
    this_year = datetime.date.today().year
    for r in rows:
        i = r['ID'].strip() or '(blank)'
        if not re.fullmatch(r'SR-\d{3}', i): add('error', i, 'ID must match SR-###')
        for c in REQUIRED:
            if not (r.get(c) or '').strip(): add('error', i, f'empty required field: {c}')
        y = (r.get('Year (first pub.)') or '').strip()
        if not (y.isdigit() and 1950 <= int(y) <= this_year + 1): add('error', i, f'implausible year: {y!r}')
        for c in ('Primary Function', 'Primary Domain', 'Entry Type'):
            v = (r.get(c) or '').strip()
            if v and v not in VOCAB[c]: add('error', i, f'{c} {v!r} not in data/vocab.json')
        for c, prefixes in VOCAB['prefixes'].items():
            v = (r.get(c) or '').strip()
            if v and not v.startswith(tuple(prefixes)): add('error', i, f'{c} must start with one of {prefixes}; got {v[:40]!r}')
        if len((r.get('Current Version Label') or '').strip()) > 40: add('warning', i, 'Current Version Label is longer than 40 characters')
        g = (r.get('Asks about GenAI use') or '').strip()
        if g.startswith('Partial') and not g[len('Partial'):].strip(' :;,.()'): add('error', i, "Asks about GenAI use: 'Partial' must say which item or component")
        for c in TEXT_COLS:
            if MOJIBAKE.search(r.get(c) or ''): add('error', i, f'encoding damage (mojibake) in {c}')
        url = (r.get('Canonical Resource URL') or '').strip()
        if not url or url.lower().startswith('n/a'): add('warning', i, 'no canonical URL (leave blank rather than "n/a")' if url else 'no canonical URL')
        elif not url.startswith(('http://', 'https://')): add('error', i, f'URL must start with http(s)://: {url[:40]!r}')
        if not re.search(r'https?://', r.get('Reference (full)') or ''): add('warning', i, 'full reference has no DOI/URL')
        count = (r.get('Citations (count)') or '').strip()
        if count.upper() == 'N/A': pass  # deliberate: the resource has no citable publication
        elif not re.match(r'\d', count): add('warning', i, 'no citation count')
        elif not (r.get('Citation Source & Date') or '').strip() or (r.get('Citation Source & Date') or '').lower().startswith(('not retrieved', 'count source')):
            add('warning', i, 'citation count has no recorded source or date')
        for ref in set(re.findall(r'SR-\d{3}', r.get('Relationship to Other Entries') or '')):
            if ref not in known: add('error', i, f'relationship points to unknown entry {ref}')
        for col, val in r.items():  # IDs from other registers (for example EV-003) do not exist here
            for ref in set(re.findall(r'\b(?!SR-)[A-Z]{2,3}-\d{3}\b', val or '')):
                add('warning', i, f'{col} mentions {ref}, which is not an ID in this register')
    if Path(path) == DATA and GUIDANCE.exists():
        issues += check_guidance(known)
    return issues


def line_numbers(path):
    """ID -> first line of its row in the CSV (rows can span several lines), for GitHub annotations."""
    out, prev = {}, 0
    with open(path, newline='', encoding='utf-8-sig') as f:
        rd = csv.reader(f)
        for row in rd:
            if row and re.fullmatch(r'SR-\d{3}', row[0].strip()): out.setdefault(row[0].strip(), prev + 1)
            prev = rd.line_num
    return out


def main(argv):
    path = Path(argv[1]) if len(argv) > 1 else DATA
    issues = validate(path)
    ci = os.environ.get('GITHUB_ACTIONS') == 'true'
    lines = line_numbers(path) if ci else {}
    rel = Path(os.path.relpath(path, ROOT)).as_posix()
    for lvl, i, m in issues:
        if not ci: print(f'{lvl.upper():8} {i:8} {m}')
        elif m.startswith('guidance.json'): print(f'::{lvl} file=data/guidance.json::{i}: {m}')
        else: print(f'::{lvl} file={rel}' + (f',line={lines[i]}' if i in lines else '') + f'::{i}: {m}')
    _, rows = read_rows(path)
    unver = sum(1 for r in rows if not r['Verification Status'].startswith('Verified'))
    errs = sum(1 for i in issues if i[0] == 'error')
    print(f'\n{len(rows)} entries · {errs} errors · {len(issues)-errs} warnings · {unver} not yet verified')
    return 1 if errs else 0


if __name__ == '__main__':
    sys.exit(main(sys.argv))
