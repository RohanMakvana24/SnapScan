import { apiClient, getCookieValue } from '@/lib/api-client';
import type { ApiSuccessResponse } from '@/types/api';
import type { AuthSessionSummary, AuthUser, LoginResponseData } from '../types/auth.types';

async function ensureCsrfHeader(): Promise<Record<string, string> | undefined> {
  let token = getCookieValue('snapscan_csrf_token');
  if (!token) {
    const res = await apiClient.get<ApiSuccessResponse<{ csrfToken: string }>>('/auth/csrf');
    token = res.data.data.csrfToken;
  }
  return token ? { 'X-CSRF-Token': token } : undefined;
}

export const authService = {
  async login(payload: { email: string; password: string }): Promise<LoginResponseData> {
    const response = await apiClient.post<ApiSuccessResponse<LoginResponseData>>(
      '/auth/login',
      payload,
    );
    return response.data.data;
  },

  async getMe(): Promise<AuthUser> {
    const response = await apiClient.get<ApiSuccessResponse<{ user: AuthUser }>>('/auth/me');
    return response.data.data.user;
  },

  async logout(): Promise<void> {
    const headers = await ensureCsrfHeader();
    await apiClient.post('/auth/logout', {}, { headers });
  },

  async logoutAll(): Promise<void> {
    const headers = await ensureCsrfHeader();
    await apiClient.post('/auth/logout-all', {}, { headers });
  },

  async changePassword(payload: { currentPassword: string; newPassword: string }): Promise<void> {
    const headers = await ensureCsrfHeader();
    await apiClient.post('/auth/change-password', payload, { headers });
  },

  async listSessions(): Promise<AuthSessionSummary[]> {
    const response =
      await apiClient.get<ApiSuccessResponse<{ sessions: AuthSessionSummary[] }>>('/auth/sessions');
    return response.data.data.sessions;
  },

  async revokeSession(sessionId: string): Promise<{ revokedCurrentSession: boolean }> {
    const headers = await ensureCsrfHeader();
    const response = await apiClient.delete<
      ApiSuccessResponse<{ revoked: boolean; revokedCurrentSession: boolean }>
    >(`/auth/sessions/${encodeURIComponent(sessionId)}`, { headers });
    return { revokedCurrentSession: response.data.data.revokedCurrentSession };
  },
};
