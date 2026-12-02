import { DAYS_OF_WEEK, type BusinessHourDto } from '@snapscan/shared';
import { prisma } from '../../core/database/prisma';
import { ConflictError, NotFoundError, ValidationError } from '../../core/errors/app-error';
import type { PrismaDbClient } from '../audit/audit.repository';
import { recordAuditEvent } from '../audit/audit.service';
import { AUDIT_ACTIONS } from '../audit/audit.types';
import { BusinessHoursRepository } from './business-hours.repository';
import {
  type BusinessHourInputSlot,
  type NormalizedBusinessHourSlot,
  normalizeAndValidateWeeklyHours,
} from './business-hours.validation';

export function buildDefaultWeeklyHours(): NormalizedBusinessHourSlot[] {
  return DAYS_OF_WEEK.map((day) => ({
    dayOfWeek: day,
    openingTime: day === 'SUNDAY' ? null : '09:00',
    closingTime: day === 'SUNDAY' ? null : '22:00',
    closesNextDay: false,
    isClosed: day === 'SUNDAY',
    sortOrder: 0,
  }));
}

export class BusinessHoursService {
  constructor(private readonly repository = new BusinessHoursRepository()) {}

  public validateHours(slots: BusinessHourInputSlot[]): NormalizedBusinessHourSlot[] {
    const result = normalizeAndValidateWeeklyHours(slots);
    if (result.errors.length > 0) {
      throw new ValidationError('Business hours configuration is invalid', result.errors);
    }
    return result.normalized;
  }

  public async setHoursInTransaction(
    businessId: string,
    slots: BusinessHourInputSlot[],
    tx: PrismaDbClient,
  ): Promise<BusinessHourDto[]> {
    const normalized = this.validateHours(slots);
    return this.repository.replaceForBusiness(businessId, normalized, tx);
  }

  public async updateBusinessHours(params: {
    businessId: string;
    hours: BusinessHourInputSlot[];
    actorId: string;
    requestId: string;
  }): Promise<BusinessHourDto[]> {
    const normalized = this.validateHours(params.hours);

    return prisma.$transaction(async (tx) => {
      const business = await tx.business.findUnique({
        where: { id: params.businessId },
        select: { id: true, archivedAt: true },
      });
      if (!business) {
        throw new NotFoundError('Business was not found');
      }
      if (business.archivedAt !== null) {
        throw new ConflictError('Archived businesses cannot be modified');
      }

      const updated = await this.repository.replaceForBusiness(params.businessId, normalized, tx);

      await recordAuditEvent(
        {
          actorId: params.actorId,
          businessId: params.businessId,
          action: AUDIT_ACTIONS.BUSINESS_HOURS_UPDATED,
          entityType: 'business_hours',
          entityId: params.businessId,
          metadata: {
            slotCount: updated.length,
          },
          requestId: params.requestId,
        },
        tx,
      );

      return updated;
    });
  }
}
