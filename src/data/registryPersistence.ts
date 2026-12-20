import { z } from 'zod';
import type { ProgrammeData } from '@/domain/registryModels';

const id = z.string().min(1);
const sync = z.enum(['queued', 'synced']);
const product = z.enum(['Maize', 'Cassava', 'Eggs']);
const kind = z.enum(['crop', 'livestock', 'mixed']);
const text = z.string();
const count = z.number().int().nonnegative();
const area = z.number().positive().nullable();
const enrolment = z.object({
  eligible: z.boolean(),
  authorised: z.boolean(),
  name: text,
  location: text,
  phone: text,
  kind: z.union([kind, z.literal('')]),
});
const audit = z.object({ actorId: id, at: text, reason: text });
const event = z.object({
  id,
  kind: z.enum(['observed', 'addition', 'death', 'removal', 'transfer']),
  count,
  reason: text,
  targetCycleId: text,
});
const visitContent = z.object({
  date: text,
  time: text,
  visitType: text,
  observations: text,
  issues: text,
  nextAction: text,
  cropActivities: z.array(text),
  livestockEvents: z.array(event),
  evidence: z.array(z.object({ label: text, source: z.literal('demo') })),
  location: z.object({ label: text, source: z.enum(['demo', 'not-recorded']) }),
});
const visit = z.object({
  id,
  cycleId: id,
  officerId: id,
  versions: z
    .array(
      z.object({
        number: z.number().int().positive(),
        content: visitContent,
        capturedAt: text,
        syncStatus: z.enum(['draft', 'queued', 'synced']),
        reviewStatus: z.enum(['pending', 'queried', 'accepted', 'rejected']),
        assurance: z.enum(['declared', 'captured', 'reviewed']),
        correctionReason: text,
        decision: z
          .object({
            actorId: id,
            at: text,
            reason: text,
            outcome: z.enum(['queried', 'accepted', 'rejected']),
          })
          .optional(),
      }),
    )
    .min(1),
});

const dataset = z.object({
  farmers: z.array(
    z.object({
      id,
      reference: id,
      name: text,
      kind,
      assignedTo: id,
      location: text,
      phone: text,
      registeredAt: text,
      authorisation: z.object({ actorId: id, at: text, purpose: text }),
      syncStatus: sync,
    }),
  ),
  farms: z.array(
    z.object({
      id,
      farmerId: id,
      name: text,
      location: text,
      areaHa: area,
      latitude: z.number().nullable(),
      longitude: z.number().nullable(),
      accuracy: z.number().nullable(),
      locationSource: z.enum(['not-recorded', 'demo']),
      syncStatus: sync,
    }),
  ),
  units: z.array(
    z.object({
      id,
      farmId: id,
      name: text,
      kind: z.enum(['crop', 'poultry']),
      product,
      areaHa: area,
      housing: text,
      syncStatus: sync,
    }),
  ),
  cycles: z.array(
    z.object({
      id,
      unitId: id,
      name: text,
      status: z.enum(['active', 'closed']),
      startDate: text,
      expectedHarvest: text,
      origin: text,
      startingCount: count.nullable(),
      syncStatus: sync,
      pendingClose: z.boolean().optional(),
    }),
  ),
  outputs: z.array(
    z.object({
      id,
      cycleId: id,
      quantity: count,
      unit: z.enum(['g', 'eggs']),
      officerId: id.optional(),
      versions: z
        .array(
          z.object({
            number: z.number().int().positive(),
            date: text,
            quantity: count,
            entry: z.enum(['kg', 'eggs', 'trays']),
            enteredQuantity: text,
            looseEggs: count,
            capturedAt: text,
            syncStatus: z.enum(['draft', 'queued', 'synced']),
            reviewStatus: z.enum([
              'pending',
              'queried',
              'accepted',
              'rejected',
            ]),
            correctionReason: text,
            decision: z
              .object({
                actorId: id,
                at: text,
                reason: text,
                outcome: z.enum(['queried', 'accepted', 'rejected']),
              })
              .optional(),
          }),
        )
        .min(1)
        .optional(),
    }),
  ),
  receipts: z.array(
    z.object({
      id,
      outputId: id,
      received: count,
      accepted: count,
      reference: text.optional(),
      sourceVersion: z.number().int().positive().optional(),
      declared: count.optional(),
      rejected: count.optional(),
      context: z.enum(['partial', 'final', 'unknown']).optional(),
      receivedAt: text.optional(),
      receiverId: text.optional(),
      rejectionReason: text.optional(),
      discrepancyReason: text.optional(),
      correctionReason: text.optional(),
      syncStatus: sync.optional(),
      revisions: z
        .array(
          z.object({
            received: count,
            accepted: count,
            rejected: count,
            context: z.enum(['partial', 'final', 'unknown']),
            receivedAt: text,
            rejectionReason: text,
            discrepancyReason: text,
            correctedAt: text,
            correctedBy: id,
            reason: text,
          }),
        )
        .optional(),
    }),
  ),
  batches: z.array(
    z.object({
      id,
      reference: id,
      product,
      status: z.enum([
        'ready',
        'discrepancy',
        'review-pending',
        'open',
        'reconciled',
        'closed',
      ]),
      unit: z.enum(['g', 'eggs']).optional(),
      createdAt: text.optional(),
      createdBy: id.optional(),
      physicalQuantity: count.optional(),
      discrepancyReason: text.optional(),
      legacyReviewHold: z.boolean().optional(),
      history: z
        .array(
          z.object({
            type: z.enum([
              'created',
              'allocated',
              'removed',
              'physical',
              'reconciled',
              'returned',
              'closed',
            ]),
            actorId: id,
            at: text,
            reason: text,
            quantity: count.optional(),
            receiptId: id.optional(),
          }),
        )
        .optional(),
      closure: z
        .object({
          at: text,
          actorId: id,
          quantity: count,
          sources: z.array(
            z.object({
              allocationId: id,
              receiptId: id,
              quantity: count,
              outputId: id,
              sourceVersion: z.number().int().positive(),
              effectiveSourceVersion: z.number().int().positive(),
            }),
          ),
        })
        .optional(),
    }),
  ),
  allocations: z.array(
    z.object({ id, batchId: id, receiptId: id, quantity: count }),
  ),
  duplicates: z.array(
    z.object({
      id,
      actorId: id,
      input: enrolment,
      submittedAt: text,
      matches: z.array(id),
      status: z.enum([
        'pending',
        'distinct',
        'same',
        'clarification',
        'registered',
      ]),
      decision: audit.optional(),
      syncStatus: sync,
    }),
  ),
  enrolmentDrafts: z.record(
    z.string(),
    z.object({ input: enrolment, step: z.number().int().min(0).max(2) }),
  ),
  visits: z.array(visit).default([]),
});
const snapshot = z.object({
  version: z.union([
    z.literal(1),
    z.literal(2),
    z.literal(3),
    z.literal(4),
    z.literal(5),
  ]),
  data: dataset,
});

