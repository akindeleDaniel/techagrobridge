import type { ProgrammeData, RegistryActor } from './registryModels';
import { outputOfficer } from './outputRules';

type QueueKind =
  | 'farmer'
  | 'investigation'
  | 'farm'
  | 'unit'
  | 'cycle'
  | 'visit'
  | 'output'
  | 'receipt'
  | 'cycle-close';
export type SyncQueueItem = {
  key: string;
  kind: QueueKind;
  id: string;
  version?: number;
  ownerId: string;
  label: string;
  blocked: string | null;
};

// Queue metadata is derived from the existing persisted flags, never a second queue.
export function syncQueue(
  data: ProgrammeData,
  actor?: RegistryActor,
): SyncQueueItem[] {
  const queue: SyncQueueItem[] = [];
  const farmerForFarm = (id: string) =>
    data.farmers.find(
      (farmer) =>
        farmer.id === data.farms.find((farm) => farm.id === id)?.farmerId,
    );
  const farmerForUnit = (id: string) =>
    farmerForFarm(data.units.find((unit) => unit.id === id)?.farmId ?? '');
  const farmerForCycle = (id: string) =>
    farmerForUnit(data.cycles.find((cycle) => cycle.id === id)?.unitId ?? '');
  const held = (id: string) => {
    const farmer = data.farmers.find((item) => item.id === id);
    return (
      !!farmer &&
      data.duplicates.some(
        (item) =>
          item.actorId === farmer.assignedTo &&
          ['pending', 'clarification', 'same'].includes(item.status) &&
          item.input.name.trim().toLowerCase() ===
            farmer.name.trim().toLowerCase() &&
          !item.matches.includes(farmer.id),
      )
    );
  };
  const parentIssue = (parent: { syncStatus: string } | undefined) =>
    !parent
      ? 'Parent record is unavailable.'
      : parent.syncStatus !== 'synced'
        ? 'Waiting for the parent record to be shared locally.'
        : null;
  const farmerIssue = (farmer: ProgrammeData['farmers'][number] | undefined) =>
    parentIssue(farmer) ??
    (farmer && held(farmer.id) ? 'Waiting for farmer clearance.' : null);
  const farmIssue = (id: string) =>
    parentIssue(data.farms.find((item) => item.id === id)) ??
    farmerIssue(farmerForFarm(id));
  const unitIssue = (id: string) => {
    const unit = data.units.find((item) => item.id === id);
    return parentIssue(unit) ?? farmIssue(unit?.farmId ?? '');
  };
  const cycleIssue = (id: string) => {
    const cycle = data.cycles.find((item) => item.id === id);
    return parentIssue(cycle) ?? unitIssue(cycle?.unitId ?? '');
  };
  const add = (
    kind: QueueKind,
    id: string,
    ownerId: string,
    label: string,
    blocked: string | null,
    version?: number,
  ) =>
    queue.push({
      key: `${kind}:${id}${version === undefined ? '' : `:v${version}`}`,
      kind,
      id,
      ownerId,
      label,
      blocked: ownerId
        ? blocked
        : 'The owning staff assignment is unavailable.',
      version,
    });
  for (const farmer of data.farmers.filter(
    (item) => item.syncStatus === 'queued',
  ))
    add(
      'farmer',
      farmer.id,
      farmer.assignedTo,
      farmer.reference,
      held(farmer.id)
        ? 'A duplicate investigation must be resolved first.'
        : null,
    );
  for (const item of data.duplicates.filter(
    (entry) => entry.syncStatus === 'queued',
  ))
    add(
      'investigation',
      item.id,
      item.actorId,
      `Investigation · ${item.input.name}`,
      null,
    );
  for (const farm of data.farms.filter(
    (item) => item.syncStatus === 'queued',
  )) {
    const farmer = farmerForFarm(farm.id);
    add(
      'farm',
      farm.id,
      farmer?.assignedTo ?? '',
      farm.name,
      farmerIssue(farmer),
    );
  }
  for (const unit of data.units.filter((item) => item.syncStatus === 'queued'))
    add(
      'unit',
      unit.id,
      farmerForUnit(unit.id)?.assignedTo ?? '',
      unit.name,
      farmIssue(unit.farmId),
    );
  for (const cycle of data.cycles.filter(
    (item) => item.syncStatus === 'queued',
  ))
    add(
      'cycle',
      cycle.id,
      farmerForCycle(cycle.id)?.assignedTo ?? '',
      cycle.name,
      unitIssue(cycle.unitId),
    );
  for (const visit of data.visits) {
    for (const version of visit.versions.filter(
      (item) => item.syncStatus === 'queued',
    )) {
      const targetIssue = version.content.livestockEvents
        .filter((event) => event.kind === 'transfer')
        .map((event) => cycleIssue(event.targetCycleId))
        .find(Boolean);
      add(
        'visit',
        visit.id,
        visit.officerId,
        `${visit.id} · version ${version.number}`,
        cycleIssue(visit.cycleId) ??
          targetIssue ??
          (visit.versions.some(
            (item) =>
              item.number < version.number && item.syncStatus === 'queued',
          )
            ? 'Waiting for an earlier submitted version.'
            : null),
        version.number,
      );
    }
  }
  for (const output of data.outputs) {
    for (const version of output.versions?.filter(
      (item) => item.syncStatus === 'queued',
    ) ?? [])
      add(
        'output',
        output.id,
        outputOfficer(data, output),
        `${output.id} · version ${version.number}`,
        cycleIssue(output.cycleId) ??
          (output.versions!.some(
            (item) =>
              item.number < version.number && item.syncStatus === 'queued',
          )
            ? 'Waiting for an earlier submitted version.'
            : null),
        version.number,
      );
  }
  for (const receipt of data.receipts.filter(
    (item) => item.syncStatus === 'queued',
  )) {
    const output = data.outputs.find((item) => item.id === receipt.outputId);
    const original = output?.versions
      ? output.versions.find(
          (version) => version.number === (receipt.sourceVersion ?? 1),
        )
      : output;
    const sourceIssue = !original
      ? 'Original source version is unavailable.'
      : 'syncStatus' in original && original.syncStatus !== 'synced'
        ? 'Waiting for the original submitted source version.'
        : null;
    add(
      'receipt',
      receipt.id,
      receipt.receiverId ?? '',
      receipt.reference ?? receipt.id,
      sourceIssue ??
        (output ? cycleIssue(output.cycleId) : 'Source output is unavailable.'),
    );
  }
  for (const cycle of data.cycles.filter((item) => item.pendingClose)) {
    const childQueued =
      data.visits.some(
        (visit) =>
          visit.cycleId === cycle.id &&
          visit.versions.some((version) => version.syncStatus === 'queued'),
      ) ||
      data.outputs.some(
        (output) =>
          output.cycleId === cycle.id &&
          output.versions?.some((version) => version.syncStatus === 'queued'),
      );
    add(
      'cycle-close',
      cycle.id,
      farmerForCycle(cycle.id)?.assignedTo ?? '',
      `Complete · ${cycle.name}`,
      cycleIssue(cycle.id) ??
        (childQueued ? 'Waiting for submitted cycle records.' : null),
    );
  }
  return actor
    ? queue.filter(
        (item) =>
          (actor.role === 'field' || actor.role === 'collection') &&
          item.ownerId === actor.id,
      )
    : queue;
}

