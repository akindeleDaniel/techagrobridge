import { createProgrammeData } from '@/data/seed/programme';
import type { ProgrammeData } from '@/domain/registryModels';
import { effectiveOutputVersion } from '@/domain/outputRules';
import { batchChecklist, batchState } from '@/domain/batchRules';

export function getProgrammeMetrics(
  data: ProgrammeData = createProgrammeData(),
) {
  const {
    allocations,
    batches,
    cycles,
    farmers,
    farms,
    outputs,
    receipts,
    units,
  } = data;
  const products = (['Maize', 'Cassava', 'Eggs'] as const).map((product) => {
    const productCycleIds = new Set(
      cycles
        .filter((cycle) =>
          units.some(
            (unit) => unit.id === cycle.unitId && unit.product === product,
          ),
        )
        .map((cycle) => cycle.id),
    );
    const productOutputIds = new Set(
      outputs
        .filter((output) => productCycleIds.has(output.cycleId))
        .map((output) => output.id),
    );
    const productReceipts = receipts.filter((receipt) =>
      productOutputIds.has(receipt.outputId),
    );
    const displayQuantity = (quantity: number) =>
      product === 'Eggs' ? quantity : quantity / 1000;

    return {
      product,
      unit: product === 'Eggs' ? 'eggs' : 'kg',
      declared: displayQuantity(
        outputs
          .filter((output) => productCycleIds.has(output.cycleId))
          .reduce(
            (sum, output) =>
              sum +
              (effectiveOutputVersion(data, output, 'reported')?.quantity ?? 0),
            0,
          ),
      ),
      acceptedDeclared: displayQuantity(
        outputs
          .filter((output) => productCycleIds.has(output.cycleId))
          .reduce(
            (sum, output) =>
              sum +
              (effectiveOutputVersion(data, output, 'accepted')?.quantity ?? 0),
            0,
          ),
      ),
      received: displayQuantity(
        productReceipts.reduce((sum, receipt) => sum + receipt.received, 0),
      ),
      accepted: displayQuantity(
        productReceipts.reduce((sum, receipt) => sum + receipt.accepted, 0),
      ),
      allocated: displayQuantity(
        allocations
          .filter((allocation) =>
            productReceipts.some(
              (receipt) => receipt.id === allocation.receiptId,
            ),
          )
          .reduce((sum, allocation) => sum + allocation.quantity, 0),
      ),
    };
  });
  const batchConditions = Object.fromEntries(
    batches.map((batch) => [
      batch.id,
      batch.status === 'discrepancy'
        ? ['Physical discrepancy recorded']
        : batch.status === 'review-pending'
          ? ['Source review pending']
          : batchChecklist(data, batch)
              .filter((item) => !item.ok)
              .map((item) => item.label),
    ]),
  );
  return {
    farmers: farmers.length,
    farms: farms.length,
    activeCycles: cycles.filter((cycle) => cycle.status === 'active').length,
    products,
    openIssues: batches.filter((batch) => batchConditions[batch.id].length > 0),
    readyBatches: batches.filter(
      (batch) =>
        batchState(batch) === 'reconciled' &&
        batchConditions[batch.id].length === 0,
    ).length,
    batchCounts: {
      open: batches.filter((batch) => batchState(batch) === 'open').length,
      reconciled: batches.filter((batch) => batchState(batch) === 'reconciled')
        .length,
      closed: batches.filter((batch) => batchState(batch) === 'closed').length,
    },
    batchConditions,
  };
}
