import { createProgrammeData } from '@/data/seed/programme';
import type { ProgrammeData } from '@/domain/registryModels';
import { effectiveOutputVersion } from '@/domain/outputRules';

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
  return {
    farmers: farmers.length,
    farms: farms.length,
    activeCycles: cycles.filter((cycle) => cycle.status === 'active').length,
    products,
    openIssues: batches.filter((batch) => batch.status !== 'ready'),
    readyBatches: batches.filter((batch) => batch.status === 'ready').length,
  };
}
