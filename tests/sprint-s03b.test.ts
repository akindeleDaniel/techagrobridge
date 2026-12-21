import { useConnectivityStore } from '@/stores/connectivityStore';
import { createProgrammeData } from '@/data/seed/programme';
import { decodeProgramme, encodeProgramme } from '@/data/registryPersistence';
import { getProgrammeMetrics } from '@/domain/programmeMetrics';
import {
  applyOutputCommand,
  effectiveOutputVersion,
  latestOutputVersion,
  parseOutputQuantity,
  visibleOutputs,
  type OutputEntry,
} from '@/domain/outputRules';
import { sharedProgramme } from '@/domain/registryRules';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAgricultureStore } from '@/stores/agricultureStore';
import { useSessionStore } from '@/stores/sessionStore';

beforeEach(() => {
  useConnectivityStore.setState({ mode: 'online', detected: true });
  useAgricultureStore.setState({
    syncError: null,
    syncMessage: '',
    syncingKeys: [],
    failedSyncKeys: [],
    failNextSync: false,
  });
});

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual(
    '@react-native-async-storage/async-storage/jest/async-storage-mock',
  ),
);

const now = '2026-12-18T12:00:00.000Z';
const esther = { id: 'staff-esther', role: 'field' } as const;
const daniel = { id: 'staff-daniel', role: 'field' } as const;
const supervisor = { id: 'staff-ibrahim', role: 'supervisor' } as const;
const receiver = { id: 'staff-samuel', role: 'collection' } as const;
const manager = { id: 'staff-grace', role: 'manager' } as const;
const entry = (
  enteredQuantity: string,
  type: OutputEntry['entry'] = 'kg',
  looseEggs = '0',
): OutputEntry => ({
  date: '2026-12-17',
  entry: type,
  enteredQuantity,
  looseEggs,
});
const seed = () => createProgrammeData(new Date(now));
const syncOutput = (data: ReturnType<typeof seed>, id: string) => ({
  ...data,
  outputs: data.outputs.map((o) =>
    o.id === id
      ? {
          ...o,
          versions: o.versions?.map((v) => ({
            ...v,
            syncStatus: 'synced' as const,
          })),
        }
      : o,
  ),
});

test('crop grams, egg conversion and invalid measurements', () => {
  expect(parseOutputQuantity(entry('1.234'), 'g')).toBe(1234);
  expect(() => parseOutputQuantity(entry('0'), 'g')).toThrow('positive');
  expect(() => parseOutputQuantity(entry('1.2345'), 'g')).toThrow(
    'three decimal',
  );
  expect(parseOutputQuantity(entry('0', 'eggs'), 'eggs')).toBe(0);
  expect(parseOutputQuantity(entry('2', 'trays', '5'), 'eggs')).toBe(65);
  expect(() => parseOutputQuantity(entry('1', 'trays', '30'), 'eggs')).toThrow(
    '0–29',
  );
  expect(() => parseOutputQuantity(entry('1.5', 'eggs'), 'eggs')).toThrow(
    'whole-number',
  );
});

test('assignment, private draft, persistence and synced read-only visibility', () => {
  let data = seed();
  expect(() =>
    applyOutputCommand(
      data,
      daniel,
      {
        type: 'saveOutput',
        cycleId: 'cycle-2',
        entry: entry('10'),
        submit: true,
        correctionReason: '',
      },
      now,
    ),
  ).toThrow('not assigned');
  const saved = applyOutputCommand(
    data,
    esther,
    {
      type: 'saveOutput',
      cycleId: 'cycle-2',
      entry: entry('10'),
      submit: false,
      correctionReason: '',
    },
    now,
  );
  data = decodeProgramme(encodeProgramme(saved.data));
  expect(visibleOutputs(data, supervisor).some((o) => o.id === saved.id)).toBe(
    false,
  );
  expect(visibleOutputs(data, receiver).some((o) => o.id === saved.id)).toBe(
    false,
  );
  data = applyOutputCommand(
    data,
    esther,
    {
      type: 'saveOutput',
      id: saved.id,
      cycleId: 'cycle-2',
      entry: entry('10'),
      submit: true,
      correctionReason: '',
    },
    now,
  ).data;
  expect(visibleOutputs(data, manager).some((o) => o.id === saved.id)).toBe(
    false,
  );
  data = syncOutput(data, saved.id!);
  expect(visibleOutputs(data, supervisor).some((o) => o.id === saved.id)).toBe(
    true,
  );
  expect(visibleOutputs(data, receiver).some((o) => o.id === saved.id)).toBe(
    true,
  );
  expect(visibleOutputs(data, manager).some((o) => o.id === saved.id)).toBe(
    true,
  );
});

