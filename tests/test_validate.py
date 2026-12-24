import csv
from common import COLS, DATA
from validate import validate

def row(**over):
    base = {h: 'x' for h in COLS}
    base.update({'ID': 'SR-001', 'Short Name': 'A', 'Year (first pub.)': '2020', 'Primary Function': 'Describe model',
                 'Primary Domain': 'Ecology', 'Entry Type': 'Standard', 'Binding Status': 'Voluntary', 'Verification Status': 'Verified 2026-01-01',
                 'Machine-Readable': 'No', 'Asks about GenAI use': 'No',
                 'Canonical Resource URL': 'https://doi.org/10.1/x', 'Citations (count)': '5',
                 'Relationship to Other Entries': 'Extends SR-002', 'Reference (full)': 'A (2020). https://doi.org/10.1/x'})
    base.update(over)
    return base

def write(tmp_path, rows):
    p = tmp_path / 'r.csv'
    with open(p, 'w', newline='', encoding='utf-8') as f:
        w = csv.DictWriter(f, fieldnames=list(COLS)); w.writeheader(); w.writerows(rows)
    return p

def errors(tmp_path, rows):
    return [m for lvl, _, m in validate(write(tmp_path, rows)) if lvl == 'error']

def pair(**over):  # two valid rows so SR-002 exists for relationship checks
    return [row(), row(**{'ID': 'SR-002', 'Short Name': 'B', 'Relationship to Other Entries': 'Updates SR-001'}) | over]

def test_real_register_has_no_errors():
    assert [i for i in validate(DATA) if i[0] == 'error'] == []

def test_valid_rows_pass(tmp_path):
    assert errors(tmp_path, pair()) == []

def test_duplicate_id(tmp_path):
    assert any('duplicate' in m for m in errors(tmp_path, [row(), row(**{'Short Name': 'B'})]))

def test_bad_id_format(tmp_path):
    assert any('SR-###' in m for m in errors(tmp_path, [row(ID='SR-1')]))

def test_unknown_relationship(tmp_path):
    assert any('SR-999' in m for m in errors(tmp_path, [row(**{'Relationship to Other Entries': 'See SR-999'})]))

def test_vocabulary_violation(tmp_path):
    assert any('vocab' in m for m in errors(tmp_path, pair(**{'Primary Domain': 'Astrology'})))

def test_status_prefix(tmp_path):
    assert any('Verification Status' in m for m in errors(tmp_path, pair(**{'Verification Status': 'looks fine'})))

def test_mojibake_detected(tmp_path):
    assert any('mojibake' in m for m in errors(tmp_path, pair(**{'Full Name': 'MÃ¼ller et al.'})))

def test_missing_required_field(tmp_path):
    assert any('empty required' in m for m in errors(tmp_path, pair(Description='')))

def test_implausible_year(tmp_path):
    assert any('year' in m for m in errors(tmp_path, pair(**{'Year (first pub.)': '1066'})))

def test_na_url_is_warning_not_error(tmp_path):
    issues = validate(write(tmp_path, pair(**{'Canonical Resource URL': 'n/a (book chapter)'})))
    assert not [i for i in issues if i[0] == 'error'] and any('canonical URL' in i[2] for i in issues)

def test_guidance_real_file_resolves():
    from validate import check_guidance
    from common import read_rows
    assert check_guidance({r['ID'] for r in read_rows()[1]}) == []

def test_guidance_unknown_id_is_error():
    from validate import check_guidance
    assert check_guidance({'SR-001'}, '[["SR-001","ok"],["SR-999","bad"]]')[0][1] == 'SR-999'

def test_genai_use_reporting_accepts_yes_and_no(tmp_path):
    assert errors(tmp_path, pair(**{'Asks about GenAI use': 'Yes (item 12 asks which LLM was used)'})) == []
    assert errors(tmp_path, pair(**{'Asks about GenAI use': 'Partial (item 8c asks about models involved in labelling)'})) == []
    assert errors(tmp_path, pair(**{'Asks about GenAI use': 'No'})) == []

def test_genai_use_reporting_rejects_other_values(tmp_path):
    assert any('Asks about GenAI use' in m for m in errors(tmp_path, pair(**{'Asks about GenAI use': 'Pre-dates GenAI'})))

def test_multi_agent_and_system_dynamics_are_not_domains(tmp_path):
    for d in ('Multi-Agent Systems', 'System Dynamics'):
        assert any('Primary Domain' in m for m in errors(tmp_path, pair(**{'Primary Domain': d})))

def test_count_without_source_warns(tmp_path):
    issues = validate(write(tmp_path, pair(**{'Citation Source & Date': 'Not retrieved'})))
    assert any('no recorded source' in i[2] for i in issues)

def test_hedged_binding_is_not_required():
    from common import binding_class
    assert binding_class('Required or encouraged by many journals') == 'Encouraged'
    assert binding_class('Required by most journals') == 'Required'

def test_guidance_overloaded_step_warns():
    from validate import check_guidance
    steps = [{'title': 't', 'mode': 'one', 'picks': [['SR-001', 'x']] * 5}]
    issues = check_guidance({'SR-001'}, '{"routes":[{"title":"r","steps":' + __import__('json').dumps(steps) + '}]}')
    assert any('more than 4' in i[2] for i in issues)

def test_guidance_real_file_is_short_and_valid():
    from validate import check_guidance
    from common import read_rows
    assert check_guidance({r['ID'] for r in read_rows()[1]}) == []

def test_foreign_id_in_text_warns(tmp_path):
    issues = validate(write(tmp_path, pair(**{'Relationship to Other Entries': 'Foundation for EV-003'})))
    assert any('EV-003' in m for lvl, _, m in issues if lvl == 'warning')

def test_real_register_mentions_no_foreign_ids():
    assert not [i for i in validate(DATA) if 'not an ID in this register' in i[2]]

def warnings(tmp_path, rows):
    return [m for lvl, _, m in validate(write(tmp_path, rows)) if lvl == 'warning']

def test_na_citation_count_is_deliberate_but_blank_still_warns(tmp_path):
    assert not any('citation count' in m for m in warnings(tmp_path, pair(**{'Citations (count)': 'N/A'})))
    assert any('no citation count' in m for m in warnings(tmp_path, pair(**{'Citations (count)': ''})))

def test_partial_genai_must_name_the_item_or_component(tmp_path):
    for bare in ('Partial', 'Partial ()', 'Partial: '):
        assert any("'Partial' must say" in m for m in errors(tmp_path, pair(**{'Asks about GenAI use': bare}))), bare

def test_long_current_version_label_warns(tmp_path):
    assert any('Current Version Label' in m for m in warnings(tmp_path, pair(**{'Current Version Label': 'x' * 41})))
    assert not any('Current Version Label' in m for m in warnings(tmp_path, pair(**{'Current Version Label': '2020 version'})))

