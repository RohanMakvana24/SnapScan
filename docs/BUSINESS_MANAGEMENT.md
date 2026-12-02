# SnapScan Business Management & Public Visibility

## Lifecycle & Publication States

- **Operational Status (`BusinessStatus`):**
  - `ACTIVE`: Workspace is operational for assigned owners and eligible for public storefront visibility. Requires at least 1 assigned `BUSINESS_OWNER`.
  - `INACTIVE`: Paused by admin; blocks owner access to tenant-scoped endpoints and disables public visibility.
  - `SUSPENDED`: Immediately blocks owner access and hides the public `/b/[slug]` storefront.
- **Publication Status (`PublicationStatus`):**
  - `DRAFT`: Internal preview only; public `/api/v1/public/businesses/:slug` and `/b/[slug]` return unavailable (`404`). Pre-publish slug renames are allowed.
  - `PUBLISHED`: Records `publishedAt` timestamp, locks the public URL `slug` permanently, and makes `/b/[slug]` publicly viewable while `status === 'ACTIVE'` and `archivedAt === null`.
  - `UNPUBLISHED`: Removes the public storefront while retaining `publishedAt` history and slug lock.

## Safe Soft Archive (`DELETE /api/v1/admin/businesses/:businessId`)

Archiving sets `archivedAt`, changes `status = INACTIVE`, sets `publicationStatus = UNPUBLISHED`, excludes the business from default listings unless `includeArchived=true`, hides it from `/api/v1/owner/businesses` and `/auth/me` memberships, and preserves owner accounts and `audit_logs` intact.

## Weekly Opening Hours Rules

Implemented identically in [business-hours.validation.ts](file:///home/rohanmakwana/Desktop/crons/snapscan/apps/api/src/modules/business-hours/business-hours.validation.ts) (API) and [weekly-hours-utils.ts](file:///home/rohanmakwana/Desktop/crons/snapscan/apps/web/src/components/shared/weekly-hours-utils.ts) (Web):

- Every day (`MONDAY`–`SUNDAY`) must be represented.
- Closed days require `isClosed = true`, null times, `closesNextDay = false`, and no extra slots.
- Open days support up to 5 non-overlapping periods per day.
- Cyclical 7-day timeline overlap checks catch overlaps both within a day and across midnight (`SUNDAY` overnight + `MONDAY` morning).
