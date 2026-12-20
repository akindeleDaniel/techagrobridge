import { useState } from 'react';
import { Text, View } from 'react-native';
import { traceBatch } from '@/domain/batchRules';
import { receiptQuantity, receiptReference } from '@/domain/collectionRules';
import type { ProgrammeData, RegistryActor } from '@/domain/registryModels';
import {
  Choice,
  Detail,
  RecordRow,
  Status,
} from '@/features/registry/RegistryControls';

const stages = [
  { value: 'receipt', label: 'Receipt' },
  { value: 'output', label: 'Source output' },
  { value: 'cycle', label: 'Cycle' },
  { value: 'unit', label: 'Unit' },
  { value: 'farm', label: 'Farm' },
  { value: 'farmer', label: 'Farmer' },
] as const;

export function BatchTrace({
  data,
  actor,
  batchId,
}: {
  data: ProgrammeData;
  actor: RegistryActor;
  batchId: string;
}) {
  const trace = traceBatch(data, actor, batchId);
  const [receiptId, setReceiptId] = useState('');
  const [stage, setStage] =
    useState<(typeof stages)[number]['value']>('receipt');
  const selected = trace.find((item) => item.receipt.id === receiptId);
  return (
    <View className="gap-4">
      {trace.length === 0 && (
        <Text className="font-jakarta-regular text-body text-muted-foreground">
          No allocated sources to trace.
        </Text>
      )}
      {trace.map((item) => (
        <RecordRow
          key={item.allocation.id}
          title={`Trace ${receiptReference(item.receipt)}`}
          subtitle={`${item.farmer.name} · ${receiptQuantity(item.allocation.quantity, item.output.unit)}`}
          onPress={() => {
            setReceiptId(item.receipt.id);
            setStage('receipt');
          }}
        />
      ))}
      {selected && (
        <View className="gap-4">
          <Choice
            label="Trace link"
            value={stage}
            options={stages}
            onChange={setStage}
          />
          {stage === 'receipt' && (
            <>
              <Detail
                label="Receipt reference"
                value={receiptReference(selected.receipt)}
              />
              <Detail label="Allocation" value={selected.allocation.id} />
              <Detail
                label="Accepted quantity"
                value={receiptQuantity(
                  selected.receipt.accepted,
                  selected.output.unit,
                )}
              />
              <Detail
                label="Received quantity"
                value={receiptQuantity(
                  selected.receipt.received,
                  selected.output.unit,
                )}
              />
              <Status compact value={selected.receipt.syncStatus ?? 'synced'} />
              <Detail
                label="Rejection / discrepancy"
                value={
                  [
                    selected.receipt.rejectionReason,
                    selected.receipt.discrepancyReason,
                  ]
                    .filter(Boolean)
                    .join(' · ') || 'None recorded'
                }
              />
            </>
          )}
          {stage === 'output' && (
            <>
              <Detail label="Source output" value={selected.output.id} />
              <Detail
                label="Original source version"
                value={`Version ${selected.originalVersion?.number ?? selected.receipt.sourceVersion ?? 1} · ${selected.originalVersion?.reviewStatus ?? 'Unavailable'}`}
              />
              {selected.originalVersion && (
                <Detail
                  label="Original declared quantity"
                  value={receiptQuantity(
                    selected.originalVersion.quantity,
                    selected.output.unit,
                  )}
                />
              )}
              <Detail
                label="Effective reported source"
                value={
                  selected.effectiveVersion
                    ? `Version ${selected.effectiveVersion.number} · ${receiptQuantity(selected.effectiveVersion.quantity, selected.output.unit)}`
                    : 'Unavailable'
                }
              />
              <Detail
                label="Current shared source version"
                value={`Version ${selected.currentVersion.number} · ${receiptQuantity(selected.currentVersion.quantity, selected.output.unit)}`}
              />
              <Status compact value={selected.currentVersion.reviewStatus} />
              {selected.currentVersion.correctionReason && (
                <Detail
                  label="Correction reason"
                  value={selected.currentVersion.correctionReason}
                />
              )}
            </>
          )}
          {stage === 'cycle' && (
            <>
              <Detail
                label="Cycle"
                value={`${selected.cycle.id} · ${selected.cycle.name}`}
              />
              <Detail label="Cycle status" value={selected.cycle.status} />
              <Detail label="Start date" value={selected.cycle.startDate} />
            </>
          )}
          {stage === 'unit' && (
            <>
              <Detail
                label="Production unit"
                value={`${selected.unit.id} · ${selected.unit.name}`}
              />
              <Detail label="Product" value={selected.unit.product} />
            </>
          )}
          {stage === 'farm' && (
            <>
              <Detail
                label="Farm"
                value={`${selected.farm.id} · ${selected.farm.name}`}
              />
              <Detail label="Farm location" value={selected.farm.location} />
            </>
          )}
          {stage === 'farmer' && (
            <>
              <Detail
                label="Farmer"
                value={`${selected.farmer.reference} · ${selected.farmer.name}`}
              />
              <Detail label="Community" value={selected.farmer.location} />
            </>
          )}
        </View>
      )}
    </View>
  );
}
