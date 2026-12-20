import type {
  Allocation,
  Batch,
  BatchEvent,
  Output,
  ProgrammeData,
  Receipt,
  RegistryActor,
} from './registryModels';
import { effectiveOutputVersion, latestOutputVersion } from './outputRules';
import { receiptSource, visibleReceipts } from './collectionRules';

export type BatchCommand =
  | { type: 'createBatch'; product: Batch['product'] }
  | { type: 'allocateReceipt'; batchId: string; receiptId: string }
  | { type: 'removeAllocation'; batchId: string; allocationId: string }
  | {
      type: 'recordPhysical';
      batchId: string;
      quantity: string;
      reason: string;
    }
  | { type: 'reconcileBatch'; batchId: string }
  | { type: 'returnBatch'; batchId: string; reason: string }
  | { type: 'closeBatch'; batchId: string };

export const isBatchCommand = (command: {
  type: string;
}): command is BatchCommand =>
  [
    'createBatch',
    'allocateReceipt',
    'removeAllocation',
    'recordPhysical',
    'reconcileBatch',
    'returnBatch',
    'closeBatch',
  ].includes(command.type);

export function batchState(batch: Batch): 'open' | 'reconciled' | 'closed' {
  return batch.status === 'ready' || batch.status === 'review-pending'
    ? 'reconciled'
    : batch.status === 'discrepancy'
      ? 'open'
      : batch.status;
}

export const batchUnit = (batch: Batch) =>
  batch.unit ?? (batch.product === 'Eggs' ? 'eggs' : 'g');

export function visibleBatches(data: ProgrammeData, actor: RegistryActor) {
  if (actor.role === 'collection' || actor.role === 'manager')
    return data.batches;
  const ids = new Set(
    visibleReceipts(data, actor).map((receipt) => receipt.id),
  );
  return data.batches.filter((batch) =>
    data.allocations.some(
      (allocation) =>
        allocation.batchId === batch.id && ids.has(allocation.receiptId),
    ),
  );
}

export function batchTotal(data: ProgrammeData, batchId: string) {
  const batch = data.batches.find((item) => item.id === batchId);
  if (batch?.closure) return batch.closure.quantity;
  return data.allocations
    .filter((allocation) => allocation.batchId === batchId)
    .reduce(
      (sum, allocation) =>
        sum +
        (data.receipts.find((receipt) => receipt.id === allocation.receiptId)
          ?.accepted ?? 0),
      0,
    );
}

export function batchPhysical(data: ProgrammeData, batch: Batch) {
  return (
    batch.physicalQuantity ??
    (['ready', 'review-pending'].includes(batch.status)
      ? batchTotal(data, batch.id)
      : undefined)
  );
}

export function originalSourceVersion(data: ProgrammeData, receipt: Receipt) {
  const output = data.outputs.find((item) => item.id === receipt.outputId);
  if (!output) return undefined;
  return (
    output.versions?.find(
      (version) => version.number === (receipt.sourceVersion ?? 1),
    ) ??
    (!output.versions && (receipt.sourceVersion ?? 1) === 1
      ? latestOutputVersion(data, output)
      : undefined)
  );
}

export function allocationIssue(
  data: ProgrammeData,
  batch: Batch,
  receipt: Receipt,
  ignoreOwnAllocation = false,
): string | null {
  if ((receipt.syncStatus ?? 'synced') !== 'synced')
    return 'Receipt or correction is queued for simulated sync.';
  if (!Number.isSafeInteger(receipt.accepted) || receipt.accepted <= 0)
    return 'A receipt must have a positive accepted quantity.';
  if (
    receipt.accepted !==
    receipt.received - (receipt.rejected ?? receipt.received - receipt.accepted)
  )
    return 'Receipt quantities are inconsistent.';
  const source = receiptSource(data, receipt);
  const original = originalSourceVersion(data, receipt);
  if (
    !source.output ||
    !source.farmer ||
    !source.unit ||
    !source.cycle ||
    !original ||
    original.syncStatus !== 'synced'
  )
    return 'The original, locally synced source is unavailable.';
  if (
    source.unit.product !== batch.product ||
    source.output.unit !== batchUnit(batch)
  )
    return 'Product and unit must match the batch.';
  if (
    data.allocations.some(
      (allocation) =>
        allocation.receiptId === receipt.id &&
        (!ignoreOwnAllocation || allocation.batchId !== batch.id),
    )
  )
    return 'This whole receipt is already allocated.';
  return null;
}

