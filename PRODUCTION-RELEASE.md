# JUVOS release checklist

## Components

- `frontend/` builds the Angular website and serves it through the web container.
- `backend/` builds the FastAPI API, notification worker and migration image.
- Compose starts PostgreSQL, applies migrations, then starts the API and worker. The web container waits for API health.

## Local verification

From the project root, run `docker compose build`. For an environment with its intended database and email settings, run `docker compose up -d` and `docker compose ps`.

Run `docker compose exec api python -m backend.check_runtime` to check database connectivity, migration status and whether email settings are present. The command exits with a nonzero status if a check fails. It does not send email.

## Release verification

1. Back up the existing database before updating an existing deployment.
2. Build and start the release on the intended host using Compose.
3. Check `docker compose ps` and the runtime check above.
4. Submit an approved test enquiry through the website. Confirm it appears in the admin dashboard.
5. Confirm the admin and client messages in the email provider and recipient inboxes. Provider acceptance alone does not confirm inbox delivery.
6. Check the website on desktop and mobile. Confirm the intended domain serves the new release.

The runtime check cannot confirm external email delivery or the public domain. Those require verification on the deployment host.
