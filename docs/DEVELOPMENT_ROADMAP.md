# SnapScan Development Roadmap

## Phase 01 — Project Foundation & Architecture (Completed)

- Monorepo setup (`apps/web`, `apps/api`, `packages/shared`, `packages/config`)
- Express `/api/v1/health` & `/api/v1/ready`, Helmet, CORS, Pino redaction, Zod validation
- Next.js App Router design system (`light`/`dark`/`system`), shadcn/ui primitives, Axios + TanStack Query

## Phase 02 — Authentication, Authorization & Multi-Tenant Security (Completed)

- Prisma models: `User`, `Business`, `BusinessMember`, `UserSession`, `RefreshToken`, `PasswordResetToken`, `AuditLog`
- Argon2id password hashing, HS256 JWT access cookies, rotating opaque refresh tokens with reuse detection, CSRF double-submit + Origin validation, and audit logging
- Super Admin bootstrap CLI (`npm run admin:create`)
- Reusable RBAC & multi-tenant middleware (`authenticate`, `requireRole`, `requireSuperAdmin`, `requireBusinessOwner`, `requireBusinessAccess`, `requireActiveBusiness`, `requirePasswordChangeCompleted`)
- Production `/login`, `/change-password`, Next.js `proxy.ts` route protection, single-flight Axios refresh, protected `/admin` and `/dashboard` layouts

## Phase 03 — Business Onboarding & Owner Management (Completed)

- Extended Prisma schema & idempotent seed (`BusinessCategory`, `Business`, `BusinessAddress`, `BusinessBranding`, `BusinessHour`, `MediaAsset`)
- Pluggable object storage (`integrations/storage/`) with local dev storage, Cloudflare R2 S3-compatible provider, magic-byte validation, and Sharp sanitization/resize
- Super Admin 6-step onboarding wizard (`/admin/businesses/new`), directory (`/admin/businesses`), 6-tab management console (`/admin/businesses/[businessId]`), and owner lifecycle portal (`/admin/owners`, `/admin/owners/[ownerId]`)
- Owner workspace switcher & read-only configured view (`/dashboard`) plus public `/b/[slug]` business profile pages

## Phase 04 — Menu & Social Media Management (Completed)

- Prisma schema & migrations: `MenuCategory`, `MenuItem`, `MenuItemVariant`, `SocialLink`, `MenuSettings`, and `MENU_CATEGORY_IMAGE` / `MENU_ITEM_IMAGE` media optimization
- Exact `Decimal(10, 2)` monetary storage, variant minimum-price derivation, transactional bulk updates, safe social URL domain validation, and 19 Phase 04 audit actions
- Super Admin Menu Builder (`/admin/businesses/[businessId]/menu`), Category Manager, All Items directory, Structured Item + Variant Editor, Menu Settings, Menu Preview, and Social Media manager
- Business Owner read-only views (`/dashboard/menu`, `/dashboard/social-media`) and unauthenticated public menu endpoint (`GET /api/v1/public/businesses/:slug/menu`)
- Idempotent multi-industry demo seeding (`npm run db:seed:demo` / `npm run db:seed:demo:clean`)

## Subsequent Phases (Planned)

- Final public customer digital menu storefront (`/b/[slug]`) and dynamic QR code generation
- Conversational owner assistant (`/dashboard`) with Gemini AI function calling and SSE streaming
- Razorpay subscription checkout, entitlements, and webhook verification

> Note: Google Reviews, AI review generation, and WhatsApp API integrations are explicitly excluded from the SnapScan roadmap.
