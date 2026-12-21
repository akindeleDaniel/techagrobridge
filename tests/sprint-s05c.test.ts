import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native';
import { createElement } from 'react';
import { SyncStatus } from '@/components/SyncStatus';
import { accountById } from '@/features/demo/accounts';
import {
  addNetworkStateListener,
  getNetworkStateAsync,
  type NetworkState,
} from 'expo-network';
import { AppState } from 'react-native';
import { createProgrammeData } from '@/data/seed/programme';
import { decodeProgramme, encodeProgramme } from '@/data/registryPersistence';
import { monitorConnectivity } from '@/data/monitorConnectivity';
import { startSimulatedSync } from '@/data/simulatedSync';
import { emptyVisitContent } from '@/domain/fieldRules';
import { latestOutputVersion } from '@/domain/outputRules';
import { applySimulatedSync, syncQueue } from '@/domain/syncRules';
import { emptyEnrolment } from '@/domain/registryRules';
import { useAgricultureStore } from '@/stores/agricultureStore';
import {
  batchConnected,
  useConnectivityStore,
} from '@/stores/connectivityStore';
import { useSessionStore } from '@/stores/sessionStore';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual(
    '@react-native-async-storage/async-storage/jest/async-storage-mock',
  ),
);
jest.mock('expo-network', () => ({
  addNetworkStateListener: jest.fn(),
  getNetworkStateAsync: jest.fn(),
}));
const field = { id: 'staff-daniel', role: 'field' } as const;
const receiver = { id: 'staff-samuel', role: 'collection' } as const;
const manager = { id: 'staff-grace', role: 'manager' } as const;
const supervisor = { id: 'staff-ibrahim', role: 'supervisor' } as const;
const key = 'techagrobridge.programme.v1';
let stop = () => {};
let stopNetwork = () => {};
const network = (isConnected: boolean, isInternetReachable = isConnected) =>
  ({ isConnected, isInternetReachable }) as NetworkState;

function queuedGraph() {
  const data = createProgrammeData();
  data.farmers[0].syncStatus = 'queued';
  data.farms[0].syncStatus = 'queued';
  data.units[0].syncStatus = 'queued';
  data.cycles[0].syncStatus = 'queued';
  data.cycles[0].pendingClose = true;
  const original = latestOutputVersion(data, data.outputs[0]);
  data.outputs[0].versions = [
    { ...original, syncStatus: 'draft' },
    { ...original, number: 2, syncStatus: 'queued' },
  ];
  data.receipts[0] = {
    ...data.receipts[0],
    sourceVersion: 2,
    syncStatus: 'queued',
    receiverId: receiver.id,
  };
  data.visits = [
    {
      id: 'visit-queued',
      cycleId: 'cycle-1',
      officerId: field.id,
      versions: [
        {
          number: 1,
          content: emptyVisitContent(),
          capturedAt: new Date().toISOString(),
          syncStatus: 'queued',
          reviewStatus: 'pending',
          assurance: 'captured',
          correctionReason: '',
        },
      ],
    },
  ];
  data.enrolmentDrafts[field.id] = {
    input: { ...emptyEnrolment, name: 'Private draft' },
    step: 0,
  };
  return data;
}

beforeEach(async () => {
  await AsyncStorage.clear();
  jest.clearAllMocks();
  useConnectivityStore.setState({ mode: 'offline', detected: false });
  useSessionStore.setState({ accountId: field.id, ready: true });
  useAgricultureStore.setState({
    data: createProgrammeData(),
    ready: true,
    busy: false,
    storageError: null,
    syncError: null,
    syncMessage: '',
    syncingKeys: [],
    failedSyncKeys: [],
    failNextSync: false,
  });
  jest
    .spyOn(AppState, 'addEventListener')
    .mockReturnValue({ remove: jest.fn() });
  jest.mocked(addNetworkStateListener).mockReturnValue({ remove: jest.fn() });
  jest.mocked(getNetworkStateAsync).mockResolvedValue(network(false));
});
afterEach(() => {
  stop();
  stopNetwork();
  stop = () => {};
  stopNetwork = () => {};
  jest.restoreAllMocks();
});

