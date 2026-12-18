export type SyncStatus = 'queued' | 'synced';

export type FarmerKind = 'crop' | 'livestock' | 'mixed';
export type Product = 'Maize' | 'Cassava' | 'Eggs';

export type Farmer = {
  id: string;
  reference: string;
  name: string;
  kind: FarmerKind;
  assignedTo: string;
  location: string;
  phone: string;
  registeredAt: string;
  authorisation: { actorId: string; at: string; purpose: string };
  syncStatus: SyncStatus;
};

export type Farm = {
  id: string;
  farmerId: string;
  name: string;
  location: string;
  areaHa: number | null;
  latitude: number | null;
  longitude: number | null;
  accuracy: number | null;
  locationSource: 'not-recorded' | 'demo';
  syncStatus: SyncStatus;
};

export type ProductionUnit = {
  id: string;
  farmId: string;
  name: string;
  kind: 'crop' | 'poultry';
  product: Product;
  areaHa: number | null;
  housing: string;
  syncStatus: SyncStatus;
};

export type Cycle = {
  id: string;
  unitId: string;
  name: string;
  status: 'active' | 'closed';
  startDate: string;
  expectedHarvest: string;
  pendingClose?: boolean;
  origin: string;
  startingCount: number | null;
  syncStatus: SyncStatus;
};

export type Output = {
  id: string;
  cycleId: string;
  quantity: number;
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
  product: Product;
  status: 'ready' | 'discrepancy' | 'review-pending';
};
export type Allocation = {
  id: string;
  batchId: string;
  receiptId: string;
  quantity: number;
};

export type EnrolmentInput = {
  eligible: boolean;
  authorised: boolean;
  name: string;
  location: string;
  phone: string;
  kind: FarmerKind | '';
};

export type DuplicateCase = {
  id: string;
  actorId: string;
  input: EnrolmentInput;
  submittedAt: string;
  matches: string[];
  status: 'pending' | 'distinct' | 'same' | 'clarification' | 'registered';
  decision?: { actorId: string; at: string; reason: string };
  syncStatus: SyncStatus;
};

export type EnrolmentDraft = { input: EnrolmentInput; step: number };

export type ProgrammeData = {
  farmers: Farmer[];
  farms: Farm[];
  units: ProductionUnit[];
  cycles: Cycle[];
  outputs: Output[];
  receipts: Receipt[];
  batches: Batch[];
  allocations: Allocation[];
  duplicates: DuplicateCase[];
  enrolmentDrafts: Record<string, EnrolmentDraft>;
};

export type RegistryActor = {
  id: string;
  role: 'field' | 'supervisor' | 'collection' | 'manager';
};
