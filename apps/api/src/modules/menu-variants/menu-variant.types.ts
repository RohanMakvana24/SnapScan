import type { Prisma } from '@prisma/client';
import type { AvailabilityStatus, MenuItemVariantDto } from '@snapscan/shared';

export interface MenuItemVariantRecord {
  id: string;
  businessId: string;
  menuItemId: string;
  name: string;
  price: Prisma.Decimal;
  compareAtPrice: Prisma.Decimal | null;
  unitLabel: string | null;
  availabilityStatus: AvailabilityStatus;
  sortOrder: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export type VariantDtoMapper = (record: MenuItemVariantRecord) => MenuItemVariantDto;
