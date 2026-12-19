import type {
  Farmer,
  Farm,
  ProductionUnit,
  Cycle,
  Output,
  Receipt,
  Batch,
  Allocation,
  ProgrammeData,
} from '@/domain/registryModels';
export type {
  Farmer,
  Farm,
  ProductionUnit,
  Cycle,
  Output,
  Receipt,
  Batch,
  Allocation,
} from '@/domain/registryModels';

const farmerBase: Pick<Farmer, 'phone' | 'registeredAt' | 'syncStatus'> = {
  phone: '',
  registeredAt: '',
  syncStatus: 'synced',
};

export const farmers: Farmer[] = [
  {
    ...farmerBase,
    id: 'farmer-1',
    reference: 'FMR-0001',
    name: 'Adebayo Musa',
    kind: 'crop',
    assignedTo: 'staff-daniel',
    location: 'North pilot zone',
    authorisation: {
      actorId: 'staff-daniel',
      at: '',
      purpose: 'Fictional programme participation',
    },
  },
  {
    ...farmerBase,
    id: 'farmer-2',
    assignedTo: 'staff-esther',
    location: 'Greenfield community',
    authorisation: {
      actorId: 'staff-esther',
      at: '',
      purpose: 'Fictional programme participation',
    },
    reference: 'FMR-0002',
    name: 'Mary Adeyemi',
    kind: 'mixed',
  },
  {
    ...farmerBase,
    id: 'farmer-3',
    assignedTo: 'staff-daniel',
    location: 'North pilot zone',
    authorisation: {
      actorId: 'staff-daniel',
      at: '',
      purpose: 'Fictional programme participation',
    },
    reference: 'FMR-0003',
    name: 'Joseph Nwosu',
    kind: 'livestock',
  },
];
const farmBase = {
  latitude: null,
  longitude: null,
  accuracy: null,
  locationSource: 'not-recorded',
  syncStatus: 'synced',
} as const;
export const farms: Farm[] = [
  {
    ...farmBase,
    id: 'farm-1',
    farmerId: 'farmer-1',
    name: 'North Farm',
    location: 'North pilot zone',
    areaHa: 2,
  },
  {
    ...farmBase,
    id: 'farm-2',
    farmerId: 'farmer-2',
    name: 'Greenfield Farm',
    location: 'Greenfield community',
    areaHa: 3,
  },
];
export const units: ProductionUnit[] = [
  {
    name: 'Maize plot A',
    areaHa: 2,
    housing: '',
    syncStatus: 'synced',
    id: 'unit-1',
    farmId: 'farm-1',
    kind: 'crop',
    product: 'Maize',
  },
  {
    name: 'Maize plot B',
    areaHa: 1,
    housing: '',
    syncStatus: 'synced',
    id: 'unit-2',
    farmId: 'farm-2',
    kind: 'crop',
    product: 'Maize',
  },
  {
    name: 'Cassava plot C',
    areaHa: 1.5,
    housing: '',
    syncStatus: 'synced',
    id: 'unit-3',
    farmId: 'farm-2',
    kind: 'crop',
    product: 'Cassava',
  },
  {
    name: 'Layer house A',
    areaHa: null,
    housing: 'Deep litter',
    syncStatus: 'synced',
    id: 'unit-4',
    farmId: 'farm-2',
    kind: 'poultry',
    product: 'Eggs',
  },
  {
    name: 'Layer house B',
    areaHa: null,
    housing: 'Deep litter',
    syncStatus: 'synced',
    id: 'unit-5',
    farmId: 'farm-2',
    kind: 'poultry',
    product: 'Eggs',
  },
];
export const cycles: Cycle[] = units.map((unit, index) => ({
  id: `cycle-${index + 1}`,
  unitId: unit.id,
  status: 'active',
  name: unit.kind === 'crop' ? 'Current crop season' : 'Layer production group',
  startDate: '',
  expectedHarvest: '',
  origin: unit.kind === 'poultry' ? 'Fictional opening flock' : '',
  startingCount: unit.kind === 'poultry' ? (index === 3 ? 200 : 150) : null,
  syncStatus: 'synced',
}));
export const outputs: Output[] = [
  { id: 'output-1', cycleId: 'cycle-1', quantity: 500_000, unit: 'g' },
  { id: 'output-2', cycleId: 'cycle-2', quantity: 400_000, unit: 'g' },
  { id: 'output-3', cycleId: 'cycle-3', quantity: 300_000, unit: 'g' },
  { id: 'output-4', cycleId: 'cycle-4', quantity: 210, unit: 'eggs' },
  { id: 'output-5', cycleId: 'cycle-5', quantity: 180, unit: 'eggs' },
];
export const receipts: Receipt[] = [
  {
    id: 'receipt-1',
    outputId: 'output-1',
    received: 480_000,
    accepted: 470_000,
  },
  {
    id: 'receipt-2',
    outputId: 'output-2',
    received: 200_000,
    accepted: 190_000,
  },
  {
    id: 'receipt-3',
    outputId: 'output-3',
    received: 250_000,
    accepted: 240_000,
  },
  { id: 'receipt-4', outputId: 'output-4', received: 90, accepted: 90 },
  { id: 'receipt-5', outputId: 'output-5', received: 90, accepted: 90 },
  {
    id: 'receipt-6',
    outputId: 'output-2',
    received: 100_000,
    accepted: 100_000,
  },
];
export const batches: Batch[] = [
  { id: 'batch-1', reference: 'BATCH-0001', product: 'Maize', status: 'ready' },
  {
    id: 'batch-2',
    reference: 'BATCH-0002',
    product: 'Cassava',
    status: 'discrepancy',
  },
  {
    id: 'batch-3',
    reference: 'BATCH-0003',
    product: 'Eggs',
    status: 'review-pending',
  },
];
export const allocations: Allocation[] = [
  {
    id: 'allocation-1',
    batchId: 'batch-1',
    receiptId: 'receipt-1',
    quantity: 470_000,
  },
  {
    id: 'allocation-2',
    batchId: 'batch-1',
    receiptId: 'receipt-2',
    quantity: 190_000,
  },
  {
    id: 'allocation-3',
    batchId: 'batch-2',
    receiptId: 'receipt-3',
    quantity: 240_000,
  },
  {
    id: 'allocation-4',
    batchId: 'batch-3',
    receiptId: 'receipt-4',
    quantity: 90,
  },
  {
    id: 'allocation-5',
    batchId: 'batch-3',
    receiptId: 'receipt-5',
    quantity: 90,
  },
];

