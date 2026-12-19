import type {
  FieldVisit,
  LivestockEvent,
  ProgrammeData,
  RegistryActor,
  VisitContent,
  VisitVersion,
} from './registryModels';
import { visibleRegistry } from './registryRules';

export type FieldCommand =
  | {
      type: 'saveVisit';
      id?: string;
      cycleId: string;
      content: VisitContent;
      submit: boolean;
      correctionReason: string;
    }
  | {
      type: 'reviewVisit';
      id: string;
      outcome: 'accepted' | 'queried' | 'rejected';
      reason: string;
    };

export const emptyVisitContent = (): VisitContent => ({
  date: new Date().toISOString().slice(0, 10),
  time: '09:00',
  visitType: 'Routine',
  observations: '',
  issues: '',
  nextAction: '',
  cropActivities: [],
  livestockEvents: [],
  evidence: [],
  location: { label: 'No location recorded', source: 'not-recorded' },
});

export const latestVersion = (visit: FieldVisit) =>
  visit.versions[visit.versions.length - 1];

export function effectiveVersion(
  visit: FieldVisit,
  perspective: 'reported' | 'accepted',
): VisitVersion | undefined {
  const accepted = [...visit.versions]
    .reverse()
    .find((v) => v.syncStatus === 'synced' && v.reviewStatus === 'accepted');
  if (perspective === 'accepted') return accepted;
  const latest = latestVersion(visit);
  if (latest.syncStatus === 'synced' && latest.reviewStatus === 'rejected')
    return accepted;
  return (
    [...visit.versions]
      .reverse()
      .find(
        (v) => v.syncStatus === 'synced' && v.reviewStatus !== 'rejected',
      ) ?? accepted
  );
}

export function visibleVisits(
  data: ProgrammeData,
  actor: RegistryActor,
): FieldVisit[] {
  if (actor.role === 'collection') return [];
  const accessible = new Set(
    visibleRegistry(data, actor).cycles.map((cycle) => cycle.id),
  );
  return data.visits
    .filter(
      (visit) =>
        accessible.has(visit.cycleId) &&
        (actor.role !== 'field' || visit.officerId === actor.id) &&
        (actor.role === 'field' ||
          visit.versions.some((v) => v.syncStatus === 'synced')),
    )
    .map((visit) =>
      actor.role === 'field'
        ? visit
        : {
            ...visit,
            versions: visit.versions.filter((v) => v.syncStatus === 'synced'),
          },
    );
}

function validateContent(
  data: ProgrammeData,
  actor: RegistryActor,
  cycleId: string,
  content: VisitContent,
  now: string,
) {
  const cycle = visibleRegistry(data, actor).cycles.find(
    (c) => c.id === cycleId,
  );
  if (!cycle) throw new Error('This production cycle is not assigned to you.');
  if (cycle.status !== 'active')
    throw new Error('This production cycle is no longer active.');
  const unit = data.units.find((u) => u.id === cycle.unitId)!;
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(content.date) ||
    Number.isNaN(Date.parse(content.date)) ||
    new Date(content.date).toISOString().slice(0, 10) !== content.date ||
    content.date < cycle.startDate ||
    content.date > now.slice(0, 10)
  )
    throw new Error('Enter a valid visit date within the active cycle.');
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(content.time))
    throw new Error('Enter time as HH:MM.');
  if (
    !content.visitType.trim() ||
    !content.observations.trim() ||
    !content.nextAction.trim()
  )
    throw new Error('Visit type, observations and next action are required.');
  if (
    [
      content.visitType,
      content.observations,
      content.issues,
      content.nextAction,
      ...content.cropActivities,
    ].some((value) => value.length > 300)
  )
    throw new Error('A visit field exceeds 300 characters.');
  if (unit.kind === 'crop' && content.livestockEvents.length)
    throw new Error('Livestock events require a livestock cycle.');
  if (unit.kind === 'poultry' && content.cropActivities.length)
    throw new Error('Crop activities require a crop cycle.');
  if (content.location.source === 'demo' && !content.location.label.trim())
    throw new Error('Label the fictional demonstration location.');
  if (
    content.evidence.some(
      (item) => item.source !== 'demo' || !item.label.trim(),
    )
  )
    throw new Error('Demonstration evidence needs a label.');
  for (const event of content.livestockEvents) {
    if (
      !Number.isSafeInteger(event.count) ||
      event.count < 0 ||
      (event.kind !== 'observed' && event.count === 0)
    )
      throw new Error('Enter a valid positive whole-number movement.');
    if (event.kind === 'death' && !event.reason.trim())
      throw new Error('A reason is required for each death.');
    if (event.kind === 'transfer') {
      const target = visibleRegistry(data, actor).cycles.find(
        (c) => c.id === event.targetCycleId && c.status === 'active',
      );
      const targetUnit = data.units.find((u) => u.id === target?.unitId);
      if (
        !target ||
        target.id === cycle.id ||
        content.date < target.startDate ||
        !targetUnit ||
        targetUnit.kind !== 'poultry' ||
        targetUnit.product !== unit.product ||
        targetUnit.farmId !== unit.farmId
      )
        throw new Error(
          'Select a compatible accessible active group on the same farm.',
        );
    }
  }
}

type Movement = {
  date: string;
  at: string;
  order: number;
  cycleId: string;
  change: number;
};
export function population(
  data: ProgrammeData,
  cycleId: string,
  perspective: 'reported' | 'accepted',
): number {
  const cycle = data.cycles.find((c) => c.id === cycleId);
  if (!cycle || cycle.startingCount === null)
    throw new Error('A livestock cycle is required.');
  const movements = collectMovements(data, perspective).filter(
    (m) => m.cycleId === cycleId,
  );
  return cycle.startingCount + movements.reduce((sum, m) => sum + m.change, 0);
}

