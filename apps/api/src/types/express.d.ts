import 'express';
import type { BusinessMembershipSummary, UserRole, UserStatus } from '@snapscan/shared';
import type { AuthorizedBusinessContext } from '../core/tenant/tenant-access';

export interface AuthenticatedRequestContext {
  userId: string;
  sessionId: string;
  role: UserRole;
  status: UserStatus;
  mustChangePassword: boolean;
  businesses: BusinessMembershipSummary[];
}

declare module 'express-serve-static-core' {
  interface Request {
    requestId: string;
    auth?: AuthenticatedRequestContext;
    business?: AuthorizedBusinessContext;
  }
}