test('offline field and collection submissions persist, stay queued after hydration, and drafts stay private', async () => {
  const date = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  const output = await useAgricultureStore.getState().dispatch(
    {
      type: 'saveOutput',
      cycleId: 'cycle-1',
      entry: { date, entry: 'kg', enteredQuantity: '1.125', looseEggs: '0' },
      submit: true,
      correctionReason: '',
    },
    field.id,
  );
  expect(output.ok).toBe(true);
  useSessionStore.setState({ accountId: receiver.id });
  const receipt = await useAgricultureStore.getState().dispatch(
    {
      type: 'saveReceipt',
      entry: {
        outputId: 'output-1',
        context: 'partial',
        date,
        time: '10:00',
        entry: 'kg',
        received: '1',
        receivedLoose: '0',
        rejected: '0',
        rejectedLoose: '0',
        rejectionReason: '',
        discrepancyReason: '',
      },
      correctionReason: '',
    },
    receiver.id,
  );
  expect(receipt.ok).toBe(true);
  useAgricultureStore.setState({ ready: false, data: createProgrammeData() });
  await useAgricultureStore.getState().hydrate();
  const restored = useAgricultureStore.getState().data;
  expect(
    restored.outputs.find((item) => item.id === output.id)?.versions?.[0]
      .syncStatus,
  ).toBe('queued');
  expect(
    restored.receipts.find((item) => item.id === receipt.id)?.syncStatus,
  ).toBe('queued');
  expect((await useAgricultureStore.getState().processQueue()).ok).toBe(false);
  expect(
    decodeProgramme((await AsyncStorage.getItem(key))!).receipts.at(-1)
      ?.syncStatus,
  ).toBe('queued');
});

test('dependency order includes submitted versions and cycle completion while excluding private drafts', () => {
  const data = queuedGraph();
  const result = applySimulatedSync(data);
  expect(result.processed).toEqual([
    'farmer:farmer-1',
    'farm:farm-1',
    'unit:unit-1',
    'cycle:cycle-1',
    'visit:visit-queued:v1',
    'output:output-1:v2',
    'receipt:receipt-1',
    'cycle-close:cycle-1',
  ]);
  expect(result.remaining).toHaveLength(0);
  expect(result.data.outputs[0].versions?.[0].syncStatus).toBe('draft');
  expect(result.data.enrolmentDrafts).toEqual(data.enrolmentDrafts);
  expect(result.data.cycles[0].status).toBe('closed');
  expect(applySimulatedSync(result.data).processed).toHaveLength(0);
  expect(syncQueue(data, receiver).map((item) => item.key)).toEqual([
    'receipt:receipt-1',
  ]);
  expect(syncQueue(data, manager)).toHaveLength(0);
});

test('network restoration and reopen automatically process the durable queue with one local snapshot', async () => {
  await AsyncStorage.setItem(key, encodeProgramme(queuedGraph()));
  useAgricultureStore.setState({ ready: false });
  useConnectivityStore.setState({ mode: 'auto', detected: null });
  stop = startSimulatedSync();
  stopNetwork = monitorConnectivity();
  await useAgricultureStore.getState().hydrate();
  await Promise.resolve();
  expect(syncQueue(useAgricultureStore.getState().data).length).toBeGreaterThan(
    0,
  );
  const listener = jest.mocked(addNetworkStateListener).mock.calls[0][0];
  listener(network(true));
  await waitFor(() =>
    expect(syncQueue(useAgricultureStore.getState().data)).toHaveLength(0),
  );
  expect(
    decodeProgramme((await AsyncStorage.getItem(key))!).outputs[0].versions?.[1]
      .syncStatus,
  ).toBe('synced');
  const writes = jest.mocked(AsyncStorage.setItem).mock.calls.length;
  listener(network(true));
  await Promise.resolve();
  expect(AsyncStorage.setItem).toHaveBeenCalledTimes(writes);
});

