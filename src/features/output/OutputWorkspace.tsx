import { useNavigationMotion } from '@/components/NavigationTransition';
import {
  batchConnected,
  useConnectivityStore,
} from '@/stores/connectivityStore';
import { MobileFormScope, FormPair } from '@/features/registry/MobileForm';
import { useMobileHeader } from '@/features/registry/MobileListingContext';
import { Sprout, Plus } from 'lucide-react-native';
import tokens from '@/theme/tokens.json';
import { RegisterTools } from '@/features/registry/RegisterTools';
import { useMemo, useState, type ReactNode } from 'react';
import { Text, View } from 'react-native';
import { AppButton } from '@/components/AppButton';
import type { Output } from '@/domain/registryModels';
import {
  effectiveOutputVersion,
  latestOutputVersion,
  outputOfficer,
  visibleOutputs,
  type OutputEntry,
} from '@/domain/outputRules';
import { visibleRegistry } from '@/domain/registryRules';
import type { StaffAccount } from '@/features/demo/accounts';
import {
  BackLink,
  Detail,
  Field,
  Heading,
  Notice,
  Panel,
  RecordRow,
  RegisterPanel,
  Status,
} from '@/features/registry/RegistryControls';
import { StatusFilter } from '@/features/registry/StatusFilter';
import { CycleSelector } from '@/features/registry/CycleSelector';
import { SegmentedChoice } from '@/features/registry/FormOptions';
import { useAgricultureStore } from '@/stores/agricultureStore';

const today = () => new Date().toISOString().slice(0, 10);
const blank = (): OutputEntry => ({
  date: today(),
  entry: 'kg',
  enteredQuantity: '',
  looseEggs: '0',
});
type Mode = 'list' | 'detail' | 'form';

