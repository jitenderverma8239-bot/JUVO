# JUVOS website

Angular frontend and FastAPI enquiry service. PostgreSQL stores enquiries, administrator accounts and sessions, notes, status history, notification attempts and rate-limit counters. Alembic manages the schema.

## Project layout

- `frontend/` contains the Angular application, its build scripts and web Dockerfile.
- `backend/` contains the Python API, email worker, migrations, requirements and API Dockerfile.
- `docker-compose.yml` runs the web, API, worker, migrations and database from their respective folders.
- The root `.env` supplies Compose environment values.

## Local setup

Install Node.js 24, Python 3.12 and PostgreSQL 16, or use Docker Compose below.

1. Run `cd frontend`, then `npm ci`. Return to the project root for the Python steps.
2. Create a Python virtual environment and install `pip install -r backend/requirements.txt`.
3. Copy `.env.example` to `.env` and set DATABASE_URL to your local PostgreSQL connection string. Use a unique random JWT_SECRET_KEY of at least 32 characters. Set ALLOWED_ORIGINS to `http://localhost:4200` and TRUST_PROXY to false for direct local access.
4. Run `alembic -c backend/alembic.ini upgrade head` from the project root.
5. Run `python -m backend.cli create-admin --email admin@example.com` and enter a password of 12–128 characters when prompted.
6. Run `uvicorn backend.app:app --host 127.0.0.1 --port 3000` and `python -m backend.worker` in separate terminals.
7. Run `npm start` from `frontend/`. Visit http://localhost:4200/start-a-project or /admin. The development proxy forwards /api to port 3000.

The backend reads environment variables and optionally .env and .env.local. Keep those files private. Generate a secret with `python -c "import secrets; print(secrets.token_urlsafe(48))"`.

## API

Interactive OpenAPI documentation is available at /docs and the schema at /openapi.json on the API server. The frontend proxy exposes /api only. All admin endpoints require an Authorization Bearer token obtained from login.

| Method | Path | Purpose |
| --- | --- | --- |
| POST | /api/enquiries | Validate and save a project enquiry |
| POST | /api/admin/login | Authenticate with email and password |
| POST | /api/admin/logout | Revoke the current session |
| GET | /api/admin/enquiries | Search and paginate |
| GET | /api/admin/enquiries/{id} | Read details, notes, history and email attempts |
| PATCH | /api/admin/enquiries/{id} | Set status or add a note |
| DELETE | /api/admin/enquiries/{id}?confirm=true | Permanently delete |
| GET | /api/admin/enquiries/export | Download filtered CSV |
| GET | /api/admin/dashboard/stats | Total, new and completed counts |
| GET | /api/health | Database connectivity |

Public submissions use a UUID submissionId for retry protection. Reusing it with different content returns 409. The API returns 201 for a new enquiry, 200 for an identical retry, 422 for invalid fields, 429 for rate limits and 503 for database failures. Admin list filters include q, status, date_from, date_to, limit and offset. Dates are UTC. PATCH accepts status and/or note. Status values are new, contacted, in_progress and completed.

## Email

Set RESEND_API_KEY, MAIL_FROM and LEAD_NOTIFICATION_EMAIL in the private environment. MAIL_FROM must use a domain verified with Resend. LEAD_NOTIFICATION_CC accepts optional comma-separated addresses. The API saves the enquiry and two notification jobs in one transaction and responds immediately. The separate worker polls every second and retries failed jobs with backoff. Start the worker to send emails. The customer confirmation embeds the JUVO PNG as a Resend inline CID attachment, so it does not depend on the website's public image URL. Delivery logs appear in the admin detail view. A sent status means provider acceptance, and inbox receipt must be verified separately. Without credentials jobs remain queued for retry.

## Customer SMS

Fast2SMS uses the existing notification worker. Set `FAST2SMS_API_KEY`, an approved `FAST2SMS_SENDER_ID`, and the Fast2SMS `FAST2SMS_MESSAGE_ID` for the approved content template. The API key alone does not enable SMS jobs. The customer enquiry is acknowledged with this DLT template (the name is its only variable): `Hi {#var#}, we received your JUVO project enquiry. Our team will review your requirements and contact you. Thank you.` Register and approve that content with Fast2SMS first, then use its short Message ID from the content template card (not the long DLT Template ID). The service sends the `dlt` route to the saved Indian mobile number and records Fast2SMS's request ID in the existing notification tracking.

