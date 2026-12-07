# Mikhail Orlov — CV portfolio

One-page English CV and portfolio for Mikhail Orlov, senior backend developer
and software development lead. It is an original design rather than a redesign:
the person, the career and the copy are the owner's own.

Implementation lives in [`website/`](./website/): static HTML/CSS/JS with no
framework, no build-time dependencies outside Node builtins, and no network
dependency at runtime. The whole page is one HTML file, one stylesheet, one
script and one font file.

The page is a single scrolling document with a fixed masthead. Five numbered
sections, after the client's reference:

1. Hero — name, role, positioning line and four facts
2. `01` Profile — CV summary and what he can help with
3. `02` Experience — four roles, reverse chronological
4. `03` Skills — languages, data, platform, domain, education, spoken languages
5. `04` Open source — his two public repositories
6. `05` Contact — one line: the offer, a mail button, three profile icons

## Source of truth

Nothing on this page is invented. Every string lives in
[`website/src/content.js`](./website/src/content.js) and comes from
the owner's sources and explicit client corrections:

| Item | Value | Source |
| --- | --- | --- |
| Name | Mikhail Orlov | CV |
| Role | Senior Backend Developer | CV |
| Email | `example@e-mail.com` — **placeholder**, awaiting the owner's choice | — |
| LinkedIn | [chappp](https://www.linkedin.com/in/chappp) | CV |
| Telegram | `chapppp` | owner confirmation |
| GitHub | [cucumberfalse](https://github.com/cucumberfalse) | GitHub |
| Location | Buenos Aires | GitHub profile |
| Positioning line and "What I can help with" | Verbatim | GitHub profile README |
| Summary, roles, dates, achievements | Condensed, no claim added | CV and owner confirmation |
| My.Games company description and payment-service scope; VK Pay paragraph placement | Client correction, 2026-12-07 | client |
| Education, spoken languages | 2003–2008 PSTU, IT; English C1, Spanish A1, Russian native | CV and owner confirmation |
| `cabadrive`, `takeyourmeds` | Descriptions from the repositories | GitHub |

The years of experience are **derived**, never typed: from `IT_START`
(May 2008, Er-Telecom) and `BACKEND_START` (July 2016, LitRes), counting only
years he has actually completed rather than subtracting calendar years. Copy
carries `%IT_YEARS%` and `%BACKEND_YEARS%`; a test fails if a literal appears
instead.

The LinkedIn profile is a cross-check rather than the source of truth. The owner
confirmed that LitRes began in July 2016 even though LinkedIn currently says
July 2017, chose different ATS-friendly role wording for VK and LitRes, and
confirmed IT as the education field.

## Design

The client's reference is the WOVE product page by Polyera: a flat light-grey
field, charcoal ink, a geometric sans, and very large pale section numerals as
the only ornament. Everything follows from that.

- The palette is **achromatic** — light grey ground, charcoal ink, a short grey
  ramp, no accent colour anywhere. A test walks every hex in the compiled
  stylesheet and fails any whose RGB channels spread more than 12.
- Type is **one family, Jost** — a Futura-adjacent geometric sans under the SIL
  Open Font License, self-hosted as a single 26 KB variable latin subset. Do
  not add a second family.
- The section numerals are the page's only decoration and use `--ghost`, the
  one grey too pale for text. A test asserts that token is used exactly once
  and only on `.numeral`.
- Hierarchy is scale, weight, tracking and hairlines. There are no cards, no
  shadows, no rounded corners and no icons.

## Repository harness

Everything outside `website/` is this repository's own: one CI workflow, one
repository safety check with its tests, the weekly dependency policy in
[`.github/dependabot.yml`](./.github/dependabot.yml), and the documents. Its
only dependency is a YAML parser, so the workflow checks read structure rather
than guessing at it with regular expressions. There is no shared
baseline to pin, no automatic sync, and no file here owned by another
repository — a change to any of it is a normal reviewable pull request.

The harness is marked `linguist-vendored` in
[`.gitattributes`](./.gitattributes), so GitHub's language bar describes the
website rather than its guardrails.

How this repository was extracted from the monorepository, and what was proved
about it, is recorded in
[`docs/migration/source-provenance.md`](./docs/migration/source-provenance.md).

## Checks

From the repository root:

```bash
npm run check
```

That is the repository safety check followed by the website's build and test
suite — the same two things CI runs, plus an OSV scan and a Codex review of the
pull request head. `npm test` covers the safety check itself.

To run only one half:

```bash
npm run check:repository
```

```bash
npm --prefix website run check
```

Local preview:

```bash
npm --prefix website run dev
```

If a pull-request event does not start CI, run the existing CI workflow on
the PR branch with `pull_request_number` set to that PR's number. This also
runs the Codex gate against the dispatched commit, using the gate code from
`main`; a missing review, a different PR head or an unresolved thread still
blocks it. A manual run without a PR number keeps the repository-only checks.

## Open items

- **The contact address is a placeholder.** `links.email` is
  `example@e-mail.com`, and the build says so on every run. His CV carries a
  real address, which is deliberately not written down anywhere in this
  repository; publishing it is the owner's call, so the page waits for that
  decision rather than making it for him.
- **No domain yet.** `SITE_ORIGIN` is unset, so the build ships no canonical
  URL, no `og:url` and no sitemap, and prints a warning on every run. Set it
  once the page has a home, then rebuild.
- **Staged, not published.** The Cloudflare Worker `misha` serves
  [misha.ks-design.workers.dev](https://misha.ks-design.workers.dev) and builds
  this repository: `main` updates the stable stage and other branches receive
  isolated preview URLs. There is still no production target and no custom
  domain. The live settings, dated verification record and version-based
  rollback are written down in
  [`docs/stage-hosting.md`](./docs/stage-hosting.md).
- **The Telegram handle is one letter away from the LinkedIn one.** LinkedIn
  is `chappp` and Telegram is `chapppp`; both are confirmed and intentionally
  different.
- **No PDF is committed.** The page *is* the PDF: `print.css` reflows the same
  content into an ordinary one-column CV document — no rail, no numerals, no
  buttons, dates in a narrow left column — set in the same Jost the site uses
  and measured to land inside two A4 pages. The hero's "Download CV" button
  opens the browser's print dialog, where "Save as PDF" is the default
  destination. A separately maintained PDF would drift from `content.js`
  within a month.