test('review and versioned correction change reported then accepted totals once', () => {
  let data = seed();
  const created = applyOutputCommand(
    data,
    esther,
    {
      type: 'saveOutput',
      cycleId: 'cycle-2',
      entry: entry('10'),
      submit: true,
      correctionReason: '',
    },
    now,
  );
  data = syncOutput(created.data, created.id!);
  expect(() =>
    applyOutputCommand(
      data,
      esther,
      {
        type: 'reviewOutput',
        id: created.id!,
        outcome: 'accepted',
        reason: 'Okay',
      },
      now,
    ),
  ).toThrow('supervisor');
  expect(() =>
    applyOutputCommand(
      data,
      supervisor,
      {
        type: 'reviewOutput',
        id: created.id!,
        outcome: 'accepted',
        reason: '',
      },
      now,
    ),
  ).toThrow('reason');
  data = applyOutputCommand(
    data,
    supervisor,
    {
      type: 'reviewOutput',
      id: created.id!,
      outcome: 'accepted',
      reason: 'Reviewed.',
    },
    now,
  ).data;
  expect(getProgrammeMetrics(sharedProgramme(data)).products[0].declared).toBe(
    910,
  );
  const corrected = applyOutputCommand(
    data,
    esther,
    {
      type: 'saveOutput',
      id: created.id,
      cycleId: 'cycle-2',
      entry: entry('8.5'),
      submit: true,
      correctionReason: 'Corrected weighing.',
    },
    now,
  );
  data = corrected.data;
  expect(getProgrammeMetrics(sharedProgramme(data)).products[0].declared).toBe(
    910,
  );
  data = syncOutput(data, created.id!);
  expect(getProgrammeMetrics(sharedProgramme(data)).products[0].declared).toBe(
    908.5,
  );
  expect(
    effectiveOutputVersion(
      data,
      data.outputs.find((o) => o.id === created.id)!,
      'accepted',
    )?.quantity,
  ).toBe(10000);
  data = applyOutputCommand(
    data,
    supervisor,
    {
      type: 'reviewOutput',
      id: created.id!,
      outcome: 'rejected',
      reason: 'Retain the first measurement.',
    },
    now,
  ).data;
  expect(getProgrammeMetrics(sharedProgramme(data)).products[0].declared).toBe(
    910,
  );
  expect(data.outputs.find((o) => o.id === created.id)?.versions).toHaveLength(
    2,
  );
});

test('seed sources and receipts survive v2 persistence and remain stable', () => {
  const data = seed();
  const old = JSON.stringify({ version: 2, data });
  const restored = decodeProgramme(old);
  expect(restored.outputs.map((o) => o.id)).toEqual(
    data.outputs.map((o) => o.id),
  );
  expect(restored.receipts).toEqual(data.receipts);
  expect(
    getProgrammeMetrics(sharedProgramme(restored)).products.map(
      (p) => p.declared,
    ),
  ).toEqual([900, 300, 390]);
});

test('store sync shares a queued output and persists its review state', async () => {
  useSessionStore.setState({ accountId: esther.id, ready: true });
  useAgricultureStore.setState({ data: seed(), ready: true, busy: false });
  const created = await useAgricultureStore.getState().dispatch(
    {
      type: 'saveOutput',
      cycleId: 'cycle-4',
      entry: entry('2', 'trays', '5'),
      submit: true,
      correctionReason: '',
    },
    esther.id,
  );
  expect(created.ok).toBe(true);
  expect(
    visibleOutputs(useAgricultureStore.getState().data, supervisor).some(
      (o) => o.id === created.id,
    ),
  ).toBe(false);
  expect(
    (await useAgricultureStore.getState().dispatch({ type: 'sync' }, esther.id))
      .ok,
  ).toBe(true);
  expect(
    visibleOutputs(useAgricultureStore.getState().data, supervisor).some(
      (o) => o.id === created.id,
    ),
  ).toBe(true);
  useSessionStore.setState({ accountId: supervisor.id, ready: true });
  expect(
    (
      await useAgricultureStore.getState().dispatch(
        {
          type: 'reviewOutput',
          id: created.id!,
          outcome: 'accepted',
          reason: 'Confirmed.',
        },
        supervisor.id,
      )
    ).ok,
  ).toBe(true);
  const stored = await AsyncStorage.getItem('techagrobridge.programme.v1');
  const restored = decodeProgramme(stored!);
  expect(
    restored.outputs.find((o) => o.id === created.id)?.versions?.[0].quantity,
  ).toBe(65);
  expect(
    restored.outputs.find((o) => o.id === created.id)?.versions?.[0]
      .reviewStatus,
  ).toBe('accepted');
});

test('queried output can be corrected with a fresh review', () => {
  let data = seed();
  const created = applyOutputCommand(
    data,
    esther,
    {
      type: 'saveOutput',
      cycleId: 'cycle-4',
      entry: entry('0', 'eggs'),
      submit: true,
      correctionReason: '',
    },
    now,
  );
  data = syncOutput(created.data, created.id!);
  data = applyOutputCommand(
    data,
    supervisor,
    {
      type: 'reviewOutput',
      id: created.id!,
      outcome: 'queried',
      reason: 'Confirm the zero declaration.',
    },
    now,
  ).data;
  expect(() =>
    applyOutputCommand(
      data,
      esther,
      {
        type: 'saveOutput',
        id: created.id,
        cycleId: 'cycle-4',
        entry: entry('1', 'eggs'),
        submit: true,
        correctionReason: '',
      },
      now,
    ),
  ).toThrow('Explain');
  data = applyOutputCommand(
    data,
    esther,
    {
      type: 'saveOutput',
      id: created.id,
      cycleId: 'cycle-4',
      entry: entry('1', 'eggs'),
      submit: true,
      correctionReason: 'One egg was omitted.',
    },
    now,
  ).data;
  expect(data.outputs.find((o) => o.id === created.id)?.versions).toHaveLength(
    2,
  );
  expect(
    visibleOutputs(data, supervisor).find((o) => o.id === created.id)?.versions,
  ).toHaveLength(1);
  data = syncOutput(data, created.id!);
  expect(
    latestOutputVersion(
      data,
      data.outputs.find((o) => o.id === created.id)!,
    ).reviewStatus,
  ).toBe('pending');
});
