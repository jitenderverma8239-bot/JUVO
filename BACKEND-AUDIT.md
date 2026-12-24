# JUVO backend audit

## Phase 1 — repository and architecture report

Inspected the root project, backend package, frontend API clients, initial Alembic revision, Compose services, backend and frontend Dockerfiles, runtime checks, and GitHub Actions workflow. No production database was accessed and no schema or customer data was changed during the audit.

### Architecture found

- **API/runtime:** Python 3.12, FastAPI, Uvicorn workers under Gunicorn.
- **Persistence:** SQLAlchemy 2 with Alembic; PostgreSQL 16 in Compose and temporary SQLite in tests.
- **Authentication:** Argon2 password hashes via `pwdlib`; signed HS256 bearer tokens backed by revocable database session rows. Admin endpoints use the `current_admin` dependency.
- **Enquiry workflow:** Angular posts to `/api/enquiries`; the API validates and saves the record, status history, and one admin plus one customer notification in a single transaction. A separate worker leases and retries notifications through Resend with provider idempotency keys.
- **SMS workflow:** When Fast2SMS DLT credentials are complete, the same transaction also queues one SMS notification. The worker submits the saved phone/name through Fast2SMS and records its provider request ID.
- **Deployment:** Compose services are `db`, `migrate`, `api`, `worker`, and `web`. The API and worker run as a non-root user. PostgreSQL has a persistent named volume and is not host-published. The web container binds to loopback for an external TLS proxy.
- **Uploads/integrations:** No file upload or object storage path exists. Resend is the only backend external API integration found.
- **Frontend fields:** The current project form sends name, company, email, WhatsApp number, project type, selected services, budget, timeline, project description, problem to solve, optional reference URL, consent, source page, and a hidden honeypot. It has no technology/platform selectors, custom questions, or uploads.

## Phase 2 — findings and priorities

### Critical

- None found in the checked-in request and persistence paths. No destructive database operation was performed.

### High

- **GitHub deploy job did not match Compose.** It invoked `docker compose run backend`, but no `backend` service exists. This is fixed to run the existing `migrate` service before application startup.
- The CI workflow did not execute the backend test suite. It now does.
- A dependency advisory scan is now configured in CI. It could not be executed locally because this workspace cannot reach the package index to install `pip-audit`.

- Rate limiting trusts `X-Real-IP` whenever `TRUST_PROXY=true`. This is safe only when the API is reachable exclusively behind an ingress that overwrites that header. Compose currently keeps the API off host ports, but this network boundary must be maintained in deployment.
- The initial migration has a destructive `downgrade()` which drops every application table. It is conventional for a first revision but must not be used as a production rollback strategy.
- The runtime health check verifies database connectivity but does not identify migrations that are behind the code revision.

### Medium

- Connection pool and timeout behavior rely mostly on SQLAlchemy defaults; there is no explicit deployment-specific pool sizing.
- Dependency versions use ranges without a lock file. Rebuilds can resolve newer compatible releases.
- The workflow deploys by `git reset --hard` on the server and prunes unused images. It does not retain an automated previous image/code rollback path. Changing this requires a deployment design and server access that were not part of this local audit.
- No real PostgreSQL concurrency, container startup, production Resend delivery, ingress trust, TLS, or backup restore has been verified locally.

### Low

- The admin detail endpoint lazily loads notes, history, notifications, and attempt logs. Current notification volume is bounded by the two notification kinds, so this is not currently a scaling blocker.
- `/api/health` is a database-backed readiness check rather than a separate liveness/readiness pair.

## Implemented improvements and validation

- Fixed the deployment migration command to use the actual Compose `migrate` service.
- CI now runs the backend unittest suite and a `pip-audit` advisory scan. Production pushes are not canceled by a newer push mid-deployment; pull request runs remain cancelable.
- Customer confirmation messages embed the existing JUVO PNG as a Resend CID attachment instead of relying on the site's public logo URL.
- Added optional Fast2SMS DLT configuration and a worker integration. No SMS job is queued until the API key, approved sender ID, and approved template Message ID are configured; the saved Indian mobile is normalized before sending.
- API writes keep the 32 KiB request cap, now applied to all API POST/PATCH/PUT endpoints. Responses expose `X-Request-ID`; request logs record its UUID, route template, method, status, and elapsed time without request bodies. Unexpected route exceptions return a generic 500 response with the correlation ID.
- Admin authorization also checks the stored session expiry, in addition to JWT expiry and revocation.
- No database model, migration, or production data was changed.
- Locally passed: nine backend tests, backend compilation, Alembic history, Docker Compose configuration validation, and the Angular production build/prerender.
- Dependency advisory scanning was not locally run: package-index access failed while trying to install `pip-audit`. The workflow scan has not yet run on GitHub.

The existing first-revision downgrade remains a rollback hazard and should not be used against production. Restore a verified backup for rollback. Rate-limit proxy trust, live PostgreSQL behavior, ingress/TLS, real Resend delivery, and backup restore still require deployment-environment verification.

## Phase status

- Phase 1 inspection: complete.
- Phase 2 security/database/API/deployment review: complete for the checked-in code.
- Phases 3–8: local code review and safe fixes complete. External CI, production infrastructure, and delivery checks remain pending.