test('simulated failure retains the exact snapshot, pauses automatic retry, and retry never duplicates records', async () => {
  const data = queuedGraph();
  await AsyncStorage.setItem(key, encodeProgramme(data));
  useAgricultureStore.setState({ data, failNextSync: true });
  stop = startSimulatedSync();
  useConnectivityStore.getState().setMode('online');
  await waitFor(() =>
    expect(useAgricultureStore.getState().syncError).not.toBeNull(),
  );
  expect(useAgricultureStore.getState().data).toBe(data);
  expect(decodeProgramme((await AsyncStorage.getItem(key))!)).toEqual(data);
  expect(useAgricultureStore.getState().failedSyncKeys).toHaveLength(8);
  expect(
    (await useAgricultureStore.getState().processQueue(undefined, true)).ok,
  ).toBe(true);
  expect(useAgricultureStore.getState().syncError).toBeNull();
  const next = useAgricultureStore.getState().data;
  expect(next.farmers.map((item) => item.id)).toEqual(
    data.farmers.map((item) => item.id),
  );
  expect(next.receipts.map((item) => item.id)).toEqual(
    data.receipts.map((item) => item.id),
  );
  expect(next.outputs[0].versions).toHaveLength(2);
});

test('storage failure preserves queued records and a retry succeeds', async () => {
  const data = queuedGraph();
  await AsyncStorage.setItem(key, encodeProgramme(data));
  useAgricultureStore.setState({ data });
  useConnectivityStore.setState({ mode: 'online' });
  jest
    .mocked(AsyncStorage.setItem)
    .mockRejectedValueOnce(new Error('Disk unavailable'));
  expect((await useAgricultureStore.getState().processQueue()).ok).toBe(false);
  expect(useAgricultureStore.getState().data).toBe(data);
  expect(decodeProgramme((await AsyncStorage.getItem(key))!)).toEqual(data);
  expect(
    (await useAgricultureStore.getState().processQueue(undefined, true)).ok,
  ).toBe(true);
  expect(syncQueue(useAgricultureStore.getState().data)).toHaveLength(0);
});

test('one in-flight write excludes overlapping processing and record mutation', async () => {
  useAgricultureStore.setState({ data: queuedGraph() });
  useConnectivityStore.setState({ mode: 'online' });
  let complete!: () => void;
  jest.mocked(AsyncStorage.setItem).mockImplementationOnce(
    () =>
      new Promise<void>((resolve) => {
        complete = resolve;
      }),
  );
  const first = useAgricultureStore.getState().processQueue();
  expect(useAgricultureStore.getState().syncingKeys).toHaveLength(8);
  expect((await useAgricultureStore.getState().processQueue()).ok).toBe(false);
  expect(
    (
      await useAgricultureStore
        .getState()
        .dispatch(
          { type: 'saveDraft', draft: { input: emptyEnrolment, step: 0 } },
          field.id,
        )
    ).ok,
  ).toBe(false);
  complete();
  expect((await first).ok).toBe(true);
  expect(AsyncStorage.setItem).toHaveBeenCalledTimes(1);
});

test('held parents block dependants and transfers wait for both cycle contexts', () => {
  const data = queuedGraph();
  data.duplicates = [
    {
      id: 'duplicate-hold',
      actorId: field.id,
      input: { ...emptyEnrolment, name: data.farmers[0].name, kind: 'crop' },
      submittedAt: '',
      matches: ['farmer-2'],
      status: 'pending',
      syncStatus: 'queued',
    },
  ];
  const result = applySimulatedSync(data);
  expect(result.processed).toEqual(['investigation:duplicate-hold']);
  expect(result.remaining.every((item) => item.blocked)).toBe(true);
  const transfer = createProgrammeData();
  transfer.cycles[4].syncStatus = 'queued';
  transfer.visits = [
    {
      ...data.visits[0],
      cycleId: 'cycle-4',
      officerId: 'staff-esther',
      versions: [
        {
          ...data.visits[0].versions[0],
          content: {
            ...emptyVisitContent(),
            livestockEvents: [
              {
                id: 'move',
                kind: 'transfer',
                count: 5,
                targetCycleId: 'cycle-5',
                reason: 'Demo move',
              },
            ],
          },
        },
      ],
    },
  ];
  expect(
    syncQueue(transfer).find((item) => item.kind === 'visit')?.blocked,
  ).toBeTruthy();
  expect(applySimulatedSync(transfer).processed).toEqual([
    'cycle:cycle-5',
    'visit:visit-queued:v1',
  ]);
});

