---
status: accepted
date: 2026-12-26
---

# Opaque server-side sessions in an httpOnly SameSite cookie

## Context and problem statement

The SPA and API need authentication. How do we keep a signed-in session safely in the browser?

## Decision drivers

- Tokens must not be readable by JavaScript (limits the damage from XSS).
- Logout and revocation must take effect immediately.
- Little moving parts: no refresh-token rotation, no key management.
- CSRF protection without extra client code.

## Considered options

1. **JWT access + refresh tokens in localStorage**, sent as a bearer header.
2. **JWT in an httpOnly cookie** (stateless).
3. **Opaque random token in an httpOnly, SameSite=Lax cookie**, with its SHA-256 hash stored in an `auth_sessions` table.

## Decision outcome

Chosen option: **3**. Login and registration create a 256-bit random token. The cookie (`cruxbook_session`, `HttpOnly`, `SameSite=Lax`, `Path=/api`, `Secure` behind HTTPS) carries it, and the database stores only its SHA-256, so a leaked table doesn't contain usable sessions. A global `AuthGuard` resolves the cookie on each request. Logout deletes the row.

The web app and API share an origin (Vite proxy in development, nginx in Docker), so the cookie is first-party. **CSRF**: browsers don't send a Lax cookie on cross-site POST, PATCH or DELETE requests, and the API only parses JSON bodies, which an HTML form can't send.

### Consequences

- Good: no token in JavaScript, instant revocation, nothing to refresh.
- Good: login and register are rate-limited, and unknown emails are verified against a dummy Argon2id hash so response times don't reveal which accounts exist.
- Bad: one indexed lookup per request (`token_hash` is unique and indexed). That's negligible at this scale.
- Bad: a cross-origin deployment would need `CORS_ORIGINS`, `SameSite=None` and HTTPS. The documented deployment keeps one origin instead.
