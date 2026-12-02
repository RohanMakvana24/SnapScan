import { Prisma, type PrismaClient } from '@prisma/client';
import type {
  AvailabilityStatus,
  DietaryType,
  MediaPurpose,
  PricingType,
  SocialPlatform,
} from '@snapscan/shared';
import sharp from 'sharp';
import { ForbiddenError } from '../src/core/errors/app-error';
import { generateTemporaryPassword, hashPassword } from '../src/core/security/password';
import { getStorageProvider } from '../src/integrations/storage/storage.service';
import { seedBusinessCategories } from './seed-categories';

export const DEMO_BUSINESS_IDS = {
  CAFE: 'd0000000-0000-4000-8000-000000000001',
  SALON: 'd0000000-0000-4000-8000-000000000002',
} as const;

export const DEMO_OWNER_IDS = {
  CAFE: 'd1000000-0000-4000-8000-000000000001',
  SALON: 'd1000000-0000-4000-8000-000000000002',
} as const;

export const DEMO_OWNER_EMAILS = {
  CAFE: 'cafe-owner@example.com',
  SALON: 'salon-owner@example.com',
} as const;

function deterministicUuid(prefixHex: string, index: number): string {
  const tail = index.toString(16).padStart(12, '0');
  return `${prefixHex}-4000-8000-${tail}`;
}

function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

