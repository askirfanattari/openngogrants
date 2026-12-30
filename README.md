# openngogrants
An open-source platform helping nonprofits discover government grants, CSR funding and philanthropic opportunities across India.

## Open NGO Grants India v0.2

A dependency-free, responsive funding research directory. The starter dataset now contains **8 source-reviewed funding pathways and 11 research sources**, reviewed on **30 December 2026**. The original 8 illustrative examples remain available separately. This project is independent of funders and government portals, and does not represent funding approval.

### Features

- Search by keywords, theme, funding/source type, state/UT and application status.
- Hospital equipment and healthcare shortcuts, plus Jammu and Kashmir and government tender/EOI source views.
- Distinguish dated calls, explicitly rolling intake, application routes without a confirmed deadline, and source-only leads. Expired calls are identified based on the published time; records over 30 days old are tagged for rechecking.
- Save records, create a local NGO profile and review possible matches or mismatches from location, cause, organisation type and selected registrations. This is a screening aid, not an exhaustive eligibility check.
- Track saved dated deadlines and download a calendar event with a one-day alert. Import the event into a compatible calendar app to receive a reminder; no background email or push service is included.
- Public-source candidate discovery script and scheduled GitHub Actions workflow. All discovered links remain unreviewed until a maintainer checks the primary source.

## Run locally

Requires Python 3 and a modern browser.

```sh
git clone https://github.com/askirfanattari/openngogrants.git
cd openngogrants
python3 -m http.server 8000 --bind 127.0.0.1
```

On Windows, use `py -3 -m http.server 8000 --bind 127.0.0.1` if necessary. Open <http://127.0.0.1:8000/>. Stop with Ctrl+C. Do not open the HTML file directly: JavaScript modules and JSON use HTTP.

For GitHub Pages, serve the root of the main branch after review and merge. Check the Pages build/deployment status; the application does not require a backend.

## Data and evidence

- `data/opportunities.json`: reviewed funding pathways and application information. Each entry has a source URL, checked date, eligibility notes, status mode, amount (or null), exact deadline and start where published, and instructions.
- `data/sources.json`: donor, CSR, government and procurement research sources. These are not confirmed grant offers.
- `data/grants.json`: unchanged illustrative v0.1 examples. Never mix these into source-reviewed funding listings.
- `src/opportunities.mjs`: schema, date handling, status, profile screening, filters and calendar export.
- `src/model.mjs`: legacy example validation and filtering retained for backwards compatibility.

Funding information is summarized from the cited first-party pages. A source-reviewed entry is a dated snapshot, not a real-time confirmation that an application still works. A general application portal is not an advertised open call. For an explicitly rolling intake, the original source must say submissions are accepted year-round or on a rolling basis. For procurement, read the original tender conditions, not just the portal. Do not interpret a donor's historical aggregate expenditure as the amount of an individual grant.

## Source discovery

```sh
python3 scripts/discover.py --output research-report.json
```

The script checks curated public HTML directories, respects robots restrictions, limits request sizes, skips unsupported or blocked sources, and reports same-origin candidate links with funding/procurement terms. Use `--previous previous-report.json` to compare candidate fingerprints. It does not bypass logins or CAPTCHAs, submit applications, infer deadlines, or alter any public funding records.

A scheduled workflow, **Funding source discovery**, is proposed to run daily at 09:00 IST (03:30 UTC), and can be triggered manually from GitHub Actions after merge. Scheduled workflows run according to GitHub availability and repository settings. Each successful run uploads an unreviewed JSON report as a workflow artifact retained for 14 days. The workflow does not automatically commit discoveries, send notifications, or guarantee continuous monitoring. Check and download the report in Actions, verify candidates against official notices, then open a data pull request.

## Privacy

The optional profile and saved record IDs are stored in the visitor's own browser, if local storage is available. They are not sent to this project, and are not synced. No registration numbers, financial documents, private contacts, credentials, or personal beneficiary data should be entered. Clearing browser storage removes the saved profile and records. Official external links are governed by the destination's own privacy terms.

## Tests

```sh
node --test tests/*.test.mjs
python3 -m unittest discover -s tests -p 'test_*.py'
```

Use Node.js 20+ for JavaScript tests. These test sample-data isolation, source schema, deadline cutoffs, stale review dates, eligibility screening, regional and saved filters, calendar reminders, safe links and robots-aware discovery with fixtures. Network discovery and browser rendering should also be verified in the deployment environment.

## Contributions and licence

See [CONTRIBUTING.md](CONTRIBUTING.md). The existing [MIT License](LICENSE) covers the original software and original summaries/examples; external pages and source documents retain their own terms. This repository is not affiliated with the funders, government or OpenAI.
