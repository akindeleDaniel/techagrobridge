import { useConnectivityStore } from '@/stores/connectivityStore';
import { createProgrammeData } from '@/data/seed/programme';
import { decodeProgramme, encodeProgramme } from '@/data/registryPersistence';
import {
  applyCollectionCommand,
  receiptReference,
  visibleReceipts,
  type ReceiptEntry,
} from '@/domain/collectionRules';
import { latestOutputVersion } from '@/domain/outputRules';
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

const receiver = { id: 'staff-samuel', role: 'collection' } as const;
const field = { id: 'staff-esther', role: 'field' } as const;
const manager = { id: 'staff-grace', role: 'manager' } as const;
const now = '2030-01-01T12:00:00Z';
const entry = (overrides: Partial<ReceiptEntry> = {}): ReceiptEntry => ({
  outputId: 'output-1',
  context: 'partial',
  date: '2029-12-30',
  time: '10:00',
  entry: 'kg',
  received: '10.125',
  receivedLoose: '0',
  rejected: '0',
  rejectedLoose: '0',
  rejectionReason: '',
  discrepancyReason: '',
  ...overrides,
});
const save = (
  data: ReturnType<typeof createProgrammeData>,
  input = entry(),
  id?: string,
  correctionReason = '',
) =>
  applyCollectionCommand(
    data,
    receiver,
    { type: 'saveReceipt', id, entry: input, correctionReason },
    now,
  );

test('partial crop delivery stores integer grams and keeps declared separate', () => {
  const result = save(
    createProgrammeData(),
    entry({
      received: '10.125',
      rejected: '0.125',
      rejectionReason: 'Damaged grain',
    }),
  );
  const receipt = result.data.receipts.at(-1)!;
  expect(receipt.received).toBe(10_125);
  expect(receipt.rejected).toBe(125);
  expect(receipt.accepted).toBe(10_000);
  expect(receipt.declared).toBe(500_000);
  expect(receipt.context).toBe('partial');
  expect(receipt.sourceVersion).toBe(1);
  expect(receiptReference(receipt)).toBe('RCP-0007');
  expect(receipt.syncStatus).toBe('queued');
  expect(visibleReceipts(result.data, receiver)).toHaveLength(7);
  expect(visibleReceipts(result.data, manager)).toHaveLength(6);
  expect(sharedProgramme(result.data).receipts).toHaveLength(6);
});

test('validates received, rejected, reasons and final discrepancy', () => {
  const data = createProgrammeData();
  expect(() => save(data, entry({ received: '0' }))).toThrow();
  expect(() => save(data, entry({ rejected: '11' }))).toThrow(
    'between zero and received',
  );
  expect(() => save(data, entry({ rejected: '1' }))).toThrow(
    'Explain the rejected',
  );
  expect(() => save(data, entry({ context: 'final' }))).toThrow(
    'Explain the difference',
  );
  expect(() =>
    save(
      data,
      entry({
        context: 'final',
        discrepancyReason: 'Remaining harvest not delivered',
      }),
    ),
  ).not.toThrow();
  expect(() => save(data, entry({ date: '2035-01-01' }))).toThrow('future');
});

test('multiple deliveries permit partials and require explanation above declared', () => {
  const data = createProgrammeData();
  const first = save(data, entry({ received: '10' }));
  expect(() => save(first.data, entry({ received: '5' }))).not.toThrow();
  expect(() =>
    save(first.data, entry({ received: '20', outputId: 'output-2' })),
  ).not.toThrow();
  expect(() => save(data, entry({ received: '30' }))).toThrow(
    'declared quantity',
  );
  const explained = save(
    data,
    entry({ received: '30', discrepancyReason: 'Weighed above declaration' }),
  );
  expect(explained.data.receipts.at(-1)?.received).toBe(30_000);
});

