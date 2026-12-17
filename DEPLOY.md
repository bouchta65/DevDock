# DevDock web

Run Web.cmd on Windows to preview accounts at http://127.0.0.1:47400 using PGlite in data/web-preview. The desktop workspace remains separate. Only the web server supports multiple users.

## Hosting

Use a Linux server with Docker Compose, DNS pointing to it, and inbound TCP 80 and 443. Check the private subnet in compose.yaml for conflicts. Set DOMAIN to a hostname without a scheme and DB_PASSWORD and ADMIN_PASSWORD to separate long, random hexadecimal secrets in an untracked .env file. Protect that file. Run docker compose config --quiet and docker compose up -d --build. Caddy handles HTTPS. Only Caddy publishes ports. The web service initializes server/web/001.sql at startup.

For managed PostgreSQL set DATABASE_URL with verified TLS, PUBLIC_ORIGIN to the canonical HTTPS URL without trailing slash, and TRUSTED_PROXY to the exact trusted reverse proxy IP. Run npm ci --ignore-scripts, npm run build and npm run web. Default bind is 127.0.0.1:8080. Preserve the original Host header. Use a dedicated restricted database role with schema creation rights. Never publish the desktop, development or preview ports.

## Release checks

Use a disposable PostgreSQL database with TEST_DATABASE_URL and run node --test tests/web.test.ts to verify the production driver. This test creates accounts. Without that variable the suite uses in-memory PGlite. Validate sign-up, sign-out, browser isolation and TLS on staging. Back up PostgreSQL and test restoration before accepting real data. On first initialization Compose creates a separate non-admin devdock_app role. Changing the environment later does not rotate existing database passwords.

Registration is open. Accounts use usernames, scrypt hashes and seven-day session cookies. There is no email recovery, MFA, moderation or automatic database backup. Rate limits are per IP per server process. Use an upstream abuse protection service before public signup. Preferences and collections are saved together with revision checks. Use one editing tab per account. Desktop paths, terminal actions and the local AI service are unavailable on the web.

