import type { Product, ProgrammeData, RegistryActor } from './registryModels';
import { sharedProgramme } from './registryRules';
import {
  effectiveVersion,
  latestVersion,
  population,
  visibleVisits,
} from './fieldRules';
import {
  effectiveOutputVersion,
  latestOutputVersion,
  visibleOutputs,
} from './outputRules';
import {
  batchChecklist,
  batchPhysical,
  batchState,
  batchTotal,
  batchUnit,
  originalSourceVersion,
  visibleBatches,
} from './batchRules';
import {
  receiptQuantity,
  receiptReference,
  receiptSource,
  visibleReceipts,
} from './collectionRules';
import { getProgrammeMetrics } from './programmeMetrics';

export const reportCatalogue = [
  {
    id: 'RPT-01',
    title: 'Farmer / farm coverage',
    description: 'Current farmer, farm and production-cycle coverage.',
  },
  {
    id: 'RPT-02',
    title: 'Field activity',
    description: 'Reported and accepted field visits and activities.',
  },
  {
    id: 'RPT-03',
    title: 'Reviews and exceptions',
    description: 'Current submission reviews and affected records.',
  },
  {
    id: 'RPT-04',
    title: 'Crop production',
    description: 'Reported and accepted crop harvest by product.',
  },
  {
    id: 'RPT-05',
    title: 'Livestock production',
    description: 'Current poultry population, movements and egg output.',
  },
  {
    id: 'RPT-06',
    title: 'Collection performance',
    description: 'Received, rejected and accepted quantities by product.',
  },
  {
    id: 'RPT-07',
    title: 'Batch traceability',
    description: 'Batch lifecycle, physical quantities and linked sources.',
  },
] as const;
export type ReportId = (typeof reportCatalogue)[number]['id'];
export type RecordTarget = {
  kind:
    | 'farmer'
    | 'farm'
    | 'unit'
    | 'visit'
    | 'output'
    | 'receipt'
    | 'batch'
    | 'case';
  id: string;
};
export type ReportFilters = {
  from: string;
  to: string;
  product: Product | 'all';
  location: string;
  status: string;
};
export const emptyReportFilters: ReportFilters = {
  from: '',
  to: '',
  product: 'all',
  location: '',
  status: 'all',
};
export type IntelligenceRow = {
  id: string;
  title: string;
  note: string;
  status: string;
  date?: string;
  product?: Product;
  location: string;
  locations?: string[];
  target: RecordTarget;
};
export type ReportFigure = {
  label: string;
  value: number | string;
  note: string;
  recordIds: string[];
};
export type ReportPreview = {
  figures: ReportFigure[];
  rows: IntelligenceRow[];
  note: string;
  missingDates: number;
  latestSharedAt?: string;
};

// Shared record projection only; private corrections never enter report calculations.
export function intelligenceData(
  data: ProgrammeData,
  actor: RegistryActor,
): ProgrammeData {
  if (actor.role !== 'manager' && actor.role !== 'supervisor')
    throw new Error(
      'Programme intelligence is restricted to Programme Managers and Supervisors.',
    );
  const shared = sharedProgramme(data);
  const batches = visibleBatches(shared, actor);
  const receipts = visibleReceipts(shared, actor);
  return {
    ...shared,
    batches,
    receipts,
    allocations: shared.allocations.filter(
      (item) =>
        batches.some((batch) => batch.id === item.batchId) &&
        receipts.some((receipt) => receipt.id === item.receiptId),
    ),
  };
}

