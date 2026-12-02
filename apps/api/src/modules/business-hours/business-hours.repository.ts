import { prisma } from '../../core/database/prisma';
import type { PrismaDbClient } from '../audit/audit.repository';
import type { NormalizedBusinessHourSlot } from './business-hours.validation';

export const BUSINESS_HOUR_SELECT = {
  id: true,
  dayOfWeek: true,
  openingTime: true,
  closingTime: true,
  closesNextDay: true,
  isClosed: true,
  sortOrder: true,
} as const;

export class BusinessHoursRepository {
  public async replaceForBusiness(
    businessId: string,
    slots: NormalizedBusinessHourSlot[],
    db: PrismaDbClient = prisma,
  ) {
    await db.businessHour.deleteMany({
      where: { businessId },
    });

    if (slots.length > 0) {
      await db.businessHour.createMany({
        data: slots.map((slot) => ({
          businessId,
          dayOfWeek: slot.dayOfWeek,
          openingTime: slot.openingTime,
          closingTime: slot.closingTime,
          closesNextDay: slot.closesNextDay,
          isClosed: slot.isClosed,
          sortOrder: slot.sortOrder,
        })),
      });
    }

    return this.findByBusinessId(businessId, db);
  }

  public async findByBusinessId(businessId: string, db: PrismaDbClient = prisma) {
    return db.businessHour.findMany({
      where: { businessId },
      orderBy: [{ dayOfWeek: 'asc' }, { sortOrder: 'asc' }],
      select: BUSINESS_HOUR_SELECT,
    });
  }
}
