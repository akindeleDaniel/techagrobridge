import { useNavigationMotion } from '@/components/NavigationTransition';
import {
  batchConnected,
  useConnectivityStore,
} from '@/stores/connectivityStore';
import { MobileFormScope, FormPair } from '@/features/registry/MobileForm';
import { useMobileHeader } from '@/features/registry/MobileListingContext';
import { CalendarDays, Plus } from 'lucide-react-native';
import tokens from '@/theme/tokens.json';
import { RegisterTools } from '@/features/registry/RegisterTools';
import { useMemo, useState, type ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import { AppButton } from '@/components/AppButton';
import type {
  FieldVisit,
  LivestockEvent,
  VisitContent,
} from '@/domain/registryModels';
import {
  emptyVisitContent,
  latestVersion,
  population,
  visibleVisits,
} from '@/domain/fieldRules';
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
import { useAgricultureStore } from '@/stores/agricultureStore';
import { StatusFilter } from '@/features/registry/StatusFilter';
import { CycleSelector } from '@/features/registry/CycleSelector';
import {
  OptionDropdown,
  SegmentedChoice,
} from '@/features/registry/FormOptions';

type ViewMode = 'list' | 'detail' | 'form';
const eventOptions = [
  { value: 'observed', label: 'Observed count' },
  { value: 'addition', label: 'Addition' },
  { value: 'death', label: 'Death' },
  { value: 'removal', label: 'Removal' },
  { value: 'transfer', label: 'Transfer' },
] as const;
const dateText = (value: string) =>
  value ? value.replace('T', ' ').slice(0, 16) : 'Not recorded';

export function FieldWorkspace({
  account,
  mobile,
  reviews = false,
  openRegistry,
  listHeader,
  initialRecordId,
}: {
  account: StaffAccount;
  mobile: boolean;
  reviews?: boolean;
  openRegistry?: () => void;
  listHeader?: ReactNode;
  initialRecordId?: string;
}) {
  const connected = useConnectivityStore(batchConnected);
  const data = useAgricultureStore((state) => state.data);
  const busy = useAgricultureStore((state) => state.busy);
  const dispatch = useAgricultureStore((state) => state.dispatch);
  const scoped = useMemo(() => visibleRegistry(data, account), [data, account]);
  const visits = useMemo(() => visibleVisits(data, account), [data, account]);
  const [mode, setMode] = useState<ViewMode>(
    initialRecordId ? 'detail' : 'list',
  );
  const [selectedId, setSelectedId] = useState(initialRecordId ?? '');
  useNavigationMotion(
    `visit:${mode}:${selectedId}`,
    mode === 'list' ? 0 : mode === 'detail' ? 1 : 2,
  );
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState(reviews ? 'pending' : 'all');
  const [content, setContent] = useState<VisitContent>(emptyVisitContent);
  const [cycleId, setCycleId] = useState('');
  const [correctionReason, setCorrectionReason] = useState('');
  const [decisionReason, setDecisionReason] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState(false);
  const selected = visits.find((visit) => visit.id === selectedId);
  const selectedVersion = selected && latestVersion(selected);
  const update = <K extends keyof VisitContent>(
    key: K,
    value: VisitContent[K],
  ) => setContent((old) => ({ ...old, [key]: value }));
  const unitFor = (id: string) => {
    const cycle = data.cycles.find((item) => item.id === id);
    return data.units.find((item) => item.id === cycle?.unitId);
  };
  const cycleTitle = (id: string) => {
    const cycle = data.cycles.find((item) => item.id === id);
    const unit = unitFor(id);
    const farm = data.farms.find((item) => item.id === unit?.farmId);
    const farmer = data.farmers.find((item) => item.id === farm?.farmerId);
    return [farmer?.name, unit?.name, cycle?.name].filter(Boolean).join(' · ');
  };
  const status = (visit: FieldVisit) => {
    const version = latestVersion(visit);
    return version.syncStatus === 'draft'
      ? 'draft'
      : version.syncStatus === 'queued'
        ? 'queued'
        : version.reviewStatus;
  };
  const filtered = visits
    .filter((visit) => {
      const label =
        `${cycleTitle(visit.cycleId)} ${visit.id} ${latestVersion(visit).content.visitType}`.toLowerCase();
      const state = status(visit);
      return (
        label.includes(search.toLowerCase()) &&
        (filter === 'all' ||
          (filter === 'history'
            ? ['accepted', 'rejected'].includes(state)
            : filter === state))
      );
    })
    .sort((a, b) =>
      reviews && filter === 'pending'
        ? latestVersion(a).capturedAt.localeCompare(latestVersion(b).capturedAt)
        : latestVersion(b).capturedAt.localeCompare(
            latestVersion(a).capturedAt,
          ),
    );
  const begin = (visit?: FieldVisit) => {
    setSelectedId(visit?.id ?? '');
    setCycleId(visit?.cycleId ?? '');
    setContent(
      visit
        ? structuredClone(latestVersion(visit).content)
        : emptyVisitContent(),
    );
    setCorrectionReason(
      visit && latestVersion(visit).syncStatus === 'draft'
        ? latestVersion(visit).correctionReason
        : '',
    );
    setMessage('');
    setMode('form');
  };
  const save = async (submit: boolean) => {
    const result = await dispatch(
      {
        type: 'saveVisit',
        id: selectedId || undefined,
        cycleId,
        content,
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
    }
  };
  const decide = async (outcome: 'accepted' | 'queried' | 'rejected') => {
    const result = await dispatch(
      { type: 'reviewVisit', id: selectedId, outcome, reason: decisionReason },
      account.id,
    );
    setMessage(result.message);
    setError(!result.ok);
    if (result.ok) setDecisionReason('');
  };
  const addEvent = () =>
    update('livestockEvents', [
      ...content.livestockEvents,
      {
        id: `event-${Date.now()}-${content.livestockEvents.length}`,
        kind: 'observed',
        count: 0,
        reason: '',
        targetCycleId: '',
      },
    ]);
  const changeEvent = (index: number, change: Partial<LivestockEvent>) =>
    update(
      'livestockEvents',
      content.livestockEvents.map((event, i) =>
        i === index ? { ...event, ...change } : event,
      ),
    );
  const activeCycles = scoped.cycles.filter(
    (cycle) => cycle.status === 'active',
  );
  const unit = unitFor(cycleId);
  const transferTargets = activeCycles.filter((cycle) => {
    const target = unitFor(cycle.id);
    return (
      cycle.id !== cycleId &&
      target?.kind === 'poultry' &&
      target.product === unit?.product &&
      target.farmId === unit?.farmId
    );
  });

  const formTitle =
    mode === 'detail'
      ? 'Visit details'
      : selectedId
        ? 'Visit correction or draft'
        : 'Create field visit';
  useMobileHeader(mobile && mode !== 'list' ? formTitle : null, () => {
    setMode(mode === 'form' && selectedId ? 'detail' : 'list');
    setMessage('');
  });
  return (
    <MobileFormScope
      active={mobile && mode !== 'list'}
      title={formTitle}
      error={error ? message : ''}
    >
      <View className="gap-5 pb-8">
        {mode !== 'list' && !mobile && (
          <BackLink
            label={
              mode === 'form' && selectedId
                ? 'Visit details'
                : reviews
                  ? 'Reviews'
                  : 'Field work'
            }
            onPress={() => {
              setMode(mode === 'form' && selectedId ? 'detail' : 'list');
              setMessage('');
            }}
            inverse={mobile}
          />
        )}
        {message && <Notice message={message} error={error} />}
        {mode === 'list' && listHeader}
        {mode === 'list' && (
          <RegisterPanel mobile={mobile} icon={CalendarDays}>
            {!mobile && (
              <Heading
                title={reviews ? 'Submission reviews' : 'Field visits'}
              />
            )}
            {!reviews && (
              <AppButton
                label="Create visit"
                variant="accent"
                icon={
                  mobile ? (
                    <Plus size={20} color={tokens.colors.accent.foreground} />
                  ) : undefined
                }
                onPress={() => begin()}
              />
            )}
            {reviews && (
              <AppButton
                label="Duplicate investigations"
                variant="outline"
                onPress={openRegistry ?? (() => undefined)}
              />
            )}
            {mobile ? (
              <RegisterTools
                title="Visits"
                search={search}
                onSearch={setSearch}
                searchLabel="Search visits"
                placeholder="Farmer, cycle or visit reference"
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
                  label="Search visits"
                  value={search}
                  onChange={setSearch}
                  placeholder="Farmer, cycle or visit reference"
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
              filtered.map((visit, index) => (
                <RecordRow
                  key={visit.id}
                  isLast={index === filtered.length - 1}
                  title={cycleTitle(visit.cycleId)}
                  subtitle={`${visit.id} · ${latestVersion(visit).content.date} · ${latestVersion(visit).content.visitType}`}
                  trailing={<Status value={status(visit)} />}
                  onPress={() => {
                    setSelectedId(visit.id);
                    setMode('detail');
                    setMessage('');
                  }}
                />
              ))
            ) : (
              <Text className="font-jakarta-regular text-label text-muted-foreground">
                {visits.length === 0
                  ? 'No field visits recorded yet.'
                  : 'No visits match this search or status.'}
              </Text>
            )}
          </RegisterPanel>
        )}
        {mode === 'detail' && selected && selectedVersion && (
          <>
            <Panel>
              <Heading
                title={cycleTitle(selected.cycleId)}
                description={`${selected.id} · ${selectedVersion.content.date} ${selectedVersion.content.time}`}
              />
              <View className="flex-row flex-wrap gap-2">
                <Status value={selectedVersion.syncStatus} />
                <Status value={selectedVersion.reviewStatus} />
                <Status value={selectedVersion.assurance} />
              </View>
              {selectedVersion.decision && (
                <Notice
                  message={`${selectedVersion.decision.outcome}: ${selectedVersion.decision.reason}`}
                />
              )}
              <Detail
                label="Visit type"
                value={selectedVersion.content.visitType}
              />
              <Detail
                label="Observations"
                value={selectedVersion.content.observations}
              />
              <Detail
                label="Issues"
                value={selectedVersion.content.issues || 'None recorded'}
              />
              <Detail
                label="Next action"
                value={selectedVersion.content.nextAction}
              />
              {selectedVersion.content.cropActivities.map((activity, index) => (
                <Detail
                  key={index}
                  label={`Crop activity ${index + 1}`}
                  value={activity}
                />
              ))}
              {selectedVersion.content.livestockEvents.map((event) => (
                <Detail
                  key={event.id}
                  label={
                    event.kind === 'transfer'
                      ? 'Transfer · outgoing and incoming'
                      : event.kind
                  }
                  value={`${event.count}${event.reason ? ` · ${event.reason}` : ''}${event.kind === 'transfer' ? ` · to ${cycleTitle(event.targetCycleId)}` : ''}`}
                />
              ))}
              {unitFor(selected.cycleId)?.kind === 'poultry' && (
                <>
                  <Detail
                    label="Reported population"
                    value={String(
                      population(data, selected.cycleId, 'reported'),
                    )}
                  />
                  <Detail
                    label="Accepted population"
                    value={String(
                      population(data, selected.cycleId, 'accepted'),
                    )}
                  />
                  {selectedVersion.content.livestockEvents
                    .filter(
                      (event) =>
                        event.kind === 'observed' &&
                        event.count !==
                          population(data, selected.cycleId, 'reported'),
                    )
                    .map((event) => (
                      <Notice
                        key={event.id}
                        message={`Observed ${event.count}; reported derived population ${population(data, selected.cycleId, 'reported')}. Discrepancy requires review.`}
                      />
                    ))}
                </>
              )}
              <Detail
                label="Demonstration evidence"
                value={
                  selectedVersion.content.evidence.length
                    ? selectedVersion.content.evidence
                        .map((e) => e.label)
                        .join(', ')
                    : 'No approved demonstration evidence asset available'
                }
              />
              <Detail
                label="Location"
                value={selectedVersion.content.location.label}
              />
              {!reviews &&
                (selectedVersion.syncStatus === 'draft' ||
                  (selectedVersion.reviewStatus === 'queried' &&
                    selectedVersion.syncStatus === 'synced')) && (
                  <AppButton
                    label={
                      selectedVersion.syncStatus === 'draft'
                        ? 'Resume draft'
                        : 'Respond with correction'
                    }
                    onPress={() => begin(selected)}
                  />
                )}
              {reviews &&
                selectedVersion.syncStatus === 'synced' &&
                selectedVersion.reviewStatus === 'pending' && (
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
                        onPress={() => void decide('accepted')}
                        disabled={busy || !connected}
                      />
                      <AppButton
                        label="Query"
                        onPress={() => void decide('queried')}
                        disabled={busy || !connected}
                      />
                      <AppButton
                        label="Reject"
                        onPress={() => void decide('rejected')}
                        disabled={busy || !connected}
                      />
                    </View>
                  </>
                )}
            </Panel>
            <Panel>
              <Heading title="Version and review history" />
              {selected.versions.map((version) => (
                <View
                  key={version.number}
                  className="gap-2 border-b border-border pb-4"
                >
                  <Text className="font-jakarta-semibold text-body text-primary">
                    Version {version.number} · {version.reviewStatus}
                  </Text>
                  <Detail
                    label="Captured by / at"
                    value={`${selected.officerId} · ${dateText(version.capturedAt)}`}
                  />
                  <Detail
                    label="Sync / assurance"
                    value={`${version.syncStatus} · ${version.assurance}`}
                  />
                  {version.correctionReason ? (
                    <Detail
                      label="Correction reason"
                      value={version.correctionReason}
                    />
                  ) : null}
                  {version.decision && (
                    <Detail
                      label="Review decision"
                      value={`${version.decision.outcome} · ${version.decision.reason} · ${version.decision.actorId} · ${dateText(version.decision.at)}`}
                    />
                  )}
                  <Detail
                    label="Recorded observations"
                    value={version.content.observations}
                  />
                </View>
              ))}
            </Panel>
          </>
        )}
        {mode === 'form' && !reviews && (
          <>
            <Panel>
              <Heading
                title={
                  selectedId
                    ? 'Visit correction or draft'
                    : 'Create field visit'
                }
              />
              {selectedId && selected ? (
                <Detail
                  label="Production cycle"
                  value={cycleTitle(selected.cycleId)}
                />
              ) : (
                <CycleSelector
                  label="Assigned active cycle"
                  value={cycleId}
                  options={activeCycles.map((cycle) => ({
                    value: cycle.id,
                    label: cycleTitle(cycle.id),
                  }))}
                  onChange={(value) => {
                    setCycleId(value);
                    setContent((old) => ({
                      ...old,
                      cropActivities:
                        unitFor(value)?.kind === 'crop'
                          ? old.cropActivities
                          : [],
                      livestockEvents:
                        unitFor(value)?.kind === 'poultry'
                          ? old.livestockEvents
                          : [],
                    }));
                  }}
                />
              )}
              <FormPair desktopRow>
                <View className={mobile ? 'min-w-0 flex-1' : 'min-w-40 flex-1'}>
                  <Field
                    label="Visit date · YYYY-MM-DD"
                    value={content.date}
                    onChange={(v) => update('date', v)}
                  />
                </View>
                <View className={mobile ? 'min-w-0 flex-1' : 'min-w-40 flex-1'}>
                  <Field
                    label="Time · HH:MM"
                    value={content.time}
                    onChange={(v) => update('time', v)}
                  />
                </View>
              </FormPair>
              <Field
                label="Visit type"
                value={content.visitType}
                onChange={(v) => update('visitType', v)}
              />
              <Field
                label="Observations"
                value={content.observations}
                onChange={(v) => update('observations', v)}
                multiline
              />
              <Field
                label="Identified issues"
                value={content.issues}
                onChange={(v) => update('issues', v)}
                multiline
              />
              <Field
                label="Next action"
                value={content.nextAction}
                onChange={(v) => update('nextAction', v)}
                multiline
              />
              {unit?.kind === 'crop' && (
                <>
                  <Heading title="Crop activities" />
                  {content.cropActivities.map((activity, index) => (
                    <View key={index} className="gap-2">
                      <Field
                        label={`Activity ${index + 1}`}
                        value={activity}
                        onChange={(value) =>
                          update(
                            'cropActivities',
                            content.cropActivities.map((item, i) =>
                              i === index ? value : item,
                            ),
                          )
                        }
                      />
                      <Pressable
                        accessibilityRole="button"
                        onPress={() =>
                          update(
                            'cropActivities',
                            content.cropActivities.filter(
                              (_, i) => i !== index,
                            ),
                          )
                        }
                      >
                        <Text className="font-jakarta-medium text-label text-primary">
                          Remove activity
                        </Text>
                      </Pressable>
                    </View>
                  ))}
                  <AppButton
                    label="Add crop activity"
                    onPress={() =>
                      update('cropActivities', [...content.cropActivities, ''])
                    }
                  />
                </>
              )}
              {unit?.kind === 'poultry' && (
                <>
                  <Heading title="Livestock events" />
                  {content.livestockEvents.map((event, index) => (
                    <View
                      key={event.id}
                      className="gap-3 border-t border-border py-4"
                    >
                      <OptionDropdown
                        label={`Event ${index + 1}`}
                        value={event.kind}
                        options={eventOptions}
                        onChange={(value) =>
                          changeEvent(index, { kind: value, targetCycleId: '' })
                        }
                      />
                      <Field
                        label={
                          event.kind === 'observed'
                            ? 'Observed headcount'
                            : 'Headcount'
                        }
                        value={String(event.count)}
                        onChange={(value) =>
                          changeEvent(index, { count: Number(value) })
                        }
                        keyboardType="number-pad"
                      />
                      {event.kind === 'death' && (
                        <Field
                          label="Death reason · required"
                          value={event.reason}
                          onChange={(value) =>
                            changeEvent(index, { reason: value })
                          }
                        />
                      )}
                      {event.kind === 'transfer' && (
                        <CycleSelector
                          label="Destination group"
                          value={event.targetCycleId}
                          options={transferTargets.map((cycle) => ({
                            value: cycle.id,
                            label: cycleTitle(cycle.id),
                          }))}
                          onChange={(value) =>
                            changeEvent(index, { targetCycleId: value })
                          }
                        />
                      )}
                      <Pressable
                        accessibilityRole="button"
                        onPress={() =>
                          update(
                            'livestockEvents',
                            content.livestockEvents.filter(
                              (_, i) => i !== index,
                            ),
                          )
                        }
                      >
                        <Text className="font-jakarta-medium text-label text-primary">
                          Remove event
                        </Text>
                      </Pressable>
                    </View>
                  ))}
                  <AppButton label="Add livestock event" onPress={addEvent} />
                </>
              )}
              {selectedId && selectedVersion?.syncStatus !== 'draft' && (
                <Field
                  label="Correction reason · required"
                  value={correctionReason}
                  onChange={setCorrectionReason}
                  multiline
                />
              )}
              <Detail
                label="Demonstration evidence"
                value="No demonstration photo is available for this visit."
              />
              <SegmentedChoice
                label="Location"
                value={content.location.source}
                options={[
                  { value: 'not-recorded', label: 'Not recorded' },
                  { value: 'demo', label: 'Demo location' },
                ]}
                onChange={(value) =>
                  update(
                    'location',
                    value === 'demo'
                      ? {
                          label:
                            'Fictional Greenfield location (no device GPS)',
                          source: 'demo',
                        }
                      : {
                          label: 'No location recorded',
                          source: 'not-recorded',
                        },
                  )
                }
              />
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
          </>
        )}
      </View>
    </MobileFormScope>
  );
}
