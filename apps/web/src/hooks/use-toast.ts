'use client';

import { useUiStore, type ToastItem } from '@/stores/ui.store';

export function useToast() {
  const addToast = useUiStore((state) => state.addToast);
  const dismissToast = useUiStore((state) => state.dismissToast);

  return {
    toast: (options: Omit<ToastItem, 'id'>) => addToast(options),
    dismiss: dismissToast,
  };
}

export const toast = {
  success: (title: string, description?: string) =>
    useUiStore.getState().addToast({ title, description, variant: 'success' }),
  error: (title: string, description?: string) =>
    useUiStore.getState().addToast({ title, description, variant: 'error' }),
  warning: (title: string, description?: string) =>
    useUiStore.getState().addToast({ title, description, variant: 'warning' }),
  info: (title: string, description?: string) =>
    useUiStore.getState().addToast({ title, description, variant: 'default' }),
};