export function reportFilterError(filters: ReportFilters): string | null {
  for (const date of [filters.from, filters.to]) {
    if (
      date &&
      (!/^\d{4}-\d{2}-\d{2}$/.test(date) ||
        !Number.isFinite(Date.parse(date)) ||
        new Date(date).toISOString().slice(0, 10) !== date)
    )
      return 'Enter valid dates as YYYY-MM-DD.';
  }
  if (filters.from && filters.to && filters.from > filters.to)
    return 'The start date must not follow the end date.';
  return null;
}
export function intelligenceDate(
  value: string | undefined,
): string | undefined {
  if (!value) return undefined;
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp)
    ? new Date(timestamp + 60 * 60 * 1000).toISOString().slice(0, 10)
    : undefined;
}
const dateMatches = (date: string | undefined, filters: ReportFilters) =>
  !(filters.from || filters.to) ||
  (!!intelligenceDate(date) &&
    (!filters.from || intelligenceDate(date)! >= filters.from) &&
    (!filters.to || intelligenceDate(date)! <= filters.to));
const matches = (row: IntelligenceRow, filters: ReportFilters, dates = true) =>
  (filters.product === 'all' || row.product === filters.product) &&
  (!filters.location ||
    row.location === filters.location ||
    row.locations?.includes(filters.location)) &&
  (filters.status === 'all' || row.status === filters.status) &&
  (!dates || dateMatches(row.date, filters));
export const targetKey = (target: RecordTarget) =>
  `${target.kind}:${target.id}`;

function cycleContext(data: ProgrammeData, cycleId: string) {
  const cycle = data.cycles.find((item) => item.id === cycleId);
  const unit = data.units.find((item) => item.id === cycle?.unitId);
  const farm = data.farms.find((item) => item.id === unit?.farmId);
  const farmer = data.farmers.find((item) => item.id === farm?.farmerId);
  return { cycle, unit, farm, farmer, location: farmer?.location ?? '' };
}

