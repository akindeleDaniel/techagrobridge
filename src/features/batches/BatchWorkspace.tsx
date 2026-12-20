import { useState } from 'react';
import { Boxes } from 'lucide-react-native';
import { Text, View } from 'react-native';
import { AppButton } from '@/components/AppButton';
import {
  allocationIssue,
  batchChecklist,
  batchPhysical,
  batchState,
  batchTotal,
  batchUnit,
  visibleBatches,
  type BatchCommand,
} from '@/domain/batchRules';
import {
  receiptQuantity,
  receiptReference,
  receiptSource,
  visibleReceipts,
} from '@/domain/collectionRules';
import type { Batch, BatchEvent } from '@/domain/registryModels';
import { accountById, type StaffAccount } from '@/features/demo/accounts';
import {
  BackLink,
  Choice,
  Detail,
  Field,
  Heading,
  Notice,
  Panel,
  RecordRow,
  RegisterPanel,
  Status,
} from '@/features/registry/RegistryControls';
import { MobileFormScope, FormSection } from '@/features/registry/MobileForm';
import { useMobileHeader } from '@/features/registry/MobileListingContext';
import { RegisterTools } from '@/features/registry/RegisterTools';
import { useAgricultureStore } from '@/stores/agricultureStore';
import {
  batchConnected,
  useConnectivityStore,
} from '@/stores/connectivityStore';
import { BatchTrace } from './BatchTrace';

type Mode =
  'list' | 'create' | 'detail' | 'allocate' | 'physical' | 'trace' | 'return';
const titles: Record<Mode, string> = {
  list: 'Batches',
  create: 'Create batch',
  detail: 'Batch details',
  allocate: 'Allocate receipts',
  physical: 'Physical reconciliation',
  trace: 'Source traceability',
  return: 'Return to open',
};
const filters = [
  { value: 'all', label: 'All' },
  { value: 'open', label: 'Open' },
  { value: 'reconciled', label: 'Reconciled' },
  { value: 'closed', label: 'Closed' },
];
const eventLabels: Record<BatchEvent['type'], string> = {
  created: 'Created',
  allocated: 'Receipt allocated',
  removed: 'Allocation removed',
  physical: 'Physical quantity recorded',
  reconciled: 'Reconciled',
  returned: 'Returned to open',
  closed: 'Closed',
};

