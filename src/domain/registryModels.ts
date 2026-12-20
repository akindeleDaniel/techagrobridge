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
  officerId?: string;
  versions?: OutputVersion[];
};
export type OutputVersion = {
  number: number;
  date: string;
  quantity: number;
  entry: 'kg' | 'eggs' | 'trays';
  enteredQuantity: string;
  looseEggs: number;
  capturedAt: string;
  syncStatus: 'draft' | SyncStatus;
  reviewStatus: 'pending' | 'queried' | 'accepted' | 'rejected';
  correctionReason: string;
  decision?: {
    actorId: string;
    at: string;
    reason: string;
    outcome: 'queried' | 'accepted' | 'rejected';
  };
};
export type Receipt = {
  id: string;
  outputId: string;
  received: number;
  accepted: number;
  reference?: string;
  sourceVersion?: number;
  declared?: number;
  rejected?: number;
  context?: 'partial' | 'final' | 'unknown';
  receivedAt?: string;
  receiverId?: string;
  rejectionReason?: string;
  discrepancyReason?: string;
  correctionReason?: string;
  syncStatus?: SyncStatus;
  revisions?: ReceiptRevision[];
};
export type ReceiptRevision = Pick<
  Receipt,
  | 'received'
  | 'accepted'
  | 'rejected'
  | 'context'
  | 'receivedAt'
  | 'rejectionReason'
  | 'discrepancyReason'
> & { correctedAt: string; correctedBy: string; reason: string };
export type Batch = {
  id: string;
  reference: string;
  product: Product;
  status:
    | 'ready'
    | 'discrepancy'
    | 'review-pending'
    | 'open'
    | 'reconciled'
    | 'closed';
  unit?: 'g' | 'eggs';
  createdAt?: string;
  createdBy?: string;
  physicalQuantity?: number;
  discrepancyReason?: string;
  legacyReviewHold?: boolean;
  history?: BatchEvent[];
  closure?: {
    at: string;
    actorId: string;
    quantity: number;
    sources: {
      allocationId: string;
      receiptId: string;
      quantity: number;
      outputId: string;
      sourceVersion: number;
      effectiveSourceVersion: number;
    }[];
  };
};
export type BatchEvent = {
  type:
    | 'created'
    | 'allocated'
    | 'removed'
    | 'physical'
    | 'reconciled'
    | 'returned'
    | 'closed';
  actorId: string;
  at: string;
  reason: string;
  quantity?: number;
  receiptId?: string;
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

export type LivestockEvent = {
  id: string;
  kind: 'observed' | 'addition' | 'death' | 'removal' | 'transfer';
  count: number;
  reason: string;
  targetCycleId: string;
};

export type VisitContent = {
  date: string;
  time: string;
  visitType: string;
  observations: string;
  issues: string;
  nextAction: string;
  cropActivities: string[];
  livestockEvents: LivestockEvent[];
  evidence: { label: string; source: 'demo' }[];
  location: { label: string; source: 'demo' | 'not-recorded' };
};

export type VisitVersion = {
  number: number;
  content: VisitContent;
  capturedAt: string;
  syncStatus: 'draft' | SyncStatus;
  reviewStatus: 'pending' | 'queried' | 'accepted' | 'rejected';
  assurance: 'declared' | 'captured' | 'reviewed';
  correctionReason: string;
  decision?: {
    actorId: string;
    at: string;
    reason: string;
    outcome: 'queried' | 'accepted' | 'rejected';
  };
};

export type FieldVisit = {
  id: string;
  cycleId: string;
  officerId: string;
  versions: VisitVersion[];
};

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
  visits: FieldVisit[];
};

export type RegistryActor = {
  id: string;
  role: 'field' | 'supervisor' | 'collection' | 'manager';
};
