import { logger } from '../../config/logger';
import { AuditRepository, type PrismaDbClient } from './audit.repository';
import type { RecordAuditEventInput } from './audit.types';

const auditRepository = new AuditRepository();

export async function recordAuditEvent(
  input: RecordAuditEventInput,
  db?: PrismaDbClient,
): Promise<void> {
  try {
    await auditRepository.create(input, db);
  } catch (error) {
    // Audit write failures should be logged loudly without crashing auth cleanup flows
    // unless called inside an explicit security transaction that expects atomicity.
    logger.error(
      { err: error, action: input.action, requestId: input.requestId },
      'Audit log write failed',
    );
    if (db) {
      throw error;
    }
  }
}
