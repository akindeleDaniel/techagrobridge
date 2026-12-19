import { createProgrammeData } from '@/data/seed/programme';
import { decodeProgramme, encodeProgramme } from '@/data/registryPersistence';
import {
  applyFieldCommand,
  effectiveVersion,
  emptyVisitContent,
  population,
  visibleVisits,
} from '@/domain/fieldRules';
import type { LivestockEvent, ProgrammeData } from '@/domain/registryModels';
import { applyRegistryCommand } from '@/domain/registryRules';

const now = '2026-12-18T12:00:00.000Z';
const daniel = { id: 'staff-daniel', role: 'field' } as const;
const esther = { id: 'staff-esther', role: 'field' } as const;
const supervisor = { id: 'staff-ibrahim', role: 'supervisor' } as const;
const content = () => ({
  ...emptyVisitContent(),
  date: '2026-12-17',
  time: '09:00',
  observations: 'Fictional visit observed.',
  nextAction: 'Check again.',
});
const event = (
  kind: LivestockEvent['kind'],
  count: number,
  targetCycleId = '',
  reason = '',
): LivestockEvent => ({
  id: `${kind}-${count}`,
  kind,
  count,
  targetCycleId,
  reason,
});
const seeded = () => createProgrammeData(new Date(now));

test('assignment, draft privacy, persistence and simulated sync', () => {
  let data = seeded();
  expect(() =>
    applyFieldCommand(
      data,
      daniel,
      {
        type: 'saveVisit',
        cycleId: 'cycle-4',
        content: content(),
        submit: true,
        correctionReason: '',
      },
      now,
    ),
  ).toThrow('not assigned');
  const saved = applyFieldCommand(
    data,
    esther,
    {
      type: 'saveVisit',
      cycleId: 'cycle-2',
      content: content(),
      submit: false,
      correctionReason: '',
    },
    now,
  );
  data = decodeProgramme(encodeProgramme(saved.data));
  expect(visibleVisits(data, supervisor).some((v) => v.id === saved.id)).toBe(
    false,
  );
  expect(visibleVisits(data, daniel).some((v) => v.id === saved.id)).toBe(
    false,
  );
  data = applyFieldCommand(
    data,
    esther,
    {
      type: 'saveVisit',
      id: saved.id,
      cycleId: 'cycle-2',
      content: content(),
      submit: true,
      correctionReason: '',
    },
    now,
  ).data;
  expect(visibleVisits(data, supervisor).some((v) => v.id === saved.id)).toBe(
    false,
  );
  data = applyRegistryCommand(data, esther, { type: 'sync' }, now).data;
  // The store adds visits to the existing sync transaction; the domain result keeps the queue intact.
  expect(
    data.visits.find((v) => v.id === saved.id)?.versions[0].syncStatus,
  ).toBe('queued');
});

test('v1 S02 snapshot remains readable with no visits and unchanged totals', () => {
  const data = seeded();
  const old = JSON.stringify({
    version: 1,
    data: { ...data, visits: undefined },
  });
  const restored = decodeProgramme(old);
  expect(restored.visits).toEqual([]);
  expect(restored.outputs).toHaveLength(5);
  expect(restored.receipts).toHaveLength(6);
});

test('movements, same-farm transfer and negative historical balance', () => {
  let data = seeded();
  const visit = {
    ...content(),
    livestockEvents: [
      event('addition', 10),
      event('transfer', 5, 'cycle-5'),
      event('observed', 205),
    ],
  };
  data = applyFieldCommand(
    data,
    esther,
    {
      type: 'saveVisit',
      cycleId: 'cycle-4',
      content: visit,
      submit: true,
      correctionReason: '',
    },
    now,
  ).data;
  data = {
    ...data,
    visits: data.visits.map((v) =>
      v.id === 'visit-3'
        ? {
            ...v,
            versions: v.versions.map((version) => ({
              ...version,
              syncStatus: 'synced' as const,
            })),
          }
        : v,
    ),
  };
  expect(population(data, 'cycle-4', 'reported')).toBe(205);
  expect(population(data, 'cycle-5', 'reported')).toBe(155);
  expect(population(data, 'cycle-4', 'accepted')).toBe(200);
  expect(() =>
    applyFieldCommand(
      data,
      esther,
      {
        type: 'saveVisit',
        cycleId: 'cycle-4',
        content: { ...content(), livestockEvents: [event('death', 1)] },
        submit: true,
        correctionReason: '',
      },
      now,
    ),
  ).toThrow('reason');
  expect(() =>
    applyFieldCommand(
      data,
      esther,
      {
        type: 'saveVisit',
        cycleId: 'cycle-4',
        content: { ...content(), livestockEvents: [event('removal', 500)] },
        submit: true,
        correctionReason: '',
      },
      now,
    ),
  ).toThrow('negative historical');
  expect(() =>
    applyFieldCommand(
      data,
      esther,
      {
        type: 'saveVisit',
        cycleId: 'cycle-4',
        content: {
          ...content(),
          livestockEvents: [event('transfer', 5, 'cycle-1')],
        },
        submit: true,
        correctionReason: '',
      },
      now,
    ),
  ).toThrow('compatible');
});

