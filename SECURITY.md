# Security policy

## Supported versions

| Version | Supported |
| ------- | --------- |
| 0.1.x   | Yes       |

## Reporting a vulnerability

Please **do not open a public issue**. Report privately through GitHub's [security advisory form](https://github.com/HengLovePotato/cruxbook/security/advisories/new) and include:

- what the problem is and where (endpoint, file, version or commit),
- steps to reproduce or a proof of concept,
- the impact you think it has.

You should get an acknowledgement within a few days. We'll keep you updated, agree a disclosure date with you, and credit you in the release notes unless you'd rather stay anonymous.

## How Cruxbook protects data

- Passwords are hashed with Argon2id. Plain-text passwords are never logged or stored.
- Sessions are random 256-bit tokens in an `HttpOnly`, `SameSite=Lax` cookie scoped to `/api`, and `Secure` when `COOKIE_SECURE=true`. Only a SHA-256 of each token is stored, and logout deletes the session.
- Login and registration are rate-limited per IP. Unknown emails take as long to reject as wrong passwords.
- Every query is scoped to the signed-in user. Other users' records return 404.
- Input is validated with strict DTOs (unknown fields are rejected), and PostgreSQL CHECK constraints back up the invariants.
- `helmet` sets security headers on the API, and nginx adds `nosniff`, `X-Frame-Options: DENY` and a referrer policy.
- Dependabot watches npm packages, GitHub Actions and Docker base images.

## Running it safely

- Serve over HTTPS and set `COOKIE_SECURE=true`.
- Set `SEED_DEMO=false` and change the database credentials in `docker-compose.yml`. The demo password is public.
- Keep the web app and the API on one origin (as `apps/web/nginx.conf` does) unless you understand the cookie and CORS implications.