export function batchChecklist(data: ProgrammeData, batch: Batch) {
  const allocations = data.allocations.filter(
    (allocation) => allocation.batchId === batch.id,
  );
  const receipts = allocations.map((allocation) =>
    data.receipts.find((receipt) => receipt.id === allocation.receiptId),
  );
  const total = batchTotal(data, batch.id);
  const sources = receipts.map(
    (receipt) => receipt && receiptSource(data, receipt).output,
  );
  const legacyHold =
    batch.legacyReviewHold ?? batch.status === 'review-pending';
  const reviewed = receipts.every((receipt, index) => {
    const output = sources[index];
    if (!receipt || !output) return false;
    const original = originalSourceVersion(data, receipt);
    const current = latestOutputVersion(data, output);
    return (
      original?.reviewStatus === 'accepted' &&
      current.reviewStatus === 'accepted' &&
      (!legacyHold || original.decision?.outcome === 'accepted')
    );
  });
  const snapshotValid =
    !batch.closure ||
    (batch.closure.sources.length === allocations.length &&
      batch.closure.sources.every((saved) =>
        allocations.some((allocation) => {
          const receipt = data.receipts.find(
            (item) => item.id === allocation.receiptId,
          );
          return (
            allocation.id === saved.allocationId &&
            allocation.receiptId === saved.receiptId &&
            allocation.quantity === saved.quantity &&
            receipt?.accepted === saved.quantity &&
            receipt.outputId === saved.outputId &&
            (receipt.sourceVersion ?? 1) === saved.sourceVersion
          );
        }),
      ));
  return [
    {
      key: 'receipts',
      label: 'Positive, compatible whole receipts',
      ok:
        allocations.length > 0 &&
        Number.isSafeInteger(total) &&
        total > 0 &&
        receipts.every(
          (receipt, index) =>
            !!receipt &&
            !allocationIssue(data, batch, receipt, true) &&
            receipt.accepted === allocations[index].quantity,
        ),
    },
    {
      key: 'reconciliation',
      label: 'Reconciled at the exact recorded quantity',
      ok: batchState(batch) !== 'open' && batchPhysical(data, batch) === total,
    },
    {
      key: 'review',
      label: legacyHold
        ? 'Existing source review exception resolved by recorded source decisions'
        : 'All original and current source reviews accepted',
      ok: reviewed && receipts.length > 0,
    },
    {
      key: 'corrections',
      label: 'No queued receipts or pending source corrections',
      ok: receipts.every(
        (receipt, index) =>
          !!receipt &&
          (receipt.syncStatus ?? 'synced') === 'synced' &&
          !!sources[index] &&
          !(sources[index]!.versions ?? []).some(
            (version) =>
              version.syncStatus !== 'synced' ||
              (version.number > (receipt.sourceVersion ?? 1) &&
                version.reviewStatus !== 'accepted'),
          ),
      ),
    },
    {
      key: 'discrepancies',
      label: 'No blocking quantity discrepancies',
      ok:
        batchPhysical(data, batch) === total &&
        receipts.every(
          (receipt) =>
            !!receipt &&
            (receipt.rejected === undefined ||
              receipt.rejected === 0 ||
              !!receipt.rejectionReason?.trim()) &&
            (!(
              receipt.discrepancyReason !== undefined &&
              sources.some((output) => output?.id === receipt.outputId) &&
              data.receipts
                .filter((item) => item.outputId === receipt.outputId)
                .reduce((sum, item) => sum + item.received, 0) >
                (receipt.declared ??
                  originalSourceVersion(data, receipt)?.quantity ??
                  0)
            ) ||
              !!receipt.discrepancyReason?.trim()),
        ),
    },
    {
      key: 'snapshot',
      label: 'Allocation quantities and original source links intact',
      ok: snapshotValid,
    },
  ];
}