// Create stable dates once at first launch; persisted records are never reseeded on reopen.
export function createProgrammeData(now = new Date()): ProgrammeData {
  const earlier = new Date(now.getTime() - 90 * 86400000).toISOString();
  return {
    farmers: farmers.map((farmer) => ({
      ...farmer,
      registeredAt: earlier,
      authorisation: { ...farmer.authorisation, at: earlier },
    })),
    farms: farms.map((farm) => ({ ...farm })),
    units: units.map((unit) => ({ ...unit })),
    cycles: cycles.map((cycle) => ({
      ...cycle,
      startDate: earlier.slice(0, 10),
    })),
    outputs: outputs.map((output) => ({ ...output })),
    receipts: receipts.map((receipt) => ({ ...receipt })),
    batches: batches.map((batch) => ({ ...batch })),
    allocations: allocations.map((allocation) => ({ ...allocation })),
    duplicates: [],
    enrolmentDrafts: {},
    visits: [
      {
        id: 'visit-1',
        cycleId: 'cycle-1',
        officerId: 'staff-daniel',
        versions: [
          {
            number: 1,
            capturedAt: earlier,
            syncStatus: 'synced',
            reviewStatus: 'accepted',
            assurance: 'reviewed',
            correctionReason: '',
            decision: {
              actorId: 'staff-ibrahim',
              at: earlier,
              reason: 'Routine visit reviewed.',
              outcome: 'accepted',
            },
            content: {
              date: earlier.slice(0, 10),
              time: '09:00',
              visitType: 'Routine',
              observations: 'Maize stand inspected.',
              issues: '',
              nextAction: 'Revisit the plot.',
              cropActivities: ['Crop inspection'],
              livestockEvents: [],
              evidence: [],
              location: {
                label: 'No location recorded',
                source: 'not-recorded',
              },
            },
          },
        ],
      },
      {
        id: 'visit-2',
        cycleId: 'cycle-4',
        officerId: 'staff-esther',
        versions: [
          {
            number: 1,
            capturedAt: earlier,
            syncStatus: 'synced',
            reviewStatus: 'queried',
            assurance: 'reviewed',
            correctionReason: '',
            decision: {
              actorId: 'staff-ibrahim',
              at: earlier,
              reason: 'Clarify the observed flock count.',
              outcome: 'queried',
            },
            content: {
              date: earlier.slice(0, 10),
              time: '10:30',
              visitType: 'Routine',
              observations: 'Layer house inspected.',
              issues: 'Count requires confirmation.',
              nextAction: 'Confirm the observed count.',
              cropActivities: [],
              livestockEvents: [
                {
                  id: 'event-1',
                  kind: 'observed',
                  count: 200,
                  reason: '',
                  targetCycleId: '',
                },
              ],
              evidence: [],
              location: {
                label: 'No location recorded',
                source: 'not-recorded',
              },
            },
          },
        ],
      },
    ],
  };
}
