# Security policy

Formasi CASN is a static site with no accounts and no server code, so the surface is small. Thanks for looking anyway.

## Reporting a vulnerability

Please don't open a public issue. Report it privately through GitHub: go to the [Security tab](https://github.com/zakiego/formasi-casn/security/advisories/new) and choose "Report a vulnerability". Only the maintainer sees the report.

Include what you found, how to reproduce it, and what an attacker could do with it. A proof of concept helps but isn't required. Add the page URL and the browser you used.

You'll get a reply within 7 days. Once a fix ships, the advisory is published with credit to you, unless you'd rather stay anonymous.

## Supported versions

Formasi CASN has no versioned releases. The site at [formasi-casn-2026.zakiego.workers.dev](https://formasi-casn-2026.zakiego.workers.dev), built from the latest commit on `main`, is the only supported version.

## Scope

In scope:

- Script injection on a real page of the site, through the search box, a URL or anything else
- Anything that sends what a visitor types, or their saved list, anywhere outside their browser
- A vulnerable dependency that ships in the built site

Out of scope:

- Wrong or outdated formation data. That comes from the public SSCASN BKN API, so open a normal issue.
- Missing headers or best practices with no working attack behind them.
- Denial of service against Cloudflare's hosting.
