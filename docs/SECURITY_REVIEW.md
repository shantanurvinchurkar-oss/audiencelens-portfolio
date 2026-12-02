# Security Review

Reviewed 2026-11-30 for a public portfolio repository and a free-tier demo deployment. This is a self-review, not a penetration test.

## Results

| Area | Check | Result |
|---|---|---|
| Secrets | `.env` and keys ignored by git; only `.env.example` committed | Yes |
| Secrets | Git history searched for API keys and private keys | None found |
| Secrets | Anthropic key only read on the server; never sent to the browser | Yes |
| Secrets | Production refuses to start with the development JWT secret or one under 32 characters | Yes (test) |
| Dependencies | `npm audit` (all packages) | 0 vulnerabilities |
| Dependencies | `pip-audit` on the locked backend requirements | No known vulnerabilities |
| Authentication | Every API operation except health and sign-in returns 401 without a token | Yes: all 40 private operations checked by a test that walks the API schema |
| Authorization | Every mutating endpoint checks the role's capability | Yes (tests for each role) |
| Authorization | Saved views are private; other people's look like missing ones (404) | Yes (test) |
| Brute force | Sign-in limited to 10 attempts a minute per email | Yes (test) |
| Abuse and cost | AI limited to 10 questions a minute per person | Yes (test) |
| Input validation | Pydantic models with lengths and patterns on every body and query parameter; saved-view paths must be app-relative (no external redirects) | Yes |
| Errors | API errors return only `detail`; no stack traces | Yes (test) |
| Headers | API: `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Cache-Control: no-store`. Web: the same plus `Permissions-Policy`; `X-Powered-By` removed | Yes |
| CORS | Allowed origins come from `CORS_ORIGINS` | Yes |
| Containers | API image runs as a non-root user | Yes |
| AI | The model sees only calculated metrics; its numbers are checked before display; exports never call a paid model | Yes |
| Data | All data is synthetic; no personal data is stored | Yes |

## Accepted risks for a demo

- **Demo sign-in.** One-click role sign-in (`DEMO_MODE=true`) lets anyone in. Set `DEMO_MODE=false` for a private deployment.
- **Token in local storage.** Readable by scripts on the page if an XSS bug existed. A production build would use an HTTP-only cookie.
- **No Content-Security-Policy.** Next.js inline bootstrap scripts need per-request nonces; adding a strict CSP is the next hardening step.
- **In-memory rate limits.** They reset when the API restarts and are per process.
- **No account lockout, MFA, or password reset.** Demo accounts only.
