import { useCallback, useState } from 'react';
import { useNavigationMotion } from '@/components/NavigationTransition';
import { ChevronRight, Egg, Plus, Sprout } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';
import { DashboardIntro, DashboardStatistics } from '@/components/Dashboard';
import { HeroSurface } from '@/components/HeroSurface';
import { AppButton } from '@/components/AppButton';
import {
  parseReceiptQuantity,
  receiptQuantity,
  receiptReference,
  receiptSource,
  visibleReceipts,
  type ReceiptEntry,
} from '@/domain/collectionRules';
import { latestOutputVersion, visibleOutputs } from '@/domain/outputRules';
import type { Output, Receipt } from '@/domain/registryModels';
import type { StaffAccount } from '@/features/demo/accounts';
import { CycleSelector } from '@/features/registry/CycleSelector';
import {
  BackLink,
  Choice,
  Detail,
  Field,
  Heading,
  Notice,
  Panel,
  RecordRow,
  MobileRecordDivider,
  Status,
} from '@/features/registry/RegistryControls';
import { RegisterTools } from '@/features/registry/RegisterTools';
import { StatusFilter } from '@/features/registry/StatusFilter';
import { useAgricultureStore } from '@/stores/agricultureStore';
import {
  useMobileHeader,
  useMobileListing,
} from '@/features/registry/MobileListingContext';
import {
  MobileReceiptDetails,
  MobileReceiptForm,
  receiptInputErrors,
  type ReceiptErrors,
} from './MobileReceiptViews';
import tokens from '@/theme/tokens.json';

const receiptFilters = [
  { value: 'all', label: 'All' },
  { value: 'queued', label: 'Queued' },
  { value: 'synced', label: 'Shared locally' },
  { value: 'exceptions', label: 'Exceptions' },
];

function localDateTime() {
  const wat = new Date(Date.now() + 60 * 60 * 1000).toISOString();
  return { date: wat.slice(0, 10), time: wat.slice(11, 16) };
}

function blankEntry(outputId = ''): ReceiptEntry {
  return {
    outputId,
    context: 'unknown',
    ...localDateTime(),
    entry: 'kg',
    received: '',
    receivedLoose: '0',
    rejected: '0',
    rejectedLoose: '0',
    rejectionReason: '',
    discrepancyReason: '',
  };
}

export type CollectionEntry = {
  filter?: 'all' | 'queued' | 'exceptions';
  create?: boolean;
  receiptId?: string;
};

