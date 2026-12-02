# Demo Data & Seeding (Phase 04)

## Purpose

SnapScan provides an optional, idempotent demo seed (`apps/api/prisma/seed-demo.ts`) that populates realistic multi-industry businesses, menus, variants, social links, and Sharp-generated WebP/PNG/JPEG imagery for local development and evaluation.

## Commands

Run from the repository root (`snapscan/`):

```bash
npm run db:seed:demo
```

Remove all demo businesses, demo menus, demo media assets, and demo owner accounts:

```bash
npm run db:seed:demo:clean
```

## Seeded Demo Businesses

1. **Brew & Bite Cafe** (`slug: brew-and-bite-cafe`, `INR`)
   - 6 categories (`Hot Coffees`, `Cold Beverages`, `Artisan Sandwiches`, `Pizzas & Sides`, `Fresh Bakery`, `Desserts`), 36 items with dietary classifications (`VEG`, `EGG`, `VEGAN`).
   - Variants on `Classic Cold Coffee` (`Regular`, `Large`), `Margherita Pizza` (`8 inch`, `12 inch`), and `French Fries` (`Salted`, `Peri Peri`, `Loaded Cheese`).
   - Demo owner email: `cafe-owner@example.com`.
2. **Urban Glow Salon** (`slug: urban-glow-salon`, `INR`)
   - 3 categories (`Haircuts & Styling`, `Skin & Facials`, `Grooming & Spa`), 12 service offerings using `dietaryType: NOT_APPLICABLE`.
   - Demo owner email: `salon-owner@example.com`.

## Safety Guarantees

- **Production Guard**: Refuses to run when `NODE_ENV=production`.
- **Idempotency**: Re-running `npm run db:seed:demo` updates demo records deterministically without duplicating rows or overwriting existing owner passwords.
- **No Hardcoded Passwords**: Uses `DEMO_CAFE_OWNER_PASSWORD` / `DEMO_SALON_OWNER_PASSWORD` if provided (`>= 12` chars), or generates a random one-time temporary password on first creation (`mustChangePassword: true`).
- **Existing Super Admin**: Reuses an existing `SUPER_ADMIN` account (never resets or creates hardcoded admin credentials).
- **Real Local Media**: Generates crisp SVG-rendered PNG/JPEG/WebP files via Sharp under `UPLOAD_LOCAL_DIR` so every category and item thumbnail loads in-app without broken external URLs.

