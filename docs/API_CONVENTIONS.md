# SnapScan API Conventions

## 1. Versioning & Base URL

All REST endpoints are versioned under `/api/v1`.

## 2. Request Correlation & Standardized Envelopes

Every response sets `X-Request-Id` and returns one of two envelopes:

```json
{
  "success": true,
  "message": "Request successful",
  "data": {},
  "requestId": "unique-request-id"
}
```

```json
{
  "success": false,
  "message": "Something went wrong",
  "code": "INTERNAL_SERVER_ERROR",
  "requestId": "unique-request-id"
}
```

## 3. Standard Error Codes

`BAD_REQUEST` (`400`), `VALIDATION_ERROR` (`400`), `UNAUTHORIZED` (`401`), `TOKEN_EXPIRED` (`401`), `PASSWORD_CHANGE_REQUIRED` (`403`), `CSRF_INVALID` (`403`), `FORBIDDEN` (`403`), `NOT_FOUND` (`404`), `CONFLICT` (`409`), `RATE_LIMIT_EXCEEDED` (`429`), `DATABASE_UNAVAILABLE` (`503`), `SERVICE_UNAVAILABLE` (`503`), `INTERNAL_SERVER_ERROR` (`500`).

## 4. Phase 01 & Phase 02 Endpoints

| Method   | Path                               | Auth / CSRF                        | Description                                |
| -------- | ---------------------------------- | ---------------------------------- | ------------------------------------------ |
| `GET`    | `/api/v1/health`                   | Public                             | API process health status                  |
| `GET`    | `/api/v1/ready`                    | Public                             | MySQL readiness check (`200` / `503`)      |
| `GET`    | `/api/v1/auth/csrf`                | Public                             | Ensure `snapscan_csrf_token` cookie is set |
| `POST`   | `/api/v1/auth/login`               | Public + Origin + Login Rate Limit | Authenticate & issue HTTP-only cookies     |
| `POST`   | `/api/v1/auth/refresh`             | Refresh Cookie + CSRF              | Atomic refresh rotation & reuse detection  |
| `POST`   | `/api/v1/auth/logout`              | Auth (allows forced reset) + CSRF  | Revoke current session & clear cookies     |
| `POST`   | `/api/v1/auth/logout-all`          | Auth (allows forced reset) + CSRF  | Revoke all user sessions & clear cookies   |
| `GET`    | `/api/v1/auth/me`                  | Auth (allows forced reset)         | Sanitized user profile + businesses        |
| `POST`   | `/api/v1/auth/change-password`     | Auth (allows forced reset) + CSRF  | Change password & revoke all sessions      |
| `GET`    | `/api/v1/auth/sessions`            | Auth + Password Changed            | List active sessions (`isCurrent` flag)    |
| `DELETE` | `/api/v1/auth/sessions/:sessionId` | Auth + Password Changed + CSRF     | Revoke one own session                     |

## 5. Phase 03 Endpoints

