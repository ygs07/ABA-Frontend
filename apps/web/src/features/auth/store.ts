import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { User, UserRole } from './types';
import { useCartStore } from '@/features/cart/store';

interface AuthState {
  user: User | null;
  activeRole: UserRole | null;
  isAuthenticated: boolean;
  login: (user: User, role: UserRole) => void;
  updateUser: (updates: Partial<User>) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      activeRole: null,
      isAuthenticated: false,
      login: (user, role) => set({ user, activeRole: role, isAuthenticated: true }),
      updateUser: (updates) =>
        set((state) => ({
          user: state.user ? { ...state.user, ...updates } : state.user,
        })),
      logout: () => {
        useCartStore.getState().resetLocalCart();
        // Persisted data is display-only, but remove it immediately as well
        // as updating Zustand. This prevents a server-ended session from
        // leaving an old name/avatar visible while navigating to a guest page.
        if (typeof window !== 'undefined') {
          window.localStorage.removeItem('aba_ui_auth_state');
        }
        set({ user: null, activeRole: null, isAuthenticated: false });
      },
    }),
    {
      name: 'aba_ui_auth_state',
      storage: createJSONStorage(() => localStorage),
      // We only persist non-sensitive user metadata to localStorage for instant UI updates.
      // The actual secure session token is strictly in HttpOnly cookies.
      partialize: (state) => ({ 
        user: state.user, 
        activeRole: state.activeRole,
        isAuthenticated: state.isAuthenticated 
      }),
    }
  )
);