function buildArtworkSvg(params: {
  title: string;
  subtitle: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  badge: string;
  width: number;
  height: number;
}): string {
  const { title, subtitle, primaryColor, secondaryColor, accentColor, badge, width, height } =
    params;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${escapeXml(primaryColor)}" />
        <stop offset="100%" stop-color="${escapeXml(secondaryColor)}" />
      </linearGradient>
    </defs>
    <rect width="100%" height="100%" fill="url(#bg)" rx="${Math.round(Math.min(width, height) * 0.06)}" />
    <circle cx="${Math.round(width * 0.82)}" cy="${Math.round(height * 0.22)}" r="${Math.round(Math.min(width, height) * 0.16)}" fill="${escapeXml(accentColor)}" opacity="0.22" />
    <circle cx="${Math.round(width * 0.18)}" cy="${Math.round(height * 0.8)}" r="${Math.round(Math.min(width, height) * 0.12)}" fill="${escapeXml(accentColor)}" opacity="0.16" />
    <rect x="${Math.round(width * 0.08)}" y="${Math.round(height * 0.1)}" width="${Math.round(width * 0.28)}" height="32" rx="16" fill="#FFFFFF" opacity="0.18" />
    <text x="${Math.round(width * 0.11)}" y="${Math.round(height * 0.1) + 21}" font-family="sans-serif" font-size="14" font-weight="700" fill="#FFFFFF">${escapeXml(badge.slice(0, 14))}</text>
    <text x="${Math.round(width * 0.08)}" y="${Math.round(height * 0.56)}" font-family="sans-serif" font-size="${width > 900 ? 44 : 32}" font-weight="800" fill="#FFFFFF">${escapeXml(title.slice(0, 26))}</text>
    <text x="${Math.round(width * 0.08)}" y="${Math.round(height * 0.68)}" font-family="sans-serif" font-size="${width > 900 ? 22 : 18}" font-weight="500" fill="#FFFFFF" opacity="0.9">${escapeXml(subtitle.slice(0, 38))}</text>
    <text x="${Math.round(width * 0.08)}" y="${Math.round(height * 0.88)}" font-family="monospace" font-size="13" fill="#FFFFFF" opacity="0.65">SNAPSCAN DEMO ASSET</text>
  </svg>`;
}

async function createAndUpsertDemoImageAsset(params: {
  prisma: PrismaClient;
  assetId: string;
  businessId: string;
  uploadedBy: string;
  purpose: MediaPurpose;
  storageKey: string;
  originalFileName: string;
  title: string;
  subtitle: string;
  badge: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  width: number;
  height: number;
  format: 'png' | 'jpeg' | 'webp';
}): Promise<string> {
  const storage = getStorageProvider();
  const svg = buildArtworkSvg(params);

  let rendered: { data: Buffer; info: { width: number; height: number } };
  let mimeType: string;

  if (params.format === 'png') {
    rendered = await sharp(Buffer.from(svg))
      .png({ compressionLevel: 9 })
      .toBuffer({ resolveWithObject: true });
    mimeType = 'image/png';
  } else if (params.format === 'jpeg') {
    rendered = await sharp(Buffer.from(svg))
      .jpeg({ quality: 85 })
      .toBuffer({ resolveWithObject: true });
    mimeType = 'image/jpeg';
  } else {
    rendered = await sharp(Buffer.from(svg))
      .webp({ quality: 86 })
      .toBuffer({ resolveWithObject: true });
    mimeType = 'image/webp';
  }

  await storage.putObject({
    storageKey: params.storageKey,
    buffer: rendered.data,
    mimeType,
  });

  await params.prisma.mediaAsset.upsert({
    where: { id: params.assetId },
    create: {
      id: params.assetId,
      businessId: params.businessId,
      uploadedBy: params.uploadedBy,
      storageProvider: storage.providerName,
      storageKey: params.storageKey,
      originalFileName: params.originalFileName,
      mimeType,
      fileSize: rendered.data.length,
      width: rendered.info.width,
      height: rendered.info.height,
      purpose: params.purpose,
      status: 'ACTIVE',
    },
    update: {
      businessId: params.businessId,
      storageProvider: storage.providerName,
      storageKey: params.storageKey,
      originalFileName: params.originalFileName,
      mimeType,
      fileSize: rendered.data.length,
      width: rendered.info.width,
      height: rendered.info.height,
      purpose: params.purpose,
      status: 'ACTIVE',
    },
  });

  return params.assetId;
}

interface DemoCategorySeedSpec {
  id: string;
  slug: string;
  name: string;
  description: string;
  items: Array<{
    id: string;
    slug: string;
    name: string;
    description: string;
    price: string;
    compareAtPrice?: string;
    dietaryType: DietaryType;
    pricingType?: PricingType;
    unitLabel?: string;
    availabilityStatus?: AvailabilityStatus;
    isFeatured?: boolean;
    variants?: Array<{
      id: string;
      name: string;
      price: string;
      unitLabel?: string;
    }>;
  }>;
}

const CAFE_CATEGORIES: DemoCategorySeedSpec[] = [
  {
    id: deterministicUuid('d2000000', 1),
    slug: 'hot-coffee',
    name: 'Hot Coffee',
    description: 'Single-estate roasted Chikmagalur espresso & comfort warm pours.',
    items: [
      {
        id: deterministicUuid('d3000000', 1),
        slug: 'espresso',
        name: 'Espresso',
        description: 'Rich double-shot espresso extracted from medium-dark Arabica beans.',
        price: '79.00',
        dietaryType: 'VEGAN',
      },
      {
        id: deterministicUuid('d3000000', 2),
        slug: 'americano',
        name: 'Americano',
        description: 'Smooth espresso topped with hot filtered spring water.',
        price: '89.00',
        dietaryType: 'VEGAN',
      },
      {
        id: deterministicUuid('d3000000', 3),
        slug: 'cappuccino',
        name: 'Cappuccino',
        description: 'Classic steamed milk and velvety microfoam over double espresso.',
        price: '119.00',
        dietaryType: 'VEG',
        isFeatured: true,
      },
      {
        id: deterministicUuid('d3000000', 4),
        slug: 'cafe-latte',
        name: 'Cafe Latte',
        description: 'Silky micro-foamed milk balanced with balanced house espresso.',
        price: '129.00',
        dietaryType: 'VEG',
      },
      {
        id: deterministicUuid('d3000000', 5),
        slug: 'mocha',
        name: 'Mocha',
        description: 'Dark Dutch cocoa melted into espresso and steamed milk.',
        price: '149.00',
        dietaryType: 'VEG',
      },
      {
        id: deterministicUuid('d3000000', 6),
        slug: 'hot-chocolate',
        name: 'Hot Chocolate',
        description: 'Whipped Belgian milk chocolate finished with cocoa dust.',
        price: '139.00',
        dietaryType: 'VEG',
      },
    ],
  },
  {
    id: deterministicUuid('d2000000', 2),
    slug: 'cold-coffee-shakes',
    name: 'Cold Coffee & Shakes',
    description: 'Chilled blended coffees and thick artisan milkshakes.',
    items: [
      {
        id: deterministicUuid('d3000000', 7),
        slug: 'classic-cold-coffee',
        name: 'Classic Cold Coffee',
        description: 'House espresso shaken with chilled milk and Madagascar vanilla ice cream.',
        price: '99.00',
        dietaryType: 'VEG',
        pricingType: 'VARIANT_BASED',
        isFeatured: true,
        variants: [
          {
            id: deterministicUuid('d4000000', 1),
            name: 'Regular',
            price: '99.00',
            unitLabel: '300 ml',
          },
          {
            id: deterministicUuid('d4000000', 2),
            name: 'Large',
            price: '149.00',
            unitLabel: '450 ml',
          },
        ],
      },
      {
        id: deterministicUuid('d3000000', 8),
        slug: 'chocolate-cold-coffee',
        name: 'Chocolate Cold Coffee',
        description: 'Chilled blended espresso swirled with roasted fudge sauce.',
        price: '129.00',
        dietaryType: 'VEG',
      },
      {
        id: deterministicUuid('d3000000', 9),
        slug: 'hazelnut-cold-coffee',
        name: 'Hazelnut Cold Coffee',
        description: 'Creamy iced coffee infused with roasted Piedmont hazelnut notes.',
        price: '149.00',
        dietaryType: 'VEG',
        availabilityStatus: 'OUT_OF_STOCK',
      },
      {
        id: deterministicUuid('d3000000', 10),
        slug: 'oreo-shake',
        name: 'Oreo Shake',
        description: 'Thick cookie-and-cream shake topped with chocolate crunch.',
        price: '159.00',
        dietaryType: 'VEG',
      },
      {
        id: deterministicUuid('d3000000', 11),
        slug: 'kitkat-shake',
        name: 'KitKat Shake',
        description: 'Crisp wafer-chocolate thick shake blended smooth with cream.',
        price: '169.00',
        dietaryType: 'VEG',
      },
      {
        id: deterministicUuid('d3000000', 12),
        slug: 'strawberry-shake',
        name: 'Strawberry Shake',
        description: 'Mahabaleshwar strawberry compote spun into cold vanilla milk.',
        price: '149.00',
        dietaryType: 'VEG',
      },
    ],
  },
  {
    id: deterministicUuid('d2000000', 3),
    slug: 'pizza',
    name: 'Pizza',
    description: 'Hand-stretched fermented dough baked crisp with stone-oven cheese.',
    items: [
      {
        id: deterministicUuid('d3000000', 13),
        slug: 'margherita-pizza',
        name: 'Margherita Pizza',
        description: 'San Marzano style tomato sauce, mozzarella, and fresh sweet basil.',
        price: '149.00',
        dietaryType: 'VEG',
        pricingType: 'VARIANT_BASED',
        isFeatured: true,
        variants: [
          {
            id: deterministicUuid('d4000000', 3),
            name: '7 Inch',
            price: '149.00',
            unitLabel: 'Personal',
          },
          {
            id: deterministicUuid('d4000000', 4),
            name: '10 Inch',
            price: '249.00',
            unitLabel: 'Medium',
          },
          {
            id: deterministicUuid('d4000000', 5),
            name: '12 Inch',
            price: '349.00',
            unitLabel: 'Large',
          },
        ],
      },
      {
        id: deterministicUuid('d3000000', 14),
        slug: 'farmhouse-pizza',
        name: 'Farmhouse Pizza',
        description: 'Charred bell peppers, crunchy onion, sweet corn, and mushrooms.',
        price: '199.00',
        dietaryType: 'VEG',
      },
      {
        id: deterministicUuid('d3000000', 15),
        slug: 'paneer-tikka-pizza',
        name: 'Paneer Tikka Pizza',
        description: 'Smoky tandoori marinated paneer cubes, red onions, and herb mozzarella.',
        price: '229.00',
        dietaryType: 'VEG',
        isFeatured: true,
      },
      {
        id: deterministicUuid('d3000000', 16),
        slug: 'cheese-burst-pizza',
        name: 'Cheese Burst Pizza',
        description: 'Double cheddar liquid-cheese core topped with golden oregano bake.',
        price: '249.00',
        dietaryType: 'VEG',
      },
      {
        id: deterministicUuid('d3000000', 17),
        slug: 'mexican-pizza',
        name: 'Mexican Pizza',
        description: 'Jalapenos, kidney beans, spiced salsa sauce, and roasted corn.',
        price: '219.00',
        dietaryType: 'VEG',
      },
      {
        id: deterministicUuid('d3000000', 18),
        slug: 'veg-supreme-pizza',
        name: 'Veg Supreme Pizza',
        description: 'Loaded olive, mushroom, paneer, and pepper feast on crisp crust.',
        price: '239.00',
        dietaryType: 'VEG',
      },
    ],
  },
  {
    id: deterministicUuid('d2000000', 4),
    slug: 'burgers-sandwiches',
    name: 'Burgers & Sandwiches',
    description: 'Toasted brioche burgers and Bombay-style cafe club sandwiches.',
    items: [
      {
        id: deterministicUuid('d3000000', 19),
        slug: 'classic-veg-burger',
        name: 'Classic Veg Burger',
        description: 'Crisp herb vegetable patty, iceberg lettuce, and house burger dressing.',
        price: '79.00',
        dietaryType: 'VEG',
      },
      {
        id: deterministicUuid('d3000000', 20),
        slug: 'cheese-burger',
        name: 'Cheese Burger',
        description: 'Melted aged cheddar slice layered over crispy vegetable patty.',
        price: '99.00',
        dietaryType: 'VEG',
      },
      {
        id: deterministicUuid('d3000000', 21),
        slug: 'paneer-burger',
        name: 'Paneer Burger',
        description: 'Spiced peri-peri grilled cottage cheese fillet with mint mayo.',
        price: '129.00',
        dietaryType: 'VEG',
      },
      {
        id: deterministicUuid('d3000000', 22),
        slug: 'grilled-cheese-sandwich',
        name: 'Grilled Cheese Sandwich',
        description: 'Golden butter-toasted sourdough loaded with cheddar & mozzarella.',
        price: '109.00',
        dietaryType: 'VEG',
      },
      {
        id: deterministicUuid('d3000000', 23),
        slug: 'bombay-sandwich',
        name: 'Bombay Sandwich',
        description: 'Street-style green chutney, spiced potato, cucumber, and tomato layers.',
        price: '89.00',
        dietaryType: 'VEG',
      },
      {
        id: deterministicUuid('d3000000', 24),
        slug: 'club-sandwich',
        name: 'Club Sandwich',
        description: 'Triple-decker toasted cafe sandwich served with crisp slaw.',
        price: '149.00',
        dietaryType: 'VEG',
        isFeatured: true,
      },
    ],
  },
  {
    id: deterministicUuid('d2000000', 5),
    slug: 'quick-bites',
    name: 'Quick Bites',
    description: 'Crispy shareables, fries, loaded breads, and hot masala comfort bowls.',
    items: [
      {
        id: deterministicUuid('d3000000', 25),
        slug: 'french-fries',
        name: 'French Fries',
        description: 'Golden double-fried Idaho potatoes dusted with flaky sea salt.',
        price: '79.00',
        dietaryType: 'VEGAN',
        pricingType: 'VARIANT_BASED',
        variants: [
          {
            id: deterministicUuid('d4000000', 6),
            name: 'Regular',
            price: '79.00',
            unitLabel: '120 gm',
          },
          {
            id: deterministicUuid('d4000000', 7),
            name: 'Large',
            price: '119.00',
            unitLabel: '220 gm',
          },
        ],
      },
      {
        id: deterministicUuid('d3000000', 26),
        slug: 'peri-peri-fries',
        name: 'Peri Peri Fries',
        description: 'Hand-tossed crisp fries coated in smoky African chili spice.',
        price: '99.00',
        dietaryType: 'VEGAN',
      },
      {
        id: deterministicUuid('d3000000', 27),
        slug: 'cheese-garlic-bread',
        name: 'Cheese Garlic Bread',
        description: 'Oven-baked baguette slices brushed with herb garlic butter & cheese.',
        price: '129.00',
        dietaryType: 'VEG',
        isFeatured: true,
      },
      {
        id: deterministicUuid('d3000000', 28),
        slug: 'veg-nuggets',
        name: 'Veg Nuggets',
        description: 'Bite-sized golden breaded vegetable croquettes with garlic dip.',
        price: '119.00',
        dietaryType: 'VEG',
      },
      {
        id: deterministicUuid('d3000000', 29),
        slug: 'cheese-nachos',
        name: 'Cheese Nachos',
        description: 'Crisp corn tortilla chips topped with queso, salsa, and jalapenos.',
        price: '149.00',
        dietaryType: 'VEG',
      },
      {
        id: deterministicUuid('d3000000', 30),
        slug: 'masala-maggi',
        name: 'Masala Maggi',
        description: 'Cafe-special wok-simmered noodles tossed with diced veggies & butter.',
        price: '89.00',
        dietaryType: 'VEG',
      },
    ],
  },
  {
    id: deterministicUuid('d2000000', 6),
    slug: 'desserts',
    name: 'Desserts',
    description: 'Warm baked brownies, Belgian waffles, and chilled cream desserts.',
    items: [
      {
        id: deterministicUuid('d3000000', 31),
        slug: 'chocolate-brownie',
        name: 'Chocolate Brownie',
        description: 'Dense dark-chocolate walnut fudge square warmed to order.',
        price: '119.00',
        dietaryType: 'VEG',
      },
      {
        id: deterministicUuid('d3000000', 32),
        slug: 'brownie-with-ice-cream',
        name: 'Brownie with Ice Cream',
        description: 'Warm fudge brownie crowned with cold vanilla scoop & chocolate drizzle.',
        price: '159.00',
        dietaryType: 'VEG',
        isFeatured: true,
      },
      {
        id: deterministicUuid('d3000000', 33),
        slug: 'chocolate-waffle',
        name: 'Chocolate Waffle',
        description: 'Crisp caramelized Brussels waffle finished with milk-chocolate ganache.',
        price: '179.00',
        dietaryType: 'VEG',
        availabilityStatus: 'TEMPORARILY_UNAVAILABLE',
      },
      {
        id: deterministicUuid('d3000000', 34),
        slug: 'vanilla-ice-cream',
        name: 'Vanilla Ice Cream',
        description: 'Two creamy scoops of Madagascar vanilla bean ice cream.',
        price: '69.00',
        dietaryType: 'VEG',
      },
      {
        id: deterministicUuid('d3000000', 35),
        slug: 'chocolate-sundae',
        name: 'Chocolate Sundae',
        description: 'Layered chocolate fudge, roasted nuts, brownie crumble & ice cream.',
        price: '129.00',
        dietaryType: 'VEG',
      },
      {
        id: deterministicUuid('d3000000', 36),
        slug: 'cheesecake',
        name: 'Cheesecake',
        description: 'Classic baked blueberry cream cheesecake slice on biscuit base.',
        price: '199.00',
        dietaryType: 'VEG',
        availabilityStatus: 'OUT_OF_STOCK',
      },
    ],
  },
];

const SALON_CATEGORIES: DemoCategorySeedSpec[] = [
  {
    id: deterministicUuid('d2000000', 7),
    slug: 'hair-services',
    name: 'Hair Services',
    description: 'Precision haircuts, nourishing hair spa rituals, and blowout styling.',
    items: [
      {
        id: deterministicUuid('d3000000', 37),
        slug: 'haircut',
        name: 'Haircut',
        description: 'Consultation-led precision haircut tailored to face structure & texture.',
        price: '299.00',
        dietaryType: 'NOT_APPLICABLE',
        unitLabel: '30 mins',
        isFeatured: true,
      },
      {
        id: deterministicUuid('d3000000', 38),
        slug: 'hair-wash',
        name: 'Hair Wash',
        description: 'Relaxing scalp cleanse, conditioning mask, and towel dry.',
        price: '199.00',
        dietaryType: 'NOT_APPLICABLE',
        unitLabel: '20 mins',
      },
      {
        id: deterministicUuid('d3000000', 39),
        slug: 'hair-styling',
        name: 'Hair Styling',
        description: 'Signature blow-dry, soft curls, or sleek iron finish.',
        price: '399.00',
        dietaryType: 'NOT_APPLICABLE',
        unitLabel: '40 mins',
      },
      {
        id: deterministicUuid('d3000000', 40),
        slug: 'hair-spa',
        name: 'Hair Spa',
        description: 'Deep hydration botanical serum steam therapy & scalp massage.',
        price: '799.00',
        dietaryType: 'NOT_APPLICABLE',
        unitLabel: '60 mins',
        isFeatured: true,
      },
    ],
  },
  {
    id: deterministicUuid('d2000000', 8),
    slug: 'beauty-services',
    name: 'Beauty Services',
    description: 'Glowing skin treatments, nail care, and precision brow grooming.',
    items: [
      {
        id: deterministicUuid('d3000000', 41),
        slug: 'facial',
        name: 'Facial',
        description: 'Brightening vitamin-C deep pore facial with lymphatic massage.',
        price: '999.00',
        dietaryType: 'NOT_APPLICABLE',
        unitLabel: '60 mins',
        isFeatured: true,
      },
      {
        id: deterministicUuid('d3000000', 42),
        slug: 'manicure',
        name: 'Manicure',
        description: 'Cuticle grooming, exfoliating hand soak, and glossy polish.',
        price: '499.00',
        dietaryType: 'NOT_APPLICABLE',
        unitLabel: '40 mins',
      },
      {
        id: deterministicUuid('d3000000', 43),
        slug: 'pedicure',
        name: 'Pedicure',
        description: 'Warm spa foot soak, heel buffing, massage, and nail finish.',
        price: '599.00',
        dietaryType: 'NOT_APPLICABLE',
        unitLabel: '45 mins',
      },
      {
        id: deterministicUuid('d3000000', 44),
        slug: 'threading',
        name: 'Threading',
        description: 'Gentle precision eyebrow shaping and facial threading.',
        price: '99.00',
        dietaryType: 'NOT_APPLICABLE',
        unitLabel: '15 mins',
      },
    ],
  },
  {
    id: deterministicUuid('d2000000', 9),
    slug: 'hair-colour',
    name: 'Hair Colour',
    description: 'Ammonia-free glosses, balayage artistry, and seamless root coverage.',
    items: [
      {
        id: deterministicUuid('d3000000', 45),
        slug: 'global-hair-colour',
        name: 'Global Hair Colour',
        description: 'Rich full-head ammonia-free cream colour with shine lock.',
        price: '1499.00',
        dietaryType: 'NOT_APPLICABLE',
        unitLabel: '90 mins',
      },
      {
        id: deterministicUuid('d3000000', 46),
        slug: 'hair-highlights',
        name: 'Hair Highlights',
        description: 'Dimensional foil highlights customized for natural movement.',
        price: '1999.00',
        dietaryType: 'NOT_APPLICABLE',
        unitLabel: '120 mins',
      },
      {
        id: deterministicUuid('d3000000', 47),
        slug: 'balayage',
        name: 'Balayage',
        description: 'Hand-painted sunlit gradient seamlessly blended by master colourists.',
        price: '2999.00',
        dietaryType: 'NOT_APPLICABLE',
        unitLabel: '150 mins',
        isFeatured: true,
      },
      {
        id: deterministicUuid('d3000000', 48),
        slug: 'root-touch-up',
        name: 'Root Touch-Up',
        description: 'Targeted grey and regrowth blend matching your existing shade.',
        price: '799.00',
        dietaryType: 'NOT_APPLICABLE',
        unitLabel: '45 mins',
        availabilityStatus: 'OUT_OF_STOCK',
      },
    ],
  },
];

export interface DemoSeedSummary {
  businessesSeeded: number;
  categoriesSeeded: number;
  itemsSeeded: number;
  variantsSeeded: number;
  socialLinksSeeded: number;
  generatedCredentials: Array<{
    businessSlug: string;
    email: string;
    temporaryPassword: string | null;
    note: string;
  }>;
}

async function seedDemoBusinessFull(params: {
  prisma: PrismaClient;
  businessId: string;
  name: string;
  slug: string;
  categoryId: string;
  tagline: string;
  description: string;
  email: string;
  phone: string;
  addressLine1: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  defaultMenuView: 'GRID' | 'LIST';
  ownerId: string;
  ownerName: string;
  ownerEmail: string;
  ownerEnvPassword?: string;
  superAdminId: string;
  categories: DemoCategorySeedSpec[];
  socialLinks: Array<{
    id: string;
    platform: SocialPlatform;
    label: string;
    url: string;
    isActive: boolean;
  }>;
  logoAssetId: string;
  coverAssetId: string;
  catAssetPrefix: string;
  itemAssetPrefix: string;
}): Promise<{
  categories: number;
  items: number;
  variants: number;
  socialLinks: number;
  credential: {
    businessSlug: string;
    email: string;
    temporaryPassword: string | null;
    note: string;
  };
}> {
  const now = new Date();
  await params.prisma.business.upsert({
    where: { id: params.businessId },
    create: {
      id: params.businessId,
      name: params.name,
      slug: params.slug,
      categoryId: params.categoryId,
      tagline: params.tagline,
      description: params.description,
      email: params.email,
      phone: params.phone,
      currency: 'INR',
      timezone: 'Asia/Kolkata',
      defaultLanguage: 'en',
      status: 'ACTIVE',
      publicationStatus: 'PUBLISHED',
      publishedAt: now,
      createdBy: params.superAdminId,
      archivedAt: null,
    },
    update: {
      name: params.name,
      slug: params.slug,
      categoryId: params.categoryId,
      tagline: params.tagline,
      description: params.description,
      email: params.email,
      phone: params.phone,
      currency: 'INR',
      timezone: 'Asia/Kolkata',
      status: 'ACTIVE',
      publicationStatus: 'PUBLISHED',
      archivedAt: null,
    },
  });

  const logoId = await createAndUpsertDemoImageAsset({
    prisma: params.prisma,
    assetId: params.logoAssetId,
    businessId: params.businessId,
    uploadedBy: params.superAdminId,
    purpose: 'BUSINESS_LOGO',
    storageKey: `businesses/${params.businessId}/logo/demo-logo.png`,
    originalFileName: `${params.slug}-logo.png`,
    title: params.name,
    subtitle: 'Brand Logo',
    badge: 'LOGO',
    primaryColor: params.primaryColor,
    secondaryColor: '#1F1B18',
    accentColor: params.accentColor,
    width: 512,
    height: 512,
    format: 'png',
  });

  const coverId = await createAndUpsertDemoImageAsset({
    prisma: params.prisma,
    assetId: params.coverAssetId,
    businessId: params.businessId,
    uploadedBy: params.superAdminId,
    purpose: 'BUSINESS_COVER',
    storageKey: `businesses/${params.businessId}/cover/demo-cover.jpg`,
    originalFileName: `${params.slug}-cover.jpg`,
    title: params.name,
    subtitle: params.tagline,
    badge: 'FEATURED',
    primaryColor: params.primaryColor,
    secondaryColor: '#1C1917',
    accentColor: params.accentColor,
    width: 1200,
    height: 675,
    format: 'jpeg',
  });

  await params.prisma.businessAddress.upsert({
    where: { businessId: params.businessId },
    create: {
      businessId: params.businessId,
      addressLine1: params.addressLine1,
      city: 'Rajkot',
      state: 'Gujarat',
      country: 'India',
      postalCode: '360005',
    },
    update: {
      addressLine1: params.addressLine1,
      city: 'Rajkot',
      state: 'Gujarat',
      country: 'India',
      postalCode: '360005',
    },
  });

  await params.prisma.businessBranding.upsert({
    where: { businessId: params.businessId },
    create: {
      businessId: params.businessId,
      logoAssetId: logoId,
      coverAssetId: coverId,
      primaryColor: params.primaryColor,
      secondaryColor: params.secondaryColor,
      accentColor: params.accentColor,
      appearanceMode: 'LIGHT',
    },
    update: {
      logoAssetId: logoId,
      coverAssetId: coverId,
      primaryColor: params.primaryColor,
      secondaryColor: params.secondaryColor,
      accentColor: params.accentColor,
      appearanceMode: 'LIGHT',
    },
  });

  const existingHourCount = await params.prisma.businessHour.count({
    where: { businessId: params.businessId },
  });
  if (existingHourCount === 0) {
    await params.prisma.businessHour.createMany({
      data: (
        ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'] as const
      ).map((day) => ({
        businessId: params.businessId,
        dayOfWeek: day,
        openingTime: '09:30',
        closingTime: day === 'FRIDAY' || day === 'SATURDAY' ? '23:30' : '22:30',
        closesNextDay: false,
        isClosed: false,
        sortOrder: 0,
      })),
    });
  }

  let credentialNote: { temporaryPassword: string | null; note: string };
  const existingOwner = await params.prisma.user.findUnique({
    where: { email: params.ownerEmail },
    select: { id: true },
  });

  let actualOwnerId = existingOwner?.id;
  if (!existingOwner) {
    const providedEnvPw = params.ownerEnvPassword?.trim();
    const rawPw =
      providedEnvPw && providedEnvPw.length >= 12 ? providedEnvPw : generateTemporaryPassword(16);
    const pwHash = await hashPassword(rawPw);

    const createdOwner = await params.prisma.user.create({
      data: {
        id: params.ownerId,
        fullName: params.ownerName,
        email: params.ownerEmail,
        passwordHash: pwHash,
        role: 'BUSINESS_OWNER',
        status: 'ACTIVE',
        mustChangePassword: !providedEnvPw,
      },
      select: { id: true },
    });
    actualOwnerId = createdOwner.id;
    credentialNote = {
      temporaryPassword: rawPw,
      note: providedEnvPw
        ? 'Created using password from environment variable'
        : 'Generated fresh one-time temporary password',
    };
  } else {
    credentialNote = {
      temporaryPassword: null,
      note: 'Existing demo owner account preserved unchanged',
    };
  }

  await params.prisma.businessMember.upsert({
    where: {
      businessId_userId: {
        businessId: params.businessId,
        userId: actualOwnerId!,
      },
    },
    create: {
      businessId: params.businessId,
      userId: actualOwnerId!,
    },
    update: {},
  });

  await params.prisma.menuSettings.upsert({
    where: { businessId: params.businessId },
    create: {
      businessId: params.businessId,
      showProductImages: true,
      showDescriptions: true,
      showDietaryIndicators: true,
      showUnavailableItems: true,
      showFeaturedItems: true,
      showSocialLinks: true,
      defaultMenuView: params.defaultMenuView,
    },
    update: {
      defaultMenuView: params.defaultMenuView,
    },
  });

  let categoriesCount = 0;
  let itemsCount = 0;
  let variantsCount = 0;

  for (let cIdx = 0; cIdx < params.categories.length; cIdx += 1) {
    const catSpec = params.categories[cIdx]!;
    const catAssetId = await createAndUpsertDemoImageAsset({
      prisma: params.prisma,
      assetId: deterministicUuid(params.catAssetPrefix, cIdx + 1),
      businessId: params.businessId,
      uploadedBy: params.superAdminId,
      purpose: 'MENU_CATEGORY_IMAGE',
      storageKey: `businesses/${params.businessId}/menu-categories/${catSpec.slug}.webp`,
      originalFileName: `${catSpec.slug}.webp`,
      title: catSpec.name,
      subtitle: params.name,
      badge: 'CATEGORY',
      primaryColor: params.primaryColor,
      secondaryColor: '#262220',
      accentColor: params.accentColor,
      width: 800,
      height: 600,
      format: 'webp',
    });

    await params.prisma.menuCategory.upsert({
      where: { id: catSpec.id },
      create: {
        id: catSpec.id,
        businessId: params.businessId,
        name: catSpec.name,
        slug: catSpec.slug,
        description: catSpec.description,
        imageAssetId: catAssetId,
        sortOrder: cIdx,
        isActive: true,
        archivedAt: null,
      },
      update: {
        name: catSpec.name,
        slug: catSpec.slug,
        description: catSpec.description,
        imageAssetId: catAssetId,
        sortOrder: cIdx,
        isActive: true,
        archivedAt: null,
      },
    });
    categoriesCount += 1;

    for (let iIdx = 0; iIdx < catSpec.items.length; iIdx += 1) {
      const itemSpec = catSpec.items[iIdx]!;
      const itemAssetId = await createAndUpsertDemoImageAsset({
        prisma: params.prisma,
        assetId: deterministicUuid(
          params.itemAssetPrefix,
          Number.parseInt(itemSpec.id.slice(-4), 16),
        ),
        businessId: params.businessId,
        uploadedBy: params.superAdminId,
        purpose: 'MENU_ITEM_IMAGE',
        storageKey: `businesses/${params.businessId}/menu-items/${itemSpec.slug}.webp`,
        originalFileName: `${itemSpec.slug}.webp`,
        title: itemSpec.name,
        subtitle: `INR ${itemSpec.price}`,
        badge: catSpec.name.toUpperCase(),
        primaryColor: params.primaryColor,
        secondaryColor: '#1E1B18',
        accentColor: params.accentColor,
        width: 720,
        height: 720,
        format: 'webp',
      });

      const baseDecimal = new Prisma.Decimal(itemSpec.price);
      await params.prisma.menuItem.upsert({
        where: { id: itemSpec.id },
        create: {
          id: itemSpec.id,
          businessId: params.businessId,
          categoryId: catSpec.id,
          name: itemSpec.name,
          slug: itemSpec.slug,
          description: itemSpec.description,
          basePrice: baseDecimal,
          compareAtPrice: itemSpec.compareAtPrice
            ? new Prisma.Decimal(itemSpec.compareAtPrice)
            : null,
          imageAssetId: itemAssetId,
          dietaryType: itemSpec.dietaryType,
          pricingType: itemSpec.pricingType ?? 'FIXED',
          unitLabel: itemSpec.unitLabel ?? null,
          availabilityStatus: itemSpec.availabilityStatus ?? 'AVAILABLE',
          isFeatured: itemSpec.isFeatured ?? false,
          isActive: true,
          sortOrder: iIdx,
          archivedAt: null,
        },
        update: {
          categoryId: catSpec.id,
          name: itemSpec.name,
          slug: itemSpec.slug,
          description: itemSpec.description,
          basePrice: baseDecimal,
          imageAssetId: itemAssetId,
          dietaryType: itemSpec.dietaryType,
          pricingType: itemSpec.pricingType ?? 'FIXED',
          unitLabel: itemSpec.unitLabel ?? null,
          availabilityStatus: itemSpec.availabilityStatus ?? 'AVAILABLE',
          isFeatured: itemSpec.isFeatured ?? false,
          isActive: true,
          sortOrder: iIdx,
          archivedAt: null,
        },
      });
      itemsCount += 1;

      if (itemSpec.variants) {
        for (let vIdx = 0; vIdx < itemSpec.variants.length; vIdx += 1) {
          const variant = itemSpec.variants[vIdx]!;
          await params.prisma.menuItemVariant.upsert({
            where: { id: variant.id },
            create: {
              id: variant.id,
              businessId: params.businessId,
              menuItemId: itemSpec.id,
              name: variant.name,
              price: new Prisma.Decimal(variant.price),
              unitLabel: variant.unitLabel ?? null,
              availabilityStatus: 'AVAILABLE',
              sortOrder: vIdx,
              isActive: true,
            },
            update: {
              name: variant.name,
              price: new Prisma.Decimal(variant.price),
              unitLabel: variant.unitLabel ?? null,
              availabilityStatus: 'AVAILABLE',
              sortOrder: vIdx,
              isActive: true,
            },
          });
          variantsCount += 1;
        }
      }
    }
  }

  for (let sIdx = 0; sIdx < params.socialLinks.length; sIdx += 1) {
    const link = params.socialLinks[sIdx]!;
    await params.prisma.socialLink.upsert({
      where: { id: link.id },
      create: {
        id: link.id,
        businessId: params.businessId,
        platform: link.platform,
        label: link.label,
        url: link.url,
        sortOrder: sIdx,
        isActive: link.isActive,
      },
      update: {
        platform: link.platform,
        label: link.label,
        url: link.url,
        sortOrder: sIdx,
        isActive: link.isActive,
      },
    });
  }

  return {
    categories: categoriesCount,
    items: itemsCount,
    variants: variantsCount,
    socialLinks: params.socialLinks.length,
    credential: {
      businessSlug: params.slug,
      email: params.ownerEmail,
      ...credentialNote,
    },
  };
}

export async function runDemoSeed(prisma: PrismaClient): Promise<DemoSeedSummary> {
  if (process.env.NODE_ENV === 'production') {
    throw new ForbiddenError('Demo seeding is strictly disabled in production environments.');
  }

  await seedBusinessCategories(prisma);

  const superAdmin = await prisma.user.findFirst({
    where: { role: 'SUPER_ADMIN' },
    select: { id: true, email: true },
  });

  if (!superAdmin) {
    throw new Error(
      'No SUPER_ADMIN account found. Run `npm run admin:create` first before seeding demo data.',
    );
  }

  const cafeCategory = await prisma.businessCategory.findFirstOrThrow({ where: { slug: 'cafe' } });
  const salonCategory = await prisma.businessCategory.findFirstOrThrow({
    where: { slug: 'salon' },
  });

  const cafeResult = await seedDemoBusinessFull({
    prisma,
    businessId: DEMO_BUSINESS_IDS.CAFE,
    name: 'Brew & Bite Cafe',
    slug: 'brew-and-bite-cafe',
    categoryId: cafeCategory.id,
    tagline: 'Good Food. Great Coffee. Better Moments.',
    description:
      'Handcrafted Chikmagalur espresso, cold brews, wood-style pizzas, cafe burgers, and warm desserts in the heart of Rajkot.',
    email: 'hello@brewandbite.example',
    phone: '+91 281 000 0101',
    addressLine1: 'Shop 12, Astral Galleria, Kalawad Road',
    primaryColor: '#6F4E37',
    secondaryColor: '#F5EBDD',
    accentColor: '#C68B59',
    defaultMenuView: 'GRID',
    ownerId: DEMO_OWNER_IDS.CAFE,
    ownerName: 'Aarav Patel (Cafe Demo Owner)',
    ownerEmail: DEMO_OWNER_EMAILS.CAFE,
    ownerEnvPassword: process.env.DEMO_CAFE_OWNER_PASSWORD,
    superAdminId: superAdmin.id,
    categories: CAFE_CATEGORIES,
    socialLinks: [
      {
        id: deterministicUuid('d5000000', 1),
        platform: 'INSTAGRAM',
        label: 'Instagram (Fictional Demo — Disabled)',
        url: 'https://instagram.com/snapscan-demo-brewbite',
        isActive: false,
      },
      {
        id: deterministicUuid('d5000000', 2),
        platform: 'FACEBOOK',
        label: 'Facebook (Fictional Demo — Disabled)',
        url: 'https://facebook.com/snapscan-demo-brewbite',
        isActive: false,
      },
      {
        id: deterministicUuid('d5000000', 3),
        platform: 'YOUTUBE',
        label: 'YouTube (Fictional Demo — Disabled)',
        url: 'https://youtube.com/@snapscan-demo-brewbite',
        isActive: false,
      },
      {
        id: deterministicUuid('d5000000', 4),
        platform: 'WEBSITE',
        label: 'Local Demo Storefront Page',
        url: 'http://localhost:3000/b/brew-and-bite-cafe',
        isActive: true,
      },
    ],
    logoAssetId: deterministicUuid('d6000000', 1),
    coverAssetId: deterministicUuid('d6000000', 2),
    catAssetPrefix: 'd7000000',
    itemAssetPrefix: 'd8000000',
  });

  const salonResult = await seedDemoBusinessFull({
    prisma,
    businessId: DEMO_BUSINESS_IDS.SALON,
    name: 'Urban Glow Salon',
    slug: 'urban-glow-salon',
    categoryId: salonCategory.id,
    tagline: 'Your Style. Your Confidence.',
    description:
      'Contemporary hair design studio, botanical hair spa rituals, skincare facials, and bespoke balayage colour care.',
    email: 'desk@urbanglow.example',
    phone: '+91 281 000 0202',
    addressLine1: 'Suite 204, Crystal Arcade, 150 Feet Ring Road',
    primaryColor: '#5B21B6',
    secondaryColor: '#FAF5FF',
    accentColor: '#D97706',
    defaultMenuView: 'LIST',
    ownerId: DEMO_OWNER_IDS.SALON,
    ownerName: 'Riya Jadeja (Salon Demo Owner)',
    ownerEmail: DEMO_OWNER_EMAILS.SALON,
    ownerEnvPassword: process.env.DEMO_SALON_OWNER_PASSWORD,
    superAdminId: superAdmin.id,
    categories: SALON_CATEGORIES,
    socialLinks: [
      {
        id: deterministicUuid('d5000000', 5),
        platform: 'INSTAGRAM',
        label: 'Instagram (Fictional Demo — Disabled)',
        url: 'https://instagram.com/snapscan-demo-urbanglow',
        isActive: false,
      },
      {
        id: deterministicUuid('d5000000', 6),
        platform: 'WEBSITE',
        label: 'Local Demo Storefront Page',
        url: 'http://localhost:3000/b/urban-glow-salon',
        isActive: true,
      },
    ],
    logoAssetId: deterministicUuid('d6000000', 3),
    coverAssetId: deterministicUuid('d6000000', 4),
    catAssetPrefix: 'd7100000',
    itemAssetPrefix: 'd8100000',
  });

  return {
    businessesSeeded: 2,
    categoriesSeeded: cafeResult.categories + salonResult.categories,
    itemsSeeded: cafeResult.items + salonResult.items,
    variantsSeeded: cafeResult.variants + salonResult.variants,
    socialLinksSeeded: cafeResult.socialLinks + salonResult.socialLinks,
    generatedCredentials: [cafeResult.credential, salonResult.credential],
  };
}

export async function cleanDemoSeed(prisma: PrismaClient, confirmed: boolean): Promise<void> {
  if (process.env.NODE_ENV === 'production') {
    throw new ForbiddenError('Demo cleanup is disabled in production.');
  }
  if (!confirmed) {
    throw new ForbiddenError('Pass --confirm to remove explicitly tagged demo records.');
  }

  const demoBizIds = [DEMO_BUSINESS_IDS.CAFE, DEMO_BUSINESS_IDS.SALON];
  const demoOwnerIds = [DEMO_OWNER_IDS.CAFE, DEMO_OWNER_IDS.SALON];

  const assets = await prisma.mediaAsset.findMany({
    where: { businessId: { in: demoBizIds } },
    select: { storageKey: true },
  });

  await prisma.$transaction([
    prisma.menuItemVariant.deleteMany({ where: { businessId: { in: demoBizIds } } }),
    prisma.menuItem.deleteMany({ where: { businessId: { in: demoBizIds } } }),
    prisma.menuCategory.deleteMany({ where: { businessId: { in: demoBizIds } } }),
    prisma.socialLink.deleteMany({ where: { businessId: { in: demoBizIds } } }),
    prisma.menuSettings.deleteMany({ where: { businessId: { in: demoBizIds } } }),
    prisma.businessMember.deleteMany({ where: { businessId: { in: demoBizIds } } }),
    prisma.businessHour.deleteMany({ where: { businessId: { in: demoBizIds } } }),
    prisma.businessBranding.deleteMany({ where: { businessId: { in: demoBizIds } } }),
    prisma.businessAddress.deleteMany({ where: { businessId: { in: demoBizIds } } }),
    prisma.mediaAsset.deleteMany({ where: { businessId: { in: demoBizIds } } }),
    prisma.business.deleteMany({ where: { id: { in: demoBizIds } } }),
    prisma.user.deleteMany({
      where: {
        OR: [
          { id: { in: demoOwnerIds } },
          { email: { in: [DEMO_OWNER_EMAILS.CAFE, DEMO_OWNER_EMAILS.SALON] } },
        ],
        role: 'BUSINESS_OWNER',
      },
    }),
  ]);

  const storage = getStorageProvider();
  for (const asset of assets) {
    await storage.deleteObject(asset.storageKey).catch(() => {});
  }
}
