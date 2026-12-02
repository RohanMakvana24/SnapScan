# SnapScan Database Schema

Defined in [schema.prisma](file:///home/rohanmakwana/Desktop/crons/snapscan/apps/api/prisma/schema.prisma) for MySQL (`utf8mb4`).

## Models & Relationships

| Model                | Table                   | Purpose                                | Key Constraints / Indexes                                                                                       |
| -------------------- | ----------------------- | -------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `User`               | `users`                 | Super Admins & Business Owners         | `email` `@unique`, index `[role, status]`                                                                       |
| `BusinessCategory`   | `business_categories`   | Extensible seeded business categories  | `name` & `slug` `@unique`, index `[isActive, sortOrder]`                                                        |
| `Business`           | `businesses`            | Tenant workspace, profile & lifecycle  | `slug` `@unique`, indexes `[status]`, `[categoryId]`, `[archivedAt]`, `[status, publicationStatus, archivedAt]` |
| `BusinessAddress`    | `business_addresses`    | Physical address & Google Maps link    | `businessId` `@unique`, `onDelete: Cascade`                                                                     |
| `BusinessBranding`   | `business_brandings`    | Brand colors, theme mode, logo & cover | `businessId`, `logoAssetId`, `coverAssetId` `@unique`                                                           |
| `BusinessHour`       | `business_hours`        | Multi-period & overnight weekly hours  | Index `[businessId, dayOfWeek, sortOrder]`, `onDelete: Cascade`                                                 |
| `MediaAsset`         | `media_assets`          | Sanitized image metadata & storage key | `storageKey` `@unique`, indexes `[businessId, purpose, status]`, `[uploadedBy, status]`                         |
| `BusinessMember`     | `business_members`      | Multi-business ownership join          | `@@unique([businessId, userId])`, `onDelete: Cascade`                                                           |
| `UserSession`        | `user_sessions`         | Device/browser session tracking        | Indexes `[userId, revokedAt]`, `[expiresAt]`                                                                    |
| `RefreshToken`       | `refresh_tokens`        | SHA-256 hashed rotating tokens         | `tokenHash` `@unique`, indexes `[tokenFamilyId]`, `[sessionId]`                                                 |
| `PasswordResetToken` | `password_reset_tokens` | Hashed reset tokens (schema prep)      | `tokenHash` `@unique`, indexes `[userId]`, `[expiresAt]`                                                        |
| `AuditLog`           | `audit_logs`            | Security & admin audit trail           | Indexes `[actorId, createdAt]`, `[businessId, createdAt]`, `[action, createdAt]`, `[requestId]`                 |

## Enums

- `UserRole`: `SUPER_ADMIN`, `BUSINESS_OWNER`
- `UserStatus`: `ACTIVE`, `INACTIVE`, `SUSPENDED`
- `BusinessStatus`: `ACTIVE`, `INACTIVE`, `SUSPENDED`
- `PublicationStatus`: `DRAFT`, `PUBLISHED`, `UNPUBLISHED`
- `AppearanceMode`: `LIGHT`, `DARK`, `SYSTEM`
- `DayOfWeek`: `MONDAY` .. `SUNDAY`
- `MediaPurpose`: `BUSINESS_LOGO`, `BUSINESS_COVER`
- `MediaStatus`: `PENDING`, `ACTIVE`, `DELETED`

## Database & Seed Commands

```bash
npm run db:generate   # Generate Prisma Client
npm run db:migrate    # Create & apply dev migration safely
npm run db:seed       # Idempotently seed default BusinessCategory rows
npm run db:studio     # Launch Prisma Studio
```

## Phase 04 — Digital Menu & Social Media Entities

- **Enums**: `DietaryType` (`VEG`, `NON_VEG`, `VEGAN`, `EGG`, `NOT_APPLICABLE`), `PricingType` (`FIXED`, `VARIANT_BASED`), `AvailabilityStatus` (`AVAILABLE`, `OUT_OF_STOCK`, `TEMPORARILY_UNAVAILABLE`), `SocialPlatform` (`INSTAGRAM`, `FACEBOOK`, `YOUTUBE`, `WHATSAPP`, `THREADS`, `LINKEDIN`, `X`, `WEBSITE`, `OTHER`), `DefaultMenuView` (`GRID`, `LIST`), plus extended `MediaPurpose` (`MENU_CATEGORY_IMAGE`, `MENU_ITEM_IMAGE`).
- **MenuCategory**: `id`, `businessId`, `name`, `slug` (`@@unique([businessId, slug])`), `description`, `imageAssetId`, `sortOrder`, `isActive`, `archivedAt`.
- **MenuItem**: `id`, `businessId`, `categoryId`, `name`, `slug` (`@@unique([businessId, slug])`), `description`, `basePrice` (`Decimal(10, 2)`), `compareAtPrice` (`Decimal(10, 2)`), `imageAssetId`, `dietaryType`, `pricingType`, `unitLabel`, `availabilityStatus`, `isFeatured`, `isActive`, `sortOrder`, `archivedAt`.
- **MenuItemVariant**: `id`, `businessId`, `menuItemId`, `name`, `price` (`Decimal(10, 2)`), `compareAtPrice` (`Decimal(10, 2)`), `unitLabel`, `availabilityStatus`, `sortOrder`, `isActive`.
- **SocialLink**: `id`, `businessId`, `platform`, `label`, `url`, `sortOrder`, `isActive`.
- **MenuSettings**: `id`, `businessId` (`@unique`), `showProductImages`, `showDescriptions`, `showDietaryIndicators`, `showUnavailableItems`, `showFeaturedItems`, `showSocialLinks`, `defaultMenuView`.
