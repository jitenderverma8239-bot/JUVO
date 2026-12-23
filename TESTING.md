# Testing report

## Passed

- Angular production build and prerender of 11 public pages.
- SEO audit of page metadata, links, anchors, images, sitemap and robots.
- Three API tests using an isolated temporary SQLite database.
- API lifecycle covers submission, duplicate prevention, login, unauthorized access, search, statistics, detail, notes, status, CSV export, delete confirmation and logout.
- Validation, disallowed origin, simulated email failure and simulated database failure.
- PostgreSQL migration SQL generation in offline mode.

## Deployment verification pending

Docker Engine was unavailable locally, so live PostgreSQL migrations, container startup and PostgreSQL concurrency remain unverified. Email transport was mocked in tests. No real messages were sent or inbox delivery verified. The live website could not be fetched by the web tool.

Before launch, run Compose against PostgreSQL, create an administrator, submit the actual browser form, verify both recipient inboxes and exercise the dashboard over HTTPS. Check rate limiting through the deployed proxy and test backup restoration. Rotate any secrets previously committed to Git. The local .env was removed from the Git index and remains on disk.