| Method   | Path                                                   | Auth / CSRF                          | Description                                             |
| -------- | ------------------------------------------------------ | ------------------------------------ | ------------------------------------------------------- |
| `GET`    | `/api/v1/admin/business-categories`                    | Super Admin                          | List seeded extensible business categories              |
| `POST`   | `/api/v1/admin/media/upload`                           | Super Admin + CSRF + Upload Limit    | Sanitize (Sharp) & upload logo/cover (`<= 5 MB`)        |
| `DELETE` | `/api/v1/admin/media/:assetId`                         | Super Admin + CSRF                   | Remove unreferenced `MediaAsset`                        |
| `GET`    | `/api/v1/media/:assetId/content`                       | Public if active+published else Auth | Serve media asset safely (`nosniff`, scoped access)     |
| `GET`    | `/api/v1/admin/businesses/check-slug`                  | Super Admin                          | Check slug syntax, reservation & collision              |
| `GET`    | `/api/v1/admin/businesses`                             | Super Admin                          | Paginated, filtered & sorted business list + summary    |
| `POST`   | `/api/v1/admin/businesses`                             | Super Admin + CSRF                   | Transactional 6-step onboarding + owner provisioning    |
| `GET`    | `/api/v1/admin/businesses/:businessId`                 | Super Admin                          | Full business detail + branding + hours + audit logs    |
| `PUT`    | `/api/v1/admin/businesses/:businessId`                 | Super Admin + CSRF                   | Update info, address & pre-publish slug                 |
| `PUT`    | `/api/v1/admin/businesses/:businessId/branding`        | Super Admin + CSRF                   | Update brand colors, theme mode & media links           |
| `PUT`    | `/api/v1/admin/businesses/:businessId/hours`           | Super Admin + CSRF                   | Replace & validate weekly opening schedule              |
| `PATCH`  | `/api/v1/admin/businesses/:businessId/status`          | Super Admin + CSRF                   | Change operational status (`ACTIVE/INACTIVE/SUSPENDED`) |
| `PATCH`  | `/api/v1/admin/businesses/:businessId/publication`     | Super Admin + CSRF                   | Publish/unpublish storefront (`DRAFT/PUBLISHED/...`)    |
| `DELETE` | `/api/v1/admin/businesses/:businessId`                 | Super Admin + CSRF                   | Safe soft-archive preserving owner & audit history      |
| `GET`    | `/api/v1/admin/owners`                                 | Super Admin                          | List business owners with pagination & search           |
| `POST`   | `/api/v1/admin/owners`                                 | Super Admin + CSRF                   | Create owner with one-time temporary password           |
| `GET`    | `/api/v1/admin/owners/:ownerId`                        | Super Admin                          | Owner details, assigned businesses & audit logs         |
| `PATCH`  | `/api/v1/admin/owners/:ownerId`                        | Super Admin + CSRF                   | Update owner profile                                    |
| `PATCH`  | `/api/v1/admin/owners/:ownerId/status`                 | Super Admin + CSRF                   | Suspend/activate owner (revokes sessions on suspend)    |
| `POST`   | `/api/v1/admin/owners/:ownerId/reset-password`         | Super Admin + CSRF                   | Issue one-time reset password & revoke all sessions     |
| `POST`   | `/api/v1/admin/businesses/:businessId/owners`          | Super Admin + CSRF                   | Assign existing or create new business owner            |
| `DELETE` | `/api/v1/admin/businesses/:businessId/owners/:ownerId` | Super Admin + CSRF                   | Remove owner membership (enforces last-owner rule)      |
| `GET`    | `/api/v1/owner/businesses`                             | Business Owner                       | List owner's assigned non-archived businesses           |
| `GET`    | `/api/v1/owner/businesses/:businessId`                 | Owner + Business Access (Active)     | Read-only detail for owner's active assigned business   |
| `GET`    | `/api/v1/public/businesses/:slug`                      | Public                               | Public profile for `ACTIVE` + `PUBLISHED` business      |

## 5. Phase 03 Endpoints