SMS jobs are created only when all three configuration values exist and the submitted number can be normalized to an Indian ten-digit mobile number. No API key, phone number, or message content is written to application logs. Fast2SMS acceptance means the request was accepted, not confirmed delivered; final delivery is available in Fast2SMS. Avoid manually replaying uncertain sends because Fast2SMS's send API does not provide the same idempotency protection as Resend.

## Ubuntu EC2 deployment

Install Docker Engine and Docker Compose using the official Docker Ubuntu instructions. Restrict SSH to administrator IPs and expose only ports 80 and 443 publicly. Keep PostgreSQL private.

1. Copy the project to the server. Create a private .env from .env.example and restrict it with `chmod 600 .env`. Replace the example database password in both POSTGRES_PASSWORD and DATABASE_URL with the same random URL-safe value. Set a separate JWT secret, the HTTPS origin and email settings.
2. Run `docker compose up --build -d`. The migration service runs before the API and worker. The web service binds to 127.0.0.1:8080.
3. Create an administrator with `docker compose exec api python -m backend.cli create-admin --email admin@example.com`.
4. Point DNS to the EC2 address. Install Nginx and obtain a valid certificate for juvos.store and www.juvos.store using your ACME client. Adapt deploy/edge-nginx.conf.example to the certificate paths, install it in the host Nginx configuration, run `sudo nginx -t` and reload Nginx. Configure certificate renewal and test it.
5. Verify HTTPS, submit a real enquiry, check the dashboard and confirm both emails in the recipients' inboxes. Monitor `docker compose logs api worker migrate` and provider delivery events.

TRUST_PROXY=true accepts X-Real-IP from the private API ingress. The API must remain inaccessible publicly. The host edge must overwrite X-Forwarded-For with the client address. Adjust the trusted network ranges in nginx.conf to match the actual Docker ingress network. Protect the host and container network from untrusted peers.

## Backups and upgrades

Run `docker compose exec -T db pg_dump -U juvos -d juvos -Fc > juvos-backup.dump`. Encrypt backups, store them off the instance and test restoration regularly. Restore into a separate empty database using `pg_restore` with a matching PostgreSQL version. Restrict access to backups because they contain personal information. Take a backup before upgrades, then rebuild and run the migration service through Compose. Never remove the pg-data volume while retaining data.

For legacy SQLite data, back it up first. The optional `python -m backend.cli import-sqlite --path PATH` imports the old lead_enquiries table without sending emails. Run against the intended database after reviewing status mappings.

## Verification

Run `python -m unittest backend.test_app` from the project root for isolated API tests and `npm run build` from `frontend/` for the frontend build. Tests use temporary SQLite storage and mocked email transport. PostgreSQL migration, actual provider delivery, TLS and browser end-to-end checks require the deployment environment. See TESTING.md for current results.

The GitHub Actions backend job also runs these API tests, checks the Python dependency advisory database with `pip-audit`, compiles the backend and lists Alembic history. Review [BACKEND-AUDIT.md](BACKEND-AUDIT.md) for the repository audit, remaining deployment risks, and rollback guidance. Request responses include an `X-Request-ID` correlation header; API access logs record the request ID, route template, method, status and duration without logging request bodies.

## Database schema

The initial Alembic revision in backend/migrations/versions defines the complete schema.

| Table | Purpose |
| --- | --- |
| admin_users | Unique email, Argon2 password hash, active flag |
| admin_sessions | Revocable JWT session identifiers and expiry |
| enquiries | UUID, unique submission ID, contact and project fields, source, status and timestamps |
| admin_notes | Enquiry and administrator references, note text and timestamp |
| enquiry_status_history | Previous and new status, administrator reference and timestamp |
| email_notifications | Per-enquiry admin and client delivery jobs, retry state and provider ID |
| email_attempt_logs | Individual notification attempts and errors |
| rate_buckets | Hashed rate-limit keys, counts and expiry |

Enquiry children cascade on deletion. Search and status/date indexes support the dashboard. Notification jobs are claimed using PostgreSQL row locks.
