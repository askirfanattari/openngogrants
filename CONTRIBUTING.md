# Contributing to Open NGO Grants India

Help build a useful, trustworthy public directory for nonprofit funding.

## Proposing reviewed records

Open an issue or pull request containing the exact programme and funder, original official notice URL, application instructions, date you reviewed the source, geographical restrictions, organisation eligibility, dates with time zone, amount/currency and relevant limitations. Use a short original summary, not the full grant notice.

Select the correct mode:
- **dated**: primary evidence contains opening and closing dates; use ISO 8601 timestamps including time zone.
- **rolling**: primary source explicitly says applications/ideas are accepted on a rolling or year-round basis. Never infer rolling status from a missing deadline.
- **application**: official application instructions exist but the source does not confirm an open window. No guessed deadline.
- **directory**: official donor, government or procurement research page only. No claim of application availability; no direct application URL or deadline.

Use `null` for unknown amounts or fields. Geographical tags may be broad research tags: add the actual restrictions in `geographyNote`. Add structured document tags only when the source explicitly requires them, and explain alternatives or exceptions in the eligibility text. Review whether a date has been changed by a corrigendum. Never treat past funding or aggregate expenditure as an available award.

Do not use private data (applicant documents, passwords, PAN details, personal contacts, patient data). Do not publish screenshots or restricted documents. Do not pay fees or submit applications on behalf of visitors.

## Source monitoring

Add only first-party public source URLs. Scripts must respect site terms, robots restrictions and rate limits. Review automatically generated candidate reports manually and do not mark a candidate as source-reviewed without checking the official notice. If there is a login, CAPTCHA, or no readable evidence, leave it as a directory lead for manual review.

## Code

1. Create a feature branch or fork.
2. Keep changes dependency-light and accessible.
3. Run `node --test tests/*.test.mjs` and `python3 -m unittest discover -s tests -p 'test_*.py'`.
4. Start a local HTTP server; test the desktop and mobile views, empty states, filters, profile screening, calendar export and saved-record persistence.
5. Open a pull request with your evidence, changes, tests and limitations.

The original sample dataset remains separate. Report bugs with non-sensitive reproduction details; report security problems privately if possible. By contributing original material, you agree to license it under this project's MIT licence.

## Automated feed contributions

The daily feed auto-publishes public-source leads separately from the manually reviewed dataset. To add a source, edit `data/monitor-sources.json` with its direct public HTTPS notice page, official reference, source coverage region and category. Do not add protected pages or credentials. Test with public HTML fixtures and retain uncertainty labels. Do not copy private data or promote automatically detected links to verified application offers. Never bypass access controls. Do not claim eligibility, grant approval or definitive availability from title/date extraction.