export function operationalExceptions(
  data: ProgrammeData,
  actor: RegistryActor,
): IntelligenceRow[] {
  const scoped = intelligenceData(data, actor);
  const rows: IntelligenceRow[] = [];
  for (const visit of visibleVisits(scoped, actor)) {
    const version = latestVersion(visit);
    const context = cycleContext(scoped, visit.cycleId);
    const reasons = [
      version.reviewStatus !== 'accepted'
        ? `Review ${version.reviewStatus}`
        : '',
      version.content.issues,
    ];
    if (context.cycle?.startingCount !== null && context.cycle) {
      const observed = version.content.livestockEvents
        .filter((event) => event.kind === 'observed')
        .at(-1);
      if (
        observed &&
        observed.count !== population(scoped, visit.cycleId, 'reported')
      )
        reasons.push(
          'Observed headcount differs from the current derived population.',
        );
    }
    if (reasons.some(Boolean))
      rows.push({
        id: `visit:${visit.id}`,
        title: visit.id,
        note: reasons.filter(Boolean).join(' · '),
        status: version.reviewStatus,
        date: version.content.date,
        product: context.unit?.product,
        location: context.location,
        target: { kind: 'visit', id: visit.id },
      });
  }
  for (const output of visibleOutputs(scoped, actor)) {
    const version = latestOutputVersion(scoped, output);
    if (version.reviewStatus === 'accepted') continue;
    const context = cycleContext(scoped, output.cycleId);
    rows.push({
      id: `output:${output.id}`,
      title: output.id,
      note: `Source review ${version.reviewStatus}${version.correctionReason ? ` · ${version.correctionReason}` : ''}`,
      status: version.reviewStatus,
      date: version.date,
      product: context.unit?.product,
      location: context.location,
      target: { kind: 'output', id: output.id },
    });
  }
  for (const receipt of scoped.receipts) {
    const source = receiptSource(scoped, receipt);
    const reasons: string[] = [];
    const rejected = receipt.rejected ?? receipt.received - receipt.accepted;
    if (rejected > 0)
      reasons.push(
        `Rejected ${source.output ? receiptQuantity(rejected, source.output.unit) : rejected}${receipt.rejectionReason ? ` · ${receipt.rejectionReason}` : ' · existing record has no reason'}`,
      );
    if (receipt.discrepancyReason) reasons.push(receipt.discrepancyReason);
    if (!source.output || !originalSourceVersion(scoped, receipt))
      reasons.push('Original source unavailable');
    if (
      source.output &&
      latestOutputVersion(scoped, source.output).reviewStatus !== 'accepted'
    )
      reasons.push('Source review requires attention');
    const declared =
      receipt.declared ?? originalSourceVersion(scoped, receipt)?.quantity;
    const cumulative = scoped.receipts
      .filter((item) => item.outputId === receipt.outputId)
      .reduce((sum, item) => sum + item.received, 0);
    if (
      declared !== undefined &&
      (cumulative > declared ||
        (receipt.context === 'final' && cumulative !== declared))
    )
      reasons.push('Cumulative delivery differs from declared source quantity');
    if (reasons.length)
      rows.push({
        id: `receipt:${receipt.id}`,
        title: receiptReference(receipt),
        note: reasons.join(' · '),
        status: 'discrepancy',
        date: receipt.receivedAt,
        product: source.unit?.product,
        location: source.farmer?.location ?? '',
        target: { kind: 'receipt', id: receipt.id },
      });
  }
  const metrics = getProgrammeMetrics(scoped);
  for (const batch of metrics.openIssues) {
    const locations = new Set(
      scoped.allocations
        .filter((item) => item.batchId === batch.id)
        .map((allocation) => {
          const receipt = scoped.receipts.find(
            (item) => item.id === allocation.receiptId,
          );
          return receipt
            ? receiptSource(scoped, receipt).farmer?.location
            : undefined;
        })
        .filter(Boolean),
    );
    rows.push({
      id: `batch:${batch.id}`,
      title: batch.reference,
      note: metrics.batchConditions[batch.id].join(' · '),
      status: 'discrepancy',
      date: batch.history?.at(-1)?.at ?? batch.createdAt,
      product: batch.product,
      location: [...locations].join(' · '),
      locations: [...locations].filter((value): value is string => !!value),
      target: { kind: 'batch', id: batch.id },
    });
  }
  for (const item of scoped.duplicates.filter(
    (entry) => !['same', 'registered'].includes(entry.status),
  ))
    rows.push({
      id: `case:${item.id}`,
      title: item.input.name,
      note: `Duplicate investigation · ${item.status}`,
      status: item.status,
      date: item.submittedAt,
      location: item.input.location,
      target: { kind: 'case', id: item.id },
    });
  return rows;
}

