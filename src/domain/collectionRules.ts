import type { ProgrammeData, Receipt, RegistryActor } from './registryModels';
import {
  latestOutputVersion,
  parseOutputQuantity,
  visibleOutputs,
} from './outputRules';

export type ReceiptEntry = {
  outputId: string;
  context: 'partial' | 'final' | 'unknown';
  date: string;
  time: string;
  entry: 'kg' | 'eggs' | 'trays';
  received: string;
  receivedLoose: string;
  rejected: string;
  rejectedLoose: string;
  rejectionReason: string;
  discrepancyReason: string;
};
export type CollectionCommand = {
  type: 'saveReceipt';
  id?: string;
  entry: ReceiptEntry;
  correctionReason: string;
};

export function receiptSource(data: ProgrammeData, receipt: Receipt) {
  const output = data.outputs.find((item) => item.id === receipt.outputId);
  const cycle = data.cycles.find((item) => item.id === output?.cycleId);
  const unit = data.units.find((item) => item.id === cycle?.unitId);
  const farm = data.farms.find((item) => item.id === unit?.farmId);
  const farmer = data.farmers.find((item) => item.id === farm?.farmerId);
  return { output, cycle, unit, farmer };
}

export function visibleReceipts(data: ProgrammeData, actor: RegistryActor) {
  const accessible = data.receipts.filter(
    (receipt) =>
      actor.role === 'collection' ||
      (receipt.syncStatus ?? 'synced') === 'synced',
  );
  if (actor.role === 'field') {
    const outputIds = new Set(
      visibleOutputs(data, actor).map((item) => item.id),
    );
    return accessible.filter((receipt) => outputIds.has(receipt.outputId));
  }
  return accessible.filter((receipt) =>
    visibleOutputs(data, actor).some(
      (output) => output.id === receipt.outputId,
    ),
  );
}

export function receiptReference(receipt: Receipt) {
  return (
    receipt.reference ??
    `RCP-${String(Number(receipt.id.split('-').at(-1)) || 0).padStart(4, '0')}`
  );
}

export function receiptQuantity(quantity: number, unit: 'g' | 'eggs') {
  return unit === 'g'
    ? `${(quantity / 1000).toFixed(3).replace(/\.?0+$/, '')} kg`
    : `${quantity} eggs`;
}

export function parseReceiptQuantity(
  entry: ReceiptEntry,
  value: string,
  loose: string,
  unit: 'g' | 'eggs',
) {
  if (unit === 'g' && /^0(?:\.0{1,3})?$/.test(value.trim())) return 0;
  return parseOutputQuantity(
    {
      date: entry.date,
      entry: entry.entry,
      enteredQuantity: value,
      looseEggs: loose,
    },
    unit,
  );
}

