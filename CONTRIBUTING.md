# Contributing to Open NGO Grants India

We welcome contributors who want to make trustworthy funding information easier to discover.

## Code and illustrative examples

1. Fork the repository and create a feature branch.
2. Follow the existing lightweight, dependency-free approach unless a new dependency is justified.
3. Keep all examples clearly illustrative: use original descriptions, stable unique IDs and null values for unavailable fields.
4. Run `node --test tests/model.test.mjs` and manually check the desktop and mobile experience using the local HTTP server.
5. Open a pull request describing the change, tests and any limitations.

## Propose a real grant

The initial app deliberately displays examples only. Please open a GitHub issue for a proposed real listing rather than changing a sample into an apparently live opportunity. Include:

- Exact programme and funding organisation name.
- Direct official call/notice URL and, if available, official application URL.
- Publication date, deadline and time zone, or explicit official evidence that submission is rolling.
- Geography, cause, organisation eligibility and funding limits/units.
- Date on which you checked the source and a succinct original summary.
- Any application fee, uncertainty, restrictions or missing information.

Never guess amounts, deadlines, contact details, or whether a grant is open. A general portal homepage is not evidence of an active opportunity. Do not submit applicant documents, passwords, personal beneficiary data or non-public information. Avoid copying entire grant notices; link to them and summarize in your own words.

A future verified-listing release should extend the schema, distinguish actual calls from examples, display verification timestamps, require source-specific evidence and handle expired notices before publishing live data.

## Report issues

Open a GitHub issue with reproduction steps, expected behavior, actual behavior and relevant non-sensitive screenshots or public sources. Be constructive and respectful. For security issues or accidentally exposed data, use GitHub's private vulnerability reporting if enabled; otherwise contact the maintainer privately without publishing sensitive details.

By submitting a contribution, you agree to license your original contribution under the repository's MIT licence.