export function OutputWorkspace({
  account,
  mobile,
  reviews = false,
  listHeader,
  initialRecordId,
  onNavigate,
}: {
  account: StaffAccount;
  mobile: boolean;
  reviews?: boolean;
  listHeader?: ReactNode;
  initialRecordId?: string;
  onNavigate?: () => void;
}) {
  const connected = useConnectivityStore(batchConnected);
  const data = useAgricultureStore((state) => state.data);
  const busy = useAgricultureStore((state) => state.busy);
  const dispatch = useAgricultureStore((state) => state.dispatch);
  const outputs = useMemo(() => visibleOutputs(data, account), [data, account]);
  const cycles = useMemo(
    () =>
      visibleRegistry(data, account).cycles.filter(
        (c) => c.status === 'active',
      ),
    [data, account],
  );
  const [mode, setMode] = useState<Mode>(initialRecordId ? 'detail' : 'list');
  const [selectedId, setSelectedId] = useState(initialRecordId ?? '');
  useNavigationMotion(
    `output:${mode}:${selectedId}`,
    mode === 'list' ? 0 : mode === 'detail' ? 1 : 2,
  );
  const [cycleId, setCycleId] = useState('');
  const [entry, setEntry] = useState<OutputEntry>(blank);
  const [correctionReason, setCorrectionReason] = useState('');
  const [decisionReason, setDecisionReason] = useState('');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState(reviews ? 'pending' : 'all');
  const [message, setMessage] = useState('');
  const [error, setError] = useState(false);
  const selected = outputs.find((o) => o.id === selectedId);
  const version = selected && latestOutputVersion(data, selected);
  const unitFor = (id: string) =>
    data.units.find(
      (u) => u.id === data.cycles.find((c) => c.id === id)?.unitId,
    );
  const title = (id: string) => {
    const unit = unitFor(id);
    const farm = data.farms.find((f) => f.id === unit?.farmId);
    const farmer = data.farmers.find((f) => f.id === farm?.farmerId);
    return [farmer?.name, unit?.name].filter(Boolean).join(' · ');
  };
  const label = (output: Output) => {
    const v = latestOutputVersion(data, output);
    return v.syncStatus === 'draft'
      ? 'draft'
      : v.syncStatus === 'queued'
        ? 'queued'
        : v.reviewStatus;
  };
  const filtered = outputs.filter(
    (output) =>
      `${title(output.cycleId)} ${output.id}`
        .toLowerCase()
        .includes(search.toLowerCase()) &&
      (filter === 'all' ||
        (filter === 'history'
          ? ['accepted', 'rejected'].includes(label(output))
          : label(output) === filter)),
  );
  const update = (change: Partial<OutputEntry>) =>
    setEntry((old) => ({ ...old, ...change }));
  const begin = (output?: Output) => {
    setSelectedId(output?.id ?? '');
    setCycleId(output?.cycleId ?? '');
    const previous = output && latestOutputVersion(data, output);
    setEntry(
      previous
        ? {
            date: previous.date,
            entry: previous.entry,
            enteredQuantity: previous.enteredQuantity,
            looseEggs: String(previous.looseEggs),
          }
        : blank(),
    );
    setCorrectionReason(
      previous?.syncStatus === 'draft' ? previous.correctionReason : '',
    );
    setMessage('');
    setMode('form');
    onNavigate?.();
  };
  const save = async (submit: boolean) => {
    const result = await dispatch(
      {
        type: 'saveOutput',
        id: selectedId || undefined,
        cycleId,
        entry,
        submit,
        correctionReason,
      },
      account.id,
    );
    setMessage(
      result.ok
        ? submit
          ? 'Queued locally for simulated sync. Review begins after sync.'
          : 'Draft saved privately on this device.'
        : result.message,
    );
    setError(!result.ok);
    if (result.ok) {
      setSelectedId(result.id ?? '');
      setMode('detail');
      onNavigate?.();
    }
  };
  const review = async (outcome: 'accepted' | 'queried' | 'rejected') => {
    const result = await dispatch(
      { type: 'reviewOutput', id: selectedId, outcome, reason: decisionReason },
      account.id,
    );
    setMessage(result.message);
    setError(!result.ok);
    if (result.ok) setDecisionReason('');
  };
  const quantityText = (output: Output, quantity: number) =>
    output.unit === 'g'
      ? `${(quantity / 1000).toFixed(3).replace(/\.?0+$/, '')} kg`
      : `${quantity} eggs`;
  const versionQuantityText = (output: Output) => {
    const current = latestOutputVersion(data, output);
    return current.syncStatus === 'draft'
      ? current.enteredQuantity
        ? `${current.enteredQuantity} ${current.entry === 'kg' ? 'kg' : current.entry === 'trays' ? 'trays' : 'eggs'} entered`
        : 'Quantity not entered'
      : quantityText(output, current.quantity);
  };
  const currentUnit = unitFor(cycleId);
  const readonly = account.role !== 'field' && !reviews;

  const formTitle =
    mode === 'detail'
      ? 'Output details'
      : selectedId
        ? 'Output correction or draft'
        : 'Declare output';
  const backToList = () => {
    setMode('list');
    setMessage('');
    onNavigate?.();
  };
  useMobileHeader(mobile && mode !== 'list' ? formTitle : null, backToList);
  return (
    <MobileFormScope
      active={mobile && mode !== 'list'}
      title={formTitle}
      error={error ? message : ''}
    >
      <View className="gap-5 pb-8">
        {mode !== 'list' && !mobile && (
          <BackLink label="Outputs" inverse={mobile} onPress={backToList} />
        )}
        {message && <Notice message={message} error={error} />}
        {mode === 'list' && listHeader}
        {mode === 'list' && (
          <RegisterPanel mobile={mobile} icon={Sprout}>
            {!mobile && (
              <Heading
                title={
                  reviews
                    ? 'Output reviews'
                    : readonly
                      ? 'Shared output sources'
                      : 'Agricultural outputs'
                }
              />
            )}
            {account.role === 'field' && (
              <AppButton
                label="Declare output"
                variant="accent"
                icon={
                  mobile ? (
                    <Plus size={20} color={tokens.colors.accent.foreground} />
                  ) : undefined
                }
                onPress={() => begin()}
              />
            )}
            {mobile ? (
              <RegisterTools
                title="Outputs"
                search={search}
                onSearch={setSearch}
                searchLabel="Search outputs"
                placeholder="Farmer, unit or output reference"
                value={filter}
                options={
                  reviews
                    ? [
                        { value: 'pending', label: 'Pending' },
                        { value: 'queried', label: 'Queries' },
                        { value: 'history', label: 'History' },
                      ]
                    : [
                        { value: 'all', label: 'All' },
                        { value: 'draft', label: 'Drafts' },
                        { value: 'queued', label: 'Queued' },
                        { value: 'pending', label: 'Pending' },
                        { value: 'queried', label: 'Queried' },
                        { value: 'history', label: 'History' },
                      ]
                }
                onChange={setFilter}
              />
            ) : (
              <>
                {' '}
                <Field
                  label="Search outputs"
                  value={search}
                  onChange={setSearch}
                  placeholder="Farmer, unit or output reference"
                />
                <StatusFilter
                  value={filter}
                  options={
                    reviews
                      ? [
                          { value: 'pending', label: 'Pending' },
                          { value: 'queried', label: 'Queries' },
                          { value: 'history', label: 'History' },
                        ]
                      : [
                          { value: 'all', label: 'All' },
                          { value: 'draft', label: 'Drafts' },
                          { value: 'queued', label: 'Queued' },
                          { value: 'pending', label: 'Pending' },
                          { value: 'queried', label: 'Queried' },
                          { value: 'history', label: 'History' },
                        ]
                  }
                  onChange={setFilter}
                />
              </>
            )}

            {filtered.length ? (
              filtered.map((output, index) => (
                <RecordRow
                  key={output.id}
                  isLast={index === filtered.length - 1}
                  title={title(output.cycleId)}
                  subtitle={`${output.id} · ${versionQuantityText(output)} · ${latestOutputVersion(data, output).date}`}
                  trailing={<Status value={label(output)} />}
                  onPress={() => {
                    setSelectedId(output.id);
                    setMode('detail');
                    setMessage('');
                    onNavigate?.();
                  }}
                />
              ))
            ) : (
              <Text className="font-jakarta-regular text-label text-muted-foreground">
                {outputs.length
                  ? 'No outputs match this search or status.'
                  : 'No output declarations recorded yet.'}
              </Text>
            )}
          </RegisterPanel>
        )}
        {mode === 'detail' && selected && version && (
          <>
            <Panel>
              <Heading
                title={title(selected.cycleId)}
                description={selected.id}
              />
              <View className="flex-row flex-wrap gap-2">
                <Status value={version.syncStatus} />
                <Status value={version.reviewStatus} />
              </View>
              <Detail
                label="Product"
                value={unitFor(selected.cycleId)?.product ?? ''}
              />
              <Detail
                label="Declared quantity"
                value={versionQuantityText(selected)}
              />
              <Detail label="Output date" value={version.date} />
              <Detail
                label="Source cycle"
                value={
                  data.cycles.find((c) => c.id === selected.cycleId)?.name ??
                  selected.cycleId
                }
              />
              <Detail
                label="Field officer"
                value={outputOfficer(data, selected)}
              />
              {selected.unit === 'eggs' && version.entry === 'trays' && (
                <Detail
                  label="Original egg entry"
                  value={`${version.enteredQuantity} full trays + ${version.looseEggs} loose eggs = ${version.quantity} eggs`}
                />
              )}
              <Detail
                label="Reported effective quantity"
                value={
                  effectiveOutputVersion(data, selected, 'reported')
                    ? quantityText(
                        selected,
                        effectiveOutputVersion(data, selected, 'reported')!
                          .quantity,
                      )
                    : 'Not reported yet'
                }
              />
              <Detail
                label="Accepted effective quantity"
                value={
                  effectiveOutputVersion(data, selected, 'accepted')
                    ? quantityText(
                        selected,
                        effectiveOutputVersion(data, selected, 'accepted')!
                          .quantity,
                      )
                    : 'Not accepted yet'
                }
              />
              <Detail
                label="Linked receipts"
                value={
                  data.receipts
                    .filter((r) => r.outputId === selected.id)
                    .map((r) => r.id)
                    .join(', ') || 'None'
                }
              />
              {account.role === 'field' &&
                (version.syncStatus === 'draft' ||
                  (version.syncStatus === 'synced' &&
                    (version.reviewStatus === 'queried' ||
                      version.reviewStatus === 'accepted') &&
                    !data.receipts.some(
                      (r) => r.outputId === selected.id,
                    ))) && (
                  <AppButton
                    label={
                      version.syncStatus === 'draft'
                        ? 'Resume draft'
                        : 'Create correction'
                    }
                    onPress={() => begin(selected)}
                  />
                )}
              {reviews &&
                version.syncStatus === 'synced' &&
                version.reviewStatus === 'pending' && (
                  <>
                    <Field
                      label="Decision reason"
                      value={decisionReason}
                      onChange={setDecisionReason}
                      multiline
                    />
                    <View
                      className={mobile ? 'gap-2' : 'flex-row flex-wrap gap-2'}
                    >
                      <AppButton
                        label="Accept"
                        onPress={() => void review('accepted')}
                        disabled={busy || !connected}
                      />
                      <AppButton
                        label="Query"
                        onPress={() => void review('queried')}
                        disabled={busy || !connected}
                      />
                      <AppButton
                        label="Reject"
                        onPress={() => void review('rejected')}
                        disabled={busy || !connected}
                      />
                    </View>
                  </>
                )}
            </Panel>
            <Panel>
              <Heading title="Version and review history" />
              {(selected.versions ?? [version]).map((v) => (
                <View
                  key={v.number}
                  className="gap-2 border-b border-border pb-4"
                >
                  <Text className="font-jakarta-semibold text-body text-primary">
                    Version {v.number} · {v.reviewStatus}
                  </Text>
                  <Detail
                    label="Quantity / date"
                    value={`${quantityText(selected, v.quantity)} · ${v.date}`}
                  />
                  <Detail label="Sync status" value={v.syncStatus} />
                  {v.correctionReason ? (
                    <Detail
                      label="Correction reason"
                      value={v.correctionReason}
                    />
                  ) : null}
                  {v.decision && (
                    <Detail
                      label="Review decision"
                      value={`${v.decision.outcome} · ${v.decision.reason} · ${v.decision.actorId} · ${v.decision.at.slice(0, 16)}`}
                    />
                  )}
                </View>
              ))}
            </Panel>
          </>
        )}
        {mode === 'form' && account.role === 'field' && (
          <Panel>
            <Heading
              title={
                selectedId ? 'Output correction or draft' : 'Declare output'
              }
            />
            {selectedId && selected ? (
              <Detail
                label="Production cycle"
                value={title(selected.cycleId)}
              />
            ) : (
              <CycleSelector
                label="Assigned active cycle"
                value={cycleId}
                options={cycles.map((cycle) => ({
                  value: cycle.id,
                  label: title(cycle.id),
                }))}
                onChange={(value) => {
                  setCycleId(value);
                  setEntry({
                    ...blank(),
                    entry: unitFor(value)?.kind === 'crop' ? 'kg' : 'eggs',
                  });
                }}
              />
            )}
            {currentUnit && (
              <Detail label="Inherited product" value={currentUnit.product} />
            )}
            <Field
              label="Output date · YYYY-MM-DD"
              value={entry.date}
              onChange={(date) => update({ date })}
            />
            {currentUnit?.kind === 'poultry' && (
              <SegmentedChoice
                label="Egg entry"
                value={entry.entry}
                options={[
                  { value: 'eggs', label: 'Individual eggs' },
                  { value: 'trays', label: 'Full trays + loose eggs' },
                ]}
                onChange={(value) =>
                  update({ entry: value, enteredQuantity: '', looseEggs: '0' })
                }
              />
            )}
            <FormPair>
              {currentUnit && (
                <Field
                  label={
                    currentUnit.kind === 'crop'
                      ? 'Harvest quantity · kg'
                      : entry.entry === 'trays'
                        ? 'Full trays'
                        : 'Individual eggs'
                  }
                  value={entry.enteredQuantity}
                  onChange={(enteredQuantity) => update({ enteredQuantity })}
                  keyboardType={
                    currentUnit.kind === 'crop' ? 'decimal-pad' : 'number-pad'
                  }
                />
              )}
              {currentUnit?.kind === 'poultry' && entry.entry === 'trays' && (
                <Field
                  label="Loose eggs · 0–29"
                  value={entry.looseEggs}
                  onChange={(looseEggs) => update({ looseEggs })}
                  keyboardType="number-pad"
                />
              )}
            </FormPair>
            {selectedId && version?.syncStatus !== 'draft' && (
              <Field
                label="Correction reason · required"
                value={correctionReason}
                onChange={setCorrectionReason}
                multiline
              />
            )}
            <View className="gap-2">
              <AppButton
                label="Submit for review"
                variant="accent"
                onPress={() => void save(true)}
                disabled={busy || !cycleId}
              />
              <AppButton
                label="Save draft"
                variant="outline"
                onPress={() => void save(false)}
                disabled={busy || !cycleId}
              />
            </View>
          </Panel>
        )}
      </View>
    </MobileFormScope>
  );
}