export function getReportPreview(
  data: ProgrammeData,
  actor: RegistryActor,
  report: ReportId,
  filters: ReportFilters = emptyReportFilters,
): ReportPreview {
  if (actor.role !== 'manager')
    throw new Error('Only the Programme Manager may open report previews.');
  const error = reportFilterError(filters);
  if (error) throw new Error(error);
  const scoped = intelligenceData(data, actor);
  const rows: IntelligenceRow[] = [];
  const figures: ReportFigure[] = [];
  const figure = (
    label: string,
    value: number | string,
    sources: IntelligenceRow[],
    note = 'Open supporting records',
  ) =>
    figures.push({
      label,
      value,
      note,
      recordIds: sources.map((row) => row.id),
    });
  let note =
    'Shared local records only. Event dates use WAT; undated records are excluded when a period is selected.';
  if (report === 'RPT-01') {
    const eligibleCycles = scoped.cycles.filter((cycle) => {
      const context = cycleContext(scoped, cycle.id);
      return matches(
        {
          id: cycle.id,
          title: cycle.name,
          note: '',
          status: cycle.status,
          product: context.unit?.product,
          location: context.location,
          target: { kind: 'unit', id: cycle.unitId },
        },
        filters,
        false,
      );
    });
    const unitIds = new Set(eligibleCycles.map((cycle) => cycle.unitId));
    const eligibleFarms = scoped.farms.filter((farm) => {
      const farmer = scoped.farmers.find((item) => item.id === farm.farmerId);
      return (
        (!filters.location || farmer?.location === filters.location) &&
        ((filters.product === 'all' && filters.status === 'all') ||
          scoped.units.some(
            (unit) =>
              unit.farmId === farm.id &&
              (filters.product === 'all' || unit.product === filters.product) &&
              (filters.status === 'all' || unitIds.has(unit.id)),
          ))
      );
    });
    const eligibleFarmers = scoped.farmers.filter(
      (farmer) =>
        (!filters.location || farmer.location === filters.location) &&
        ((filters.product === 'all' && filters.status === 'all') ||
          eligibleFarms.some((farm) => farm.farmerId === farmer.id)),
    );
    const farmerRows = eligibleFarmers.map((farmer): IntelligenceRow => ({
      id: `farmer:${farmer.id}`,
      title: farmer.name,
      note: `${farmer.reference} · ${farmer.kind}`,
      status: 'current',
      location: farmer.location,
      target: { kind: 'farmer', id: farmer.id },
    }));
    const farmRows = eligibleFarms.map((farm): IntelligenceRow => ({
      id: `farm:${farm.id}`,
      title: farm.name,
      note: 'Established farm',
      status: 'current',
      location:
        scoped.farmers.find((item) => item.id === farm.farmerId)?.location ??
        '',
      target: { kind: 'farm', id: farm.id },
    }));
    const cycleRows = eligibleCycles.map((cycle): IntelligenceRow => ({
      id: `cycle:${cycle.id}`,
      title: `${cycle.id} · ${cycle.name}`,
      note: cycle.status,
      status: cycle.status,
      product: cycleContext(scoped, cycle.id).unit?.product,
      location: cycleContext(scoped, cycle.id).location,
      target: { kind: 'unit', id: cycle.unitId },
    }));
    const metrics = getProgrammeMetrics({
      ...scoped,
      farmers: eligibleFarmers,
      farms: eligibleFarms,
      cycles: eligibleCycles,
    });
    rows.push(...farmerRows, ...farmRows, ...cycleRows);
    figure(
      'Registered farmers',
      metrics.farmers,
      farmerRows,
      'Unique people; mixed farmers counted once',
    );
    figure('Established farms', metrics.farms, farmRows);
    figure(
      'Active cycles',
      metrics.activeCycles,
      cycleRows.filter((row) => row.status === 'active'),
    );
    note =
      'Current coverage snapshot. Product participation can overlap; each farmer is counted once. No historical as-of reconstruction.';
  } else if (report === 'RPT-02') {
    const visits = visibleVisits(scoped, actor);
    for (const visit of visits) {
      const version = latestVersion(visit),
        context = cycleContext(scoped, visit.cycleId);
      const row: IntelligenceRow = {
        id: `visit:${visit.id}`,
        title: visit.id,
        note: `${context.farmer?.name ?? ''} · ${version.content.visitType} · ${version.content.cropActivities.length} crop activities`,
        status: version.reviewStatus,
        date: version.content.date,
        product: context.unit?.product,
        location: context.location,
        target: { kind: 'visit', id: visit.id },
      };
      if (matches(row, filters)) rows.push(row);
    }
    for (const perspective of ['reported', 'accepted'] as const) {
      const applicable = visits.flatMap((visit) => {
        const version = effectiveVersion(visit, perspective),
          context = cycleContext(scoped, visit.cycleId);
        const row: IntelligenceRow = {
          id: `visit:${visit.id}`,
          title: visit.id,
          note: '',
          status: latestVersion(visit).reviewStatus,
          date: version?.content.date,
          product: context.unit?.product,
          location: context.location,
          target: { kind: 'visit', id: visit.id },
        };
        return version && matches(row, filters) ? [row] : [];
      });
      // Keep links for effective predecessors whose date differs from the current correction.
      for (const row of applicable)
        if (!rows.some((item) => item.id === row.id)) rows.push(row);
      figure(
        `${perspective === 'reported' ? 'Reported' : 'Accepted'} field visits`,
        applicable.length,
        applicable,
        'One effective version per logical visit',
      );
    }
  } else if (report === 'RPT-03') {
    const reviews: IntelligenceRow[] = [
      ...visibleVisits(scoped, actor).map((visit): IntelligenceRow => {
        const version = latestVersion(visit),
          context = cycleContext(scoped, visit.cycleId);
        return {
          id: `visit:${visit.id}`,
          title: visit.id,
          note: 'Current field visit review',
          status: version.reviewStatus,
          date: version.content.date,
          product: context.unit?.product,
          location: context.location,
          target: { kind: 'visit', id: visit.id },
        };
      }),
      ...visibleOutputs(scoped, actor).map((output): IntelligenceRow => {
        const version = latestOutputVersion(scoped, output),
          context = cycleContext(scoped, output.cycleId);
        return {
          id: `output:${output.id}`,
          title: output.id,
          note: 'Current output review',
          status: version.reviewStatus,
          date: version.date,
          product: context.unit?.product,
          location: context.location,
          target: { kind: 'output', id: output.id },
        };
      }),
    ].filter((row) => matches(row, filters));
    rows.push(...reviews);
    for (const status of ['pending', 'queried', 'accepted', 'rejected']) {
      const selected = reviews.filter((row) => row.status === status);
      figure(
        `${status[0].toUpperCase()}${status.slice(1)} submissions`,
        selected.length,
        selected,
        'Current shared version; logical submissions, not versions',
      );
    }
    const exceptions = operationalExceptions(scoped, actor).filter((row) =>
      matches(row, filters),
    );
    for (const row of exceptions) {
      const existing = rows.find((item) => item.id === row.id);
      if (existing) existing.note += ` · ${row.note}`;
      else rows.push(row);
    }
    figure(
      'Records requiring attention',
      exceptions.length,
      exceptions,
      'Derived review, discrepancy and investigation records',
    );
  } else if (report === 'RPT-04' || report === 'RPT-05') {
    const livestock = report === 'RPT-05';
    const products: Product[] = livestock ? ['Eggs'] : ['Maize', 'Cassava'];
    for (const product of products.filter(
      (item) => filters.product === 'all' || filters.product === item,
    )) {
      for (const perspective of ['reported', 'accepted'] as const) {
        let sum = 0;
        const applicable: IntelligenceRow[] = [];
        for (const output of visibleOutputs(scoped, actor)) {
          const context = cycleContext(scoped, output.cycleId),
            version = effectiveOutputVersion(scoped, output, perspective);
          const row: IntelligenceRow = {
            id: `output:${output.id}`,
            title: output.id,
            note: '',
            status: latestOutputVersion(scoped, output).reviewStatus,
            date: version?.date,
            product: context.unit?.product,
            location: context.location,
            target: { kind: 'output', id: output.id },
          };
          if (
            context.unit?.product !== product ||
            !version ||
            !matches(row, filters)
          )
            continue;
          sum += version.quantity;
          row.note = `${context.farmer?.name ?? ''} · ${perspective} v${version.number}: ${receiptQuantity(version.quantity, output.unit)}`;
          applicable.push(row);
          const existing = rows.find((item) => item.id === row.id);
          if (existing) existing.note += ` · ${row.note}`;
          else rows.push(row);
        }
        figure(
          `${product} · ${perspective} output`,
          applicable.length
            ? receiptQuantity(sum, product === 'Eggs' ? 'eggs' : 'g')
            : 'Not available',
          applicable,
          'Effective source output; accepted means source review accepted',
        );
      }
    }
    if (livestock) {
      const cycles = scoped.cycles.filter((cycle) => {
        const context = cycleContext(scoped, cycle.id);
        return (
          context.unit?.kind === 'poultry' &&
          cycle.status === 'active' &&
          (filters.product === 'all' || filters.product === 'Eggs') &&
          (!filters.location || context.location === filters.location)
        );
      });
      const cycleRows = cycles.map((cycle): IntelligenceRow => ({
        id: `cycle:${cycle.id}`,
        title: `${cycle.id} · ${cycle.name}`,
        note:
          cycle.startingCount === null
            ? 'Opening population unavailable'
            : `Current population · reported ${population(scoped, cycle.id, 'reported')} birds · accepted ${population(scoped, cycle.id, 'accepted')} birds`,
        status: cycle.status,
        product: 'Eggs',
        location: cycleContext(scoped, cycle.id).location,
        target: { kind: 'unit', id: cycle.unitId },
      }));
      rows.push(...cycleRows);
      for (const perspective of ['reported', 'accepted'] as const) {
        const known = cycles.filter((cycle) => cycle.startingCount !== null);
        figure(
          `Current ${perspective} poultry population`,
          known.length === cycles.length && known.length
            ? `${known.reduce((sum, cycle) => sum + population(scoped, cycle.id, perspective), 0)} birds`
            : 'Not available',
          cycleRows,
          'Current active-cycle snapshot; date and review filters apply to period events only',
        );
        const movements: IntelligenceRow[] = [];
        let additions = 0,
          deaths = 0,
          removals = 0,
          transfers = 0;
        for (const visit of visibleVisits(scoped, actor)) {
          const version = effectiveVersion(visit, perspective),
            context = cycleContext(scoped, visit.cycleId);
          const row: IntelligenceRow = {
            id: `visit:${visit.id}`,
            title: visit.id,
            note: '',
            status: latestVersion(visit).reviewStatus,
            date: version?.content.date,
            product: context.unit?.product,
            location: context.location,
            target: { kind: 'visit', id: visit.id },
          };
          if (
            !version ||
            context.unit?.kind !== 'poultry' ||
            !matches(row, filters)
          )
            continue;
          const events = version.content.livestockEvents.filter(
            (event) => event.kind !== 'observed',
          );
          if (!events.length) continue;
          for (const event of events) {
            if (event.kind === 'addition') additions += event.count;
            if (event.kind === 'death') deaths += event.count;
            if (event.kind === 'removal') removals += event.count;
            if (event.kind === 'transfer') transfers += event.count;
          }
          row.note = `${perspective} v${version.number} · ${events.map((event) => `${event.kind} ${event.count} birds`).join(' · ')}`;
          movements.push(row);
          const existing = rows.find((item) => item.id === row.id);
          if (existing) existing.note += ` · ${row.note}`;
          else rows.push(row);
        }
        figure(
          `${perspective} additions / deaths / removals`,
          `${additions} / ${deaths} / ${removals} birds`,
          movements,
          'Period events; internal transfers excluded from additions and removals',
        );
        figure(
          `${perspective} internal transfers`,
          `${transfers} birds`,
          movements,
          'Each recorded transfer counted once; no increase to programme population',
        );
      }
      note +=
        ' Poultry population is a current snapshot, separate from filtered period movements and egg output.';
    }
  } else if (report === 'RPT-06') {
    for (const receipt of scoped.receipts) {
      const source = receiptSource(scoped, receipt);
      const row: IntelligenceRow = {
        id: `receipt:${receipt.id}`,
        title: receiptReference(receipt),
        note: `${source.farmer?.name ?? ''} · received ${source.output ? receiptQuantity(receipt.received, source.output.unit) : 'unavailable'} · accepted ${source.output ? receiptQuantity(receipt.accepted, source.output.unit) : 'unavailable'}`,
        status: source.output
          ? latestOutputVersion(scoped, source.output).reviewStatus
          : 'unavailable',
        date: receipt.receivedAt,
        product: source.unit?.product,
        location: source.farmer?.location ?? '',
        target: { kind: 'receipt', id: receipt.id },
      };
      if (matches(row, filters)) rows.push(row);
    }
    const selected = scoped.receipts.filter((receipt) =>
      rows.some((row) => row.target.id === receipt.id),
    );
    const metrics = getProgrammeMetrics({ ...scoped, receipts: selected });
    for (const product of metrics.products.filter(
      (item) => filters.product === 'all' || item.product === filters.product,
    )) {
      const sources = rows.filter((row) => row.product === product.product);
      const receipts = selected.filter((receipt) =>
        sources.some((row) => row.target.id === receipt.id),
      );
      const received = receipts.reduce(
        (sum, receipt) => sum + receipt.received,
        0,
      );
      const accepted = receipts.reduce(
        (sum, receipt) => sum + receipt.accepted,
        0,
      );
      for (const [label, value] of [
        ['Received', received],
        ['Rejected', received - accepted],
        ['Accepted at collection', accepted],
      ] as const)
        figure(
          `${product.product} · ${label}`,
          sources.length
            ? receiptQuantity(value, product.product === 'Eggs' ? 'eggs' : 'g')
            : 'Not available',
          sources,
        );
      figure(
        `${product.product} · acceptance rate`,
        product.received > 0
          ? `${((product.accepted / product.received) * 100).toFixed(1)}%`
          : 'Not available',
        sources,
        `Accepted / received quantity; denominator ${product.received} ${product.unit}`,
      );
    }
    note +=
      ' Collection acceptance is physical receipt acceptance, separate from source-review acceptance. A partial delivery is not a loss.';
  } else {
    for (const batch of scoped.batches) {
      const receipts = scoped.allocations
        .filter((item) => item.batchId === batch.id)
        .flatMap((item) =>
          scoped.receipts.filter((receipt) => receipt.id === item.receiptId),
        );
      if (
        filters.location &&
        !receipts.some(
          (receipt) =>
            receiptSource(scoped, receipt).farmer?.location ===
            filters.location,
        )
      )
        continue;
      const physical = batchPhysical(scoped, batch);
      const blocked = batchChecklist(scoped, batch).filter((item) => !item.ok);
      const row: IntelligenceRow = {
        id: `batch:${batch.id}`,
        title: batch.reference,
        note: `${batch.product} · recorded ${receiptQuantity(batchTotal(scoped, batch.id), batchUnit(batch))} · physical ${physical === undefined ? 'not recorded' : receiptQuantity(physical, batchUnit(batch))} · ${blocked.length ? blocked.map((item) => item.label).join('; ') : 'Closure checks passed'}`,
        status: batchState(batch),
        date: batch.createdAt,
        product: batch.product,
        location: filters.location,
        target: { kind: 'batch', id: batch.id },
      };
      if (matches(row, filters)) rows.push(row);
    }
    for (const status of ['open', 'reconciled', 'closed']) {
      const selected = rows.filter((row) => row.status === status);
      figure(
        `${status[0].toUpperCase()}${status.slice(1)} batches`,
        selected.length,
        selected,
      );
    }
    note +=
      ' Period filters use batch creation dates. Location selects whole batches containing that community; quantities remain whole-batch totals.';
  }
  const latestSharedAt = [
    ...scoped.farmers.map((item) => item.registeredAt),
    ...scoped.visits.flatMap((item) =>
      item.versions.map((version) => version.capturedAt),
    ),
    ...scoped.outputs.flatMap(
      (item) => item.versions?.map((version) => version.capturedAt) ?? [],
    ),
    ...scoped.receipts.map((item) => item.receivedAt),
    ...scoped.batches.flatMap(
      (item) => item.history?.map((event) => event.at) ?? [],
    ),
  ]
    .filter(
      (value): value is string => !!value && Number.isFinite(Date.parse(value)),
    )
    .sort((a, b) => Date.parse(a) - Date.parse(b))
    .at(-1);
  return {
    figures,
    rows,
    note,
    missingDates: rows.filter((row) => !row.date).length,
    latestSharedAt,
  };
}
