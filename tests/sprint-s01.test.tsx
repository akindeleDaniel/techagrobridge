import AsyncStorage from '@react-native-async-storage/async-storage';
import { render, screen } from '@testing-library/react-native';

import {
  allocations,
  batches,
  createProgrammeData,
  cycles,
  farmers,
  farms,
  outputs,
  receipts,
  units,
} from '@/data/seed/programme';
import { getProgrammeMetrics } from '@/domain/programmeMetrics';
import {
  accounts,
  destinations,
  pathFor,
  primaryAccounts,
  roleNames,
  type Role,
} from '@/features/demo/accounts';
import { ProgrammeOverview } from '@/features/intelligence/ProgrammeOverview';
import { useSessionStore } from '@/stores/sessionStore';
import { useAgricultureStore } from '@/stores/agricultureStore';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual(
    '@react-native-async-storage/async-storage/jest/async-storage-mock',
  ),
);

describe('demonstration accounts and navigation', () => {
  it('provides five staff accounts and all four role destinations', () => {
    expect(accounts).toHaveLength(5);
    for (const role of Object.keys(roleNames) as Role[]) {
      const primary = accounts.find(
        (account) => account.id === primaryAccounts[role],
      );
      expect(primary?.role).toBe(role);
      expect(pathFor(role)).toBe(
        `/${role}/${destinations[role][0].toLowerCase().replaceAll(' ', '-')}`,
      );
    }
  });

  it('saves account switches and restores the selected staff member', async () => {
    await AsyncStorage.clear();
    useSessionStore.setState({
      accountId: null,
      ready: false,
      storageError: null,
    });
    expect(await useSessionStore.getState().selectAccount('staff-esther')).toBe(
      true,
    );
    expect(useSessionStore.getState().accountId).toBe('staff-esther');
    useSessionStore.setState({ accountId: null, ready: false });
    await useSessionStore.getState().hydrate();
    expect(useSessionStore.getState()).toMatchObject({
      accountId: 'staff-esther',
      ready: true,
    });
    expect(await useSessionStore.getState().selectAccount('unknown')).toBe(
      false,
    );
  });
});

describe('programme baseline', () => {
  it('keeps linked seed relationships and derives the approved quantities', () => {
    expect(
      farms.every((farm) =>
        farmers.some((farmer) => farmer.id === farm.farmerId),
      ),
    ).toBe(true);
    expect(
      cycles.every((cycle) => units.some((unit) => unit.id === cycle.unitId)),
    ).toBe(true);
    expect(
      outputs.every((output) =>
        cycles.some((cycle) => cycle.id === output.cycleId),
      ),
    ).toBe(true);
    expect(
      receipts.every((receipt) =>
        outputs.some((output) => output.id === receipt.outputId),
      ),
    ).toBe(true);
    expect(
      allocations.every(
        (allocation) =>
          batches.some((batch) => batch.id === allocation.batchId) &&
          receipts.some((receipt) => receipt.id === allocation.receiptId),
      ),
    ).toBe(true);

    expect(getProgrammeMetrics(createProgrammeData())).toMatchObject({
      farmers: 3,
      farms: 2,
      activeCycles: 5,
      readyBatches: 1,
      products: [
        {
          product: 'Maize',
          declared: 900,
          received: 780,
          accepted: 760,
          allocated: 660,
        },
        {
          product: 'Cassava',
          declared: 300,
          received: 250,
          accepted: 240,
          allocated: 240,
        },
        {
          product: 'Eggs',
          declared: 390,
          received: 180,
          accepted: 180,
          allocated: 180,
        },
      ],
    });
  });

  it('allocates whole accepted receipts once using compatible products', () => {
    expect(new Set(allocations.map((item) => item.receiptId)).size).toBe(
      allocations.length,
    );
    for (const allocation of allocations) {
      const receipt = receipts.find((item) => item.id === allocation.receiptId);
      const batch = batches.find((item) => item.id === allocation.batchId);
      const output = outputs.find((item) => item.id === receipt?.outputId);
      const cycle = cycles.find((item) => item.id === output?.cycleId);
      const unit = units.find((item) => item.id === cycle?.unitId);
      expect(receipt).toBeDefined();
      expect(receipt?.accepted).toBeGreaterThan(0);
      expect(allocation.quantity).toBe(receipt?.accepted);
      expect(batch?.product).toBe(unit?.product);
    }
    for (const output of outputs) {
      expect(Number.isSafeInteger(output.quantity)).toBe(true);
      const cycle = cycles.find((item) => item.id === output.cycleId);
      const unit = units.find((item) => item.id === cycle?.unitId);
      expect(output.unit).toBe(unit?.kind === 'crop' ? 'g' : 'eggs');
    }
  });

  it('renders the overview with visible batch conditions', async () => {
    useAgricultureStore.setState({
      data: createProgrammeData(),
      ready: true,
      busy: false,
      storageError: null,
    });
    await render(
      <ProgrammeOverview
        account={accounts.find((account) => account.role === 'manager')!}
        openRegistry={() => {}}
        openBatches={() => {}}
      />,
    );
    expect(screen.getByText('Programme performance')).toBeTruthy();
    expect(screen.getByText('BATCH-0002 · Cassava')).toBeTruthy();
    expect(screen.getByText('Physical discrepancy recorded')).toBeTruthy();
    expect(screen.getByText('Source review pending')).toBeTruthy();
  });
});
