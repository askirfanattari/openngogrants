# openngogrants
An open-source platform helping nonprofits discover government grants, CSR funding and philanthropic opportunities across India.

## Open NGO Grants India v0.3

A dependency-free, responsive funding research directory with an automatically refreshed national lead feed. The starter dataset now contains **8 source-reviewed funding pathways and 11 research sources**, reviewed on **30 December 2026**. The original 8 illustrative examples remain available separately. This project is independent of funders and government portals, and does not represent funding approval.

### Features

- Search by keywords, theme, funding/source type, state/UT and application status.
- Hospital equipment and healthcare shortcuts, plus Jammu and Kashmir and government tender/EOI source views.
- Distinguish dated calls, explicitly rolling intake, application routes without a confirmed deadline, and source-only leads. Expired calls are identified based on the published time; records over 30 days old are tagged for rechecking.
- Save records, create a local NGO profile and review possible matches or mismatches from location, cause, organisation type and selected registrations. This is a screening aid, not an exhaustive eligibility check.
- Track saved dated deadlines and download a calendar event with a one-day alert. Import the event into a compatible calendar app to receive a reminder; no background email or push service is included.
- Daily discovery scans a curated starting registry of 62 public pages, including sources associated with all 28 states and 8 union territories. Coverage is not exhaustive and sources may be unavailable. New leads are published automatically, with a separate dated-evidence filter and clear uncertainty labels.

## Run locally

Requires Python 3 and a modern browser.

```sh
git clone https://github.com/askirfanattari/openngogrants.git
cd openngogrants
python3 -m http.server 8000 --bind 127.0.0.1
```

On Windows, use `py -3 -m http.server 8000 --bind 127.0.0.1` if necessary. Open <http://127.0.0.1:8000/>. Stop with Ctrl+C. Do not open the HTML file directly: JavaScript modules and JSON use HTTP.

For GitHub Pages, use the GitHub Actions publishing source (see one-time setup below). The application does not require a backend.

## Data and evidence

- `data/opportunities.json`: reviewed funding pathways and application information. Each entry has a source URL, checked date, eligibility notes, status mode, amount (or null), exact deadline and start where published, and instructions.
- `data/sources.json`: donor, CSR, government and procurement research sources. These are not confirmed grant offers.
- `data/grants.json`: unchanged illustrative v0.1 examples. Never mix these into source-reviewed funding listings.
- `src/opportunities.mjs`: schema, date handling, status, profile screening, filters and calendar export.
- `src/model.mjs`: legacy example validation and filtering retained for backwards compatibility.

Funding information is summarized from the cited first-party pages. A source-reviewed entry is a dated snapshot, not a real-time confirmation that an application still works. A general application portal is not an advertised open call. For an explicitly rolling intake, the original source must say submissions are accepted year-round or on a rolling basis. For procurement, read the original tender conditions, not just the portal. Do not interpret a donor's historical aggregate expenditure as the amount of an individual grant.

## Automated daily discovery (v0.3)

One-time setup after the feature pull request is reviewed:

1. In repository **Settings → Pages**, change the Build and deployment Source to **GitHub Actions** (not Deploy from a branch).
2. Merge the feature pull request into main (or, if already merged, open Actions, choose **Daily funding discovery and Pages deployment**, and click **Run workflow** on main).
3. Verify that both scan and deploy jobs succeed. If the github-pages environment has approval requirements, edit its protection rules only if you want unattended delivery; do not bypass organisation policy. Ensure repository Actions are enabled.

The workflow is scheduled daily at 09:00 India Standard Time (03:30 UTC) and runs on main updates. GitHub may delay or disable scheduled runs according to its service/account settings. The scan generates a fresh static JSON snapshot and deploys the whole website directly; no GitHub writes, paid API, AI provider or manual data approval is required per scan. No daily feed data is committed to the repository: the deployed artifact contains the current snapshot. The tracked data/daily-feed.json is deliberately empty for local startup until a scan is run.

Run manually for local testing:

```sh
python3 scripts/daily_feed.py --output data/daily-feed.json
```

Source list: data/monitor-sources.json. Government regional portal seeds are based on the NIC ePublishing participating-sites directory and the Government of India's e-procurement link directory; the old directory is a starting point, not proof of current connectivity. National sources include the social justice and tribal grant portals, NSDC, ICMR, CSR/foundation pathways and existing v0.2 public sources. Direct source URLs, region labels and references are stored with the list. Regional tags describe source coverage only.

The crawler respects robots permissions, skips cross-host redirects, limits page size, times out and does not log in, solve CAPTCHA or download PDFs. It checks only the configured public HTML pages, not every page on every website. Related notices are recognized conservatively using source text and table labels; links from official pages can still be historical, generic, stale or non-funding procurement. All uncertain records are explicitly unverified; a future or today date extracted from a clearly labelled source column is date evidence only. Start dates in labelled columns, explicit closed states and established past closing dates are excluded. Sources may have changed their page layout, and amendments or cancellations cannot always be detected. Data is not an authoritative determination of funding availability, grant amounts, deadlines or eligibility.

The feed displays scan time and access results, and suppresses past known dates on the client. After 48 hours without a fresh scan, the dated-only filter is disabled by returning no fresh dated results; other leads show a stale warning. If every scan source fails, the workflow fails instead of replacing the previous deployment. A partial successful scan replaces the previous snapshot and identifies inaccessible sources; therefore not all old leads persist. Zero results does not mean India has no available opportunities. Expand and maintain the source registry over time.

The original scripts/discover.py remains available to contributors for separate unreviewed research reports; it is no longer the scheduled publishing workflow.

## Privacy

The optional profile and saved record IDs are stored in the visitor's own browser, if local storage is available. They are not sent to this project, and are not synced. No registration numbers, financial documents, private contacts, credentials, or personal beneficiary data should be entered. Clearing browser storage removes the saved profile and records. Official external links are governed by the destination's own privacy terms.

## Tests

```sh
node --test tests/*.test.mjs
python3 -m unittest discover -s tests -p 'test_*.py'
```

Use Node.js 20+ for JavaScript tests. These test sample-data isolation, source schema, deadline cutoffs, stale review dates, eligibility screening, regional and saved filters, calendar reminders, safe links and robots-aware discovery with fixtures. Tests also cover date extraction, closed rows, ambiguous dates, CAPTCHA limitations, regional filtering and stale snapshots. Live network discovery and browser rendering must be verified in the deployment environment.

## Contributions and licence

See [CONTRIBUTING.md](CONTRIBUTING.md). The existing [MIT License](LICENSE) covers the original software and original summaries/examples; external pages and source documents retain their own terms. This repository is not affiliated with the funders, government or OpenAI.
