# Testing report

## Passed

- Angular production build and prerender of 11 public pages.
- SEO audit of page metadata, links, anchors, images, sitemap and robots.
- Nine API tests using an isolated temporary SQLite database.
- API lifecycle covers submission, duplicate prevention, login, unauthorized access, search, statistics, detail, notes, status, CSV export, delete confirmation and logout.
- Validation, disallowed origin, simulated email failure and simulated database failure.
- Customer email rendering escapes HTML, preserves multiline content and selected options, and sends the logo as a mocked Resend inline CID attachment; duplicate submissions create only one pair of notification jobs.
- Fast2SMS DLT payload, Indian phone normalization, provider request ID handling, and conditional SMS queue creation are checked with mocked HTTP calls.
- Request IDs are returned and oversized write bodies receive 413 responses.
- Expired stored admin sessions are rejected and invalid export date ranges return 422.
- PostgreSQL migration SQL generation in offline mode.
- Current local validation: `python -m compileall -q backend`, `python -m alembic -c backend/alembic.ini history`, `python -m unittest backend.test_app`, `docker compose config -q`, and `npm run build` all passed.

## Deployment verification pending

Docker Engine was unavailable locally, so live PostgreSQL migrations, container startup and PostgreSQL concurrency remain unverified. Email transport was mocked in tests. No real messages were sent or inbox delivery verified. The live website could not be fetched by the web tool. `pip-audit` could not be installed locally because package-index DNS/network access failed; the GitHub Actions advisory scan is configured but has not yet run.

Before launch, run Compose against PostgreSQL, create an administrator, submit the actual browser form, verify both recipient inboxes and exercise the dashboard over HTTPS. Check rate limiting through the deployed proxy and test backup restoration. Rotate any secrets previously committed to Git. The local .env was removed from the Git index and remains on disk.
