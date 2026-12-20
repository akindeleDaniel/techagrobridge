import type {
  Cycle,
  DuplicateCase,
  EnrolmentDraft,
  EnrolmentInput,
  Farm,
  Farmer,
  FarmerKind,
  Product,
  ProductionUnit,
  ProgrammeData,
  RegistryActor,
} from './registryModels';

export const emptyEnrolment: EnrolmentInput = {
  eligible: false,
  authorised: false,
  name: '',
  location: '',
  phone: '',
  kind: '',
};
export const kindLabels: Record<FarmerKind, string> = {
  crop: 'Crop',
  livestock: 'Livestock',
  mixed: 'Mixed',
};

export type RegistryCommand =
  | { type: 'enrol'; input: EnrolmentInput }
  | { type: 'saveDraft'; draft: EnrolmentDraft }
  | { type: 'discardDraft' }
  | {
      type: 'resolve';
      id: string;
      status: 'distinct' | 'same' | 'clarification';
      reason: string;
    }
  | { type: 'registerCleared'; id: string }
  | {
      type: 'farm';
      farmerId: string;
      name: string;
      location: string;
      area: string;
      demoGps: boolean;
    }
  | {
      type: 'unit';
      farmId: string;
      name: string;
      product: Product;
      area: string;
      housing: string;
    }
  | {
      type: 'cycle';
      unitId: string;
      name: string;
      startDate: string;
      expectedHarvest: string;
      origin: string;
      count: string;
    }
  | { type: 'closeCycle'; id: string }
  | { type: 'sync' };

export type RegistryResult = {
  data: ProgrammeData;
  message: string;
  id?: string;
  duplicate?: boolean;
};

const normalized = (value: string) =>
  value.trim().toLowerCase().replace(/\s+/g, ' ');
const phoneKey = (value: string) =>
  value.replace(/\D/g, '').replace(/^234/, '0');
