import type { AuthSessionSummary, AuthUser } from '@snapscan/shared';

export interface LoginInput {
  email: string;
  password: string;
  userAgent: string;
  ipAddress: string | null;
  requestId: string;
}

export interface AuthTokensBundle {
  accessToken: string;
  refreshToken: string;
  csrfToken: string;
}

export interface LoginResult {
  user: AuthUser;
  tokens: AuthTokensBundle;
}

export interface RefreshResult {
  tokens: AuthTokensBundle;
}

export interface ChangePasswordInput {
  userId: string;
  sessionId: string;
  currentPassword: string;
  newPassword: string;
  requestId: string;
}

export interface SessionListResult {
  sessions: AuthSessionSummary[];
}
