import type {
  Output,
  OutputVersion,
  ProgrammeData,
  RegistryActor,
} from './registryModels';
import { visibleRegistry } from './registryRules';

export type OutputEntry = {
  date: string;
  entry: 'kg' | 'eggs' | 'trays';
  enteredQuantity: string;
  looseEggs: string;
};
export type OutputCommand =
  | {
      type: 'saveOutput';
      id?: string;
      cycleId: string;
      entry: OutputEntry;
      submit: boolean;
      correctionReason: string;
    }
  | {
      type: 'reviewOutput';
      id: string;
      outcome: 'accepted' | 'queried' | 'rejected';
      reason: string;
    };

export function outputOfficer(data: ProgrammeData, output: Output): string {
  const cycle = data.cycles.find((c) => c.id === output.cycleId);
  const unit = data.units.find((u) => u.id === cycle?.unitId);
  const farm = data.farms.find((f) => f.id === unit?.farmId);
  return (
    output.officerId ??
    data.farmers.find((f) => f.id === farm?.farmerId)?.assignedTo ??
    ''
  );
}

export function latestOutputVersion(
  data: ProgrammeData,
  output: Output,
): OutputVersion {
  return (
    output.versions?.at(-1) ?? {
      number: 1,
      date: data.cycles.find((c) => c.id === output.cycleId)?.startDate ?? '',
      quantity: output.quantity,
      entry: output.unit === 'g' ? 'kg' : 'eggs',
      enteredQuantity: String(
        output.unit === 'g' ? output.quantity / 1000 : output.quantity,
      ),
      looseEggs: 0,
      capturedAt: '',
      syncStatus: 'synced',
      reviewStatus: 'accepted',
      correctionReason: '',
    }
  );
}

export function effectiveOutputVersion(
  data: ProgrammeData,
  output: Output,
  perspective: 'reported' | 'accepted',
): OutputVersion | undefined {
  const versions = output.versions ?? [latestOutputVersion(data, output)];
  const accepted = [...versions]
    .reverse()
    .find((v) => v.syncStatus === 'synced' && v.reviewStatus === 'accepted');
  if (perspective === 'accepted') return accepted;
  const latest = versions.at(-1)!;
  if (latest.syncStatus === 'synced' && latest.reviewStatus === 'rejected')
    return accepted;
  return (
    [...versions]
      .reverse()
      .find(
        (v) => v.syncStatus === 'synced' && v.reviewStatus !== 'rejected',
      ) ?? accepted
  );
}

export function visibleOutputs(
  data: ProgrammeData,
  actor: RegistryActor,
): Output[] {
  const cycles =
    actor.role === 'collection'
      ? data.cycles.filter((c) => c.syncStatus === 'synced')
      : visibleRegistry(data, actor).cycles;
  const ids = new Set(cycles.map((c) => c.id));
  return data.outputs
    .filter(
      (output) =>
        ids.has(output.cycleId) &&
        (actor.role !== 'field' || outputOfficer(data, output) === actor.id) &&
        (actor.role === 'field' ||
          (output.versions
            ? output.versions.some((v) => v.syncStatus === 'synced')
            : true)),
    )
    .map((output) =>
      actor.role === 'field' || !output.versions
        ? output
        : {
            ...output,
            versions: output.versions.filter((v) => v.syncStatus === 'synced'),
          },
    );
}

export function parseOutputQuantity(
  entry: OutputEntry,
  unit: 'g' | 'eggs',
): number {
  const value = entry.enteredQuantity.trim();
  if (unit === 'g') {
    if (entry.entry !== 'kg' || !/^\d+(\.\d{1,3})?$/.test(value))
      throw new Error('Enter kilograms with up to three decimal places.');
    const grams = Math.round(Number(value) * 1000);
    if (!Number.isSafeInteger(grams) || grams <= 0)
      throw new Error('Crop harvest must be positive.');
    return grams;
  }
  if (entry.entry === 'eggs') {
    if (!/^\d+$/.test(value) || !Number.isSafeInteger(Number(value)))
      throw new Error('Enter a whole-number egg quantity, including zero.');
    return Number(value);
  }
  if (
    entry.entry !== 'trays' ||
    !/^\d+$/.test(value) ||
    !/^\d+$/.test(entry.looseEggs.trim())
  )
    throw new Error('Enter whole trays and loose eggs.');
  const trays = Number(value),
    loose = Number(entry.looseEggs);
  if (
    !Number.isSafeInteger(trays) ||
    !Number.isSafeInteger(loose) ||
    loose >= 30 ||
    !Number.isSafeInteger(trays * 30 + loose)
  )
    throw new Error('Use full trays and 0–29 loose eggs.');
  return trays * 30 + loose;
}