test('egg trays convert to whole counts and all-rejected receipts remain', () => {
  const result = save(
    createProgrammeData(),
    entry({
      outputId: 'output-4',
      entry: 'trays',
      received: '1',
      receivedLoose: '5',
      rejected: '1',
      rejectedLoose: '5',
      rejectionReason: 'Broken eggs',
    }),
  );
  expect(result.data.receipts.at(-1)).toMatchObject({
    received: 35,
    rejected: 35,
    accepted: 0,
  });
  expect(() =>
    save(
      createProgrammeData(),
      entry({ outputId: 'output-4', entry: 'eggs', received: '1.5' }),
    ),
  ).toThrow('whole-number');
});

test('source review stays unresolved and unsynced source is unavailable', () => {
  const data = createProgrammeData();
  const output = data.outputs.find((item) => item.id === 'output-1')!;
  output.versions = [
    { ...latestOutputVersion(data, output), reviewStatus: 'queried' },
  ];
  const result = save(data);
  expect(latestOutputVersion(result.data, output).reviewStatus).toBe('queried');
  output.versions = [{ ...output.versions[0], syncStatus: 'queued' }];
  expect(() => save(data)).toThrow('locally shared output');
  expect(() =>
    applyCollectionCommand(
      data,
      field,
      { type: 'saveReceipt', entry: entry(), correctionReason: '' },
      now,
    ),
  ).toThrow('Only a collection receiver');
});

test('assignment visibility and allocation protection apply to receipts', () => {
  const data = createProgrammeData();
  expect(
    visibleReceipts(data, field).every(
      (receipt) =>
        receipt.outputId === 'output-2' ||
        receipt.outputId === 'output-3' ||
        receipt.outputId === 'output-4' ||
        receipt.outputId === 'output-5',
    ),
  ).toBe(true);
  expect(visibleReceipts(data, receiver)).toHaveLength(6);
  expect(() => save(data, entry(), 'receipt-1', 'Correct weight')).toThrow(
    'allocated receipt',
  );
  expect(() =>
    save(data, entry({ outputId: 'output-2' }), 'receipt-2', 'Correct weight'),
  ).toThrow('allocated receipt');
});

test('unallocated correction preserves reference, source version and revision through persistence', () => {
  const first = save(createProgrammeData());
  const original = first.data.receipts.at(-1)!;
  expect(() =>
    save(first.data, entry({ received: '12' }), original.id),
  ).toThrow('Explain the receipt correction');
  const corrected = save(
    first.data,
    entry({ received: '12' }),
    original.id,
    'Scale recalibrated',
  );
  const receipt = corrected.data.receipts.at(-1)!;
  expect(receipt.reference).toBe(original.reference);
  expect(receipt.sourceVersion).toBe(original.sourceVersion);
  expect(receipt.revisions).toHaveLength(1);
  expect(receipt.revisions?.[0].received).toBe(original.received);
  expect(
    decodeProgramme(encodeProgramme(corrected.data)).receipts.at(-1),
  ).toEqual(receipt);
  expect(
    decodeProgramme(JSON.stringify({ version: 3, data: createProgrammeData() }))
      .receipts,
  ).toHaveLength(6);
});

test('receiver queue persists and simulated sync changes only local status', async () => {
  useSessionStore.setState({ accountId: receiver.id, ready: true });
  useAgricultureStore.setState({
    data: createProgrammeData(),
    ready: true,
    busy: false,
  });
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  const created = await useAgricultureStore.getState().dispatch(
    {
      type: 'saveReceipt',
      entry: entry({ date: yesterday }),
      correctionReason: '',
    },
    receiver.id,
  );
  expect(created.ok).toBe(true);
  const stored = await AsyncStorage.getItem('techagrobridge.programme.v1');
  expect(decodeProgramme(stored!).receipts.at(-1)?.syncStatus).toBe('queued');
  expect(
    (
      await useAgricultureStore
        .getState()
        .dispatch({ type: 'sync' }, receiver.id)
    ).ok,
  ).toBe(true);
  expect(useAgricultureStore.getState().data.receipts.at(-1)?.syncStatus).toBe(
    'synced',
  );
  expect(
    decodeProgramme(
      (await AsyncStorage.getItem('techagrobridge.programme.v1'))!,
    ).receipts.at(-1)?.syncStatus,
  ).toBe('synced');
});
