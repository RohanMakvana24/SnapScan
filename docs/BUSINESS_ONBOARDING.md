# SnapScan Business Onboarding Workflow

## Overview

Super Admins onboard businesses through a transactional 6-step wizard at `/admin/businesses/new` backed by `POST /api/v1/admin/businesses` and implemented in [business.service.ts](file:///home/rohanmakwana/Desktop/crons/snapscan/apps/api/src/modules/businesses/business.service.ts).

## Onboarding Steps

1. **Step 01 — Business Information:** Name, active category (from seeded `business_categories`), currency (`INR` default), language (`en` default), tagline, description, public contact email, phone, WhatsApp contact number, and website URL (`http://` or `https://` validated).
2. **Step 02 — Location & Business Hours:** Full physical address (`India` default country), optional Google Maps URL, IANA timezone (`Asia/Kolkata` default), and full 7-day weekly hours (`MONDAY`–`SUNDAY`) supporting closed days, multi-period split shifts, and `closesNextDay` overnight intervals.
3. **Step 03 — Branding & Media:** Logo (`BUSINESS_LOGO`) and cover (`BUSINESS_COVER`) image uploads, 6-digit hex palette (`primaryColor`, `secondaryColor`, `accentColor`), and customer storefront theme mode (`LIGHT | DARK | SYSTEM`).
4. **Step 04 — Business Owner Assignment:** Either assign an existing `BUSINESS_OWNER` account or create a brand-new `BUSINESS_OWNER` account (with a CSPRNG 16-character temporary password and `mustChangePassword = true`). `SUPER_ADMIN` accounts cannot be assigned as business owners.
5. **Step 05 — Public URL & Live Preview:** Auto-generated lowercase slug with real-time `/api/v1/admin/businesses/check-slug` verification enforcing `RESERVED_BUSINESS_SLUGS` and collision checks, accompanied by a live right-column storefront preview.
6. **Step 06 — Review & Launch:** Review all configuration sections, choose operational status (`ACTIVE | INACTIVE`) and visibility (`DRAFT | PUBLISHED`), and submit atomically inside a single Prisma database transaction (`prisma.$transaction`).

## Failure & Credential Security

- If any step inside the backend transaction fails (e.g., invalid media ID or conflicting email/slug), zero partial `businesses`, `business_addresses`, `business_brandings`, `business_hours`, `business_members`, or `users` rows are persisted.
- When a new owner account is created, `generatedTemporaryPassword` is returned once in the HTTP creation response, displayed in `CredentialHandoverDialog`, never stored in browser storage, and excluded from `audit_logs`.
