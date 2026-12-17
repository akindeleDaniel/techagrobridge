import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';

import { accountById } from '@/features/demo/accounts';

const STORAGE_KEY = 'techagrobridge.session.v1';

type SessionState = {
  accountId: string | null;
  ready: boolean;
  storageError: string | null;
  hydrate: () => Promise<void>;
  selectAccount: (id: string | null) => Promise<boolean>;
};

export const useSessionStore = create<SessionState>((set) => ({
  accountId: null,
  ready: false,
  storageError: null,
  hydrate: async () => {
    try {
      const saved = await AsyncStorage.getItem(STORAGE_KEY);
      const parsed: unknown = saved ? JSON.parse(saved) : null;
      const id =
        typeof parsed === 'object' && parsed !== null && 'accountId' in parsed
          ? parsed.accountId
          : null;
      set({
        accountId: typeof id === 'string' && accountById(id) ? id : null,
        ready: true,
        storageError: null,
      });
    } catch {
      set({
        ready: true,
        storageError:
          'Saved account could not be loaded. Select an account to continue.',
      });
    }
  },
  selectAccount: async (id) => {
    if (id !== null && !accountById(id)) return false;
    try {
      await AsyncStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ version: 1, accountId: id }),
      );
      set({ accountId: id, storageError: null });
      return true;
    } catch {
      set({
        storageError: 'Account selection could not be saved. Please try again.',
      });
      return false;
    }
  },
}));
