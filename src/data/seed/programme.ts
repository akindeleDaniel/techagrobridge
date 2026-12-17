export type Farmer = {
  id: string;
  reference: string;
  name: string;
  kind: 'crop' | 'mixed' | 'livestock';
};
export type Farm = { id: string; farmerId: string; name: string };
export type ProductionUnit = {
  id: string;
  farmId: string;
  kind: 'crop' | 'poultry';
  product: 'Maize' | 'Cassava' | 'Eggs';
};
export type Cycle = { id: string; unitId: string; status: 'active' | 'closed' };
export type Output = {
  id: string;
  cycleId: string;
  quantity: number;
  // Internal crop quantities are integer grams. Egg quantities are whole eggs.
  unit: 'g' | 'eggs';
};
export type Receipt = {
  id: string;
  outputId: string;
  received: number;
  accepted: number;
};
export type Batch = {
  id: string;
  reference: string;
  product: ProductionUnit['product'];
  status: 'ready' | 'discrepancy' | 'review-pending';
};
export type Allocation = {
  id: string;
  batchId: string;
  receiptId: string;
  quantity: number;
};

export const farmers: Farmer[] = [
  { id: 'farmer-1', reference: 'FMR-0001', name: 'Adebayo Musa', kind: 'crop' },
  {
    id: 'farmer-2',
    reference: 'FMR-0002',
    name: 'Mary Adeyemi',
    kind: 'mixed',
  },
  {
    id: 'farmer-3',
    reference: 'FMR-0003',
    name: 'Joseph Nwosu',
    kind: 'livestock',
  },
];
export const farms: Farm[] = [
  { id: 'farm-1', farmerId: 'farmer-1', name: 'North Farm' },
  { id: 'farm-2', farmerId: 'farmer-2', name: 'Greenfield Farm' },
];
export const units: ProductionUnit[] = [
  { id: 'unit-1', farmId: 'farm-1', kind: 'crop', product: 'Maize' },
  { id: 'unit-2', farmId: 'farm-2', kind: 'crop', product: 'Maize' },
  { id: 'unit-3', farmId: 'farm-2', kind: 'crop', product: 'Cassava' },
  { id: 'unit-4', farmId: 'farm-2', kind: 'poultry', product: 'Eggs' },
  { id: 'unit-5', farmId: 'farm-2', kind: 'poultry', product: 'Eggs' },
];
export const cycles: Cycle[] = units.map((unit, index) => ({
  id: `cycle-${index + 1}`,
  unitId: unit.id,
  status: 'active',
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
