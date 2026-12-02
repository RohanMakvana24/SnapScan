# SnapScan Architecture

## 1. Monorepo Layout

SnapScan uses npm workspaces to separate deployable applications from shared contracts and tooling configuration:

- `apps/web` — Next.js App Router frontend with Server Components by default, Client Components only for browser state/interactivity, Axios + TanStack Query API layer, Zustand UI store, and CSS-token-based light/dark theming.
- `apps/api` — Express.js TypeScript backend using a layered module pattern (`routes -> controller -> service -> repository`), Zod validation, Pino logging, and Prisma ORM for MySQL.
- `packages/shared` — Shared TypeScript interfaces and error constants (`ApiSuccessResponse`, `ApiErrorResponse`, `ERROR_CODES`, `HealthCheckData`, `ReadinessCheckData`, and future tenant role/plan types).
- `packages/config` — Shared TypeScript `tsconfig` presets and ESLint v9 flat config base rules.

## 2. Backend Module Pattern

Every future domain feature under `apps/api/src/modules/<feature>/` follows a strict 6-file boundary:

1. `*.routes.ts` — Express router binding paths, auth/tenant middleware, and Zod validation middleware.
2. `*.controller.ts` — Thin HTTP translation layer reading validated request data and calling `sendSuccess` / `sendError`.
3. `*.service.ts` — Domain rules, authorization invariants, and cross-repository coordination.
4. `*.repository.ts` — Prisma ORM queries isolated behind explicit repository methods.
5. `*.validation.ts` — Zod schemas for `params`, `query`, and `body`.
6. `*.types.ts` — Module DTOs and domain interfaces.

Phase 01 implements `modules/system/` (`GET /api/v1/health` and `GET /api/v1/ready`) using this structure.

## 3. Multi-Tenant Architecture Plan (Deferred Implementation)

SnapScan will serve multiple independent businesses from a single multi-tenant backend. Phase 01 establishes the architectural boundaries and shared type placeholders (`PlatformRole`, `SubscriptionStatus`, `TenantContext`) without implementing authentication or business tables yet.

### Roles & Ownership Model

- **Super Admin (`SUPER_ADMIN`)**: Platform operators who provision businesses, manage owner accounts, audit tenant status, oversee subscriptions, and generate/manage QR assets.
- **Business Owner (`BUSINESS_OWNER`)**: Authenticated operators scoped strictly to businesses where they hold an active membership. Interact with the AI studio (`/dashboard`) to manage menus and social links.
- **Business Membership (`STAFF` / future roles)**: Join entity linking users to a specific `businessId` with explicit role permissions, allowing future multi-user access per business without breaking tenant isolation.

### Business-Level Data Isolation Rules

1. **Never trust client-supplied `businessId`:** Every protected route derives the active user from a verified JWT/session cookie and verifies business membership in the database or signed membership claim before allowing reads or writes.
2. **Tenant-scoped repository queries:** All tenant-owned queries (menus, categories, items, social links, QR codes, AI conversation history, media assets) must require `businessId` as an explicit repository parameter and include `WHERE businessId = ?` (or compound unique keys `(businessId, id)`).
3. **Public business slugs (`/b/[slug]`):** Customer-facing QR pages resolve businesses exclusively by public `slug` and project only safe, public storefront fields (never exposing owner emails, billing status, internal IDs, or admin metadata).
4. **Subscription-based access:** Business mutation endpoints and AI assistant usage will enforce active/trialing subscription status (`SubscriptionStatus`) in middleware/services before invoking paid external services (Gemini AI, R2 uploads).

## 4. Security Architecture

Phase 01 establishes:

- **HTTP security headers:** `helmet` with strict CSP defaults for JSON APIs and disabled `X-Powered-By`.
- **CORS allowlist:** Exact origin comparison against `FRONTEND_URL` with `credentials: true` prepared for future HTTP-only refresh cookies.
- **Payload & rate limits:** Configurable `BODY_LIMIT` (`100kb` default) and `express-rate-limit` returning standardized `429` envelopes.
- **Log & error safety:** Pino redacts `authorization`, `cookie`, `set-cookie`, tokens, passwords, and secrets. Unhandled errors in `production` return generic messages without stack traces or SQL errors.

Future phases will layer on:

- JWT access tokens + HTTP-only `SameSite` refresh cookies with rotation and reuse detection.
- RBAC middleware (`requireAuth`, `requireRole`, `requireBusinessMembership`).
- Append-only audit logs for Super Admin and owner mutations.

## 5. Planned External Integrations (`apps/api/src/integrations/`)

- **Gemini AI (function calling + SSE):** Isolated behind an AI service adapter and streamed via Server-Sent Events to `/dashboard`.
- **Cloudflare R2:** Signed upload URLs and asset key management behind a storage adapter.
- **Razorpay:** Subscription checkout and webhook signature verification behind a billing adapter.
- **Dynamic QR Code Generation:** Deterministic slug-to-QR SVG/PNG rendering service.

Excluded by product definition: Google Reviews, AI review generation, and WhatsApp API integration.
