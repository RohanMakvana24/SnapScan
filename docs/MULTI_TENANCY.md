# SnapScan Multi-Tenancy & Isolation Rules

## 1. Tenant Model

- `Business`: Full multi-tenant workspace entity (`id`, `name`, `slug`, `categoryId`, `status`, `publicationStatus`, `publishedAt`, `archivedAt`, locale defaults `INR` / `Asia/Kolkata` / `India`).
- `BusinessMember`: Many-to-many ownership link (`@@unique([businessId, userId])`), supporting owners managing single or multiple businesses (e.g., _TeaStreet Cafe_ and _JOIE Salon_). Only `BUSINESS_OWNER` accounts may be assigned to a business.

## 2. Isolation Invariants

Implemented in [tenant-access.ts](file:///home/rohanmakwana/Desktop/crons/snapscan/apps/api/src/core/tenant/tenant-access.ts) and [auth.middleware.ts](file:///home/rohanmakwana/Desktop/crons/snapscan/apps/api/src/middlewares/auth.middleware.ts):

1. **Server-side membership resolution:** `resolveAuthorizedBusiness()` verifies `BusinessMember` directly for `BUSINESS_OWNER` accounts using `(businessId, actorId)` and verifies `archivedAt === null` so unauthorized or archived tenants reject cleanly (`403 Forbidden`).
2. **Never trust client `businessId`:** Every tenant-scoped route must pass through `requireBusinessAccess()` (or `resolveAuthorizedBusiness()`) before querying or mutating tenant resources.
3. **Tenant-scoped repositories:** All tenant queries (including `BusinessAddress`, `BusinessBranding`, `BusinessHour`, `MediaAsset`, and upcoming menu/AI modules) use `scopeToTenant()` or explicit `businessId` filters inside compound queries.
4. **Inactive, suspended & archived protection:** Owner endpoints (`requireBusinessAccess({ allowSuperAdmin: false, requireActive: true })`) reject `INACTIVE`, `SUSPENDED`, or archived businesses, and archived businesses are excluded from `/auth/me` and `/api/v1/owner/businesses`.
5. **Super Admin cross-business access:** Allowed only on endpoints explicitly protected by `requireSuperAdmin`.
6. **Public storefront isolation (`/b/[slug]` & `GET /api/v1/public/businesses/:slug`):** Resolves strictly by `slug`, requires `status === 'ACTIVE'`, `publicationStatus === 'PUBLISHED'`, and `archivedAt === null`, and explicitly projects only public business fields without exposing owner identities or internal metadata.

7. **Menu & Social Media Isolation:** Every `MenuCategory`, `MenuItem`, `MenuItemVariant`, `SocialLink`, and `MenuSettings` record belongs explicitly to a `businessId`. Cross-business category/item assignments are rejected, Business Owners can only read their own active businesses (`GET /api/v1/owner/businesses/:businessId/menu/*` and `/social-links`), and `GET /api/v1/public/businesses/:slug/menu` filters strictly by `ACTIVE` + `PUBLISHED` businesses and active menu visibility settings.
