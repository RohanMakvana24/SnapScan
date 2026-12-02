export type UserRole = 'SUPER_ADMIN' | 'BUSINESS_OWNER';

export type UserStatus = 'ACTIVE' | 'INACTIVE' | 'SUSPENDED';

export type BusinessStatus = 'ACTIVE' | 'INACTIVE' | 'SUSPENDED';

/**
 * Architectural placeholder union kept compatible with Phase 01 contracts.
 */
export type PlatformRole = UserRole | 'STAFF';

export type SubscriptionStatus = 'TRIALING' | 'ACTIVE' | 'PAST_DUE' | 'CANCELED';

export interface BusinessMembershipSummary {
  id: string;
  businessId: string;
  businessName: string;
  businessSlug: string;
  businessStatus: BusinessStatus;
  createdAt: string;
}

export interface AuthUser {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  role: UserRole;
  status: UserStatus;
  mustChangePassword: boolean;
  passwordChangedAt: string | null;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
  businesses: BusinessMembershipSummary[];
}

export interface AuthSessionSummary {
  id: string;
  deviceName: string;
  userAgent: string;
  ipAddress: string | null;
  lastActiveAt: string;
  expiresAt: string;
  createdAt: string;
  isCurrent: boolean;
}

export interface LoginResponseData {
  user: AuthUser;
  csrfToken: string;
}

export interface RefreshResponseData {
  refreshed: true;
  csrfToken: string;
}

export interface TenantContext {
  businessId: string;
  userId: string;
  role: PlatformRole;
}
