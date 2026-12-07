# Juvo

This project was generated using [Angular CLI](https://github.com/angular/angular-cli) version 22.1.3.

## Development server

Run Node.js 24 or newer. Start the lead API in one terminal:

```bash
npm run start:api
```

Start Angular in a second terminal:

```bash
npm start
```

Angular proxies `/api` to `http://localhost:3000`. New project enquiries are stored in `data/leads.sqlite`; the database is excluded from Git. Records include all submitted fields, an ISO submission timestamp and an initial `new` status. Set `LEADS_DB_PATH` to a persistent disk path on your host. In production, route same-origin `/api` requests to the Node API, set `APP_ORIGIN` to the public website origin and set `TRUST_PROXY=true` only behind a trusted reverse proxy.

For private lead review and status updates, set `ADMIN_API_TOKEN` on the API host to a random secret of at least 32 characters. Keep it out of Angular and source control. Use `GET /api/admin/leads` with `Authorization: Bearer <token>` to list submissions; update a lead with `PATCH /api/admin/leads/{id}/status` and a JSON status of `new`, `contacted`, `qualified`, `won` or `lost`.

The API sends a notification for each new enquiry through Resend when `RESEND_API_KEY`, `MAIL_FROM` and `LEAD_NOTIFICATION_EMAIL` are configured. The sender domain must be verified in Resend. Copy `.env.example` to `.env`, add the Resend API key and a verified sender address, then start the full production stack with `docker compose up --build -d`. The notification recipient defaults to `Jitenderverma8239@gmail.com`. If email delivery fails, the enquiry remains stored and the API logs the delivery error; the form says email notifications are not configured. Never put the Resend key in Angular or commit it.

The Compose setup runs both the website and API, routes `/api` requests through Nginx and stores enquiries in a persistent Docker volume. For local development, continue to run `npm run start:api` and `npm start` in separate terminals. Set the Resend environment variables in the API process to enable local email notifications too.

The database contains personal contact details. Restrict filesystem and backup access to people handling enquiries, and keep the database on persistent storage. The form only shows success after the API confirms that it saved the enquiry.

Run API persistence and validation checks with:

```bash
npm run test:api
```

## Code scaffolding

Angular CLI includes powerful code scaffolding tools. To generate a new component, run:

```bash
ng generate component component-name
```

For a complete list of available schematics (such as `components`, `directives`, or `pipes`), run:

```bash
ng generate --help
```

## Building

To build the project run:

```bash
ng build
```

This will compile your project and store the build artifacts in the `dist/` directory. By default, the production build optimizes your application for performance and speed.

## Running unit tests

To execute unit tests with the [Vitest](https://vitest.dev/) test runner, use the following command:

```bash
ng test
```

## Running end-to-end tests

For end-to-end (e2e) testing, run:

```bash
ng e2e
```

Angular CLI does not come with an end-to-end testing framework by default. You can choose one that suits your needs.

## Additional Resources

For more information on using the Angular CLI, including detailed command references, visit the [Angular CLI Overview and Command Reference](https://angular.dev/tools/cli) page.
