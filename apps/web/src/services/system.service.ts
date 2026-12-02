import { apiClient } from '@/lib/api-client';
import type { ApiSuccessResponse, HealthCheckData, ReadinessCheckData } from '@/types/api';

export const systemService = {
  async getHealth(): Promise<ApiSuccessResponse<HealthCheckData>> {
    const response = await apiClient.get<ApiSuccessResponse<HealthCheckData>>('/health');
    return response.data;
  },

  async getReadiness(): Promise<ApiSuccessResponse<ReadinessCheckData>> {
    const response = await apiClient.get<ApiSuccessResponse<ReadinessCheckData>>('/ready');
    return response.data;
  },
};