test('offline reviews and batch mutations are rejected; actual reachability and overrides are respected', async () => {
  const data = createProgrammeData();
  data.outputs[0].versions = [
    { ...latestOutputVersion(data, data.outputs[0]), reviewStatus: 'pending' },
  ];
  useAgricultureStore.setState({ data });
  useSessionStore.setState({ accountId: supervisor.id });
  expect(
    (
      await useAgricultureStore.getState().dispatch(
        {
          type: 'reviewOutput',
          id: 'output-1',
          outcome: 'accepted',
          reason: 'Reviewed',
        },
        supervisor.id,
      )
    ).ok,
  ).toBe(false);
  useSessionStore.setState({ accountId: manager.id });
  expect(
    (
      await useAgricultureStore
        .getState()
        .dispatch({ type: 'closeBatch', batchId: 'batch-1' }, manager.id)
    ).ok,
  ).toBe(false);
  useConnectivityStore.setState({ mode: 'auto', detected: null });
  stopNetwork = monitorConnectivity();
  const listener = jest.mocked(addNetworkStateListener).mock.calls[0][0];
  listener(network(true, false));
  expect(batchConnected()).toBe(false);
  useConnectivityStore.getState().setMode('online');
  expect(batchConnected()).toBe(true);
  useSessionStore.setState({ accountId: supervisor.id });
  expect(
    (
      await useAgricultureStore.getState().dispatch(
        {
          type: 'reviewOutput',
          id: 'output-1',
          outcome: 'accepted',
          reason: 'Reviewed',
        },
        supervisor.id,
      )
    ).ok,
  ).toBe(true);
  useConnectivityStore.getState().setMode('offline');
  listener(network(true));
  expect(batchConnected()).toBe(false);
});

test('stale network reads and callbacks after cleanup cannot override newer connectivity', async () => {
  let resolve!: (state: NetworkState) => void;
  jest.mocked(getNetworkStateAsync).mockImplementationOnce(
    () =>
      new Promise((done) => {
        resolve = done;
      }),
  );
  const cleanup = monitorConnectivity();
  const listener = jest.mocked(addNetworkStateListener).mock.calls[0][0];
  listener(network(false));
  resolve(network(true));
  await Promise.resolve();
  expect(useConnectivityStore.getState().detected).toBe(false);
  cleanup();
  listener(network(true));
  expect(useConnectivityStore.getState().detected).toBe(false);
});

test('compact Home indicator matches offline, synchronising and locally shared states', async () => {
  const data = createProgrammeData();
  data.farmers[0].syncStatus = 'queued';
  useAgricultureStore.setState({ data });
  await render(createElement(SyncStatus, { account: accountById(field.id)! }));
  expect(screen.getByText("You're offline")).toBeTruthy();
  expect(screen.getByText('1 record waiting to sync')).toBeTruthy();
  expect(
    screen.queryByRole('button', { name: 'Connectivity: Demo offline' }),
  ).toBeNull();
  await fireEvent.press(
    screen.getByRole('button', { name: 'Connectivity and queue' }),
  );
  expect(
    screen.getByRole('button', { name: 'Connectivity: Demo offline' }),
  ).toBeTruthy();
  await act(async () => {
    useConnectivityStore.setState({ mode: 'online' });
    useAgricultureStore.setState({
      busy: true,
      syncingKeys: ['farmer:farmer-1'],
    });
  });
  expect(screen.getByText('Synchronising...')).toBeTruthy();
  expect(screen.getByText('Processing 1 local record')).toBeTruthy();
  await act(async () => {
    useAgricultureStore.setState({
      data: applySimulatedSync(data).data,
      busy: false,
      syncingKeys: [],
    });
  });
  expect(screen.getByText('All records shared locally')).toBeTruthy();
  expect(screen.getByText('No pending records')).toBeTruthy();
});
