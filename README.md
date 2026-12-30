# openngogrants
An open-source platform helping nonprofits discover government grants, CSR funding and philanthropic opportunities across India.

## Open NGO Grants India — initial release

A lightweight, mobile-friendly directory for nonprofits to explore funding themes, filter by cause, funding type, state/UT and example organisation type, and save records in their own browser. No accounts, API keys, external scripts or backend are required.

**Important:** The eight included records are synthetic, illustrative project concepts, not real funding announcements. None is confirmed to be open. Amounts, deadlines and application links are deliberately absent; eligibility tags are not legal or funder eligibility determinations. General official portal links are research starting points, not applications for these examples. The philanthropic example has no identified funder. This project is independent of the government and listed portals.

## Run locally

Requirements: Python 3 (for the local development server) and a modern browser.

```sh
git clone https://github.com/askirfanattari/openngogrants.git
cd openngogrants
python3 -m http.server 8000 --bind 127.0.0.1
```

On Windows, use `py -3 -m http.server 8000 --bind 127.0.0.1` if needed.
Open <http://127.0.0.1:8000/>. Stop the server with Ctrl+C. Use HTTP rather than opening the HTML file directly, because the app loads JSON and JavaScript modules.

The source can also be hosted on a static hosting service (including GitHub Pages) by serving the project root. No website deployment is included in this release.

## Usage

- Search keywords such as hospital, counselling, skills or relief. All search terms must match.
- Combine filters; selecting a specific state/UT includes nationwide examples.
- Save records and select “Show saved records only” to view a local shortlist. Saved IDs stay in browser storage when available; they are not synced or transmitted.
- Use official reference links to research the current programme; do not treat an example as a funding offer.

## Data and provenance

`data/grants.json` is the editable dataset. Each record includes an ID, title, sector, funding type, regions, example organisation types, description, eligibility notes, source name/URL, application URL, deadline, amount in INR and status. The schema validator intentionally accepts only illustrative records and requires application URL, deadline and amount to be null.

Official reference sites include:
- [NGO Darpan](https://ngodarpan.gov.in/) (government grant portal directory)
- [e-Anudaan](https://grants-msje.gov.in/) and [Social Justice schemes](https://socialjustice.gov.in/schemes)
- [National CSR eXchange](https://csrxchange.gov.in/)
- [Ministry of Health and Family Welfare](https://mohfw.gov.in/)
- [Ministry of Skill Development and Entrepreneurship](https://www.msde.gov.in/)

These are references for research only, not sources of verified live grant calls. They were identified from official government pages on 30 December 2026. Their availability and programme requirements may change.

## Development and tests

```sh
node --test tests/model.test.mjs
```

Requires Node.js 20+; no npm dependencies are needed for the unit tests. Tests cover validation, search, combined filters, region matching, saved records, sorting, and unsafe URLs.

- `index.html`: user interface
- `src/styles.css`: responsive styles
- `src/app.mjs`: browser interaction
- `src/model.mjs`: pure filtering and validation
- `data/grants.json`: illustrative records
- `tests/`: tests

## Contribute

See [CONTRIBUTING.md](CONTRIBUTING.md) for reporting issues, proposing actual grants and making code changes. Contributions should be evidence-based and must not misrepresent grant availability.

## Licence

The existing [MIT licence](LICENSE) covers the original software and example dataset. External websites and source material retain their own terms; do not copy third-party content without permission.
