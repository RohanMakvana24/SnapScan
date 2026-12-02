# Menu Management (Phase 04)

## Overview

SnapScan supports multi-industry digital menus and service catalogs (cafes, restaurants, bakeries, salons, gyms, clinics, and more) with tenant-isolated management for Super Admins, read-only visibility for Business Owners, and filtered public delivery.

## Core Entities

- **MenuCategory**: Ordered sections (`sortOrder`) with unique slug per business, optional `MENU_CATEGORY_IMAGE` WebP cover, active visibility toggle (`isActive`), and safe soft-archive (`archivedAt`). Archiving a category with active items requires migrating items via `moveItemsToCategoryId`.
- **MenuItem**: Products or services belonging to a business and category, storing exact `Decimal(10, 2)` prices (`basePrice`, optional `compareAtPrice`), `dietaryType` (`VEG`, `NON_VEG`, `VEGAN`, `EGG`, `NOT_APPLICABLE`), `pricingType` (`FIXED` or `VARIANT_BASED`), `unitLabel`, `availabilityStatus` (`AVAILABLE`, `OUT_OF_STOCK`, `TEMPORARILY_UNAVAILABLE`), `isFeatured`, `isActive`, `sortOrder`, optional `MENU_ITEM_IMAGE`, and `archivedAt`.
- **MenuItemVariant**: Ordered size, portion, or service tier options (`Small`, `Large`, `Senior Stylist`, etc.). When `pricingType = VARIANT_BASED`, `MenuItem.basePrice` automatically derives from the lowest active variant price.
- **MenuSettings**: Per-business display rules controlling `showProductImages`, `showDescriptions`, `showDietaryIndicators`, `showUnavailableItems`, `showFeaturedItems`, `showSocialLinks`, and `defaultMenuView` (`GRID` or `LIST`).

## Super Admin Workflows (`/admin/businesses/[businessId]/menu`)

- **Menu Builder (`/menu`)**: 3-pane workspace with category sidebar (`@dnd-kit` drag-and-drop + Up/Down keyboard reordering), search, dietary/availability/featured/sort filters, Grid/List toggle, inline quick price edit, inline availability & visibility toggles, duplication, multi-select transactional bulk updates (with confirmation), and a right slide-over editor drawer.
- **Category Management (`/menu/categories`)**: Dedicated category ordering, cover image upload, visibility toggling, and move-before-archive safety dialog.
- **All Items Directory (`/menu/items`)**: Server-paginated catalog table with archived item inspection.
- **Structured Item Pages (`/menu/items/new`, `/menu/items/[itemId]/edit`)**: Full product + variant builder with unsaved-changes guard and live customer card preview.
- **Menu Settings (`/menu/settings`)**: Display visibility flags and default customer layout mode.
- **Menu Preview (`/menu/preview`)**: Mobile (`400px`) and Desktop simulation applying `MenuSettings` visibility rules and business branding.

## Business Owner & Public Access

- **Business Owner (`/dashboard/menu`)**: Read-only catalog and preview scoped to the owner's assigned active business (`GET /api/v1/owner/businesses/:businessId/menu/*`).
- **Public API (`GET /api/v1/public/businesses/:slug/menu`)**: Unauthenticated read returning only active, non-archived categories and items for `ACTIVE` + `PUBLISHED` businesses, honoring `MenuSettings.showUnavailableItems` and `showSocialLinks`.

## AI Readiness (Phase 07 Hook Points)

All menu services (`menuCategoryService`, `menuItemService`, `menuVariantService`, `menuSettingsService`) accept an `ActorBusinessContext` (`actorId`, `businessId`, `requestId`, `ipAddress`, `userAgent`) and record explicit `before`/`after` audit metadata, enabling future Gemini AI tool calls to reuse the exact transactional validation and audit pipeline.