export function decodeProgramme(raw: string): ProgrammeData {
  const parsed = snapshot.parse(JSON.parse(raw));
  const d = parsed.data;
  const unique = (rows: { id: string }[]) =>
    new Set(rows.map((r) => r.id)).size === rows.length;
  const lists = [
    d.farmers,
    d.farms,
    d.units,
    d.cycles,
    d.outputs,
    d.receipts,
    d.batches,
    d.allocations,
    d.duplicates,
    d.visits,
  ];
  if (
    !lists.every(unique) ||
    d.farms.some((f) => !d.farmers.some((p) => p.id === f.farmerId)) ||
    d.units.some((u) => !d.farms.some((f) => f.id === u.farmId)) ||
    d.cycles.some((c) => !d.units.some((u) => u.id === c.unitId)) ||
    d.outputs.some((o) => !d.cycles.some((c) => c.id === o.cycleId)) ||
    d.outputs.some(
      (o) =>
        o.versions &&
        new Set(o.versions.map((v) => v.number)).size !== o.versions.length,
    ) ||
    d.receipts.some(
      (r) =>
        r.accepted > r.received ||
        (r.rejected !== undefined && r.accepted !== r.received - r.rejected) ||
        (r.sourceVersion !== undefined &&
          !d.outputs.some(
            (o) =>
              o.id === r.outputId &&
              (!o.versions ||
                o.versions.some((v) => v.number === r.sourceVersion)),
          )) ||
        !d.outputs.some((o) => o.id === r.outputId),
    ) ||
    d.allocations.some(
      (a) =>
        !d.batches.some((b) => b.id === a.batchId) ||
        !d.receipts.some(
          (r) =>
            r.id === a.receiptId && r.accepted === a.quantity && a.quantity > 0,
        ),
    ) ||
    d.batches.some(
      (batch) =>
        (batch.unit !== undefined &&
          batch.unit !== (batch.product === 'Eggs' ? 'eggs' : 'g')) ||
        (batch.status === 'closed' && !batch.closure) ||
        (batch.closure !== undefined &&
          (batch.status !== 'closed' ||
            batch.closure.quantity !==
              batch.closure.sources.reduce(
                (sum, source) => sum + source.quantity,
                0,
              ) ||
            batch.physicalQuantity !== batch.closure.quantity ||
            batch.closure.sources.length !==
              d.allocations.filter(
                (allocation) => allocation.batchId === batch.id,
              ).length ||
            batch.closure.sources.some(
              (source) =>
                !d.allocations.some(
                  (allocation) =>
                    allocation.batchId === batch.id &&
                    allocation.id === source.allocationId &&
                    allocation.receiptId === source.receiptId &&
                    allocation.quantity === source.quantity &&
                    d.receipts.some(
                      (receipt) =>
                        receipt.id === source.receiptId &&
                        receipt.outputId === source.outputId &&
                        (receipt.sourceVersion ?? 1) === source.sourceVersion,
                    ),
                ),
            ))),
    ) ||
    new Set(d.allocations.map((a) => a.receiptId)).size !==
      d.allocations.length ||
    d.units.some(
      (u) =>
        d.cycles.filter((c) => c.unitId === u.id && c.status === 'active')
          .length > 1,
    ) ||
    d.visits.some(
      (v) =>
        !d.cycles.some((c) => c.id === v.cycleId) ||
        !d.farmers.some(
          (f) =>
            f.assignedTo === v.officerId &&
            d.farms.some(
              (farm) =>
                farm.farmerId === f.id &&
                d.units.some(
                  (u) =>
                    u.farmId === farm.id &&
                    d.cycles.some(
                      (c) => c.id === v.cycleId && c.unitId === u.id,
                    ),
                ),
            ),
        ) ||
        new Set(v.versions.map((version) => version.number)).size !==
          v.versions.length ||
        v.versions.some((version) =>
          version.content.livestockEvents.some(
            (event) =>
              event.kind === 'transfer' &&
              !d.cycles.some((c) => c.id === event.targetCycleId),
          ),
        ),
    )
  )
    throw new Error('Stored registry relationships are invalid.');
  return d;
}
export function encodeProgramme(data: ProgrammeData): string {
  return JSON.stringify({ version: 5, data });
}
