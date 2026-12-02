# SnapScan

**One QR. Your Menu. Your Socials.**

SnapScan is an AI-powered digital menu and social media platform for cafes, restaurants, salons, bakeries, and local businesses.

> **Current stage:** Phase 03 — Business Onboarding & Owner Management. Digital menu CRUD, social links, dynamic QR generation, Gemini AI chat studio, and Razorpay billing are reserved for subsequent phases.

## Technology Stack

- **Frontend (`apps/web`):** Next.js 16 App Router, React 19, TypeScript (`strict`), Tailwind CSS v4, shadcn/ui (`radix-ui`), Lucide React, TanStack Query, Axios (with single-flight token refresh), React Hook Form, Zod, Zustand
- **Backend (`apps/api`):** Node.js LTS, Express 5, TypeScript (`strict`), MySQL 8.4, Prisma ORM 6, Argon2id, HS256 JWT + HTTP-only cookies, CSRF double-submit protection, Helmet, CORS, Express Rate Limit, Pino structured logging, Multer, Sharp, AWS S3 SDK (Cloudflare R2 compatible)
- **Shared Packages:** `@snapscan/shared`, `@snapscan/config`

## Documentation

- [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md)
- [docs/AUTHENTICATION.md](./docs/AUTHENTICATION.md)
- [docs/AUTHORIZATION.md](./docs/AUTHORIZATION.md)
- [docs/MULTI_TENANCY.md](./docs/MULTI_TENANCY.md)
- [docs/BUSINESS_ONBOARDING.md](./docs/BUSINESS_ONBOARDING.md)
- [docs/BUSINESS_MANAGEMENT.md](./docs/BUSINESS_MANAGEMENT.md)
- [docs/OWNER_MANAGEMENT.md](./docs/OWNER_MANAGEMENT.md)
- [docs/MEDIA_STORAGE.md](./docs/MEDIA_STORAGE.md)
- [docs/DATABASE_SCHEMA.md](./docs/DATABASE_SCHEMA.md)
- [docs/API_CONVENTIONS.md](./docs/API_CONVENTIONS.md)
- [docs/DEVELOPMENT_ROADMAP.md](./docs/DEVELOPMENT_ROADMAP.md)

## Quick Start

### 1. Install Dependencies

```bash
cd snapscan
npm install
```

### 2. Configure Environment Variables

```bash
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local
```

Generate a strong `JWT_ACCESS_SECRET` (`>= 32` characters) and set it in `apps/api/.env`:

```bash
openssl rand -hex 48
```

#### Backend Variables (`apps/api/.env`)

| Variable                        | Required       | Default        | Description                                          |
| ------------------------------- | -------------- | -------------- | ---------------------------------------------------- |
| `NODE_ENV`                      | Yes            | `development`  | `development` \| `test` \| `production`              |
| `PORT`                          | Yes            | `5000`         | Express server port                                  |
| `DATABASE_URL`                  | Yes            | —              | `mysql://user:pass@host:port/db`                     |
| `FRONTEND_URL`                  | Yes            | —              | Strict CORS origin allowlist (comma-separated)       |
| `LOG_LEVEL`                     | Yes            | `info`         | Pino log level                                       |
| `JWT_ACCESS_SECRET`             | Yes            | —              | Strong signing secret (`>= 32` chars)                |
| `JWT_ACCESS_EXPIRES_IN`         | No             | `15m`          | Access token TTL (`15m`, `1h`, etc.)                 |
| `REFRESH_TOKEN_EXPIRES_IN_DAYS` | No             | `7`            | Refresh token & session TTL in days                  |
| `JWT_ISSUER`                    | No             | `snapscan-api` | Expected JWT `iss` claim                             |
| `JWT_AUDIENCE`                  | No             | `snapscan-web` | Expected JWT `aud` claim                             |
| `COOKIE_SECURE`                 | No             | `false`        | Must be `true` in production or with `SameSite=none` |
| `COOKIE_SAME_SITE`              | No             | `lax`          | `lax` \| `strict` \| `none`                          |
| `LOGIN_RATE_LIMIT_MAX`          | No             | `10`           | Max login attempts per IP per window                 |
| `UPLOAD_RATE_LIMIT_WINDOW_MS`   | No             | `900000`       | Media upload rate-limit window (ms)                  |
| `UPLOAD_RATE_LIMIT_MAX`         | No             | `30`           | Max media uploads per window                         |
| `STORAGE_PROVIDER`              | No (Prod=`r2`) | `local`        | `local` (dev/test) \| `r2` (required in production)  |
| `LOCAL_STORAGE_PATH`            | No             | `./uploads`    | Local dev upload directory (ignored by Git)          |
| `MAX_IMAGE_SIZE_MB`             | No             | `5`            | Maximum uploaded image file size in MB               |
| `R2_ACCOUNT_ID`                 | When `r2`      | —              | Cloudflare R2 account identifier                     |
| `R2_ACCESS_KEY_ID`              | When `r2`      | —              | Cloudflare R2 access key ID                          |
| `R2_SECRET_ACCESS_KEY`          | When `r2`      | —              | Cloudflare R2 secret key                             |
| `R2_BUCKET_NAME`                | When `r2`      | —              | Cloudflare R2 bucket name                            |
| `R2_PUBLIC_BASE_URL`            | When `r2`      | —              | Public CDN/custom domain origin for R2 assets        |

### 3. Start MySQL, Run Migrations & Seed Categories

```bash
docker compose up -d
npm run db:generate
npm run db:migrate
npm run db:seed
```

### 4. Bootstrap the Initial Super Admin

```bash
npm run admin:create
```

This prompts interactively (with masked password input), validates strength (`>= 12` chars), hashes with Argon2id, refuses duplicate bootstrap admins, and records `ADMIN_BOOTSTRAPPED` in `audit_logs`.

### 5. Run Development Servers

```bash
npm run dev
```

## Verification & Build Commands

```bash
npm run typecheck
npm run lint
npm run format:check
npm run test          # Runs backend tests (isolated snapscan_test DB) + frontend tests
npm run build         # Builds @snapscan/shared, @snapscan/api, and @snapscan/web
```

> **Note on isolated test database:** Backend integration tests read `TEST_DATABASE_URL` (defaulting to `mysql://snapscan:snapscan_dev@localhost:3308/snapscan_test`) and refuse to clean any database whose name does not end with `_test`.
