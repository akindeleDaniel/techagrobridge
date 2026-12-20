import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { createProgrammeData } from '@/data/seed/programme';
import { decodeProgramme } from '@/data/registryPersistence';
import {
  applyBatchCommand,
  batchChecklist,
  batchState,
  batchTotal,
  traceBatch,
} from '@/domain/batchRules';
import { BatchWorkspace } from '@/features/batches/BatchWorkspace';
import { accountById } from '@/features/demo/accounts';
import { useAgricultureStore } from '@/stores/agricultureStore';
import { useConnectivityStore } from '@/stores/connectivityStore';
import { useSessionStore } from '@/stores/sessionStore';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual(
    '@react-native-async-storage/async-storage/jest/async-storage-mock',
  ),
);
const receiver = accountById('staff-samuel')!;
const manager = accountById('staff-grace')!;
const press = async (label: string) => {
  await fireEvent.press(screen.getByRole('button', { name: label }));
};
beforeEach(async () => {
  await AsyncStorage.clear();
  useSessionStore.setState({ ready: true, accountId: receiver.id });
  useAgricultureStore.setState({
    data: createProgrammeData(),
    ready: true,
    busy: false,
    storageError: null,
  });
  useConnectivityStore.setState({ detected: true, mode: 'auto' });
});

test('receiver creates, allocates, removes, records exact grams and reconciles through the workspace', async () => {
  await render(<BatchWorkspace account={receiver} mobile />);
  await press('Create batch');
  await press('Save batch');
  const id = useAgricultureStore.getState().data.batches.at(-1)!.id;
  await press('Allocate receipts');
  expect(
    screen.getAllByText('This whole receipt is already allocated.').length,
  ).toBeGreaterThan(0);
  await press('Allocate RCP-0006');
  expect(batchTotal(useAgricultureStore.getState().data, id)).toBe(100_000);
  await press('Remove RCP-0006');
  await press('Cancel');
  expect(batchTotal(useAgricultureStore.getState().data, id)).toBe(100_000);
  await press('Remove RCP-0006');
  await press('Confirm removal');
  expect(batchTotal(useAgricultureStore.getState().data, id)).toBe(0);
  await press('Allocate receipts');
  await press('Allocate RCP-0006');
  await press('Physical reconciliation');
  await fireEvent.changeText(
    screen.getByLabelText('Physical quantity (kg)'),
    '99.999',
  );
  await press('Save physical quantity');
  expect(
    screen.getByText('Explain the physical quantity discrepancy.'),
  ).toBeTruthy();
  await fireEvent.changeText(
    screen.getByLabelText('Discrepancy explanation'),
    'Count under review',
  );
  await press('Save physical quantity');
  expect(
    useAgricultureStore.getState().data.batches.at(-1)?.physicalQuantity,
  ).toBe(99_999);
  expect(
    screen.getByRole('button', { name: 'Reconcile batch' }),
  ).toBeDisabled();
  await press('Physical reconciliation');
  await fireEvent.changeText(
    screen.getByLabelText('Physical quantity (kg)'),
    '100',
  );
  await press('Save physical quantity');
  await press('Reconcile batch');
  expect(batchState(useAgricultureStore.getState().data.batches.at(-1)!)).toBe(
    'reconciled',
  );
  expect(
    screen.queryByRole('button', { name: 'Allocate receipts' }),
  ).toBeNull();
  const saved = decodeProgramme(
    (await AsyncStorage.getItem('techagrobridge.programme.v1'))!,
  );
  expect(saved.batches.at(-1)?.history?.map((event) => event.type)).toEqual([
    'created',
    'allocated',
    'removed',
    'allocated',
    'physical',
    'physical',
    'reconciled',
  ]);
});

