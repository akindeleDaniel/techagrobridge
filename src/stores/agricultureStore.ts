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
  hydrate: async () => {
    if (get().busy || get().ready) return;
    set({ busy: true, storageError: null });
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
      else if (command.type === 'sync' && actor.role === 'collection')
        result = {
          data: {
            ...get().data,
            receipts: get().data.receipts.map((receipt) =>
              receipt.receiverId === actor.id && receipt.syncStatus === 'queued'
                ? { ...receipt, syncStatus: 'synced' as const }
                : receipt,
            ),
          },
          message:
            'Demo sync complete. Receipts are shared locally; nothing was uploaded.',
        };
      else {
        result = applyRegistryCommand(get().data, actor, command);
        if (command.type === 'sync') {
          result = {
            ...result,
            data: {
              ...result.data,
              visits: result.data.visits.map((visit) =>
                visit.officerId !== actor.id ||
                !result.data.cycles.some(
                  (cycle) =>
                    cycle.id === visit.cycleId && cycle.syncStatus === 'synced',
                )
                  ? visit
                  : {
                      ...visit,
                      versions: visit.versions.map((version) =>
                        version.syncStatus === 'queued'
                          ? { ...version, syncStatus: 'synced' as const }
                          : version,
                      ),
                    },
              ),
              outputs: result.data.outputs.map((output) =>
                output.officerId !== actor.id ||
                !result.data.cycles.some(
                  (cycle) =>
                    cycle.id === output.cycleId &&
                    cycle.syncStatus === 'synced',
                )
                  ? output
                  : {
                      ...output,
                      versions: output.versions?.map((version) =>
                        version.syncStatus === 'queued'
                          ? { ...version, syncStatus: 'synced' as const }
                          : version,
                      ),
                    },
              ),
            },
          };
        }
      }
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