export function BatchWorkspace({
  account,
  mobile,
  onNavigate,
}: {
  account: StaffAccount;
  mobile: boolean;
  onNavigate?: () => void;
}) {
  const data = useAgricultureStore((state) => state.data);
  const busy = useAgricultureStore((state) => state.busy);
  const dispatch = useAgricultureStore((state) => state.dispatch);
  const connectivity = useConnectivityStore();
  const connected = batchConnected(connectivity);
  const disabled = busy || !connected;
  const receiver = account.role === 'collection';
  const manager = account.role === 'manager';
  const batches = visibleBatches(data, account);
  const [mode, setMode] = useState<Mode>('list');
  const [selectedId, setSelectedId] = useState('');
  const [product, setProduct] = useState<Batch['product']>('Maize');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [quantity, setQuantity] = useState('');
  const [reason, setReason] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState(false);
  const [confirmation, setConfirmation] = useState<BatchCommand | null>(null);
  const selected = batches.find((batch) => batch.id === selectedId);
  const go = (next: Mode) => {
    setMode(next);
    setMessage('');
    setConfirmation(null);
    setReason('');
    onNavigate?.();
  };
  const back = () =>
    go(mode === 'detail' || mode === 'create' ? 'list' : 'detail');
  useMobileHeader(mobile && mode !== 'list' ? titles[mode] : null, back);
  const run = async (command: BatchCommand) => {
    const result = await dispatch(command, account.id);
    setMessage(result.message);
    setError(!result.ok);
    if (result.ok) {
      setConfirmation(null);
      setSelectedId(result.id ?? selectedId);
      setMode('detail');
      setReason('');
      onNavigate?.();
    }
  };
  const shown = batches.filter(
    (batch) =>
      `${batch.reference} ${batch.product}`
        .toLowerCase()
        .includes(search.toLowerCase()) &&
      (filter === 'all' || batchState(batch) === filter),
  );
  const allocations = data.allocations.filter(
    (item) => item.batchId === selectedId,
  );
  const checklist = selected ? batchChecklist(data, selected) : [];
  const quantityLabel = (amount: number) =>
    receiptQuantity(amount, batchUnit(selected!));
  const physical = selected && batchPhysical(data, selected);
  const total = selected ? batchTotal(data, selected.id) : 0;
  const isOpen = selected && batchState(selected) === 'open';
  const isReconciled = selected && batchState(selected) === 'reconciled';

  return (
    <MobileFormScope active={mobile} title={titles[mode]}>
      <View className="gap-5 pb-8">
        {mode !== 'list' && !mobile && (
          <BackLink
            label={
              mode === 'detail' || mode === 'create'
                ? 'Batches'
                : 'Batch details'
            }
            inverse={false}
            onPress={back}
          />
        )}
        <View className="gap-3">
          <Choice
            label="Connectivity"
            value={connectivity.mode}
            onChange={connectivity.setMode}
            options={[
              { value: 'auto', label: 'Automatic' },
              { value: 'online', label: 'Demo online' },
              { value: 'offline', label: 'Demo offline' },
            ]}
          />
          <Text className="font-jakarta-regular text-caption text-muted-foreground">
            {connected
              ? 'Batch changes available · saved locally only.'
              : 'Offline or connectivity unknown · batch changes unavailable.'}{' '}
            No agricultural data is uploaded.
          </Text>
        </View>
        {message && <Notice message={message} error={error} />}
        {mode === 'list' && (
          <RegisterPanel mobile={mobile} icon={Boxes}>
            {receiver && (
              <AppButton
                label="Create batch"
                variant="accent"
                disabled={disabled}
                onPress={() => go('create')}
              />
            )}
            <RegisterTools
              title="Batches"
              search={search}
              onSearch={setSearch}
              searchLabel="Search batches"
              placeholder="Reference or product"
              value={filter}
              options={filters}
              onChange={setFilter}
            />
            {shown.length ? (
              [...shown].reverse().map((batch, index) => (
                <RecordRow
                  key={batch.id}
                  title={batch.reference}
                  subtitle={`${batch.product} · ${receiptQuantity(batchTotal(data, batch.id), batchUnit(batch))}`}
                  trailing={
                    <Status
                      compact
                      value={
                        batch.status === 'closed'
                          ? 'batch-closed'
                          : batch.status
                      }
                    />
                  }
                  isLast={index === shown.length - 1}
                  onPress={() => {
                    setSelectedId(batch.id);
                    go('detail');
                  }}
                />
              ))
            ) : (
              <Text className="font-jakarta-regular text-body text-muted-foreground">
                No batches match this search or status.
              </Text>
            )}
          </RegisterPanel>
        )}
        {mode === 'create' && receiver && (
          <Panel>
            <Heading title="Create batch" />
            <Choice
              label="Product"
              value={product}
              onChange={setProduct}
              options={[
                { value: 'Maize', label: 'Maize' },
                { value: 'Cassava', label: 'Cassava' },
                { value: 'Eggs', label: 'Eggs' },
              ]}
            />
            <AppButton
              label="Save batch"
              disabled={disabled}
              onPress={() => void run({ type: 'createBatch', product })}
            />
          </Panel>
        )}
        {mode !== 'list' && mode !== 'create' && selected && (
          <>
            <Panel>
              <Heading
                title={selected.reference}
                description={selected.product}
              />
              <Status
                compact
                value={
                  selected.status === 'closed'
                    ? 'batch-closed'
                    : selected.status
                }
              />
              <Detail label="Recorded total" value={quantityLabel(total)} />
              <Detail
                label="Physical quantity"
                value={
                  physical === undefined
                    ? 'Not recorded'
                    : quantityLabel(physical)
                }
              />
              {physical !== undefined && (
                <Detail
                  label="Physical minus recorded"
                  value={quantityLabel(physical - total)}
                />
              )}
              {selected.discrepancyReason && (
                <Detail
                  label="Physical discrepancy explanation"
                  value={selected.discrepancyReason}
                />
              )}
            </Panel>
            {mode === 'detail' && (
              <>
                <Panel>
                  <Heading title="Allocated receipts" />
                  {allocations.length === 0 && (
                    <Text className="font-jakarta-regular text-body text-muted-foreground">
                      No receipts allocated.
                    </Text>
                  )}
                  {allocations.map((allocation) => {
                    const receipt = data.receipts.find(
                      (item) => item.id === allocation.receiptId,
                    );
                    return (
                      <View key={allocation.id} className="gap-2">
                        <RecordRow
                          title={
                            receipt
                              ? receiptReference(receipt)
                              : allocation.receiptId
                          }
                          subtitle={quantityLabel(allocation.quantity)}
                          onPress={() => go('trace')}
                        />
                        {receiver && isOpen && (
                          <AppButton
                            label={`Remove ${receipt ? receiptReference(receipt) : allocation.receiptId}`}
                            variant="quiet"
                            disabled={disabled}
                            onPress={() =>
                              setConfirmation({
                                type: 'removeAllocation',
                                batchId: selected.id,
                                allocationId: allocation.id,
                              })
                            }
                          />
                        )}
                      </View>
                    );
                  })}
                  {receiver && isOpen && (
                    <>
                      <AppButton
                        label="Allocate receipts"
                        disabled={disabled}
                        onPress={() => go('allocate')}
                      />
                      <AppButton
                        label="Physical reconciliation"
                        variant="outline"
                        disabled={disabled}
                        onPress={() => {
                          go('physical');
                          setQuantity(
                            physical === undefined
                              ? ''
                              : String(
                                  batchUnit(selected) === 'g'
                                    ? physical / 1000
                                    : physical,
                                ),
                          );
                        }}
                      />
                    </>
                  )}
                  <AppButton
                    label="Trace sources"
                    variant="outline"
                    onPress={() => go('trace')}
                  />
                </Panel>
                <Panel>
                  <Heading title="Closure checklist" />
                  {checklist.map((item) => (
                    <Detail
                      key={item.key}
                      label={item.label}
                      value={item.ok ? 'Passed' : 'Blocked'}
                    />
                  ))}
                  {manager && isReconciled && (
                    <>
                      <AppButton
                        label="Close batch"
                        disabled={
                          disabled || checklist.some((item) => !item.ok)
                        }
                        onPress={() =>
                          setConfirmation({
                            type: 'closeBatch',
                            batchId: selected.id,
                          })
                        }
                      />
                      <AppButton
                        label="Return to open"
                        variant="outline"
                        disabled={disabled}
                        onPress={() => go('return')}
                      />
                    </>
                  )}
                  {selected.closure && (
                    <Detail
                      label="Closure snapshot"
                      value={`${selected.closure.at} · ${accountById(selected.closure.actorId)?.name ?? selected.closure.actorId} · ${quantityLabel(selected.closure.quantity)} · ${selected.closure.sources.length} source links preserved`}
                    />
                  )}
                  {selected.closure && checklist.some((item) => !item.ok) && (
                    <Notice
                      error
                      message="Later source concerns require attention. The closed quantity and original source links remain preserved."
                    />
                  )}
                </Panel>
                <Panel>
                  <Heading title="Batch history" />
                  {!selected.history?.length && (
                    <Text className="font-jakarta-regular text-body text-muted-foreground">
                      Existing demonstration batch · no recorded event history.
                    </Text>
                  )}
                  {[...(selected.history ?? [])]
                    .reverse()
                    .map((event, index) => (
                      <Detail
                        key={index}
                        label={eventLabels[event.type]}
                        value={[
                          event.at,
                          accountById(event.actorId)?.name ?? event.actorId,
                          event.receiptId,
                          event.quantity === undefined
                            ? ''
                            : quantityLabel(event.quantity),
                          event.reason,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      />
                    ))}
                </Panel>
              </>
            )}
            {mode === 'allocate' && receiver && isOpen && (
              <Panel>
                <Heading
                  title="Whole receipt allocation"
                  description="Each receipt can belong to one batch. Ineligible receipts show the blocking reason."
                />
                {visibleReceipts(data, account).map((receipt) => {
                  const issue = allocationIssue(data, selected, receipt);
                  const source = receiptSource(data, receipt);
                  return (
                    <View
                      key={receipt.id}
                      className="gap-2 border-b border-border pb-4"
                    >
                      <Detail
                        label={receiptReference(receipt)}
                        value={`${source.farmer?.name ?? 'Unavailable source'} · ${source.unit?.product ?? ''} · ${source.output ? receiptQuantity(receipt.accepted, source.output.unit) : receipt.accepted}`}
                      />
                      {issue ? (
                        <Text className="font-jakarta-regular text-label text-muted-foreground">
                          {issue}
                        </Text>
                      ) : (
                        <AppButton
                          label={`Allocate ${receiptReference(receipt)}`}
                          disabled={disabled}
                          onPress={() =>
                            void run({
                              type: 'allocateReceipt',
                              batchId: selected.id,
                              receiptId: receipt.id,
                            })
                          }
                        />
                      )}
                    </View>
                  );
                })}
              </Panel>
            )}
            {mode === 'physical' && receiver && isOpen && (
              <Panel>
                <Heading title="Physical reconciliation" />
                <Field
                  label={`Physical quantity (${batchUnit(selected) === 'g' ? 'kg' : 'eggs'})`}
                  value={quantity}
                  onChange={setQuantity}
                  keyboardType={
                    batchUnit(selected) === 'g' ? 'decimal-pad' : 'number-pad'
                  }
                />
                <Field
                  label="Discrepancy explanation"
                  value={reason}
                  onChange={setReason}
                  multiline
                />
                <AppButton
                  label="Save physical quantity"
                  disabled={disabled}
                  onPress={() =>
                    void run({
                      type: 'recordPhysical',
                      batchId: selected.id,
                      quantity,
                      reason,
                    })
                  }
                />
              </Panel>
            )}
            {mode === 'detail' && receiver && isOpen && (
              <AppButton
                label="Reconcile batch"
                disabled={disabled || total <= 0 || physical !== total}
                onPress={() =>
                  void run({ type: 'reconcileBatch', batchId: selected.id })
                }
              />
            )}
            {mode === 'return' && manager && isReconciled && (
              <Panel>
                <Heading title="Return to open" />
                <Field
                  label="Return reason"
                  value={reason}
                  onChange={setReason}
                  multiline
                />
                <AppButton
                  label="Confirm return to open"
                  disabled={disabled || !reason.trim()}
                  onPress={() =>
                    void run({
                      type: 'returnBatch',
                      batchId: selected.id,
                      reason,
                    })
                  }
                />
              </Panel>
            )}
            {mode === 'trace' && (
              <FormSection title="Source traceability">
                <BatchTrace data={data} actor={account} batchId={selected.id} />
              </FormSection>
            )}
            {confirmation && (
              <Panel>
                <Heading
                  title={
                    confirmation.type === 'closeBatch'
                      ? 'Confirm batch closure'
                      : 'Confirm allocation removal'
                  }
                  description={
                    confirmation.type === 'closeBatch'
                      ? 'The closed quantity and source links become immutable.'
                      : 'The whole receipt will become available for allocation again.'
                  }
                />
                <AppButton
                  label={
                    confirmation.type === 'closeBatch'
                      ? 'Confirm closure'
                      : 'Confirm removal'
                  }
                  disabled={disabled}
                  onPress={() => void run(confirmation)}
                />
                <AppButton
                  label="Cancel"
                  variant="outline"
                  disabled={busy}
                  onPress={() => setConfirmation(null)}
                />
              </Panel>
            )}
          </>
        )}
      </View>
    </MobileFormScope>
  );
}
