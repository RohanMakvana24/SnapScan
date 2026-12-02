# SnapScan Authorization & Route Protection

## 1. Roles

- `SUPER_ADMIN`: Platform operator. Redirected to `/admin` after login. Can access admin-only routes and explicitly authorized cross-business operations.
- `BUSINESS_OWNER`: Business operator. Redirected to `/dashboard` after login. Strictly scoped to active businesses linked via `BusinessMember`.
- **Public customers (`/b/[slug]`):** Unauthenticated; public storefront pages never require cookies or tokens.

## 2. Backend Middleware Pipeline

Defined in [auth.middleware.ts](file:///home/rohanmakwana/Desktop/crons/snapscan/apps/api/src/middlewares/auth.middleware.ts):

- `authenticate`: Verifies HS256 JWT signature/claims, loads the live `UserSession` and `User` from MySQL (rejecting revoked/expired sessions and `INACTIVE`/`SUSPENDED` accounts), attaches `req.auth`, and enforces `mustChangePassword === false`.
- `authenticateAllowPasswordChange`: Same live DB verification, permitted on `/auth/me`, `/auth/logout`, `/auth/logout-all`, and `/auth/change-password` so forced-reset accounts can inspect status or update their password.
- `requirePasswordChangeCompleted`: Explicitly rejects `mustChangePassword === true` with `403 PASSWORD_CHANGE_REQUIRED`.
- `requireRole(...roles)` / `requireSuperAdmin` / `requireBusinessOwner`: Enforces role claims against live DB state and logs `AUTH_ACCESS_DENIED` on failure.
- `requireBusinessAccess(options?)`: Resolves `businessId` via `resolveAuthorizedBusiness()`, attaches `req.business`, and logs `AUTH_ACCESS_DENIED` if rejected.
- `requireActiveBusiness`: Rejects `INACTIVE` or `SUSPENDED` businesses from protected owner operations.

## 3. Frontend Enforcement (`proxy.ts` + Guards)

- **Server-side request interception (`apps/web/src/proxy.ts`):**
  - Unauthenticated requests to `/admin`, `/dashboard`, or `/change-password` are redirected to `/login?next=<path>`.
  - Authenticated requests to `/login` are redirected to `/change-password`, `/admin`, or `/dashboard`.
  - `BUSINESS_OWNER` requests to `/admin` are redirected to `/dashboard`.
  - Requests with `mustChangePassword === true` are redirected to `/change-password`.
- **Client defense-in-depth (`ProtectedRouteGuard`):** Withholds rendering protected UI until `useCurrentUser()` resolves from `/api/v1/auth/me` and matches `allowedRoles`.
- **Open redirect prevention (`sanitizeRedirectPath`):** Rejects external URLs, protocol-relative (`//`) paths, backslashes, scheme strings, and `/login` redirect loops.