export function applyCollectionCommand(
  data: ProgrammeData,
  actor: RegistryActor,
  command: CollectionCommand,
  now = new Date().toISOString(),
) {
  if (actor.role !== 'collection')
    throw new Error('Only a collection receiver may record receipts.');
  const existing = command.id
    ? data.receipts.find((item) => item.id === command.id)
    : undefined;
  if (command.id && !existing) throw new Error('Receipt not found.');
  if (
    existing &&
    data.allocations.some((item) => item.receiptId === existing.id)
  )
    throw new Error('An allocated receipt cannot be corrected.');
  if (existing && existing.receiverId && existing.receiverId !== actor.id)
    throw new Error('This receipt belongs to another receiving officer.');
  if (existing && !command.correctionReason.trim())
    throw new Error('Explain the receipt correction.');
  const entry = command.entry;
  const output = visibleOutputs(data, actor).find(
    (item) => item.id === entry.outputId,
  );
  if (!output || (existing && existing.outputId !== output.id))
    throw new Error('Select an identifiable, locally shared output.');
  const source = receiptSource(data, {
    id: '',
    outputId: output.id,
    received: 0,
    accepted: 0,
  });
  if (
    !source.farmer ||
    !source.unit ||
    !source.cycle ||
    source.cycle.syncStatus !== 'synced'
  )
    throw new Error('The source output is not available for collection.');
  const version = latestOutputVersion(data, output);
  if (version.syncStatus !== 'synced')
    throw new Error('The source output is not shared locally.');
  if (existing && (existing.sourceVersion ?? 1) !== version.number)
    throw new Error(
      'The source version changed. This receipt cannot be corrected.',
    );
  const received = parseReceiptQuantity(
    entry,
    entry.received,
    entry.receivedLoose,
    output.unit,
  );
  const rejected = parseReceiptQuantity(
    entry,
    entry.rejected,
    entry.rejectedLoose,
    output.unit,
  );
  if (received <= 0)
    throw new Error('Received quantity must be greater than zero.');
  if (rejected < 0 || rejected > received)
    throw new Error('Rejected quantity must be between zero and received.');
  if (rejected > 0 && !entry.rejectionReason.trim())
    throw new Error('Explain the rejected quantity.');
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(entry.date) ||
    !/^([01]\d|2[0-3]):[0-5]\d$/.test(entry.time)
  )
    throw new Error('Enter a valid collection date and time.');
  const receivedAt = `${entry.date}T${entry.time}:00+01:00`;
  if (
    Number.isNaN(Date.parse(receivedAt)) ||
    Number.isNaN(Date.parse(entry.date)) ||
    new Date(entry.date).toISOString().slice(0, 10) !== entry.date ||
    Date.parse(receivedAt) > Date.parse(now)
  )
    throw new Error(
      'Collection date and time cannot be invalid or in the future.',
    );
  if (entry.date < version.date)
    throw new Error('Collection date cannot precede the source output date.');
  const previous = data.receipts
    .filter((item) => item.outputId === output.id && item.id !== existing?.id)
    .reduce((sum, item) => sum + item.received, 0);
  const declared = existing?.declared ?? version.quantity;
  const cumulative = previous + received;
  if (
    (cumulative > declared ||
      (entry.context === 'final' && cumulative !== declared)) &&
    !entry.discrepancyReason.trim()
  )
    throw new Error('Explain the difference from the declared quantity.');
  const number = existing
    ? Number(existing.id.split('-').at(-1))
    : Math.max(
        0,
        ...data.receipts.map((item) => Number(item.id.split('-').at(-1)) || 0),
      ) + 1;
  const id = existing?.id ?? `receipt-${number}`;
  const receipt: Receipt = {
    ...existing,
    id,
    reference: existing
      ? receiptReference(existing)
      : `RCP-${String(number).padStart(4, '0')}`,
    outputId: output.id,
    sourceVersion: existing?.sourceVersion ?? version.number,
    declared,
    received,
    rejected,
    accepted: received - rejected,
    context: entry.context,
    receivedAt,
    receiverId: existing?.receiverId ?? actor.id,
    rejectionReason: entry.rejectionReason.trim(),
    discrepancyReason: entry.discrepancyReason.trim(),
    correctionReason: existing ? command.correctionReason.trim() : '',
    syncStatus: 'queued',
    revisions: existing
      ? [
          ...(existing.revisions ?? []),
          {
            received: existing.received,
            accepted: existing.accepted,
            rejected:
              existing.rejected ?? existing.received - existing.accepted,
            context: existing.context ?? 'unknown',
            receivedAt: existing.receivedAt ?? '',
            rejectionReason: existing.rejectionReason ?? '',
            discrepancyReason: existing.discrepancyReason ?? '',
            correctedAt: now,
            correctedBy: actor.id,
            reason: command.correctionReason.trim(),
          },
        ]
      : [],
  };
  return {
    data: {
      ...data,
      receipts: existing
        ? data.receipts.map((item) => (item.id === id ? receipt : item))
        : [...data.receipts, receipt],
    },
    id,
    message: existing
      ? 'Receipt correction queued locally.'
      : 'Receipt queued locally for demonstration sync.',
  };
}