export function traceBatch(
  data: ProgrammeData,
  actor: RegistryActor,
  batchId: string,
) {
  const batch = visibleBatches(data, actor).find((item) => item.id === batchId);
  if (!batch)
    throw new Error('This batch is not visible to your role or assignment.');
  const accessible = new Set(
    visibleReceipts(data, actor).map((receipt) => receipt.id),
  );
  return data.allocations
    .filter(
      (allocation) =>
        allocation.batchId === batch.id && accessible.has(allocation.receiptId),
    )
    .map((allocation) => {
      const receipt = data.receipts.find(
        (item) => item.id === allocation.receiptId,
      )!;
      const source = receiptSource(data, receipt);
      const farm = data.farms.find((item) => item.id === source.unit?.farmId);
      const output = source.output!;
      const sharedOutput: Output = {
        ...output,
        versions: output.versions?.filter(
          (version) => version.syncStatus === 'synced',
        ),
      };
      return {
        allocation,
        receipt,
        originalVersion: originalSourceVersion(data, receipt),
        effectiveVersion: effectiveOutputVersion(
          data,
          sharedOutput,
          'reported',
        ),
        currentVersion: latestOutputVersion(data, sharedOutput),
        output: sharedOutput,
        cycle: source.cycle!,
        unit: source.unit!,
        farm: farm!,
        farmer: source.farmer!,
      };
    });
}

export function parseBatchQuantity(value: string, unit: 'g' | 'eggs') {
  if (!(unit === 'g' ? /^\d+(\.\d{1,3})?$/ : /^\d+$/).test(value.trim()))
    throw new Error(
      unit === 'g'
        ? 'Enter kilograms with up to three decimal places.'
        : 'Enter a whole egg count.',
    );
  const quantity =
    unit === 'g' ? Math.round(Number(value) * 1000) : Number(value);
  if (!Number.isSafeInteger(quantity) || quantity < 0)
    throw new Error('Enter a valid nonnegative physical quantity.');
  return quantity;
}

