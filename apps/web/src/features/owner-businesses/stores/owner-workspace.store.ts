'use client';

import { create } from 'zustand';

interface OwnerWorkspaceState {
  selectedBusinessId: string | null;
  setSelectedBusinessId: (businessId: string | null) => void;
}

export const useOwnerWorkspaceStore = create<OwnerWorkspaceState>((set) => ({
  selectedBusinessId: null,
  setSelectedBusinessId: (businessId) => set({ selectedBusinessId: businessId }),
}));

