# SnapScan Authentication Architecture

## 1. Overview

SnapScan uses stateless short-lived **JWT access tokens** paired with **stateful opaque refresh tokens** backed by MySQL `UserSession` and `RefreshToken` tables. Authentication tokens are transmitted exclusively in **HTTP-only cookies** (never stored in `localStorage` or `sessionStorage`).

Public registration is intentionally disabled. Business owner accounts will be provisioned by the Super Admin in Phase 03; the initial Super Admin is created via the secure CLI (`npm run admin:create`).

## 2. Token Strategy

### Access Token (`snapscan_access_token`)

- Signed with HMAC-SHA256 (`HS256`) using `JWT_ACCESS_SECRET` (minimum 32 characters).
- Default lifetime: `15m` (`JWT_ACCESS_EXPIRES_IN`).
- Required claims: `sub` (user ID), `role`, `sid` (session ID), `iss` (`JWT_ISSUER`), `aud` (`JWT_AUDIENCE`), `iat`, `exp`.
- Verification explicitly enforces `algorithms: ['HS256']`, `issuer`, and `audience`.
- Cookie attributes: `HttpOnly`, `Path=/`, `SameSite=lax|strict|none`, `Secure` (`true` in production).

### Refresh Token (`snapscan_refresh_token`)

- Cryptographically random 48-byte URL-safe opaque token.
- Stored in MySQL strictly as a SHA-256 hex digest (`tokenHash`).
- Default lifetime: `7` days (`REFRESH_TOKEN_EXPIRES_IN_DAYS`).
- Cookie attributes: `HttpOnly`, `Path=/api/v1/auth`, `SameSite`, `Secure`.

### Session Presence Cookie (`snapscan_session`)

- Non-sensitive `HttpOnly` indicator (`Path=/`) matching the refresh window so Next.js `proxy.ts` knows a 7-day refresh session may still exist after the 15-minute access cookie expires.
- Never used for authorization on its own; `ProtectedRouteGuard` withholds UI rendering until `/api/v1/auth/me` (plus single-flight `/api/v1/auth/refresh` if needed) succeeds.

## 3. Refresh Rotation, Reuse Detection & Single-Flight Refresh

1. Every `POST /api/v1/auth/refresh` executes inside a Prisma `$transaction`.
2. An atomic `updateMany` with `where: { id, revokedAt: null }` rotates the old token (`revokedAt = now`, `replacedByTokenId = newTokenId`) and issues a new token in the same `tokenFamilyId`.
3. If an already-revoked token is replayed (`revokedAt !== null`), the server marks the **entire `tokenFamilyId`** and parent `UserSession` revoked, commits an `AUTH_TOKEN_REUSE_DETECTED` audit record, clears cookies, and returns `401`.
4. On the frontend, Axios uses a single-flight `inFlightRefreshPromise` lock so concurrent `401` responses trigger only one `/auth/refresh` request. Idempotent requests (`GET`, `HEAD`, `OPTIONS`, `PUT`, `DELETE`) retry at most once; failed refreshes clear auth state and redirect to `/login`.

## 4. Password Security

- **Argon2id** (`memoryCost: 65536`, `timeCost: 3`, `parallelism: 1`).
- Passwords require **12–128 characters** (`PASSWORD_MIN_LENGTH = 12`, `PASSWORD_MAX_LENGTH = 128`).
- Login performs dummy Argon2id verification on unknown emails to mitigate timing-based account enumeration and always returns generic `'Invalid email or password'` errors.
- Accounts with `mustChangePassword = true` are blocked (`403 PASSWORD_CHANGE_REQUIRED`) from protected APIs until `POST /api/v1/auth/change-password` succeeds, which revokes all active sessions and requires fresh sign-in.

## 5. CSRF & Deployment Modes

- State-changing cookie-authenticated routes (`refresh`, `logout`, `logout-all`, `change-password`, `DELETE /sessions/:id`) enforce **double-submit CSRF protection** (`snapscan_csrf_token` cookie matched against `X-CSRF-Token` header via `crypto.timingSafeEqual`) plus `Origin`/`Referer` allowlist validation.
- **Same-origin / subdomain reverse proxy (recommended):** Serve web and API under the same site (e.g. `app.example.com` and `api.example.com`, or reverse-proxied `/api`) with `COOKIE_SAME_SITE=lax` and `COOKIE_SECURE=true` in production.
- **Cross-origin deployment:** Requires HTTPS on both origins, `COOKIE_SECURE=true`, `COOKIE_SAME_SITE=none`, and exact origin entries in `FRONTEND_URL`.

## 6. Known Security Limitations (Phase 02)

- Login rate limiting uses in-memory storage by default (`express-rate-limit`); multi-instance production deployments should configure a shared Redis store.
- Password reset persistence (`PasswordResetToken`) is modeled in Prisma, while email delivery and reset endpoints are deferred to a future phase.