export function applyOutputCommand(
  data: ProgrammeData,
  actor: RegistryActor,
  command: OutputCommand,
  now = new Date().toISOString(),
) {
  if (command.type === 'reviewOutput') {
    if (actor.role !== 'supervisor')
      throw new Error('Only a supervisor may review outputs.');
    const output = visibleOutputs(data, actor).find((o) => o.id === command.id);
    if (
      !output?.versions ||
      latestOutputVersion(data, output).syncStatus !== 'synced' ||
      latestOutputVersion(data, output).reviewStatus !== 'pending'
    )
      throw new Error('This output is not pending review.');
    if (!command.reason.trim()) throw new Error('A review reason is required.');
    const outputs = data.outputs.map((o) =>
      o.id !== output.id
        ? o
        : {
            ...o,
            versions: o.versions?.map((v) =>
              v.number !== latestOutputVersion(data, output).number
                ? v
                : {
                    ...v,
                    reviewStatus: command.outcome,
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
    return {
      data: { ...data, outputs },
      id: output.id,
      message: 'Output review saved locally.',
    };
  }
  if (actor.role !== 'field')
    throw new Error('Only an assigned field officer may declare output.');
  const cycle = visibleRegistry(data, actor).cycles.find(
    (c) => c.id === command.cycleId,
  );
  if (!cycle) throw new Error('This cycle is not assigned to you.');
  const unit = data.units.find((u) => u.id === cycle.unitId)!;
  const existing = command.id
    ? data.outputs.find(
        (o) =>
          o.id === command.id &&
          o.cycleId === cycle.id &&
          outputOfficer(data, o) === actor.id,
      )
    : undefined;
  if (command.id && !existing) throw new Error('This output cannot be edited.');
  const old = existing && latestOutputVersion(data, existing);
  if (!existing && cycle.status !== 'active')
    throw new Error('Select an active cycle.');
  if (old && old.syncStatus !== 'draft' && old.syncStatus !== 'synced')
    throw new Error('This output is already queued.');
  if (
    old?.syncStatus === 'synced' &&
    old.reviewStatus !== 'queried' &&
    old.reviewStatus !== 'accepted'
  )
    throw new Error('This output is not open for correction.');
  if (
    old?.syncStatus === 'synced' &&
    data.receipts.some((r) => r.outputId === existing?.id)
  )
    throw new Error('An output linked to receipts cannot be corrected here.');
  if (old?.syncStatus === 'synced' && !command.correctionReason.trim())
    throw new Error('Explain the correction.');
  let quantity = 0;
  if (command.submit) {
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(command.entry.date) ||
      Number.isNaN(Date.parse(command.entry.date)) ||
      new Date(command.entry.date).toISOString().slice(0, 10) !==
        command.entry.date ||
      command.entry.date < cycle.startDate ||
      command.entry.date > now.slice(0, 10)
    )
      throw new Error('Enter a valid output date within the cycle.');
    quantity = parseOutputQuantity(
      command.entry,
      unit.kind === 'crop' ? 'g' : 'eggs',
    );
  }
  const id =
    existing?.id ??
    `output-${Math.max(0, ...data.outputs.map((o) => Number(o.id.split('-').at(-1)) || 0)) + 1}`;
  const version: OutputVersion = {
    number: old?.syncStatus === 'draft' ? old.number : (old?.number ?? 0) + 1,
    date: command.entry.date,
    quantity,
    entry: command.entry.entry,
    enteredQuantity: command.entry.enteredQuantity,
    looseEggs: Number(command.entry.looseEggs) || 0,
    capturedAt: now,
    syncStatus: command.submit ? 'queued' : 'draft',
    reviewStatus: 'pending',
    correctionReason:
      command.correctionReason.trim() || old?.correctionReason || '',
  };
  const outputs = existing
    ? data.outputs.map((o) =>
        o.id !== id
          ? o
          : {
              ...o,
              versions:
                old?.syncStatus === 'draft'
                  ? [...(o.versions ?? []).slice(0, -1), version]
                  : [
                      ...(o.versions ?? [latestOutputVersion(data, o)]),
                      version,
                    ],
            },
      )
    : [
        ...data.outputs,
        {
          id,
          cycleId: cycle.id,
          officerId: actor.id,
          quantity: 0,
          unit: unit.kind === 'crop' ? ('g' as const) : ('eggs' as const),
          versions: [version],
        },
      ];
  return {
    data: { ...data, outputs },
    id,
    message: command.submit
      ? 'Output queued for demonstration sync.'
      : 'Private output draft saved.',
  };
}
