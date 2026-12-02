'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useToast } from '@/hooks/use-toast';
import { ApiClientError } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';
import { authService } from '../services/auth.service';
import type { AuthSessionSummary, AuthUser } from '../types/auth.types';
import { resolvePostLoginDestination } from '../utils/redirect';

export function useCurrentUser(options?: { enabled?: boolean }) {
  return useQuery<AuthUser, ApiClientError>({
    queryKey: queryKeys.auth.me(),
    queryFn: () => authService.getMe(),
    enabled: options?.enabled ?? true,
    retry: false,
    staleTime: 60_000,
  });
}

export function useAuth(options?: { enabled?: boolean }) {
  const meQuery = useCurrentUser(options);

  return {
    user: meQuery.data ?? null,
    isLoading: meQuery.isPending,
    isAuthenticated: Boolean(meQuery.data),
    error: meQuery.error ?? null,
    refetch: meQuery.refetch,
  };
}

export function useLoginMutation(options?: { nextPath?: string | null }) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const { toast } = useToast();

  return useMutation({
    mutationFn: (payload: { email: string; password: string }) => authService.login(payload),
    onSuccess: (data) => {
      queryClient.setQueryData(queryKeys.auth.me(), data.user);
      toast({
        variant: 'success',
        title: 'Signed in',
        description: `Welcome back, ${data.user.fullName}.`,
      });
      const destination = resolvePostLoginDestination(data.user, options?.nextPath);
      router.replace(destination);
    },
  });
}

export function useLogoutMutation() {
  const queryClient = useQueryClient();
  const router = useRouter();
  const { toast } = useToast();

  return useMutation({
    mutationFn: () => authService.logout(),
    onSuccess: async () => {
      await queryClient.cancelQueries({ queryKey: queryKeys.auth.all });
      queryClient.removeQueries({ queryKey: queryKeys.auth.all });
      toast({
        variant: 'default',
        title: 'Signed out',
        description: 'Your current session has been ended.',
      });
      router.replace('/login');
    },
  });
}

export function useLogoutAllMutation() {
  const queryClient = useQueryClient();
  const router = useRouter();
  const { toast } = useToast();

  return useMutation({
    mutationFn: () => authService.logoutAll(),
    onSuccess: async () => {
      await queryClient.cancelQueries({ queryKey: queryKeys.auth.all });
      queryClient.removeQueries({ queryKey: queryKeys.auth.all });
      toast({
        variant: 'default',
        title: 'Signed out everywhere',
        description: 'All active sessions have been revoked.',
      });
      router.replace('/login');
    },
  });
}

export function useChangePasswordMutation() {
  const queryClient = useQueryClient();
  const router = useRouter();
  const { toast } = useToast();

  return useMutation({
    mutationFn: (payload: { currentPassword: string; newPassword: string }) =>
      authService.changePassword(payload),
    onSuccess: async () => {
      await queryClient.cancelQueries({ queryKey: queryKeys.auth.all });
      queryClient.removeQueries({ queryKey: queryKeys.auth.all });
      toast({
        variant: 'success',
        title: 'Password updated',
        description: 'All previous sessions were revoked. Sign in with your new password.',
      });
      router.replace('/login');
    },
  });
}

export function useSessionsQuery(options?: { enabled?: boolean }) {
  return useQuery<AuthSessionSummary[], ApiClientError>({
    queryKey: queryKeys.auth.sessions(),
    queryFn: () => authService.listSessions(),
    enabled: options?.enabled ?? true,
    retry: false,
  });
}

export function useRevokeSessionMutation() {
  const queryClient = useQueryClient();
  const router = useRouter();
  const { toast } = useToast();

  return useMutation({
    mutationFn: (sessionId: string) => authService.revokeSession(sessionId),
    onSuccess: async (result) => {
      if (result.revokedCurrentSession) {
        await queryClient.cancelQueries({ queryKey: queryKeys.auth.all });
        queryClient.removeQueries({ queryKey: queryKeys.auth.all });
        toast({
          variant: 'default',
          title: 'Current session revoked',
          description: 'Please sign in again.',
        });
        router.replace('/login');
        return;
      }

      await queryClient.invalidateQueries({ queryKey: queryKeys.auth.sessions() });
      toast({
        variant: 'success',
        title: 'Session revoked',
        description: 'The selected device session was signed out.',
      });
    },
  });
}