function shareItem(data: ProgrammeData, item: SyncQueueItem): ProgrammeData {
  switch (item.kind) {
    case 'farmer':
      return {
        ...data,
        farmers: data.farmers.map((record) =>
          record.id === item.id ? { ...record, syncStatus: 'synced' } : record,
        ),
      };
    case 'investigation':
      return {
        ...data,
        duplicates: data.duplicates.map((record) =>
          record.id === item.id ? { ...record, syncStatus: 'synced' } : record,
        ),
      };
    case 'farm':
      return {
        ...data,
        farms: data.farms.map((record) =>
          record.id === item.id ? { ...record, syncStatus: 'synced' } : record,
        ),
      };
    case 'unit':
      return {
        ...data,
        units: data.units.map((record) =>
          record.id === item.id ? { ...record, syncStatus: 'synced' } : record,
        ),
      };
    case 'cycle':
      return {
        ...data,
        cycles: data.cycles.map((record) =>
          record.id === item.id ? { ...record, syncStatus: 'synced' } : record,
        ),
      };
    case 'cycle-close':
      return {
        ...data,
        cycles: data.cycles.map((record) =>
          record.id === item.id
            ? { ...record, status: 'closed', pendingClose: false }
            : record,
        ),
      };
    case 'visit':
      return {
        ...data,
        visits: data.visits.map((record) =>
          record.id === item.id
            ? {
                ...record,
                versions: record.versions.map((version) =>
                  version.number === item.version
                    ? { ...version, syncStatus: 'synced' }
                    : version,
                ),
              }
            : record,
        ),
      };
    case 'output':
      return {
        ...data,
        outputs: data.outputs.map((record) =>
          record.id === item.id
            ? {
                ...record,
                versions: record.versions?.map((version) =>
                  version.number === item.version
                    ? { ...version, syncStatus: 'synced' }
                    : version,
                ),
              }
            : record,
        ),
      };
    case 'receipt':
      return {
        ...data,
        receipts: data.receipts.map((record) =>
          record.id === item.id ? { ...record, syncStatus: 'synced' } : record,
        ),
      };
  }
}

export function applySimulatedSync(data: ProgrammeData, actor?: RegistryActor) {
  let next = data;
  const processed: string[] = [];
  const limit = syncQueue(data, actor).length;
  for (let index = 0; index < limit; index++) {
    const item = syncQueue(next, actor).find((entry) => !entry.blocked);
    if (!item) break;
    next = shareItem(next, item);
    processed.push(item.key);
  }
  return { data: next, processed, remaining: syncQueue(next, actor) };
}