function collectMovements(
  data: ProgrammeData,
  perspective: 'reported' | 'accepted',
): Movement[] {
  const movements: Movement[] = [];
  data.visits.forEach((visit) => {
    const version = effectiveVersion(visit, perspective);
    if (!version) return;
    version.content.livestockEvents.forEach((event: LivestockEvent, index) => {
      const base = {
        date: version.content.date,
        at: version.content.time,
        order: index,
      };
      const change =
        event.kind === 'addition'
          ? event.count
          : event.kind === 'death' ||
              event.kind === 'removal' ||
              event.kind === 'transfer'
            ? -event.count
            : 0;
      movements.push({ ...base, cycleId: visit.cycleId, change });
      if (event.kind === 'transfer')
        movements.push({
          ...base,
          cycleId: event.targetCycleId,
          change: event.count,
        });
    });
  });
  return movements.sort(
    (a, b) =>
      `${a.date}T${a.at}`.localeCompare(`${b.date}T${b.at}`) ||
      a.order - b.order,
  );
}

function validateBalances(
  data: ProgrammeData,
  perspective: 'reported' | 'accepted',
) {
  const balances = new Map(
    data.cycles
      .filter((c) => c.startingCount !== null)
      .map((c) => [c.id, c.startingCount!]),
  );
  for (const movement of collectMovements(data, perspective)) {
    const next = (balances.get(movement.cycleId) ?? 0) + movement.change;
    if (next < 0)
      throw new Error('Movement creates a negative historical flock balance.');
    balances.set(movement.cycleId, next);
  }
}

export function applyFieldCommand(
  data: ProgrammeData,
  actor: RegistryActor,
  command: FieldCommand,
  now = new Date().toISOString(),
) {
  if (command.type === 'reviewVisit') {
    if (actor.role !== 'supervisor')
      throw new Error('Only a supervisor may review visits.');
    const visit = visibleVisits(data, actor).find((v) => v.id === command.id);
    if (
      !visit ||
      latestVersion(visit).syncStatus !== 'synced' ||
      latestVersion(visit).reviewStatus !== 'pending'
    )
      throw new Error('This submission is not pending review.');
    if (!command.reason.trim()) throw new Error('A review reason is required.');
    const visits = data.visits.map((v) =>
      v.id !== visit.id
        ? v
        : {
            ...v,
            versions: v.versions.map((version) =>
              version.number !== latestVersion(visit).number
                ? version
                : {
                    ...version,
                    reviewStatus: command.outcome,
                    assurance: 'reviewed' as const,
                    decision: {
                      actorId: actor.id,
                      at: now,
                      reason: command.reason.trim(),
                      outcome: command.outcome,
                    },
                  },
            ),
          },
    );
    const next = { ...data, visits };
    validateBalances(next, 'reported');
    validateBalances(next, 'accepted');
    return {
      data: next,
      message: 'Review decision saved locally.',
      id: visit.id,
    };
  }
  if (actor.role !== 'field')
    throw new Error('Only an assigned field officer may save a visit.');
  const owned = visibleRegistry(data, actor).cycles.some(
    (c) => c.id === command.cycleId,
  );
  if (!owned) throw new Error('This production cycle is not assigned to you.');
  const existing = command.id
    ? data.visits.find(
        (v) =>
          v.id === command.id &&
          v.officerId === actor.id &&
          v.cycleId === command.cycleId,
      )
    : undefined;
  if (command.id && !existing)
    throw new Error('This visit is not available to edit.');
  if (command.submit)
    validateContent(data, actor, command.cycleId, command.content, now);
  const old = existing && latestVersion(existing);
  if (old && old.syncStatus !== 'draft' && old.syncStatus !== 'synced')
    throw new Error('This visit is already queued.');
  if (old && old.syncStatus === 'synced' && old.reviewStatus !== 'queried')
    throw new Error('Only queried visits can be corrected.');
  if (old?.syncStatus === 'synced' && !command.correctionReason.trim())
    throw new Error('Explain the correction.');
  const version: VisitVersion = {
    number: old?.syncStatus === 'draft' ? old.number : (old?.number ?? 0) + 1,
    content: command.content,
    capturedAt: now,
    syncStatus: command.submit ? 'queued' : 'draft',
    reviewStatus: 'pending',
    assurance: command.content.evidence.length ? 'captured' : 'declared',
    correctionReason:
      command.correctionReason.trim() || old?.correctionReason || '',
  };
  const id =
    existing?.id ??
    `visit-${Math.max(0, ...data.visits.map((v) => Number(v.id.split('-').at(-1)) || 0)) + 1}`;
  const visits = existing
    ? data.visits.map((v) =>
        v.id === id
          ? {
              ...v,
              versions:
                old?.syncStatus === 'draft'
                  ? [...v.versions.slice(0, -1), version]
                  : [...v.versions, version],
            }
          : v,
      )
    : [
        ...data.visits,
        {
          id,
          cycleId: command.cycleId,
          officerId: actor.id,
          versions: [version],
        },
      ];
  const next = { ...data, visits };
  if (command.submit) {
    // Test the pending version as reported before it enters the simulated sync queue.
    const synced = {
      ...next,
      visits: next.visits.map((v) =>
        v.id === id
          ? {
              ...v,
              versions: v.versions.map((item) =>
                item.number === version.number
                  ? { ...item, syncStatus: 'synced' as const }
                  : item,
              ),
            }
          : v,
      ),
    };
    validateBalances(synced, 'reported');
  }
  return {
    data: next,
    message: command.submit
      ? 'Visit queued for demonstration sync.'
      : 'Private visit draft saved.',
    id,
  };
}
