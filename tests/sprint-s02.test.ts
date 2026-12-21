import { useConnectivityStore } from '@/stores/connectivityStore';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createProgrammeData } from '@/data/seed/programme';
import { decodeProgramme, encodeProgramme } from '@/data/registryPersistence';
import { getProgrammeMetrics } from '@/domain/programmeMetrics';
import {
  applyRegistryCommand,
  emptyEnrolment,
  registryQueueCount,
  sharedProgramme,
  visibleRegistry,
} from '@/domain/registryRules';
import { useAgricultureStore } from '@/stores/agricultureStore';
import { useSessionStore } from '@/stores/sessionStore';
import type { EnrolmentInput, RegistryActor } from '@/domain/registryModels';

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

const officer: RegistryActor = { id: 'staff-daniel', role: 'field' };
const other: RegistryActor = { id: 'staff-esther', role: 'field' };
const supervisor: RegistryActor = { id: 'staff-ibrahim', role: 'supervisor' };
const manager: RegistryActor = { id: 'staff-grace', role: 'manager' };
const input: EnrolmentInput = {
  eligible: true,
  authorised: true,
  name: 'Tola Adamu',
  location: 'Demo community',
  phone: '',
  kind: 'mixed',
};

describe('registry domain', () => {
  it('requires authorisation and restricts mutation to field officers', () => {
    const seed = createProgrammeData();
    expect(() =>
      applyRegistryCommand(seed, officer, {
        type: 'enrol',
        input: { ...emptyEnrolment, name: 'Test' },
      }),
    ).toThrow();
    expect(() =>
      applyRegistryCommand(seed, manager, { type: 'enrol', input }),
    ).toThrow();
    expect(() =>
      applyRegistryCommand(seed, officer, {
        type: 'farm',
        farmerId: 'farmer-2',
        name: 'Hidden farm',
        location: 'Demo',
        area: '1',
        demoGps: false,
      }),
    ).toThrow();
    expect(visibleRegistry(seed, officer).farmers.map((f) => f.id)).toEqual([
      'farmer-1',
      'farmer-3',
    ]);
  });

  it('preserves local-only scope until simulated sync, then derives totals', () => {
    const seed = createProgrammeData();
    const saved = applyRegistryCommand(seed, officer, { type: 'enrol', input });
    expect(saved.data.farmers).toHaveLength(4);
    expect(registryQueueCount(saved.data, officer)).toBe(1);
    expect(visibleRegistry(saved.data, other).farmers).toHaveLength(1);
    expect(getProgrammeMetrics(sharedProgramme(saved.data)).farmers).toBe(3);
    const synced = applyRegistryCommand(saved.data, officer, {
      type: 'sync',
    }).data;
    expect(getProgrammeMetrics(sharedProgramme(synced)).farmers).toBe(4);
    expect(registryQueueCount(synced, officer)).toBe(0);
    expect(seed.farmers).toHaveLength(3);
  });

  it('creates linked farm, unit and cycle and blocks overlapping cycles', () => {
    const seed = createProgrammeData();
    const farm = applyRegistryCommand(seed, officer, {
      type: 'farm',
      farmerId: 'farmer-3',
      name: 'New poultry farm',
      location: 'Demo zone',
      area: '1.5',
      demoGps: true,
    });
    const unit = applyRegistryCommand(farm.data, officer, {
      type: 'unit',
      farmId: farm.id!,
      name: 'House A',
      product: 'Eggs',
      area: '',
      housing: 'Deep litter',
    });
    const command = {
      type: 'cycle',
      unitId: unit.id!,
      name: 'Group A',
      startDate: '2026-01-01',
      expectedHarvest: '',
      origin: 'Demo stock',
      count: '200',
    } as const;
    const cycle = applyRegistryCommand(unit.data, officer, command);
    expect(() => applyRegistryCommand(cycle.data, officer, command)).toThrow(
      'active cycle',
    );
    const closed = applyRegistryCommand(cycle.data, officer, {
      type: 'closeCycle',
      id: cycle.id!,
    }).data;
    const synced = applyRegistryCommand(closed, officer, { type: 'sync' }).data;
    expect(synced.cycles.find((c) => c.id === cycle.id)?.status).toBe('closed');
    expect(
      applyRegistryCommand(synced, officer, command).data.cycles,
    ).toHaveLength(seed.cycles.length + 2);
  });

  it('blocks duplicate enrolment until a shared supervisor decision', () => {
    const seed = createProgrammeData();
    const result = applyRegistryCommand(seed, officer, {
      type: 'enrol',
      input: { ...input, name: 'Mary Adeyemi' },
    });
    expect(result.duplicate).toBe(true);
    expect(result.data.farmers).toHaveLength(3);
    expect(visibleRegistry(result.data, supervisor).duplicates).toHaveLength(0);
    const shared = applyRegistryCommand(result.data, officer, {
      type: 'sync',
    }).data;
    const id = shared.duplicates[0].id;
    const decision = {
      type: 'resolve',
      id,
      status: 'distinct',
      reason: 'Different fictional participant',
    } as const;
    expect(() => applyRegistryCommand(shared, officer, decision)).toThrow();
    const cleared = applyRegistryCommand(shared, supervisor, decision).data;
    const enrolled = applyRegistryCommand(cleared, officer, {
      type: 'registerCleared',
      id,
    });
    expect(enrolled.data.farmers).toHaveLength(4);
    expect(() =>
      applyRegistryCommand(enrolled.data, officer, {
        type: 'registerCleared',
        id,
      }),
    ).toThrow();
  });

  it('round trips a versioned snapshot and rejects broken relationships', () => {
    const seed = createProgrammeData();
    expect(decodeProgramme(encodeProgramme(seed))).toEqual(seed);
    expect(() =>
      decodeProgramme(
        encodeProgramme({
          ...seed,
          farms: [{ ...seed.farms[0], farmerId: 'missing' }],
        }),
      ),
    ).toThrow();
  });
});

describe('local persistence', () => {
  it('restores saved enrolment and blocks a stale account mutation', async () => {
    await AsyncStorage.clear();
    useSessionStore.setState({
      ready: true,
      accountId: officer.id,
      storageError: null,
    });
    useAgricultureStore.setState({
      ready: false,
      busy: false,
      storageError: null,
      data: createProgrammeData(),
    });
    await useAgricultureStore.getState().hydrate();
    const result = await useAgricultureStore
      .getState()
      .dispatch({ type: 'enrol', input }, officer.id);
    expect(result.ok).toBe(true);
    useAgricultureStore.setState({
      ready: false,
      busy: false,
      data: createProgrammeData(),
    });
    await useAgricultureStore.getState().hydrate();
    expect(useAgricultureStore.getState().data.farmers).toHaveLength(4);
    useSessionStore.setState({ accountId: other.id });
    expect(
      (
        await useAgricultureStore
          .getState()
          .dispatch({ type: 'sync' }, officer.id)
      ).ok,
    ).toBe(false);
  });
});