const requireText = (value: string, label: string, max = 100) => {
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > max)
    throw new Error(`${label} is required (maximum ${max} characters).`);
  return trimmed;
};
const positiveArea = (value: string, mandatory: boolean) => {
  if (!value.trim() && !mandatory) return null;
  const amount = Number(value);
  if (
    !/^\d+(\.\d{1,3})?$/.test(value.trim()) ||
    !Number.isFinite(amount) ||
    amount <= 0 ||
    amount > 100000
  )
    throw new Error(
      'Enter a positive area in hectares, up to three decimal places.',
    );
  return amount;
};
const dateValid = (value: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  !Number.isNaN(Date.parse(value)) &&
  new Date(value).toISOString().slice(0, 10) === value;

function nextId(prefix: string, rows: { id: string }[]) {
  return `${prefix}-${Math.max(0, ...rows.map((row) => Number(row.id.split('-').at(-1)) || 0)) + 1}`;
}

export function enquiryError(
  input: EnrolmentInput,
  step: number,
): string | null {
  if (step === 0) {
    if (!input.eligible)
      return 'Confirm the fictional programme eligibility check.';
    if (!input.authorised)
      return 'Record explicit authorisation before enrolment.';
  }
  if (step === 1) {
    if (!input.name.trim() || input.name.trim().length > 100)
      return 'Enter a farmer name (maximum 100 characters).';
    if (!input.location.trim() || input.location.trim().length > 100)
      return 'Enter the community or location.';
    if (
      input.phone.trim() &&
      (!/^[+\d\s()-]+$/.test(input.phone) ||
        !/^\d{7,15}$/.test(input.phone.replace(/\D/g, '')))
    )
      return 'Enter a valid demonstration contact number or leave it blank.';
  }
  if (step === 2 && !['crop', 'mixed', 'livestock'].includes(input.kind))
    return 'Select a farming classification.';
  return null;
}

export function visibleFarmers(
  data: ProgrammeData,
  actor: RegistryActor,
): Farmer[] {
  if (actor.role === 'collection') return [];
  return data.farmers.filter((farmer) =>
    actor.role === 'field'
      ? farmer.assignedTo === actor.id
      : farmer.syncStatus === 'synced',
  );
}

export function sharedProgramme(data: ProgrammeData): ProgrammeData {
  const farmers = data.farmers.filter((f) => f.syncStatus === 'synced');
  const farms = data.farms.filter(
    (f) =>
      f.syncStatus === 'synced' && farmers.some((p) => p.id === f.farmerId),
  );
  const units = data.units.filter(
    (u) => u.syncStatus === 'synced' && farms.some((f) => f.id === u.farmId),
  );
  const cycles = data.cycles
    .filter(
      (c) => c.syncStatus === 'synced' && units.some((u) => u.id === c.unitId),
    )
    .map((c) => ({ ...c, pendingClose: false }));
  return {
    ...data,
    farmers,
    farms,
    units,
    cycles,
    outputs: data.outputs
      .filter((output) => cycles.some((cycle) => cycle.id === output.cycleId))
      .map((output) =>
        output.versions
          ? {
              ...output,
              versions: output.versions.filter(
                (version) => version.syncStatus === 'synced',
              ),
            }
          : output,
      )
      .filter((output) => !output.versions || output.versions.length > 0),
    receipts: data.receipts.filter(
      (receipt) => (receipt.syncStatus ?? 'synced') === 'synced',
    ),
    duplicates: data.duplicates.filter((d) => d.syncStatus === 'synced'),
    enrolmentDrafts: {},
    visits: data.visits
      .filter((visit) => cycles.some((cycle) => cycle.id === visit.cycleId))
      .map((visit) => ({
        ...visit,
        versions: visit.versions.filter(
          (version) => version.syncStatus === 'synced',
        ),
      }))
      .filter((visit) => visit.versions.length > 0),
  };
}

export function visibleRegistry(
  data: ProgrammeData,
  actor: RegistryActor,
): ProgrammeData {
  if (actor.role === 'collection')
    return {
      ...data,
      farmers: [],
      farms: [],
      units: [],
      cycles: [],
      outputs: [],
      duplicates: [],
      enrolmentDrafts: {},
      visits: [],
    };
  if (actor.role !== 'field') return sharedProgramme(data);
  const farmers = visibleFarmers(data, actor);
  const farms = data.farms.filter((f) =>
    farmers.some((p) => p.id === f.farmerId),
  );
  const units = data.units.filter((u) => farms.some((f) => f.id === u.farmId));
  const cycles = data.cycles.filter((c) =>
    units.some((u) => u.id === c.unitId),
  );
  return {
    ...data,
    farmers,
    farms,
    units,
    cycles,
    outputs: data.outputs.filter((output) =>
      cycles.some((cycle) => cycle.id === output.cycleId),
    ),
    duplicates: data.duplicates.filter((d) => d.actorId === actor.id),
    enrolmentDrafts: {},
    visits: data.visits.filter(
      (visit) =>
        visit.officerId === actor.id &&
        cycles.some((cycle) => cycle.id === visit.cycleId),
    ),
  };
}

export function registryQueueCount(data: ProgrammeData, actor: RegistryActor) {
  const owned = visibleRegistry(data, actor);
  return (
    [
      ...owned.farmers,
      ...owned.farms,
      ...owned.units,
      ...owned.cycles,
      ...owned.duplicates,
    ].filter((item) => item.syncStatus === 'queued').length +
    owned.cycles.filter((c) => c.pendingClose && c.syncStatus === 'synced')
      .length +
    owned.visits.reduce(
      (sum, visit) =>
        sum +
        visit.versions.filter((version) => version.syncStatus === 'queued')
          .length,
      0,
    ) +
    owned.outputs.reduce(
      (sum, output) =>
        sum +
        (output.versions?.filter((version) => version.syncStatus === 'queued')
          .length ?? 0),
      0,
    )
  );
}

function validateEnrollment(input: EnrolmentInput) {
  for (let step = 0; step < 3; step++) {
    const error = enquiryError(input, step);
    if (error) throw new Error(error);
  }
}

function addFarmer(
  data: ProgrammeData,
  input: EnrolmentInput,
  actor: RegistryActor,
  now: string,
): RegistryResult {
  validateEnrollment(input);
  const id = nextId('farmer', data.farmers);
  const record: Farmer = {
    id,
    reference: `FMR-${id.split('-').at(-1)!.padStart(4, '0')}`,
    name: input.name.trim(),
    location: input.location.trim(),
    phone: input.phone.trim(),
    kind: input.kind as FarmerKind,
    assignedTo: actor.id,
    registeredAt: now,
    authorisation: {
      actorId: actor.id,
      at: now,
      purpose: 'Fictional programme participation',
    },
    syncStatus: 'queued',
  };
  const drafts = { ...data.enrolmentDrafts };
  delete drafts[actor.id];
  return {
    data: {
      ...data,
      farmers: [...data.farmers, record],
      enrolmentDrafts: drafts,
    },
    id,
    message: 'Farmer registered locally. Ready for demonstration sync.',
  };
}

export function applyRegistryCommand(
  data: ProgrammeData,
  actor: RegistryActor,
  command: RegistryCommand,
  now = new Date().toISOString(),
): RegistryResult {
  if (command.type === 'resolve') {
    if (actor.role !== 'supervisor')
      throw new Error(
        'Only the supervisor may resolve a duplicate investigation.',
      );
    const item = data.duplicates.find((d) => d.id === command.id);
    if (
      !item ||
      item.syncStatus !== 'synced' ||
      !['pending', 'clarification'].includes(item.status)
    )
      throw new Error('This investigation is not available for review.');
    if (
      item.matches.some(
        (id) =>
          !data.farmers.some((f) => f.id === id && f.syncStatus === 'synced'),
      )
    )
      throw new Error('A matching farmer has not been shared locally yet.');
    if (!['distinct', 'same', 'clarification'].includes(command.status))
      throw new Error('Invalid decision.');
    const reason = requireText(command.reason, 'Decision reason', 300);
    return {
      data: {
        ...data,
        duplicates: data.duplicates.map((d) =>
          d.id === item.id
            ? {
                ...d,
                status: command.status,
                decision: { actorId: actor.id, at: now, reason },
              }
            : d,
        ),
      },
      message: 'Duplicate decision saved locally.',
    };
  }
  if (actor.role !== 'field')
    throw new Error(
      'Only the assigned field officer can change registry records.',
    );

  const owned = visibleRegistry(data, actor);
  const farmerAccess = (id: string) => {
    const record = owned.farmers.find((f) => f.id === id);
    if (!record) throw new Error('This farmer is not assigned to you.');
    return record;
  };
  const farmAccess = (id: string) => {
    const record = owned.farms.find((f) => f.id === id);
    if (!record) throw new Error('This farm is not assigned to you.');
    return record;
  };
  const unitAccess = (id: string) => {
    const record = owned.units.find((u) => u.id === id);
    if (!record)
      throw new Error('This production unit is not assigned to you.');
    return record;
  };

  switch (command.type) {
    case 'saveDraft':
      if (
        !Number.isInteger(command.draft.step) ||
        command.draft.step < 0 ||
        command.draft.step > 2
      )
        throw new Error('Invalid enrolment draft step.');
      return {
        data: {
          ...data,
          enrolmentDrafts: {
            ...data.enrolmentDrafts,
            [actor.id]: {
              input: { ...command.draft.input },
              step: command.draft.step,
            },
          },
        },
        message: 'Private enrolment draft saved.',
      };
    case 'discardDraft': {
      const drafts = { ...data.enrolmentDrafts };
      delete drafts[actor.id];
      return {
        data: { ...data, enrolmentDrafts: drafts },
        message: 'Draft discarded.',
      };
    }
    case 'enrol': {
      const input = command.input;
      validateEnrollment(input);
      const matches = data.farmers.filter(
        (f) =>
          normalized(f.name) === normalized(input.name) ||
          (input.phone.trim() &&
            f.phone &&
            phoneKey(input.phone) === phoneKey(f.phone)),
      );
      const sameCase = data.duplicates.find(
        (d) =>
          d.actorId === actor.id &&
          normalized(d.input.name) === normalized(input.name) &&
          !['registered', 'same'].includes(d.status),
      );
      if (sameCase)
        throw new Error(
          'An investigation already exists. Open the duplicate cases in the registry.',
        );
      if (matches.length) {
        const item: DuplicateCase = {
          id: nextId('duplicate', data.duplicates),
          actorId: actor.id,
          input: { ...input },
          submittedAt: now,
          matches: matches.map((f) => f.id),
          status: 'pending',
          syncStatus: 'queued',
        };
        const drafts = { ...data.enrolmentDrafts };
        delete drafts[actor.id];
        return {
          data: {
            ...data,
            duplicates: [...data.duplicates, item],
            enrolmentDrafts: drafts,
          },
          message:
            'Possible duplicate flagged. Enrolment is blocked until supervisor review. Simulate sync to share the case.',
          duplicate: true,
        };
      }
      return addFarmer(data, input, actor, now);
    }
    case 'registerCleared': {
      const item = owned.duplicates.find(
        (d) => d.id === command.id && d.status === 'distinct',
      );
      if (!item)
        throw new Error('This applicant has not been cleared as distinct.');
      const additionalMatch = data.farmers.some(
        (f) =>
          !item.matches.includes(f.id) &&
          (normalized(f.name) === normalized(item.input.name) ||
            (item.input.phone.trim() &&
              f.phone &&
              phoneKey(item.input.phone) === phoneKey(f.phone))),
      );
      if (additionalMatch)
        throw new Error(
          'A new matching record exists. A fresh supervisor investigation is required.',
        );
      const result = addFarmer(data, item.input, actor, now);
      return {
        ...result,
        data: {
          ...result.data,
          duplicates: result.data.duplicates.map((d) =>
            d.id === item.id ? { ...d, status: 'registered' } : d,
          ),
        },
      };
    }
    case 'farm': {
      const farmer = farmerAccess(command.farmerId);
      const name = requireText(command.name, 'Farm name');
      if (
        owned.farms.some(
          (f) =>
            f.farmerId === farmer.id && normalized(f.name) === normalized(name),
        )
      )
        throw new Error(
          'A farm with that name already exists for this farmer.',
        );
      const location = requireText(command.location, 'Farm location');
      const id = nextId('farm', data.farms);
      const farm: Farm = {
        id,
        farmerId: farmer.id,
        name,
        location,
        areaHa: positiveArea(command.area, false),
        latitude: command.demoGps ? 9.25 : null,
        longitude: command.demoGps ? 7.45 : null,
        accuracy: command.demoGps ? 12 : null,
        locationSource: command.demoGps ? 'demo' : 'not-recorded',
        syncStatus: 'queued',
      };
      return {
        data: { ...data, farms: [...data.farms, farm] },
        id,
        message: 'Farm saved locally.',
      };
    }
    case 'unit': {
      const farm = farmAccess(command.farmId);
      if (!['Maize', 'Cassava', 'Eggs'].includes(command.product))
        throw new Error('Select a supported product.');
      const kind = command.product === 'Eggs' ? 'poultry' : 'crop';
      const name = requireText(command.name, 'Production unit name');
      if (
        owned.units.some(
          (u) =>
            u.farmId === farm.id && normalized(u.name) === normalized(name),
        )
      )
        throw new Error('A production unit with that name already exists.');
      const areaHa = kind === 'crop' ? positiveArea(command.area, true) : null;
      if (
        areaHa !== null &&
        farm.areaHa !== null &&
        data.units
          .filter((u) => u.farmId === farm.id && u.kind === 'crop')
          .reduce((sum, u) => sum + Math.round((u.areaHa ?? 0) * 1000), 0) +
          Math.round(areaHa * 1000) >
          Math.round(farm.areaHa * 1000)
      )
        throw new Error('Total crop plot area exceeds the recorded farm area.');
      const id = nextId('unit', data.units);
      const unit: ProductionUnit = {
        id,
        farmId: farm.id,
        name,
        kind,
        product: command.product,
        areaHa,
        housing:
          kind === 'poultry'
            ? requireText(command.housing, 'Housing system')
            : '',
        syncStatus: 'queued',
      };
      return {
        data: { ...data, units: [...data.units, unit] },
        id,
        message: 'Production unit saved locally.',
      };
    }
    case 'cycle': {
      const unit = unitAccess(command.unitId);
      if (
        data.cycles.some((c) => c.unitId === unit.id && c.status === 'active')
      )
        throw new Error('Complete the active cycle before starting another.');
      const name = requireText(command.name, 'Cycle name');
      if (!dateValid(command.startDate) || command.startDate > now.slice(0, 10))
        throw new Error(
          'Enter a valid start date (YYYY-MM-DD), not in the future.',
        );
      if (
        unit.kind === 'crop' &&
        command.expectedHarvest &&
        (!dateValid(command.expectedHarvest) ||
          command.expectedHarvest < command.startDate)
      )
        throw new Error('Expected harvest must be on or after the start date.');
      const count = Number(command.count);
      if (
        unit.kind === 'poultry' &&
        (!/^\d+$/.test(command.count) ||
          !Number.isSafeInteger(count) ||
          count <= 0 ||
          count > 1000000)
      )
        throw new Error('Enter a positive whole-number starting flock count.');
      const id = nextId('cycle', data.cycles);
      const cycle: Cycle = {
        id,
        unitId: unit.id,
        name,
        startDate: command.startDate,
        expectedHarvest: unit.kind === 'crop' ? command.expectedHarvest : '',
        origin:
          unit.kind === 'poultry'
            ? requireText(command.origin, 'Flock origin')
            : '',
        startingCount: unit.kind === 'poultry' ? count : null,
        status: 'active',
        syncStatus: 'queued',
      };
      return {
        data: { ...data, cycles: [...data.cycles, cycle] },
        id,
        message: 'Production cycle saved locally.',
      };
    }
    case 'closeCycle': {
      const item = owned.cycles.find((c) => c.id === command.id);
      if (!item || item.status !== 'active' || item.pendingClose)
        throw new Error('No accessible active cycle was found.');
      return {
        data: {
          ...data,
          cycles: data.cycles.map((c) =>
            c.id === item.id ? { ...c, pendingClose: true } : c,
          ),
        },
        message: 'Cycle completion queued. Historical records are retained.',
      };
    }
    case 'sync': {
      const mark = <T extends { id: string; syncStatus: 'queued' | 'synced' }>(
        rows: T[],
        eligible: T[],
      ): T[] =>
        rows.map((row) =>
          eligible.some((e) => e.id === row.id)
            ? { ...row, syncStatus: 'synced' }
            : row,
        );
      return {
        data: {
          ...data,
          farmers: mark(data.farmers, owned.farmers),
          farms: mark(data.farms, owned.farms),
          units: mark(data.units, owned.units),
          cycles: mark(data.cycles, owned.cycles).map((c) =>
            owned.cycles.some((o) => o.id === c.id) && c.pendingClose
              ? { ...c, status: 'closed', pendingClose: false }
              : c,
          ),
          duplicates: mark(data.duplicates, owned.duplicates),
        },
        message:
          'Demo sync complete. Records are shared locally; nothing was uploaded.',
      };
    }
  }
}