export function applyBatchCommand(
  data: ProgrammeData,
  actor: RegistryActor,
  command: BatchCommand,
  connected: boolean,
  now = new Date().toISOString(),
) {
  const managerAction =
    command.type === 'closeBatch' || command.type === 'returnBatch';
  if (actor.role !== (managerAction ? 'manager' : 'collection'))
    throw new Error(
      managerAction
        ? 'Only the Programme Manager may close or return batches.'
        : 'Only the Collection Receiver may create, allocate or reconcile batches.',
    );
  if (!connected)
    throw new Error(
      'Batch changes require simulated connectivity. Reconnect or choose Demo online.',
    );
  if (command.type === 'createBatch') {
    if (!['Maize', 'Cassava', 'Eggs'].includes(command.product))
      throw new Error('Choose a supported product.');
    const number =
      Math.max(
        0,
        ...data.batches.map((batch) => Number(batch.id.split('-').at(-1)) || 0),
      ) + 1;
    const batch: Batch = {
      id: `batch-${number}`,
      reference: `BATCH-${String(number).padStart(4, '0')}`,
      product: command.product,
      unit: command.product === 'Eggs' ? 'eggs' : 'g',
      status: 'open',
      createdBy: actor.id,
      createdAt: now,
      history: [{ type: 'created', actorId: actor.id, at: now, reason: '' }],
    };
    return {
      data: { ...data, batches: [...data.batches, batch] },
      id: batch.id,
      message: 'Batch created locally. No data was uploaded.',
    };
  }
  const existing = visibleBatches(data, actor).find(
    (batch) => batch.id === command.batchId,
  );
  if (!existing) throw new Error('Batch not found in your workspace.');
  if (batchState(existing) === 'closed')
    throw new Error(
      'Closed batches are immutable. Later source issues are flagged in the closure checklist.',
    );
  let batch: Batch = {
    ...existing,
    unit: batchUnit(existing),
    legacyReviewHold:
      existing.legacyReviewHold ?? existing.status === 'review-pending',
  };
  let allocations = data.allocations;
  let event: BatchEvent;
  const total = batchTotal(data, batch.id);
  if (command.type === 'allocateReceipt') {
    if (batchState(batch) !== 'open')
      throw new Error(
        'Return the reconciled batch to open before changing allocations.',
      );
    const receipt = visibleReceipts(data, actor).find(
      (item) => item.id === command.receiptId,
    );
    if (!receipt) throw new Error('Receipt is unavailable.');
    const issue = allocationIssue(data, batch, receipt);
    if (issue) throw new Error(issue);
    if (!Number.isSafeInteger(total + receipt.accepted))
      throw new Error('Batch total exceeds the supported quantity range.');
    const number =
      Math.max(
        0,
        ...data.allocations.map(
          (allocation) => Number(allocation.id.split('-').at(-1)) || 0,
        ),
      ) + 1;
    allocations = [
      ...allocations,
      {
        id: `allocation-${number}`,
        batchId: batch.id,
        receiptId: receipt.id,
        quantity: receipt.accepted,
      },
    ];
    batch = { ...batch, status: 'open' };
    event = {
      type: 'allocated',
      actorId: actor.id,
      at: now,
      reason: '',
      receiptId: receipt.id,
      quantity: receipt.accepted,
    };
  } else if (command.type === 'removeAllocation') {
    if (batchState(batch) !== 'open')
      throw new Error(
        'Allocations may only be removed while the batch is open.',
      );
    const allocation = allocations.find(
      (item) => item.id === command.allocationId && item.batchId === batch.id,
    );
    if (!allocation) throw new Error('Allocation not found.');
    allocations = allocations.filter((item) => item.id !== allocation.id);
    batch = { ...batch, status: 'open' };
    event = {
      type: 'removed',
      actorId: actor.id,
      at: now,
      reason: '',
      receiptId: allocation.receiptId,
      quantity: allocation.quantity,
    };
  } else if (command.type === 'recordPhysical') {
    if (batchState(batch) !== 'open')
      throw new Error(
        'Return the reconciled batch to open before changing physical quantities.',
      );
    const quantity = parseBatchQuantity(command.quantity, batchUnit(batch));
    if (quantity !== total && !command.reason.trim())
      throw new Error('Explain the physical quantity discrepancy.');
    batch = {
      ...batch,
      status: 'open',
      physicalQuantity: quantity,
      discrepancyReason: command.reason.trim(),
    };
    event = {
      type: 'physical',
      actorId: actor.id,
      at: now,
      reason: command.reason.trim(),
      quantity,
    };
  } else if (command.type === 'reconcileBatch') {
    if (batchState(batch) !== 'open')
      throw new Error('Only an open batch can be reconciled.');
    if (total <= 0 || batchPhysical(data, batch) !== total)
      throw new Error(
        'Physical and recorded quantities must match exactly, with positive stock.',
      );
    batch = { ...batch, status: 'reconciled' };
    event = {
      type: 'reconciled',
      actorId: actor.id,
      at: now,
      reason: '',
      quantity: total,
    };
  } else if (command.type === 'returnBatch') {
    if (batchState(batch) !== 'reconciled')
      throw new Error('Only a reconciled batch can be returned to open.');
    if (!command.reason.trim())
      throw new Error('Explain why the batch is being returned to open.');
    batch = {
      ...batch,
      status: 'open',
      physicalQuantity: batchPhysical(data, batch),
    };
    event = {
      type: 'returned',
      actorId: actor.id,
      at: now,
      reason: command.reason.trim(),
    };
  } else {
    const checklist = batchChecklist(data, batch);
    const blocked = checklist.filter((item) => !item.ok);
    if (blocked.length)
      throw new Error(
        `Closure blocked: ${blocked.map((item) => item.label).join('; ')}.`,
      );
    const trace = traceBatch(data, actor, batch.id);
    batch = {
      ...batch,
      status: 'closed',
      physicalQuantity: total,
      closure: {
        at: now,
        actorId: actor.id,
        quantity: total,
        sources: trace.map((item) => ({
          allocationId: item.allocation.id,
          receiptId: item.receipt.id,
          quantity: item.allocation.quantity,
          outputId: item.output.id,
          sourceVersion: item.originalVersion!.number,
          effectiveSourceVersion:
            item.effectiveVersion?.number ?? item.originalVersion!.number,
        })),
      },
    };
    event = {
      type: 'closed',
      actorId: actor.id,
      at: now,
      reason: '',
      quantity: total,
    };
  }
  batch.history = [...(batch.history ?? []), event];
  return {
    data: {
      ...data,
      allocations,
      batches: data.batches.map((item) =>
        item.id === batch.id ? batch : item,
      ),
    },
    id: batch.id,
    message: 'Batch change saved locally. No data was uploaded.',
  };
}