export function CollectionWorkspace({
  account,
  mobile,
  home = false,
  openCollections,
  initialView,
}: {
  account: StaffAccount;
  mobile: boolean;
  home?: boolean;
  openCollections?: (view?: CollectionEntry) => void;
  initialView?: CollectionEntry;
}) {
  const data = useAgricultureStore((state) => state.data);
  const busy = useAgricultureStore((state) => state.busy);
  const dispatch = useAgricultureStore((state) => state.dispatch);
  const receipts = visibleReceipts(data, account);
  const sources = visibleOutputs(data, account).filter(
    (output) => latestOutputVersion(data, output).syncStatus === 'synced',
  );
  const [mode, setMode] = useState<'list' | 'detail' | 'form'>(
    initialView?.create ? 'form' : initialView?.receiptId ? 'detail' : 'list',
  );
  useMobileListing(mobile && !home);
  const [selectedId, setSelectedId] = useState(initialView?.receiptId ?? '');
  useNavigationMotion(
    `receipt:${mode}:${selectedId}`,
    mode === 'list' ? 0 : mode === 'detail' ? 1 : 2,
  );
  const [entry, setEntry] = useState<ReceiptEntry>(blankEntry);
  const [correctionReason, setCorrectionReason] = useState('');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<string>(initialView?.filter ?? 'all');
  const [message, setMessage] = useState('');
  const [error, setError] = useState(false);
  const [inputErrors, setInputErrors] = useState<ReceiptErrors>({});
  const backToCollections = useCallback(() => {
    setMode('list');
    setMessage('');
    setInputErrors({});
  }, []);
  useMobileHeader(
    mobile && !home && mode !== 'list'
      ? mode === 'detail'
        ? 'Receipt details'
        : selectedId
          ? 'Correct receipt'
          : 'Record collection'
      : null,
    backToCollections,
  );
  const selected = receipts.find((receipt) => receipt.id === selectedId);
  const source = sources.find((output) => output.id === entry.outputId);
  const sourceDetails = source
    ? receiptSource(data, {
        id: '',
        outputId: source.id,
        received: 0,
        accepted: 0,
      })
    : undefined;
  const previous = receipts.filter(
    (receipt) =>
      receipt.outputId === entry.outputId && receipt.id !== selectedId,
  );
  const previousReceived = previous.reduce(
    (sum, receipt) => sum + receipt.received,
    0,
  );
  const quantity = (output: Output, amount: number) =>
    receiptQuantity(amount, output.unit);
  const sourceLabel = (output: Output) => {
    const details = receiptSource(data, {
      id: '',
      outputId: output.id,
      received: 0,
      accepted: 0,
    });
    return `${output.id} · ${details.farmer?.name ?? 'Unknown farmer'} · ${details.unit?.product ?? ''} · ${quantity(output, latestOutputVersion(data, output).quantity)}`;
  };
  const begin = (receipt?: Receipt) => {
    const output =
      receipt && data.outputs.find((item) => item.id === receipt.outputId);
    const dateTime = receipt?.receivedAt?.slice(0, 16);
    setSelectedId(receipt?.id ?? '');
    setEntry(
      receipt && output
        ? {
            outputId: receipt.outputId,
            context: receipt.context ?? 'unknown',
            date: dateTime?.slice(0, 10) ?? localDateTime().date,
            time: dateTime?.slice(11, 16) ?? localDateTime().time,
            entry: output.unit === 'g' ? 'kg' : 'eggs',
            received: String(
              output.unit === 'g' ? receipt.received / 1000 : receipt.received,
            ),
            receivedLoose: '0',
            rejected: String(
              output.unit === 'g'
                ? (receipt.rejected ?? receipt.received - receipt.accepted) /
                    1000
                : (receipt.rejected ?? receipt.received - receipt.accepted),
            ),
            rejectedLoose: '0',
            rejectionReason: receipt.rejectionReason ?? '',
            discrepancyReason: receipt.discrepancyReason ?? '',
          }
        : blankEntry(),
    );
    setCorrectionReason('');
    setInputErrors({});
    setMessage('');
    setMode('form');
  };
  const save = async () => {
    const result = await dispatch(
      {
        type: 'saveReceipt',
        id: selectedId || undefined,
        entry,
        correctionReason,
      },
      account.id,
    );
    setMessage(result.message);
    setError(!result.ok);
    setInputErrors(
      result.ok ? {} : receiptInputErrors(result.message, entry, source),
    );
    if (result.ok) {
      setSelectedId(result.id ?? '');
      setMode('detail');
    }
  };
  const sync = async () => {
    const result = await dispatch({ type: 'sync' }, account.id);
    setMessage(result.message);
    setError(!result.ok);
  };
  const update = (change: Partial<ReceiptEntry>) => {
    setInputErrors({});
    setEntry((old) => ({ ...old, ...change }));
  };
  const exceptions = receipts.filter((receipt) =>
    Boolean(
      (receipt.rejected && receipt.rejected > 0) ||
      receipt.discrepancyReason ||
      (receiptSource(data, receipt).output &&
        latestOutputVersion(data, receiptSource(data, receipt).output!)
          .reviewStatus !== 'accepted'),
    ),
  );
  const filtered = receipts.filter((receipt) => {
    const details = receiptSource(data, receipt);
    const text =
      `${receiptReference(receipt)} ${details.farmer?.name ?? ''} ${details.unit?.product ?? ''}`.toLowerCase();
    return (
      text.includes(search.toLowerCase()) &&
      (filter === 'all' ||
        (filter === 'exceptions'
          ? exceptions.includes(receipt)
          : (receipt.syncStatus ?? 'synced') === filter))
    );
  });

  if (home)
    return (
      <View className="gap-5 pb-8">
        {mobile ? (
          <>
            <DashboardIntro
              photo="collection"
              title="Collection operations"
              name={account.name}
              assignment={account.assignment}
            />
            <DashboardStatistics
              title="Collection overview"
              items={[
                {
                  label: 'Collection receipts',
                  note: 'Recorded deliveries',
                  value: receipts.length,
                  onPress: () => openCollections?.({ filter: 'all' }),
                },
                {
                  label: 'Queued receipts',
                  note: 'Awaiting simulated sync',
                  value: receipts.filter((item) => item.syncStatus === 'queued')
                    .length,
                  onPress: () => openCollections?.({ filter: 'queued' }),
                },
                {
                  label: 'Exceptions',
                  note: 'Require attention',
                  value: exceptions.length,
                  onPress: () => openCollections?.({ filter: 'exceptions' }),
                },
              ]}
            />
            <AppButton
              label="Record collection"
              variant="accent"
              onPress={() => openCollections?.({ create: true })}
            />
            {receipts.some((item) => item.syncStatus === 'queued') && (
              <AppButton
                label="Simulate sync"
                variant="outline"
                disabled={busy}
                onPress={() => void sync()}
              />
            )}
          </>
        ) : (
          <>
            <Panel>
              <HeroSurface photo="collection" className="gap-2 rounded-lg p-4">
                <Text className="font-jakarta-semibold text-h4 text-primary-foreground">
                  Collection overview
                </Text>
                <Text className="font-jakarta-regular text-body text-primary-foreground">
                  {account.assignment}
                </Text>
              </HeroSurface>
              <View className="flex-row flex-wrap gap-6 border-y border-border py-4">
                <Pressable
                  className="min-w-24 active:bg-muted focus:border-2 focus:border-border-interactive"
                  accessibilityRole="button"
                  accessibilityLabel={`Receipts, ${receipts.length}`}
                  onPress={() => openCollections?.({ filter: 'all' })}
                >
                  <Text className="font-jakarta-bold text-kpi text-primary">
                    {receipts.length}
                  </Text>
                  <Text className="font-jakarta-regular text-label text-muted-foreground">
                    Receipts
                  </Text>
                  <ChevronRight
                    size={16}
                    color={tokens.colors.muted.foreground}
                  />
                </Pressable>
                <Pressable
                  className="min-w-24 active:bg-muted focus:border-2 focus:border-border-interactive"
                  accessibilityRole="button"
                  accessibilityLabel={`Queued, ${receipts.filter((item) => item.syncStatus === 'queued').length}`}
                  onPress={() => openCollections?.({ filter: 'queued' })}
                >
                  <Text className="font-jakarta-bold text-kpi text-primary">
                    {
                      receipts.filter((item) => item.syncStatus === 'queued')
                        .length
                    }
                  </Text>
                  <Text className="font-jakarta-regular text-label text-muted-foreground">
                    Queued
                  </Text>
                  <ChevronRight
                    size={16}
                    color={tokens.colors.muted.foreground}
                  />
                </Pressable>
                <Pressable
                  className="min-w-24 active:bg-muted focus:border-2 focus:border-border-interactive"
                  accessibilityRole="button"
                  accessibilityLabel={`Exceptions, ${exceptions.length}`}
                  onPress={() => openCollections?.({ filter: 'exceptions' })}
                >
                  <Text className="font-jakarta-bold text-kpi text-primary">
                    {exceptions.length}
                  </Text>
                  <Text className="font-jakarta-regular text-label text-muted-foreground">
                    Exceptions
                  </Text>
                  <ChevronRight
                    size={16}
                    color={tokens.colors.muted.foreground}
                  />
                </Pressable>
              </View>
              <AppButton
                label="Record collection"
                variant="accent"
                onPress={() => openCollections?.({ create: true })}
              />
              {receipts.some((item) => item.syncStatus === 'queued') && (
                <AppButton
                  label="Simulate sync"
                  variant="outline"
                  onPress={() => void sync()}
                  disabled={busy}
                />
              )}
            </Panel>
          </>
        )}
        <Panel>
          <Heading title="Recent receipts" />
          {[...receipts]
            .reverse()
            .slice(0, 4)
            .map((receipt) => {
              const details = receiptSource(data, receipt);
              return (
                <RecordRow
                  key={receipt.id}
                  title={receiptReference(receipt)}
                  subtitle={`${details.farmer?.name ?? ''} · ${details.unit?.product ?? ''} · ${receipt.receivedAt?.slice(0, 10) ?? 'Existing record'}`}
                  onPress={() => openCollections?.({ receiptId: receipt.id })}
                />
              );
            })}
        </Panel>
        <Panel>
          <Heading title="Exceptions" />
          <Text className="font-jakarta-regular text-body text-foreground">
            {exceptions.length
              ? `${exceptions.length} receipts have rejection, discrepancy or source review exceptions.`
              : 'No receipt exceptions.'}
          </Text>
        </Panel>
      </View>
    );

  return (
    <View className="gap-5 pb-8">
      {mode !== 'list' && !mobile && (
        <BackLink
          label="Collections"
          inverse={false}
          onPress={() => {
            setMode('list');
            setMessage('');
          }}
        />
      )}
      {message &&
        !(mobile && mode === 'form' && Object.keys(inputErrors).length > 0) && (
          <Notice message={message} error={error} />
        )}
      {mode === 'list' && mobile && (
        <View className="gap-5">
          <AppButton
            label="Record collection"
            variant="accent"
            icon={
              <Plus
                size={20}
                color={tokens.colors.accent.foreground}
                strokeWidth={2}
              />
            }
            onPress={() => begin()}
          />
          {receipts.some((item) => item.syncStatus === 'queued') && (
            <AppButton
              label="Simulate sync"
              variant="outline"
              onPress={() => void sync()}
              disabled={busy}
            />
          )}
          <View className="gap-3">
            <RegisterTools
              title="Receipts"
              search={search}
              onSearch={setSearch}
              searchLabel="Search receipts"
              placeholder="Reference, farmer or product"
              value={filter}
              options={receiptFilters}
              onChange={setFilter}
            />
            <View>
              {filtered.length ? (
                [...filtered].reverse().map((receipt, index) => {
                  const details = receiptSource(data, receipt);
                  const synced = (receipt.syncStatus ?? 'synced') === 'synced';
                  const ProductIcon =
                    details.unit?.product === 'Eggs' ? Egg : Sprout;
                  return (
                    <Pressable
                      key={receipt.id}
                      accessibilityRole="button"
                      accessibilityLabel={`${receiptReference(receipt)}, ${details.farmer?.name ?? ''}, ${details.unit?.product ?? ''}, ${details.output ? quantity(details.output, receipt.accepted) : ''}, ${synced ? 'Shared locally' : 'Queued'}`}
                      onPress={() => {
                        setSelectedId(receipt.id);
                        setMode('detail');
                        setMessage('');
                      }}
                      className="relative min-h-20 flex-row items-center gap-2 py-2 active:bg-muted"
                    >
                      <View className="h-10 w-10 items-center justify-center rounded-lg bg-muted">
                        <ProductIcon
                          size={20}
                          color={tokens.colors.primary.DEFAULT}
                          strokeWidth={1.8}
                        />
                      </View>
                      <View className="min-w-0 flex-1 gap-1 pl-1">
                        <Text className="font-jakarta-semibold text-label text-foreground">
                          {receiptReference(receipt)}
                        </Text>
                        <Text className="font-jakarta-regular text-caption text-muted-foreground">
                          {details.farmer?.name ?? ''} ·{' '}
                          {details.unit?.product ?? ''}
                        </Text>
                      </View>
                      <View className="max-w-24 items-end gap-1">
                        <Text className="text-right font-jakarta-semibold text-label text-foreground">
                          {details.output
                            ? quantity(details.output, receipt.accepted)
                            : ''}
                        </Text>
                        <View className="flex-row items-center gap-1">
                          <View
                            className={`h-1.5 w-1.5 rounded-full ${synced ? 'bg-success' : 'bg-warning'}`}
                          />
                          <Text
                            className={`text-right font-jakarta-medium text-caption ${synced ? 'text-success' : 'text-warning'}`}
                          >
                            {synced ? 'Shared locally' : 'Queued'}
                          </Text>
                        </View>
                      </View>
                      <ChevronRight
                        size={16}
                        color={tokens.colors.muted.foreground}
                      />
                      <MobileRecordDivider
                        isLast={index === filtered.length - 1}
                      />
                    </Pressable>
                  );
                })
              ) : (
                <Text className="py-4 font-jakarta-regular text-label text-muted-foreground">
                  No receipts match this search or status.
                </Text>
              )}
            </View>
          </View>
        </View>
      )}
      {mode === 'list' && !mobile && (
        <Panel>
          <Heading
            title="Collection register"
            description="Receipts recorded at Greenfield Collection Centre"
          />
          <AppButton
            label="Record collection"
            variant="accent"
            onPress={() => begin()}
          />
          {receipts.some((item) => item.syncStatus === 'queued') && (
            <AppButton
              label="Simulate sync"
              variant="outline"
              onPress={() => void sync()}
              disabled={busy}
            />
          )}
          <Field
            label="Search receipts"
            value={search}
            onChange={setSearch}
            placeholder="Reference, farmer or product"
          />
          <StatusFilter
            value={filter}
            options={receiptFilters}
            onChange={setFilter}
          />
          {filtered.length ? (
            [...filtered].reverse().map((receipt) => {
              const details = receiptSource(data, receipt);
              return (
                <RecordRow
                  key={receipt.id}
                  title={receiptReference(receipt)}
                  subtitle={`${details.farmer?.name ?? ''} · ${details.unit?.product ?? ''} · ${details.output ? quantity(details.output, receipt.accepted) : ''}`}
                  trailing={<Status value={receipt.syncStatus ?? 'synced'} />}
                  onPress={() => {
                    setSelectedId(receipt.id);
                    setMode('detail');
                    setMessage('');
                  }}
                />
              );
            })
          ) : (
            <Text className="font-jakarta-regular text-label text-muted-foreground">
              No receipts match this search or status.
            </Text>
          )}
        </Panel>
      )}
      {mobile && mode === 'detail' && selected && (
        <MobileReceiptDetails
          data={data}
          account={account}
          receipt={selected}
          onCorrect={() => begin(selected)}
        />
      )}
      {mode === 'detail' &&
        !mobile &&
        selected &&
        (() => {
          const details = receiptSource(data, selected);
          const output = details.output;
          const allocated = data.allocations.find(
            (item) => item.receiptId === selected.id,
          );
          const batch = data.batches.find(
            (item) => item.id === allocated?.batchId,
          );
          return (
            <Panel>
              <Heading
                title={receiptReference(selected)}
                description={`${details.farmer?.name ?? ''} · ${details.unit?.product ?? ''}`}
              />
              <View className="flex-row flex-wrap gap-2">
                <Status value={selected.syncStatus ?? 'synced'} />
                <Status
                  value={latestOutputVersion(data, output!).reviewStatus}
                />
              </View>
              <Detail
                label="Source output / version"
                value={`${selected.outputId} · version ${selected.sourceVersion ?? 1}`}
              />
              <Detail
                label="Current source review"
                value={latestOutputVersion(data, output!).reviewStatus}
              />
              <Detail
                label="Declared at receipt"
                value={quantity(
                  output!,
                  selected.declared ??
                    latestOutputVersion(data, output!).quantity,
                )}
              />
              <Detail
                label="Received"
                value={quantity(output!, selected.received)}
              />
              <Detail
                label="Rejected"
                value={quantity(
                  output!,
                  selected.rejected ?? selected.received - selected.accepted,
                )}
              />
              <Detail
                label="Accepted"
                value={quantity(output!, selected.accepted)}
              />
              <Detail
                label="Delivery context"
                value={selected.context ?? 'Unknown'}
              />
              <Detail
                label="Date and time · WAT"
                value={
                  selected.receivedAt?.slice(0, 16).replace('T', ' ') ??
                  'Existing record'
                }
              />
              <Detail
                label="Receiving officer"
                value={
                  selected.receiverId === account.id
                    ? account.name
                    : (selected.receiverId ?? 'Existing record')
                }
              />
              {selected.rejectionReason && (
                <Detail
                  label="Rejection reason"
                  value={selected.rejectionReason}
                />
              )}
              {selected.discrepancyReason && (
                <Detail
                  label="Discrepancy explanation"
                  value={selected.discrepancyReason}
                />
              )}
              {selected.correctionReason && (
                <Detail
                  label="Latest correction"
                  value={selected.correctionReason}
                />
              )}
              <Detail
                label="Batch allocation"
                value={batch?.reference ?? 'Unallocated'}
              />
              {selected.revisions?.map((revision, index) => (
                <Detail
                  key={index}
                  label={`Previous revision ${index + 1}`}
                  value={`${quantity(output!, revision.received)} received · ${revision.reason}`}
                />
              ))}
              {!allocated && (
                <AppButton
                  label="Correct receipt"
                  variant="accent"
                  onPress={() => begin(selected)}
                />
              )}
            </Panel>
          );
        })()}
      {mobile && mode === 'form' && (
        <MobileReceiptForm
          data={data}
          account={account}
          sources={sources}
          selected={selected}
          entry={entry}
          update={update}
          correctionReason={correctionReason}
          onCorrectionReason={(value) => {
            setCorrectionReason(value);
            setInputErrors({});
          }}
          errors={inputErrors}
          busy={busy}
          onSave={() => void save()}
        />
      )}
      {mode === 'form' && !mobile && (
        <Panel>
          <Heading
            title={selectedId ? 'Correct receipt' : 'Record collection'}
          />
          {selectedId ? (
            <Detail
              label="Source output"
              value={source ? sourceLabel(source) : entry.outputId}
            />
          ) : (
            <CycleSelector
              label="Locally shared output"
              value={entry.outputId}
              options={sources.map((output) => ({
                value: output.id,
                label: sourceLabel(output),
              }))}
              onChange={(outputId) =>
                update({
                  outputId,
                  entry:
                    data.outputs.find((item) => item.id === outputId)?.unit ===
                    'eggs'
                      ? 'eggs'
                      : 'kg',
                  received: '',
                  rejected: '0',
                })
              }
            />
          )}
          {source && sourceDetails && (
            <>
              <Detail
                label="Farmer / product"
                value={`${sourceDetails.farmer?.name ?? ''} · ${sourceDetails.unit?.product ?? ''}`}
              />
              <Detail
                label="Declared source quantity"
                value={quantity(
                  source,
                  latestOutputVersion(data, source).quantity,
                )}
              />
              <Detail
                label="Source review"
                value={latestOutputVersion(data, source).reviewStatus}
              />
              {latestOutputVersion(data, source).reviewStatus !==
                'accepted' && (
                <Notice message="Source review remains unresolved. Recording a receipt does not approve it." />
              )}
              <Detail
                label="Previous deliveries"
                value={`${previous.length} · ${quantity(source, previousReceived)} received`}
              />
              {previous.map((receipt) => (
                <Detail
                  key={receipt.id}
                  label={receiptReference(receipt)}
                  value={`${quantity(source, receipt.received)} received · ${quantity(source, receipt.accepted)} accepted`}
                />
              ))}
            </>
          )}
          <Choice
            label="Delivery context"
            value={entry.context}
            options={[
              { value: 'partial', label: 'Partial' },
              { value: 'final', label: 'Final' },
              { value: 'unknown', label: 'Unknown' },
            ]}
            onChange={(context) => update({ context })}
          />
          <View className="flex-row flex-wrap gap-3">
            <View className="min-w-36 flex-1">
              <Field
                label="Date · YYYY-MM-DD"
                value={entry.date}
                onChange={(date) => update({ date })}
              />
            </View>
            <View className="min-w-28 flex-1">
              <Field
                label="Time · HH:mm WAT"
                value={entry.time}
                onChange={(time) => update({ time })}
              />
            </View>
          </View>
          {source?.unit === 'eggs' && (
            <Choice
              label="Quantity entry"
              value={entry.entry}
              options={[
                { value: 'eggs', label: 'Individual eggs' },
                { value: 'trays', label: 'Trays + loose eggs' },
              ]}
              onChange={(value) =>
                update({
                  entry: value,
                  received: '',
                  rejected: '0',
                  receivedLoose: '0',
                  rejectedLoose: '0',
                })
              }
            />
          )}
          <Field
            label={
              entry.entry === 'trays'
                ? 'Received full trays'
                : `Received · ${source?.unit === 'eggs' ? 'eggs' : 'kg'}`
            }
            value={entry.received}
            onChange={(received) => update({ received })}
            keyboardType={
              source?.unit === 'eggs' ? 'number-pad' : 'decimal-pad'
            }
          />
          {entry.entry === 'trays' && (
            <Field
              label="Received loose eggs · 0–29"
              value={entry.receivedLoose}
              onChange={(receivedLoose) => update({ receivedLoose })}
              keyboardType="number-pad"
            />
          )}
          <Field
            label={
              entry.entry === 'trays'
                ? 'Rejected full trays'
                : `Rejected · ${source?.unit === 'eggs' ? 'eggs' : 'kg'}`
            }
            value={entry.rejected}
            onChange={(rejected) => update({ rejected })}
            keyboardType={
              source?.unit === 'eggs' ? 'number-pad' : 'decimal-pad'
            }
          />
          {entry.entry === 'trays' && (
            <Field
              label="Rejected loose eggs · 0–29"
              value={entry.rejectedLoose}
              onChange={(rejectedLoose) => update({ rejectedLoose })}
              keyboardType="number-pad"
            />
          )}
          <Field
            label="Rejection reason · required when rejecting"
            value={entry.rejectionReason}
            onChange={(rejectionReason) => update({ rejectionReason })}
            multiline
          />
          <Field
            label="Discrepancy explanation · required for over-delivery or final difference"
            value={entry.discrepancyReason}
            onChange={(discrepancyReason) => update({ discrepancyReason })}
            multiline
          />
          {source && <Detail label="Receiving officer" value={account.name} />}
          {source &&
            (() => {
              try {
                const received = parseReceiptQuantity(
                  entry,
                  entry.received,
                  entry.receivedLoose,
                  source.unit,
                );
                const rejected = parseReceiptQuantity(
                  entry,
                  entry.rejected,
                  entry.rejectedLoose,
                  source.unit,
                );
                if (received <= 0 || rejected > received) return null;
                return (
                  <>
                    <Detail
                      label="Accepted quantity"
                      value={quantity(source, received - rejected)}
                    />
                    <Detail
                      label="Cumulative received"
                      value={quantity(source, previousReceived + received)}
                    />
                  </>
                );
              } catch {
                return null;
              }
            })()}
          {selectedId && (
            <Field
              label="Correction reason · required"
              value={correctionReason}
              onChange={setCorrectionReason}
              multiline
            />
          )}
          <AppButton
            label={selectedId ? 'Save correction' : 'Record receipt'}
            variant="accent"
            onPress={() => void save()}
            disabled={busy || !entry.outputId}
          />
        </Panel>
      )}
    </View>
  );
}