test('manager sees blocked legacy reviews, returns with a reason, and confirms immutable closure', async () => {
  useSessionStore.setState({ accountId: manager.id });
  await render(<BatchWorkspace account={manager} mobile={false} />);
  expect(screen.queryByRole('button', { name: 'Create batch' })).toBeNull();
  await press('BATCH-0003');
  expect(screen.getByRole('button', { name: 'Close batch' })).toBeDisabled();
  expect(
    screen.getByText(
      'Existing source review exception resolved by recorded source decisions',
    ),
  ).toBeTruthy();
  await press('Return to open');
  expect(
    screen.getByRole('button', { name: 'Confirm return to open' }),
  ).toBeDisabled();
  await fireEvent.changeText(
    screen.getByLabelText('Return reason'),
    'Resolve source reviews',
  );
  await press('Confirm return to open');
  expect(
    useAgricultureStore.getState().data.batches[2].history?.at(-1)?.reason,
  ).toBe('Resolve source reviews');
  await press('Batches');
  await press('BATCH-0001');
  await press('Close batch');
  expect(useAgricultureStore.getState().data.batches[0].status).toBe('ready');
  await press('Confirm closure');
  const closed = useAgricultureStore.getState().data.batches[0];
  expect(closed.status).toBe('closed');
  expect(closed.closure?.sources).toHaveLength(2);
  expect(screen.getAllByText('Closed')).toHaveLength(2);
  expect(screen.queryByRole('button', { name: 'Return to open' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Close batch' })).toBeNull();
});

test('trace interactively inspects the receipt, original output, cycle, unit, farm and farmer', async () => {
  await render(<BatchWorkspace account={manager} mobile />);
  await press('BATCH-0001');
  await press('Trace sources');
  await press('Trace RCP-0001');
  expect(screen.getByText('Receipt reference')).toBeTruthy();
  for (const [label, expected] of [
    ['Source output', 'Original source version'],
    ['Cycle', 'Start date'],
    ['Unit', 'Production unit'],
    ['Farm', 'Farm location'],
    ['Farmer', 'Community'],
  ]) {
    await press(
      `Trace link: ${label === 'Source output' ? 'Receipt' : label === 'Cycle' ? 'Source output' : label === 'Unit' ? 'Cycle' : label === 'Farm' ? 'Unit' : 'Farm'}`,
    );
    await fireEvent.press(screen.getByRole('radio', { name: label }));
    expect(screen.getByText(expected)).toBeTruthy();
  }
});

test('register labels all seed and new statuses correctly and blocks offline changes', async () => {
  const data = createProgrammeData();
  data.batches.push(
    { id: 'batch-4', reference: 'BATCH-0004', product: 'Eggs', status: 'open' },
    {
      id: 'batch-5',
      reference: 'BATCH-0005',
      product: 'Eggs',
      status: 'reconciled',
    },
    {
      id: 'batch-6',
      reference: 'BATCH-0006',
      product: 'Eggs',
      status: 'closed',
    },
  );
  useAgricultureStore.setState({ data });
  useConnectivityStore.setState({ mode: 'offline' });
  await render(<BatchWorkspace account={receiver} mobile />);
  for (const label of [
    'Ready for closure review',
    'Discrepancy',
    'Review pending',
    'Open',
    'Reconciled',
    'Closed',
  ])
    expect(screen.getByText(label)).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Create batch' })).toBeDisabled();
  const result = await useAgricultureStore
    .getState()
    .dispatch({ type: 'createBatch', product: 'Maize' }, receiver.id);
  expect(result.ok).toBe(false);
  expect(useAgricultureStore.getState().data).toBe(data);
  await press('Connectivity: Demo offline');
  await fireEvent.press(screen.getByRole('radio', { name: 'Demo online' }));
  expect(screen.getByRole('button', { name: 'Create batch' })).toBeEnabled();
  await fireEvent.changeText(
    screen.getByLabelText('Search batches'),
    'BATCH-0004',
  );
  expect(screen.getByRole('button', { name: 'BATCH-0004' })).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'BATCH-0001' })).toBeNull();
});

test('domain guards protect closure snapshots, role permissions and whole receipt allocation', () => {
  const seed = createProgrammeData();
  const closed = applyBatchCommand(
    seed,
    manager,
    { type: 'closeBatch', batchId: 'batch-1' },
    true,
  ).data;
  expect(
    batchChecklist(closed, closed.batches[0]).every((item) => item.ok),
  ).toBe(true);
  expect(
    traceBatch(closed, manager, 'batch-1')[0].originalVersion?.number,
  ).toBe(1);
  expect(() =>
    applyBatchCommand(
      closed,
      manager,
      { type: 'returnBatch', batchId: 'batch-1', reason: 'Change' },
      true,
    ),
  ).toThrow('immutable');
  expect(() =>
    applyBatchCommand(
      seed,
      receiver,
      { type: 'closeBatch', batchId: 'batch-1' },
      true,
    ),
  ).toThrow('Programme Manager');
  expect(() =>
    applyBatchCommand(
      seed,
      manager,
      { type: 'createBatch', product: 'Maize' },
      true,
    ),
  ).toThrow('Collection Receiver');
  const created = applyBatchCommand(
    seed,
    receiver,
    { type: 'createBatch', product: 'Maize' },
    true,
  );
  expect(() =>
    applyBatchCommand(
      created.data,
      receiver,
      { type: 'allocateReceipt', batchId: created.id, receiptId: 'receipt-1' },
      true,
    ),
  ).toThrow('already allocated');
  const queued = {
    ...created.data,
    receipts: created.data.receipts.map((item) =>
      item.id === 'receipt-6'
        ? { ...item, syncStatus: 'queued' as const }
        : item,
    ),
  };
  expect(() =>
    applyBatchCommand(
      queued,
      receiver,
      { type: 'allocateReceipt', batchId: created.id, receiptId: 'receipt-6' },
      true,
    ),
  ).toThrow('queued');
  expect(() =>
    applyBatchCommand(
      created.data,
      receiver,
      { type: 'allocateReceipt', batchId: created.id, receiptId: 'receipt-4' },
      true,
    ),
  ).toThrow('Product and unit');
});
