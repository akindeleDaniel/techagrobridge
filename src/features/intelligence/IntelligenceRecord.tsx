import { View } from 'react-native';
import type { RecordTarget } from '@/domain/intelligenceRules';
import { intelligenceData } from '@/domain/intelligenceRules';
import {
  batchChecklist,
  batchPhysical,
  batchTotal,
  batchUnit,
} from '@/domain/batchRules';
import { receiptQuantity } from '@/domain/collectionRules';
import { visibleOutputs } from '@/domain/outputRules';
import { visibleVisits } from '@/domain/fieldRules';
import type { StaffAccount } from '@/features/demo/accounts';
import { RegistryScreen } from '@/features/registry/RegistryScreen';
import { FieldWorkspace } from '@/features/field/FieldWorkspace';
import { OutputWorkspace } from '@/features/output/OutputWorkspace';
import { MobileReceiptDetails } from '@/features/collection/MobileReceiptViews';
import { BatchTrace } from '@/features/batches/BatchTrace';
import {
  Detail,
  Heading,
  Notice,
  Panel,
  Status,
} from '@/features/registry/RegistryControls';
import { useAgricultureStore } from '@/stores/agricultureStore';

// Reuse operational detail interfaces; their existing role rules govern actions.
export function IntelligenceRecord({
  account,
  mobile,
  target,
}: {
  account: StaffAccount;
  mobile: boolean;
  target: RecordTarget;
}) {
  const source = useAgricultureStore((state) => state.data);
  const data = intelligenceData(source, account);
  const unavailable = (
    <Notice
      error
      message="This record is no longer available in your shared workspace."
    />
  );
  if (
    target.kind === 'farmer' ||
    target.kind === 'farm' ||
    target.kind === 'unit' ||
    target.kind === 'case'
  ) {
    const records =
      target.kind === 'farmer'
        ? data.farmers
        : target.kind === 'farm'
          ? data.farms
          : target.kind === 'unit'
            ? data.units
            : data.duplicates;
    if (!records.some((item) => item.id === target.id)) return unavailable;
    return (
      <RegistryScreen
        account={account}
        mobile={mobile}
        home={false}
        onNavigate={() => {}}
        initialRecord={{ type: target.kind, id: target.id }}
      />
    );
  }
  if (target.kind === 'visit') {
    if (!visibleVisits(data, account).some((item) => item.id === target.id))
      return unavailable;
    return (
      <FieldWorkspace
        account={account}
        mobile={mobile}
        reviews={account.role === 'supervisor'}
        initialRecordId={target.id}
      />
    );
  }
  if (target.kind === 'output') {
    if (!visibleOutputs(data, account).some((item) => item.id === target.id))
      return unavailable;
    return (
      <OutputWorkspace
        account={account}
        mobile={mobile}
        reviews={account.role === 'supervisor'}
        initialRecordId={target.id}
      />
    );
  }
  if (target.kind === 'receipt') {
    const receipt = data.receipts.find((item) => item.id === target.id);
    return receipt ? (
      <Panel>
        <MobileReceiptDetails
          data={data}
          account={account}
          receipt={receipt}
          onCorrect={() => {}}
        />
      </Panel>
    ) : (
      unavailable
    );
  }
  const batch = data.batches.find((item) => item.id === target.id);
  if (!batch) return unavailable;
  const physical = batchPhysical(data, batch);
  return (
    <View className="gap-5">
      <Panel>
        <Heading primary title={batch.reference} description={batch.product} />
        <Status
          compact
          value={batch.status === 'closed' ? 'batch-closed' : batch.status}
        />
        <Detail
          label="Recorded quantity"
          value={receiptQuantity(batchTotal(data, batch.id), batchUnit(batch))}
        />
        <Detail
          label="Physical quantity"
          value={
            physical === undefined
              ? 'Not recorded'
              : receiptQuantity(physical, batchUnit(batch))
          }
        />
        {batchChecklist(data, batch).map((item) => (
          <Detail
            key={item.key}
            label={item.label}
            value={item.ok ? 'Passed' : 'Blocked'}
          />
        ))}
        {batch.closure && (
          <Detail
            label="Closure snapshot"
            value={`${batch.closure.at} · ${receiptQuantity(batch.closure.quantity, batchUnit(batch))} · ${batch.closure.sources.length} preserved source links`}
          />
        )}
      </Panel>
      <Panel>
        <Heading title="Source traceability" />
        <BatchTrace data={data} actor={account} batchId={batch.id} />
      </Panel>
    </View>
  );
}