| Method   | Path                                                   | Auth / CSRF                          | Description                                             |
| -------- | ------------------------------------------------------ | ------------------------------------ | ------------------------------------------------------- |
| `GET`    | `/api/v1/admin/business-categories`                    | Super Admin                          | List seeded extensible business categories              |
| `POST`   | `/api/v1/admin/media/upload`                           | Super Admin + CSRF + Upload Limit    | Sanitize (Sharp) & upload logo/cover (`<= 5 MB`)        |
| `DELETE` | `/api/v1/admin/media/:assetId`                         | Super Admin + CSRF                   | Remove unreferenced `MediaAsset`                        |
| `GET`    | `/api/v1/media/:assetId/content`                       | Public if active+published else Auth | Serve media asset safely (`nosniff`, scoped access)     |
| `GET`    | `/api/v1/admin/businesses/check-slug`                  | Super Admin                          | Check slug syntax, reservation & collision              |
| `GET`    | `/api/v1/admin/businesses`                             | Super Admin                          | Paginated, filtered & sorted business list + summary    |
| `POST`   | `/api/v1/admin/businesses`                             | Super Admin + CSRF                   | Transactional 6-step onboarding + owner provisioning    |
| `GET`    | `/api/v1/admin/businesses/:businessId`                 | Super Admin                          | Full business detail + branding + hours + audit logs    |
| `PUT`    | `/api/v1/admin/businesses/:businessId`                 | Super Admin + CSRF                   | Update info, address & pre-publish slug                 |
| `PUT`    | `/api/v1/admin/businesses/:businessId/branding`        | Super Admin + CSRF                   | Update brand colors, theme mode & media links           |
| `PUT`    | `/api/v1/admin/businesses/:businessId/hours`           | Super Admin + CSRF                   | Replace & validate weekly opening schedule              |
| `PATCH`  | `/api/v1/admin/businesses/:businessId/status`          | Super Admin + CSRF                   | Change operational status (`ACTIVE/INACTIVE/SUSPENDED`) |
| `PATCH`  | `/api/v1/admin/businesses/:businessId/publication`     | Super Admin + CSRF                   | Publish/unpublish storefront (`DRAFT/PUBLISHED/...`)    |
| `DELETE` | `/api/v1/admin/businesses/:businessId`                 | Super Admin + CSRF                   | Safe soft-archive preserving owner & audit history      |
| `GET`    | `/api/v1/admin/owners`                                 | Super Admin                          | List business owners with pagination & search           |
| `POST`   | `/api/v1/admin/owners`                                 | Super Admin + CSRF                   | Create owner with one-time temporary password           |
| `GET`    | `/api/v1/admin/owners/:ownerId`                        | Super Admin                          | Owner details, assigned businesses & audit logs         |
| `PATCH`  | `/api/v1/admin/owners/:ownerId`                        | Super Admin + CSRF                   | Update owner profile                                    |
| `PATCH`  | `/api/v1/admin/owners/:ownerId/status`                 | Super Admin + CSRF                   | Suspend/activate owner (revokes sessions on suspend)    |
| `POST`   | `/api/v1/admin/owners/:ownerId/reset-password`         | Super Admin + CSRF                   | Issue one-time reset password & revoke all sessions     |
| `POST`   | `/api/v1/admin/businesses/:businessId/owners`          | Super Admin + CSRF                   | Assign existing or create new business owner            |
| `DELETE` | `/api/v1/admin/businesses/:businessId/owners/:ownerId` | Super Admin + CSRF                   | Remove owner membership (enforces last-owner rule)      |
| `GET`    | `/api/v1/owner/businesses`                             | Business Owner                       | List owner's assigned non-archived businesses           |
| `GET`    | `/api/v1/owner/businesses/:businessId`                 | Owner + Business Access (Active)     | Read-only detail for owner's active assigned business   |
| `GET`    | `/api/v1/public/businesses/:slug`                      | Public                               | Public profile for `ACTIVE` + `PUBLISHED` business      |

| `GET/POST` | `/api/v1/admin/businesses/:businessId/menu/categories` | `SUPER_ADMIN` | List or create menu categories |
| `PATCH/DELETE` | `/api/v1/admin/businesses/:businessId/menu/categories/:categoryId` | `SUPER_ADMIN` | Update or safe-archive menu category |
| `PATCH` | `/api/v1/admin/businesses/:businessId/menu/categories/reorder` | `SUPER_ADMIN` | Reorder categories by ordered IDs |
| `GET/POST` | `/api/v1/admin/businesses/:businessId/menu/items` | `SUPER_ADMIN` | Filter/paginate or create menu items & variants |
| `PATCH` | `/api/v1/admin/businesses/:businessId/menu/items/bulk-update` | `SUPER_ADMIN` | Transactional bulk updates (`confirm: true`) |
| `GET/PUT` | `/api/v1/admin/businesses/:businessId/menu/settings` | `SUPER_ADMIN` | Read or update `MenuSettings` |
| `GET` | `/api/v1/admin/businesses/:businessId/menu/bundle` | `SUPER_ADMIN` | Full menu bundle for preview/editing |
| `GET/POST/PATCH/DELETE` | `/api/v1/admin/businesses/:businessId/social-links` | `SUPER_ADMIN` | Manage & reorder social media links |
| `GET` | `/api/v1/owner/businesses/:businessId/menu/*` | `BUSINESS_OWNER` | Read-only owner menu categories, items, settings & bundle |
| `GET` | `/api/v1/owner/businesses/:businessId/social-links` | `BUSINESS_OWNER` | Read-only owner social links |
| `GET` | `/api/v1/public/businesses/:slug/menu` | Public | Filtered public menu + active social links |
