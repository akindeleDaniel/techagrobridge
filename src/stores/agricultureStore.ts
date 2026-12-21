import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createProgrammeData } from '@/data/seed/programme';
import { decodeProgramme, encodeProgramme } from '@/data/registryPersistence';
import type { ProgrammeData } from '@/domain/registryModels';
import {
  applyRegistryCommand,
  type RegistryCommand,
} from '@/domain/registryRules';
import { applyFieldCommand, type FieldCommand } from '@/domain/fieldRules';
import { applyOutputCommand, type OutputCommand } from '@/domain/outputRules';
import {
  applyCollectionCommand,
  type CollectionCommand,
} from '@/domain/collectionRules';
import { accountById } from '@/features/demo/accounts';
import { useSessionStore } from './sessionStore';
import {
  applyBatchCommand,
  isBatchCommand,
  type BatchCommand,
} from '@/domain/batchRules';
import { batchConnected } from './connectivityStore';
import { applySimulatedSync } from '@/domain/syncRules';

const STORAGE_KEY = 'techagrobridge.programme.v1';
type ActionResult = {
  ok: boolean;
  message: string;
  id?: string;
  duplicate?: boolean;
};
type AgricultureState = {
  data: ProgrammeData;
  ready: boolean;
  busy: boolean;
  storageError: string | null;
  syncError: string | null;
  syncMessage: string;
  syncingKeys: string[];
  failedSyncKeys: string[];
  failNextSync: boolean;
  armSyncFailure: () => void;
  processQueue: (
    expectedAccountId?: string,
    retry?: boolean,
  ) => Promise<ActionResult>;
  hydrate: () => Promise<void>;
  dispatch: (
    command:
      | RegistryCommand
      | FieldCommand
      | OutputCommand
      | CollectionCommand
      | BatchCommand,
    expectedAccountId: string,
  ) => Promise<ActionResult>;
};

export const useAgricultureStore = create<AgricultureState>((set, get) => ({
  data: createProgrammeData(),
  ready: false,
  busy: false,
  storageError: null,
  syncError: null,
  syncMessage: '',
  syncingKeys: [],
  failedSyncKeys: [],
  failNextSync: false,
  armSyncFailure: () => set({ failNextSync: !get().failNextSync }),
  processQueue: async (expectedAccountId, retry = false) => {
    const actor = expectedAccountId
      ? accountById(expectedAccountId)
      : undefined;
    if (
      expectedAccountId &&
      (!actor ||
        !useSessionStore.getState().ready ||
        useSessionStore.getState().accountId !== expectedAccountId)
    )
      return {
        ok: false,
        message: 'Account changed. Reopen the correct workspace.',
      };
    if (!get().ready || get().busy)
      return {
        ok: false,
        message:
          'Local records are unavailable or another change is being saved.',
      };
    if (!batchConnected())
      return {
        ok: false,
        message:
          'Offline or connectivity unknown. Records remain queued on this device.',
      };
    if (get().syncError && !retry)
      return { ok: false, message: get().syncError! };
    const result = applySimulatedSync(get().data, actor ?? undefined);
    if (!result.processed.length) {
      const message = result.remaining.length
        ? 'Queued records are waiting for dependencies or clearance.'
        : 'No eligible records are queued.';
      set({
        syncMessage: message,
        ...(retry ? { syncError: null, failedSyncKeys: [] } : {}),
      });
      return { ok: true, message };
    }
    set({
      busy: true,
      syncingKeys: result.processed,
      syncError: null,
      syncMessage: 'Simulating local synchronisation. Nothing is uploaded.',
    });
    try {
      if (get().failNextSync) {
        set({ failNextSync: false });
        throw new Error('demo failure');
      }
      await AsyncStorage.setItem(STORAGE_KEY, encodeProgramme(result.data));
      const message =
        'Demo sync complete. Records are shared locally; nothing was uploaded.';
      set({ data: result.data, failedSyncKeys: [], syncMessage: message });
      return { ok: true, message };
    } catch {
      const message =
        'Local simulation could not complete. Records remain queued. Retry when ready.';
      set({
        syncError: message,
        failedSyncKeys: result.processed,
        syncMessage: '',
      });
      return { ok: false, message };
    } finally {
      set({ busy: false, syncingKeys: [] });
    }
  },
  hydrate: async () => {
    if (get().busy || get().ready) return;
    set({
      busy: true,
      storageError: null,
      syncError: null,
      syncMessage: '',
      syncingKeys: [],
      failedSyncKeys: [],
    });
    try {
      const stored = await AsyncStorage.getItem(STORAGE_KEY);
      const data = stored ? decodeProgramme(stored) : createProgrammeData();
      if (!stored)
        await AsyncStorage.setItem(STORAGE_KEY, encodeProgramme(data));
      set({ data, ready: true });
    } catch {
      set({
        ready: false,
        storageError:
          'Local records could not be loaded. Retry before continuing. Saved data has not been reset.',
      });
    } finally {
      set({ busy: false });
    }
  },
  dispatch: async (command, expectedAccountId) => {
    if (!get().ready || get().busy)
      return {
        ok: false,
        message:
          'Local records are unavailable or another change is being saved.',
      };
    const { accountId, ready } = useSessionStore.getState();
    const actor = accountById(accountId);
    if (!ready || !actor || actor.id !== expectedAccountId)
      return {
        ok: false,
        message: 'Account changed. Reopen the correct workspace.',
      };
    if (command.type === 'sync')
      return get().processQueue(expectedAccountId, true);
    if (
      ['reviewVisit', 'reviewOutput', 'resolve'].includes(command.type) &&
      !batchConnected()
    )
      return {
        ok: false,
        message:
          'Supervisory reviews require simulated connectivity. Reconnect or choose Demo online.',
      };
    let result: ReturnType<typeof applyRegistryCommand>;
    try {
      if (isBatchCommand(command))
        result = applyBatchCommand(
          get().data,
          actor,
          command,
          batchConnected(),
        );
      else if (command.type === 'saveVisit' || command.type === 'reviewVisit')
        result = applyFieldCommand(get().data, actor, command);
      else if (command.type === 'saveOutput' || command.type === 'reviewOutput')
        result = applyOutputCommand(get().data, actor, command);
      else if (command.type === 'saveReceipt')
        result = applyCollectionCommand(get().data, actor, command);
      else result = applyRegistryCommand(get().data, actor, command);
    } catch (error) {
      return {
        ok: false,
        message:
          error instanceof Error ? error.message : 'Invalid registry change.',
      };
    }
    set({ busy: true });
    try {
      await AsyncStorage.setItem(STORAGE_KEY, encodeProgramme(result.data));
      set({ data: result.data });
      return {
        ok: true,
        message: result.message,
        id: result.id,
        duplicate: result.duplicate,
      };
    } catch {
      return {
        ok: false,
        message:
          'Could not save locally. Your previous records have been preserved. Please retry.',
      };
    } finally {
      set({ busy: false });
    }
  },
}));
