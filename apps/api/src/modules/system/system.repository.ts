import { pingDatabase, type DatabasePingResult } from '../../core/database/prisma';

export type DatabasePingFn = () => Promise<DatabasePingResult>;

export class SystemRepository {
  constructor(private readonly pingFn: DatabasePingFn = pingDatabase) {}

  public async checkDatabaseConnectivity(): Promise<DatabasePingResult> {
    return this.pingFn();
  }
}