test('review permissions, query correction and UX-D113 effective versions', () => {
  let data: ProgrammeData = seeded();
  const original = { ...content(), livestockEvents: [event('addition', 20)] };
  const created = applyFieldCommand(
    data,
    esther,
    {
      type: 'saveVisit',
      cycleId: 'cycle-4',
      content: original,
      submit: true,
      correctionReason: '',
    },
    now,
  );
  data = {
    ...created.data,
    visits: created.data.visits.map((v) =>
      v.id === created.id
        ? {
            ...v,
            versions: v.versions.map((version) => ({
              ...version,
              syncStatus: 'synced' as const,
            })),
          }
        : v,
    ),
  };
  expect(() =>
    applyFieldCommand(
      data,
      daniel,
      {
        type: 'reviewVisit',
        id: created.id!,
        outcome: 'accepted',
        reason: 'Okay',
      },
      now,
    ),
  ).toThrow('supervisor');
  expect(() =>
    applyFieldCommand(
      data,
      supervisor,
      { type: 'reviewVisit', id: created.id!, outcome: 'accepted', reason: '' },
      now,
    ),
  ).toThrow('reason');
  data = applyFieldCommand(
    data,
    supervisor,
    {
      type: 'reviewVisit',
      id: created.id!,
      outcome: 'accepted',
      reason: 'Confirmed.',
    },
    now,
  ).data;
  expect(population(data, 'cycle-4', 'accepted')).toBe(220);
  const corrected = { ...content(), livestockEvents: [event('addition', 15)] };
  data = applyFieldCommand(
    data,
    esther,
    {
      type: 'saveVisit',
      id: 'visit-2',
      cycleId: 'cycle-4',
      content: corrected,
      submit: false,
      correctionReason: 'Correct count.',
    },
    now,
  ).data;
  expect(
    effectiveVersion(
      data.visits.find((v) => v.id === 'visit-2')!,
      'reported',
    )?.number,
  ).toBe(1);
  // A queried submission permits the versioned response.
  data = applyFieldCommand(
    data,
    esther,
    {
      type: 'saveVisit',
      id: 'visit-2',
      cycleId: 'cycle-4',
      content: corrected,
      submit: true,
      correctionReason: 'Correct count.',
    },
    now,
  ).data;
  data = {
    ...data,
    visits: data.visits.map((v) =>
      v.id === 'visit-2'
        ? {
            ...v,
            versions: v.versions.map((version) =>
              version.number === 2
                ? { ...version, syncStatus: 'synced' as const }
                : version,
            ),
          }
        : v,
    ),
  };
  expect(
    effectiveVersion(
      data.visits.find((v) => v.id === 'visit-2')!,
      'reported',
    )?.number,
  ).toBe(2);
  expect(
    effectiveVersion(
      data.visits.find((v) => v.id === 'visit-3')!,
      'accepted',
    )?.number,
  ).toBe(1);
  expect(population(data, 'cycle-4', 'reported')).toBe(235);
  expect(population(data, 'cycle-4', 'accepted')).toBe(220);
  data = applyFieldCommand(
    data,
    supervisor,
    {
      type: 'reviewVisit',
      id: 'visit-2',
      outcome: 'rejected',
      reason: 'No support.',
    },
    now,
  ).data;
  expect(
    effectiveVersion(
      data.visits.find((v) => v.id === 'visit-2')!,
      'reported',
    ),
  ).toBeUndefined();
});
