# ABM Documentation Standards Register

**Developed with the support of GenAI (Claude).**

Searchable cards for documentation, transparency and reproducibility standards and guidelines.
`data/register.csv` is the single source of truth; everything else is generated from it.

The register is still under development, and most entries have not yet been verified.

## Layout
| Path | What |
|---|---|
| `data/register.csv` | The register (one row per standard or guideline). **Edit this.** |
| `data/vocab.json` | Controlled vocabularies enforced by the validator (see [Controlled columns](#controlled-columns-and-validation-rules)) |
| `data/guidance.json` | Content of the "Which standard?" tab: `routes`, `jobs`, `resources` (repositories, libraries and standards organisations), `reading` and `rules` |
| `scripts/validate.py` | Data rules (IDs, vocab, URLs, relationships, encoding damage) |
| `scripts/build.py` | CSV → `dist/` (JSON + search vectors + `/standards/SR-###/` stable links, including redirects for retired resource IDs) |
| `scripts/common.py` | Shared loading, column mapping and the classifiers behind the filters (binding, machine-readable, verification, GenAI) |
| `scripts/xlsx_to_csv.py` | One-off import of the old v0.4 workbook (needs `openpyxl`, which is not in `requirements.txt`). Not part of the normal workflow |
| `site/` | Static front end: `search.js` (ranking), `card.js` (card), `app.js` (UI, tabs, dialogs), `help.js` ("Which standard?" tab), `about.js`, `config.js`, `style.css` (themes, layout) |
| `tests/` | pytest (data + build) and `node --test` (search + cards) |
| `.github/workflows/` | `ci.yml` (checks on pull requests and on pushes to any branch except `main`) and `deploy.yml` (checks, then publishes to GitHub Pages on pushes to `main`, or manually) |
| `CITATION.cff` | Citation metadata for GitHub's "Cite this repository" button |
| `requirements.txt`, `requirements-minilm.txt` | Python dependencies (the second adds `sentence-transformers` for the optional neural search backend) |

## Run and test locally (before pushing anything)
```bash
pip install -r requirements.txt            # numpy + pytest; Node needed for the JS tests (CI uses Python 3.12 and Node 24)
python scripts/validate.py                 # 1. is the data valid?
python scripts/build.py                    # 2. build dist/
pytest -q tests                            # 3. Python tests
node --test tests/*.test.js                # 4. search + card tests
python -m http.server -d dist 8000         # 5. look at it: http://localhost:8000
```
(`file://` won't work because the page fetches `data/standards.json`; use the local server.)
`python scripts/build.py --single-file dist/single.html` also writes one self-contained HTML file you can open directly.

`validate.py` prints **errors** and **warnings**. Errors make it exit with code 1 and fail CI; warnings are only reported
(for example a missing canonical URL, a full reference without a DOI/URL, a missing citation count, or a repeated short name).

## What gets a card
The inclusion rule, and the difference between a standard and a guideline, are set out in the About dialog ("What is included" and the two sections after it, in `site/about.js`). Repositories, libraries and standards organisations have no card.

## Add or change an entry
Edit the CSV, run `validate.py`, open a pull request. CI (`ci.yml`) runs the same steps as the list above (except the local server) and annotates problems on the changed lines.
Set `Entry Type` and, in `Entry Type Basis`, say why. The current values are AI suggestions that have not been reviewed.
Never reuse or renumber an ID. Leave the URL blank rather than writing `n/a`.
Keep the file as UTF-8; if you edit it in a spreadsheet, check that accented characters survive the export.

## Controlled columns and validation rules
Six columns of `data/register.csv` accept only fixed, pre-defined text. `validate.py` reports an **error** for anything else.
The option lists below are generated from `data/vocab.json` and match it exactly. Matching is **case-sensitive**.
To add an option, add it to `data/vocab.json` **and** to the tables here.

### Exact match (the cell must be one of the options, and cannot be empty)
**Entry Type**
- Guideline
- Standard

`Standard` is a fixed form you complete or are checked against; `Guideline` is structured recommendations with no fixed form. The site shows it as a badge on every card and offers it as a filter. `Entry Type Basis` records the reason and is not shown on the site.

**Primary Function**
- Archive & share
- Describe model
- Design experiments
- Document data use
- Document process
- Evaluate & validate
- Govern publication
- Report research

**Primary Domain**
- Climate Science
- Computer Science
- Data Science
- Ecology
- Economics
- General Science
- Health Economics
- Health/Medical Science
- Land Use Science
- Operations Research (OR)
- Social Simulation
- Systems Biology

### Must start with one of these words (anything may follow)
| Column | Allowed first words | Empty allowed? |
|---|---|---|
| Verification Status | `Verified`, `Carried over`, `Added by expert review`, `Added by AI`, `FIXED` | No (required) |
| Machine-Readable | `Yes`, `Partial`, `No` | Yes |
| Asks about GenAI use | `Yes`, `Partial`, `No` | Yes |

Examples: `Verified 2026-09-16 (web source)`, `Partial (model files and generated documentation)`, `No`.

- **Verification Status**: the site groups entries by their first word: `Verified…` counts as verified, `FIXED…` as "Check" (corrected, awaiting re-check), everything else as unverified.
- **Machine-Readable**: `Yes…` / `Partial…`; anything else, including an empty cell, is shown as `No`.
- **Asks about GenAI use**: `Yes` means the standard systematically asks which components of the work (for example the conceptual model, the input data, the code or the experimental framework) were generated by AI. `Partial` means at least one item asks about AI involvement in one component, such as AI-generated labels or offline content, but not across the work as a whole; the cell must name the item or component, for example `Partial (item 8c asks about models involved in labelling)`. `No` means no item asks about AI-generated components; a standard that merely concerns AI models does not count (answer `No`, with a short reason after it if useful). An empty cell counts as `No`. The same definition appears in the About dialog (`site/about.js`).

### Binding Status (not checked against a list)
The column may not be empty, but its wording is free. The Binding filter classes it by its first words:
`Mandatory`/`Mandated`/`Required`/`Effectively mandatory` → **Required**; `Required or (strongly) encouraged` and `Encouraged` → **Encouraged**;
`Voluntary` → **Voluntary**; anything else → **Other**. Start the cell with the right word so the entry lands in the intended filter.

### Other rules the validator enforces
Errors:
- **ID**: must match `SR-###` and be unique.
- **Year (first pub.)**: a number between 1950 and next year.
- **Current Version Label** (optional, at most 40 characters): the short label the "Which standard?" tab shows instead of the first-published year, so that a standard with several versions appears at its current one (for example `2020 version` for ODD). Leave it empty when the first-published year is also the current version.
- **Canonical Resource URL**: if present, must start with `http://` or `https://`.
- **Relationship to Other Entries**: every `SR-###` mentioned must exist in the register.
- **Required (non-empty) columns**: ID, Short Name, Full Name, Year (first pub.), Description, Artefact Type, Entry Type, Primary Function, Primary Domain, Binding Status, Verification Status, Provenance, Reference (full).
- **Encoding damage**: text such as `Ã¼` or `â€™` (UTF-8 read as another encoding) in Short Name, Full Name, Description, Reference (full) or Explicit Exclusions / Scope Limits.
- **`data/guidance.json`**: every `SR-###` and `res:<key>` it mentions must exist, a retired resource ID must not be used by a row, and every step needs a valid `mode` (`one`, `do`, `seq` or `each`).

Warnings only: missing or `n/a` URL, full reference without a DOI/URL, missing citation count (write `N/A` for a resource with no citable publication, such as a policy web page; `N/A` gives no warning) or a citation count without source/date,
a repeated Short Name, an ID from another register (such as `EV-003`) mentioned in any cell, and guidance routes with more than 4 steps or steps with more than 4 picks.

## Search
Hybrid ranking in `site/search.js`: weighted keyword match (name > function/domain > description), synonym expansion,
natural-language filters ("mandatory", "machine-readable", "health"), fused with vector similarity.

| Query | Result |
|---|---|
| `x y` | Both words, with synonyms and close meaning; partial matches if nothing has every word |
| `"x y"` | The exact phrase (a plural also matches) |
| `x AND y` | Both, with no semantic or partial matches |
| `x OR y` | Either, with no semantic or partial matches |

`AND` and `OR` must be in capitals, `AND` is read before `OR`, and brackets and NOT are not supported. The tip line above the search box (`site/index.html`) says the same in short.
"Understood as" appears next to the result count only when a filter word, a synonym or explicit logic changed the query. A search for a resource (the `terms` in `guidance.json`) also shows a pointer to its section.

- `--backend lsa` (default): offline TF-IDF + SVD vectors, no model download. Modest gains on about 70 short entries.
- `--backend minilm`: neural vectors (`pip install -r requirements-minilm.txt`); the browser then loads
  `all-MiniLM-L6-v2` via transformers.js from a CDN to embed queries. **Not exercised in CI** (needs model downloads);
  try it locally and watch the console. If the model fails to load the site falls back to keyword search.
- `--backend none`: no vectors; keyword search only.
- The test marked TODO in `tests/search.test.js` is the paraphrase case the neural backend should fix.

## Interface
Two views (Search & browse, Which standard?) are exposed as ARIA tabs and can be switched with the arrow keys, Home and End. While a card or the About dialog is open, the page behind it is locked (`html.lock` in `app.js` and `style.css`), so scrolling stays inside the dialog.

Search & browse has filters for type (standards or guidelines), domain, function, binding status, machine-readability, verification and GenAI use. Each result card shows its type top right; the opened card shows it after the ID.

The "Which standard?" tab is driven by `data/guidance.json` plus the register itself. From top to bottom:
- **Notice** that the content is a set of suggestions (the text is in `site/help.js`).
- **Pick your route** (`routes`): unfolding cards, grouped by their `group`, with a one-line `for` ("who is this for"). Each route has `steps` whose `picks` are `[ID, advice]` pairs, an optional `extra` list per step (entries that apply only in some cases) and an optional `note`. A step with `"optional": true` and every `extra` list are hidden by the "Essentials only" switch, so every route needs at least one non-optional step. "Copy checklist" turns the visible steps into a plain-text list with links. Keep routes short (at most 4 steps, at most 4 picks per step).
- **What venues expect** (generated from the register): one unfolding card per field, listing every entry whose Binding Status classes as Required or Encouraged.
- **Compare options by job** (`jobs`): the entries that compete for, or follow each other on, one job. The "Choose one" style badge shows once a card is opened.
- **Where to deposit and find guidance** (`resources`): repositories, libraries and standards organisations. Each has `key`, `retired` (optional: the ID of a former card), `short`, `name`, `url`, `text`, `note` and `terms`. Routes and jobs refer to one as `res:<key>`: the name jumps to this section and the arrow opens the website. Old `#SR-###` links to a retired ID land here too. Never reuse a retired ID. Two things are tied to the current keys and need editing if you add a resource: the links made from "Related entries" text in `site/card.js`, and the tests.
- **More in the register** (generated): every entry that no route or job mentions, so a new row shows up automatically.
- **Background reading** (`reading`): context papers that are neither standards nor guidelines.
- **Labels and badges**: folded legend, plus `rules` from the second one on (the first is not displayed).

Each option in a route or job shows its current version (or year), artefact type and verification status, a Required or Encouraged badge where one applies, and a "GenAI items" tag when "Asks about GenAI use" is Yes or Partial, all read from the register.

## About, licence and citation
The About dialog (footer link, or `#about`) is generated from `site/about.js`; edit the `ABOUT` block there to change maintainer, licence or links. Register content and data: CC BY 4.0. `CITATION.cff` gives GitHub's "Cite this repository" button; update `date-released` when you publish a new version.

## Feedback links
Cards and the page footer link to a Google Form (no sign-in) and to GitHub issues. Edit `site/config.js`: paste the form's `viewform` link into `formUrl` and the prefill field ids into `entry`. While `formUrl` is empty, only the GitHub link shows.

## Deploy
Repo Settings → Pages → Source: **GitHub Actions**. Pushing to `main` (or running the workflow manually) runs `deploy.yml`, which validates, tests, builds and publishes `dist/`; a failing check stops the deployment.
For a citable DOI per release, enable the GitHub–Zenodo integration (your choice); `CITATION.cff` is already in the repository.
