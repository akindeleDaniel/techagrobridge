import { useNavigationMotion } from '@/components/NavigationTransition';
import {
  batchConnected,
  useConnectivityStore,
} from '@/stores/connectivityStore';
import { MobileFormScope, FormPair } from './MobileForm';
import { useMobileHeader } from './MobileListingContext';
import {
  Plus,
  Sprout,
  Users,
  MapPin,
  ChevronRight,
  RefreshCw,
  UserRoundSearch,
} from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { DashboardIntro, DashboardStatistics } from '@/components/Dashboard';
import { HeroSurface } from '@/components/HeroSurface';
import { AppButton } from '@/components/AppButton';
import type { DuplicateCase, FarmerKind } from '@/domain/registryModels';
import {
  kindLabels,
  registryQueueCount,
  visibleRegistry,
  type RegistryCommand,
} from '@/domain/registryRules';
import type { StaffAccount } from '@/features/demo/accounts';
import { useAgricultureStore } from '@/stores/agricultureStore';
import tokens from '@/theme/tokens.json';
import { RegisterTools } from './RegisterTools';
import { EnrolmentWizard } from './EnrolmentWizard';
import { ProductionForm } from './ProductionForm';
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
} from './RegistryControls';

export type RegistryEntry = 'directory' | 'farms' | 'cycles' | 'duplicates';

type Page =
  | { type: 'home' | 'directory' | 'farms' | 'cycles' | 'enrol' | 'duplicates' }
  | {
      type:
        | 'farmer'
        | 'farm'
        | 'unit'
        | 'newFarm'
        | 'newUnit'
        | 'newCycle'
        | 'case';
      id: string;
    };

type Filter = FarmerKind | 'all';
const filters: { value: Filter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'crop', label: 'Crop' },
  { value: 'livestock', label: 'Livestock' },
  { value: 'mixed', label: 'Mixed' },
];

function ClassificationFilter({
  value,
  onChange,
}: {
  value: Filter;
  onChange: (value: Filter) => void;
}) {
  return (
    <View className="gap-2">
      <Text className="font-jakarta-medium text-label text-foreground">
        Classification
      </Text>
      <View className="flex-row gap-2">
        {filters.map((option) => (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityLabel={option.label}
            accessibilityState={{ selected: value === option.value }}
            onPress={() => onChange(option.value)}
            className={`min-h-[44px] min-w-0 items-center justify-center rounded-lg border border-border-interactive px-1 py-2 ${value === option.value ? 'bg-secondary' : 'bg-background'}`}
            style={{ flex: option.value === 'livestock' ? 1.6 : 1 }}
          >
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.85}
              className={`text-center font-jakarta-medium text-label ${value === option.value ? 'text-primary' : 'text-foreground'}`}
            >
              {option.label}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

function DuplicateDecision({
  item,
  busy,
  onReview,
}: {
  item: DuplicateCase;
  busy: boolean;
  onReview: (command: RegistryCommand) => Promise<void>;
}) {
  const connected = useConnectivityStore(batchConnected);
  const [status, setStatus] = useState<'distinct' | 'same' | 'clarification'>(
    'clarification',
  );
  const [reason, setReason] = useState('');
  return (
    <View className="gap-4">
      <Choice<'distinct' | 'same' | 'clarification'>
        label="Review decision"
        value={status}
        options={[
          { value: 'distinct', label: 'Distinct person' },
          { value: 'same', label: 'Same person' },
          { value: 'clarification', label: 'Needs clarification' },
        ]}
        onChange={setStatus}
      />
      <Field
        label="Decision reason"
        value={reason}
        onChange={setReason}
        multiline
        placeholder="Explain the basis for this decision"
      />
      <AppButton
        label="Save review decision"
        disabled={busy || !connected || !reason.trim()}
        onPress={() =>
          void onReview({ type: 'resolve', id: item.id, status, reason })
        }
      />
    </View>
  );
}

export function RegistryScreen({
  account,
  mobile,
  home,
  onNavigate,
  initialView = 'directory',
  initialRecord,
}: {
  account: StaffAccount;
  mobile: boolean;
  home: boolean;
  onNavigate: () => void;
  initialView?: RegistryEntry;
  initialRecord?: { type: 'farmer' | 'farm' | 'unit' | 'case'; id: string };
}) {
  const data = useAgricultureStore((state) => state.data);
  const busy = useAgricultureStore((state) => state.busy);
  const dispatch = useAgricultureStore((state) => state.dispatch);
  const [page, setPage] = useState<Page>(
    initialRecord ?? { type: home ? 'home' : initialView },
  );
  const pageDepth: Record<Page['type'], number> = {
    home: 0,
    directory: 1,
    farms: 1,
    cycles: 1,
    duplicates: 1,
    farmer: 2,
    case: 2,
    enrol: 3,
    farm: 3,
    newFarm: 4,
    unit: 4,
    newUnit: 5,
    newCycle: 5,
  };
  useNavigationMotion(
    `registry:${page.type}:${'id' in page ? page.id : ''}`,
    pageDepth[page.type],
  );
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [feedback, setFeedback] = useState<{
    message: string;
    error: boolean;
  } | null>(null);
  const [confirmCycle, setConfirmCycle] = useState<string | null>(null);
  const field = account.role === 'field';
  const supervisor = account.role === 'supervisor';
  const view = useMemo(() => visibleRegistry(data, account), [data, account]);
  const queued = field ? registryQueueCount(data, account) : 0;
  const draft = data.enrolmentDrafts[account.id];
  const shown = view.farmers.filter(
    (f) =>
      (filter === 'all' || f.kind === filter) &&
      `${f.name} ${f.reference} ${f.location}`
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
  );

  function go(next: Page) {
    setFeedback(null);
    setConfirmCycle(null);
    setPage(next);
    onNavigate();
  }

  async function perform(
    command: RegistryCommand,
    next?: Page | ((id?: string, duplicate?: boolean) => Page),
  ) {
    const result = await dispatch(command, account.id);
    if (result.ok && next) {
      go(typeof next === 'function' ? next(result.id, result.duplicate) : next);
    }
    setFeedback({ message: result.message, error: !result.ok });
    if (result.ok) onNavigate();
  }

  const back = (label: string, next: Page) =>
    mobile &&
    !['home', 'directory', 'duplicates', 'farms', 'cycles'].includes(
      page.type,
    ) ? null : (
      <BackLink
        label={label}
        onPress={() => go(next)}
        inverse={
          mobile &&
          !['duplicates', 'directory', 'farms', 'cycles'].includes(page.type)
        }
      />
    );
  const queue =
    field && queued > 0 ? (
      <Panel>
        <View className="flex-row items-center gap-3">
          <View className="h-10 w-10 items-center justify-center rounded-lg bg-muted">
            <RefreshCw size={20} color={tokens.colors.primary.DEFAULT} />
          </View>
          <View className="flex-1">
            <Text className="font-jakarta-semibold text-body text-primary">
              {queued} queued {queued === 1 ? 'change' : 'changes'}
            </Text>
            <Text className="font-jakarta-regular text-caption text-muted-foreground">
              Saved on this device
            </Text>
          </View>
        </View>
        <Text className="font-jakarta-regular text-label text-muted-foreground">
          Share eligible records with other demo workspaces. This is a local
          status simulation, not a network upload.
        </Text>
        <AppButton
          label="Simulate sync"
          variant="accent"
          disabled={busy}
          onPress={() => void perform({ type: 'sync' })}
        />
      </Panel>
    ) : null;

  let content;
  if (page.type === 'home') {
    const noFarm = view.farmers.filter(
      (f) => !view.farms.some((farm) => farm.farmerId === f.id),
    ).length;
    content = (
      <>
        {mobile ? (
          <>
            <DashboardIntro
              photo="field"
              title="Your field operations"
              name={account.name}
              assignment={account.assignment}
            />
            <DashboardStatistics
              title="Your registry"
              items={[
                {
                  label: 'Assigned farmers',
                  note: 'Farmer records',
                  value: view.farmers.length,
                  onPress: () => go({ type: 'directory' }),
                },
                {
                  label: 'Established farms',
                  note: 'Linked farm records',
                  value: view.farms.length,
                  onPress: () => go({ type: 'farms' }),
                },
                {
                  label: 'Active cycles',
                  note: 'Current production',
                  value: view.cycles.filter(
                    (cycle) => cycle.status === 'active',
                  ).length,
                  onPress: () => go({ type: 'cycles' }),
                },
              ]}
            />
            <AppButton
              label="Enrol farmer"
              variant="accent"
              onPress={() => go({ type: 'enrol' })}
            />
            {noFarm > 0 && (
              <Text className="font-jakarta-medium text-label text-warning">
                {noFarm} farmers need farm setup.
              </Text>
            )}
            <AppButton
              label="Open farmer directory"
              variant="outline"
              onPress={() => go({ type: 'directory' })}
            />
            {draft && (
              <AppButton
                label="Resume enrolment draft"
                variant="outline"
                onPress={() => go({ type: 'enrol' })}
              />
            )}
          </>
        ) : (
          <>
            <HeroSurface
              photo="field"
              className={`gap-2 ${mobile ? 'pb-1' : 'rounded-xl bg-primary p-6'}`}
            >
              <Text className="font-jakarta-medium text-label text-secondary">
                Field operations · Agricultural pilot
              </Text>
              <Text className="font-jakarta-bold text-h1 text-primary-foreground">
                Hello, {account.name.split(' ')[0]}.
              </Text>
              <Text className="font-jakarta-regular text-body text-primary-foreground">
                Manage assigned farmers and establish their production records.
              </Text>
            </HeroSurface>
            <Panel>
              <Heading
                title="Your registry"
                description="Current local records"
              />
              <View className="flex-row flex-wrap gap-4">
                {[
                  {
                    label: 'Farmers',
                    value: view.farmers.length,
                    Icon: Users,
                    destination: 'directory' as const,
                  },
                  {
                    label: 'Farms',
                    value: view.farms.length,
                    Icon: MapPin,
                    destination: 'farms' as const,
                  },
                  {
                    label: 'Active cycles',
                    value: view.cycles.filter((c) => c.status === 'active')
                      .length,
                    Icon: Sprout,
                    destination: 'cycles' as const,
                  },
                ].map(({ label, value, Icon, destination }) => (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`${label}, ${value}`}
                    onPress={() => go({ type: destination })}
                    key={label}
                    className="min-w-[80px] flex-1 gap-1 border-l border-border pl-3 active:bg-muted focus:border-2 focus:border-border-interactive"
                  >
                    <ChevronRight
                      size={16}
                      color={tokens.colors.muted.foreground}
                    />
                    <Icon size={19} color={tokens.colors.primary.DEFAULT} />
                    <Text className="font-jakarta-bold text-kpi text-primary">
                      {value}
                    </Text>
                    <Text className="font-jakarta-regular text-caption text-muted-foreground">
                      {label}
                    </Text>
                  </Pressable>
                ))}
              </View>
              {noFarm > 0 && (
                <Text className="font-jakarta-medium text-label text-warning">
                  {noFarm} {noFarm === 1 ? 'farmer needs' : 'farmers need'} farm
                  setup.
                </Text>
              )}
              <AppButton
                label="Enrol farmer"
                variant="accent"
                onPress={() => go({ type: 'enrol' })}
              />
              <AppButton
                label="Open farmer directory"
                variant="outline"
                onPress={() => go({ type: 'directory' })}
              />
              {draft && (
                <AppButton
                  label="Resume enrolment draft"
                  variant="outline"
                  onPress={() => go({ type: 'enrol' })}
                />
              )}
            </Panel>
          </>
        )}
        {queue}
        <Panel>
          <Heading title="Assigned farmers" />
          {view.farmers.map((f) => (
            <RecordRow
              key={f.id}
              title={f.name}
              subtitle={`${kindLabels[f.kind]} · ${f.reference}`}
              trailing={<Status value={f.syncStatus} />}
              onPress={() => go({ type: 'farmer', id: f.id })}
            />
          ))}
          {view.farmers.length === 0 && (
            <Text className="font-jakarta-regular text-label text-muted-foreground">
              No assigned farmers yet.
            </Text>
          )}
        </Panel>
      </>
    );
  } else if (page.type === 'directory') {
    content = (
      <>
        {home && back('Field home', { type: 'home' })}
        <RegisterPanel mobile={mobile} icon={Users}>
          {!mobile && (
            <Heading
              title={field ? 'My farmers' : 'Farmer registry'}
              description={
                field
                  ? 'Assigned records, including local submissions.'
                  : 'Shared programme records. Read-only in this workspace.'
              }
            />
          )}
          {field && (
            <AppButton
              label={draft ? 'Resume enrolment / register' : 'Register farmer'}
              icon={<Plus size={20} color={tokens.colors.accent.foreground} />}
              variant="accent"
              onPress={() => go({ type: 'enrol' })}
            />
          )}
          {mobile ? (
            <RegisterTools
              title="Farmers"
              search={search}
              onSearch={setSearch}
              searchLabel="Search farmers"
              placeholder="Name, reference or community"
              value={filter}
              options={filters}
              onChange={(value) => setFilter(value as Filter)}
              filterLabel="Classification"
              allLabel="All classifications"
            />
          ) : (
            <>
              {' '}
              <Field
                label="Search farmers"
                value={search}
                onChange={setSearch}
                placeholder="Name, reference or community"
              />
              <ClassificationFilter value={filter} onChange={setFilter} />
            </>
          )}

          <Text className="font-jakarta-medium text-caption text-muted-foreground">
            {shown.length} of {view.farmers.length} farmers
          </Text>
          {shown.map((f, index) => (
            <RecordRow
              key={f.id}
              isLast={index === shown.length - 1}
              title={f.name}
              subtitle={`${f.reference} · ${kindLabels[f.kind]} · ${f.location}`}
              trailing={<Status value={f.syncStatus} />}
              onPress={() => go({ type: 'farmer', id: f.id })}
            />
          ))}
          {!shown.length && (
            <Text className="font-jakarta-regular text-label text-muted-foreground">
              No farmers match this search.
            </Text>
          )}
          {(field || supervisor) && (
            <AppButton
              label={`Duplicate investigations (${view.duplicates.filter((d) => !['registered', 'same'].includes(d.status)).length})`}
              variant="outline"
              onPress={() => go({ type: 'duplicates' })}
            />
          )}
        </RegisterPanel>
        {queue}
      </>
    );
  } else if (page.type === 'farms' || page.type === 'cycles') {
    const farms = page.type === 'farms';
    const records = farms
      ? view.farms.map((farm) => ({
          id: farm.id,
          title: farm.name,
          farmerId: farm.farmerId,
          destination: { type: 'farm', id: farm.id } as const,
        }))
      : view.cycles
          .filter((cycle) => cycle.status === 'active')
          .map((cycle) => {
            const unit = view.units.find((item) => item.id === cycle.unitId);
            const farm = view.farms.find((item) => item.id === unit?.farmId);
            return {
              id: cycle.id,
              title: cycle.name,
              farmerId: farm?.farmerId,
              destination: { type: 'unit', id: cycle.unitId } as const,
            };
          });
    content = (
      <>
        {back(home ? 'Field home' : 'Farmer registry', {
          type: home ? 'home' : 'directory',
        })}
        <RegisterPanel mobile={mobile} icon={farms ? MapPin : Sprout}>
          <Heading title={farms ? 'Established farms' : 'Active cycles'} />
          {records.map((record, index) => (
            <RecordRow
              key={record.id}
              title={record.title}
              subtitle={
                view.farmers.find((farmer) => farmer.id === record.farmerId)
                  ?.name
              }
              isLast={index === records.length - 1}
              onPress={() => go(record.destination)}
            />
          ))}
          {!records.length && (
            <Text className="font-jakarta-regular text-body text-muted-foreground">
              No accessible {farms ? 'farms' : 'active cycles'}.
            </Text>
          )}
        </RegisterPanel>
      </>
    );
  } else if (page.type === 'enrol' && field) {
    content = (
      <EnrolmentWizard
        mobile={mobile}
        draft={draft}
        busy={busy}
        onSave={(value) =>
          perform({ type: 'saveDraft', draft: value }, { type: 'directory' })
        }
        onSubmit={(input) =>
          perform({ type: 'enrol', input }, (id, duplicate) =>
            id && !duplicate ? { type: 'farmer', id } : { type: 'duplicates' },
          )
        }
        onDiscard={() =>
          perform({ type: 'discardDraft' }, { type: 'directory' })
        }
      />
    );
  } else if (page.type === 'farmer') {
    const farmer = view.farmers.find((f) => f.id === page.id);
    if (farmer) {
      const farms = view.farms.filter((f) => f.farmerId === farmer.id);
      content = (
        <>
          {back('Farmer registry', { type: 'directory' })}
          <Panel>
            <View className="flex-row items-center gap-3">
              <View className="h-12 w-12 items-center justify-center rounded-full bg-secondary">
                <Text className="font-jakarta-semibold text-h4 text-primary">
                  {farmer.name
                    .split(' ')
                    .slice(0, 2)
                    .map((n) => n[0])
                    .join('')}
                </Text>
              </View>
              <View className="flex-1">
                <Heading
                  primary
                  title={farmer.name}
                  description={farmer.reference}
                />
              </View>
            </View>
            <Status value={farmer.syncStatus} />
            {mobile ? (
              <FormPair>
                <Detail
                  label="Classification"
                  value={kindLabels[farmer.kind]}
                />
                <Detail
                  label="Demo contact"
                  value={farmer.phone || 'Not recorded'}
                />
              </FormPair>
            ) : (
              <Detail label="Classification" value={kindLabels[farmer.kind]} />
            )}
            <Detail label="Location" value={farmer.location} />
            {!mobile && (
              <Detail
                label="Demo contact"
                value={farmer.phone || 'Not recorded'}
              />
            )}
            <Detail
              label="Authorisation"
              value={`Recorded for ${farmer.authorisation.purpose.toLowerCase()}`}
            />
            <Detail
              label="Registration date"
              value={farmer.registeredAt.slice(0, 10) || 'Not recorded'}
            />
          </Panel>
          <Panel>
            <Heading
              title={`Farms (${farms.length})`}
              description="Production units and cycles sit within each farm."
            />
            {farms.map((farm) => (
              <RecordRow
                key={farm.id}
                title={farm.name}
                subtitle={`${farm.location} · ${view.units.filter((u) => u.farmId === farm.id).length} production ${view.units.filter((u) => u.farmId === farm.id).length === 1 ? 'unit' : 'units'}`}
                trailing={<Status value={farm.syncStatus} />}
                onPress={() => go({ type: 'farm', id: farm.id })}
              />
            ))}
            {!farms.length && (
              <Text className="font-jakarta-regular text-label text-muted-foreground">
                Farm setup is pending.
              </Text>
            )}
            {field && (
              <AppButton
                label="Add farm"
                variant="accent"
                onPress={() => go({ type: 'newFarm', id: farmer.id })}
              />
            )}
          </Panel>
          {queue}
        </>
      );
    }
  } else if (page.type === 'farm') {
    const farm = view.farms.find((f) => f.id === page.id);
    if (farm) {
      const farmer = view.farmers.find((f) => f.id === farm.farmerId);
      const units = view.units.filter((u) => u.farmId === farm.id);
      content = (
        <>
          {back(farmer?.name ?? 'Farmer details', {
            type: 'farmer',
            id: farm.farmerId,
          })}
          <Panel>
            <Heading primary title={farm.name} description={farmer?.name} />
            <Status value={farm.syncStatus} />
            <FormPair stacked={farm.location.length > 24}>
              <Detail label="Location" value={farm.location} />
              <Detail
                label="Farm area"
                value={
                  farm.areaHa === null ? 'Not recorded' : `${farm.areaHa} ha`
                }
              />
            </FormPair>
            <Detail
              label="GPS"
              value={
                farm.locationSource === 'demo'
                  ? `${farm.latitude}, ${farm.longitude} · fictional coordinates`
                  : 'Not recorded'
              }
            />
          </Panel>
          <Panel>
            <Heading title="Production units" />
            {units.map((unit) => (
              <RecordRow
                key={unit.id}
                title={unit.name}
                subtitle={
                  unit.kind === 'crop'
                    ? `${unit.product} · ${unit.areaHa} ha`
                    : `Poultry · ${unit.housing}`
                }
                trailing={<Status value={unit.syncStatus} />}
                onPress={() => go({ type: 'unit', id: unit.id })}
              />
            ))}
            {!units.length && (
              <Text className="font-jakarta-regular text-label text-muted-foreground">
                No crop plots or livestock enterprises yet.
              </Text>
            )}
            {field && (
              <AppButton
                label="Add production unit"
                variant="accent"
                onPress={() => go({ type: 'newUnit', id: farm.id })}
              />
            )}
          </Panel>
          {queue}
        </>
      );
    }
  } else if (page.type === 'unit') {
    const unit = view.units.find((u) => u.id === page.id);
    if (unit) {
      const farm = view.farms.find((f) => f.id === unit.farmId);
      const cycles = view.cycles.filter((c) => c.unitId === unit.id);
      const active = cycles.find((c) => c.status === 'active');
      content = (
        <>
          {back(farm?.name ?? 'Farm details', {
            type: 'farm',
            id: unit.farmId,
          })}
          <Panel>
            <Heading
              primary
              title={unit.name}
              description={
                unit.kind === 'crop' ? 'Crop plot' : 'Livestock enterprise'
              }
            />
            <Status value={unit.syncStatus} />
            <FormPair
              stacked={unit.kind === 'poultry' && unit.housing.length > 24}
            >
              <Detail label="Product" value={unit.product} />
              <Detail
                label={unit.kind === 'crop' ? 'Plot area' : 'Housing system'}
                value={
                  unit.kind === 'crop' ? `${unit.areaHa} ha` : unit.housing
                }
              />
            </FormPair>
          </Panel>
          <Panel>
            <Heading
              title="Production cycles"
              description="One active cycle per production unit. Completed cycles remain in history."
            />
            {cycles.map((cycle) => (
              <View
                key={cycle.id}
                className="gap-2 border-b border-border pb-4"
              >
                <Text className="font-jakarta-semibold text-body text-foreground">
                  {cycle.name}
                </Text>
                <View className="flex-row flex-wrap gap-2">
                  <Status value={cycle.status} />
                  <Status value={cycle.syncStatus} />
                </View>
                <Text className="font-jakarta-regular text-label text-muted-foreground">
                  Started {cycle.startDate || 'Not recorded'}
                </Text>
                {cycle.startingCount !== null && (
                  <Text className="font-jakarta-medium text-label text-foreground">
                    Opening flock: {cycle.startingCount} birds
                  </Text>
                )}
                {cycle.expectedHarvest !== '' && (
                  <Text className="font-jakarta-regular text-label text-muted-foreground">
                    Expected harvest: {cycle.expectedHarvest}
                  </Text>
                )}
                {cycle.pendingClose && (
                  <Notice message="Completion queued. Simulate sync to complete this cycle." />
                )}
                {field &&
                  cycle.status === 'active' &&
                  !cycle.pendingClose &&
                  (confirmCycle === cycle.id ? (
                    <View className="gap-2">
                      <Notice message="Complete this cycle? Existing records will be retained." />
                      <AppButton
                        label="Confirm completion"
                        variant="outline"
                        disabled={busy}
                        onPress={() => {
                          setConfirmCycle(null);
                          void perform({ type: 'closeCycle', id: cycle.id });
                        }}
                      />
                      <AppButton
                        label="Cancel"
                        variant="quiet"
                        onPress={() => setConfirmCycle(null)}
                      />
                    </View>
                  ) : (
                    <AppButton
                      label="Complete cycle"
                      variant="outline"
                      disabled={busy}
                      onPress={() => setConfirmCycle(cycle.id)}
                    />
                  ))}
              </View>
            ))}
            {!cycles.length && (
              <Text className="font-jakarta-regular text-label text-muted-foreground">
                No production cycle has been established.
              </Text>
            )}
            {field && !active && (
              <AppButton
                label="Start cycle"
                variant="accent"
                onPress={() => go({ type: 'newCycle', id: unit.id })}
              />
            )}
          </Panel>
          {queue}
        </>
      );
    }
  } else if (page.type === 'newFarm' && field) {
    const farmer = view.farmers.find((f) => f.id === page.id);
    if (farmer)
      content = (
        <ProductionForm
          key={farmer.id}
          mode="farm"
          parentId={farmer.id}
          context={farmer.name}
          busy={busy}
          onSubmit={(command) =>
            perform(command, (id) =>
              id ? { type: 'farm', id } : { type: 'farmer', id: farmer.id },
            )
          }
          onCancel={() => go({ type: 'farmer', id: farmer.id })}
        />
      );
  } else if (page.type === 'newUnit' && field) {
    const farm = view.farms.find((f) => f.id === page.id);
    if (farm)
      content = (
        <ProductionForm
          key={farm.id}
          mode="unit"
          parentId={farm.id}
          context={farm.name}
          busy={busy}
          onSubmit={(command) =>
            perform(command, (id) =>
              id ? { type: 'unit', id } : { type: 'farm', id: farm.id },
            )
          }
          onCancel={() => go({ type: 'farm', id: farm.id })}
        />
      );
  } else if (page.type === 'newCycle' && field) {
    const unit = view.units.find((u) => u.id === page.id);
    if (unit)
      content = (
        <ProductionForm
          key={unit.id}
          mode="cycle"
          parentId={unit.id}
          unit={unit}
          context={unit.name}
          busy={busy}
          onSubmit={(command) =>
            perform(command, { type: 'unit', id: unit.id })
          }
          onCancel={() => go({ type: 'unit', id: unit.id })}
        />
      );
  } else if (page.type === 'duplicates' && account.role !== 'collection') {
    content = (
      <>
        {back('Farmer registry', { type: 'directory' })}
        <RegisterPanel mobile={mobile} icon={UserRoundSearch}>
          <Heading
            title="Duplicate investigations"
            description="Potential matches require human review. Profiles are never automatically merged."
          />
          {view.duplicates.map((item, index) => (
            <RecordRow
              key={item.id}
              isLast={index === view.duplicates.length - 1}
              title={item.input.name}
              subtitle={`${item.input.location} · ${item.submittedAt.slice(0, 10)}`}
              trailing={<Status value={item.status} />}
              onPress={() => go({ type: 'case', id: item.id })}
            />
          ))}
          {!view.duplicates.length && (
            <Text className="font-jakarta-regular text-label text-muted-foreground">
              No duplicate investigations.
            </Text>
          )}
        </RegisterPanel>
        {queue}
      </>
    );
  } else if (page.type === 'case' && account.role !== 'collection') {
    const item = view.duplicates.find((d) => d.id === page.id);
    if (item)
      content = (
        <>
          {back('Duplicate investigations', { type: 'duplicates' })}
          <Panel>
            <Heading
              title={item.input.name}
              description="Potential duplicate enrolment"
            />
            <View className="flex-row flex-wrap gap-2">
              <Status value={item.status} />
              <Status value={item.syncStatus} />
            </View>
            <Detail label="Applicant location" value={item.input.location} />
            {item.decision && (
              <Detail
                label="Supervisor decision reason"
                value={item.decision.reason}
              />
            )}
            {supervisor && (
              <>
                <Heading title="Matching profiles" />
                {view.farmers
                  .filter((f) => item.matches.includes(f.id))
                  .map((f) => (
                    <RecordRow
                      key={f.id}
                      title={f.name}
                      subtitle={`${f.reference} · ${f.location} · ${f.phone || 'No contact recorded'}`}
                    />
                  ))}
                {item.matches.some(
                  (id) => !view.farmers.some((f) => f.id === id),
                ) ? (
                  <Notice message="A matching record is not shared yet. Wait for its assigned officer to complete demo sync." />
                ) : (
                  ['pending', 'clarification'].includes(item.status) && (
                    <DuplicateDecision
                      item={item}
                      busy={busy}
                      onReview={(command) => perform(command)}
                    />
                  )
                )}
              </>
            )}
            {field && (
              <Text className="font-jakarta-regular text-label text-muted-foreground">
                Only the supervisor can inspect matching profiles and decide
                whether this applicant is distinct.
              </Text>
            )}
            {field && item.status === 'distinct' && (
              <AppButton
                label="Register cleared applicant"
                variant="accent"
                disabled={busy}
                onPress={() =>
                  void perform(
                    { type: 'registerCleared', id: item.id },
                    (id) =>
                      id ? { type: 'farmer', id } : { type: 'directory' },
                  )
                }
              />
            )}
          </Panel>
          {queue}
        </>
      );
  }

  const formActive =
    mobile &&
    !['home', 'directory', 'duplicates', 'farms', 'cycles'].includes(page.type);
  const formTitle =
    page.type === 'enrol'
      ? 'Enrol a farmer'
      : page.type === 'newFarm'
        ? 'Register farm'
        : page.type === 'newUnit'
          ? 'Add production unit'
          : page.type === 'newCycle'
            ? 'Start production cycle'
            : page.type === 'case'
              ? 'Duplicate investigation'
              : page.type === 'farmer'
                ? 'Farmer details'
                : page.type === 'farm'
                  ? 'Farm details'
                  : 'Production unit details';
  const headerBack =
    page.type === 'farmer'
      ? () => go({ type: 'directory' })
      : page.type === 'farm'
        ? () =>
            go({
              type: 'farmer',
              id:
                view.farms.find((farm) => farm.id === page.id)?.farmerId ?? '',
            })
        : page.type === 'unit'
          ? () =>
              go({
                type: 'farm',
                id:
                  view.units.find((unit) => unit.id === page.id)?.farmId ?? '',
              })
          : page.type === 'case'
            ? () => go({ type: 'duplicates' })
            : undefined;
  useMobileHeader(formActive ? formTitle : null, headerBack);
  return (
    <MobileFormScope
      active={formActive}
      title={formTitle}
      error={feedback?.error ? feedback.message : ''}
    >
      <View className="gap-5 pb-8">
        {feedback && (
          <Notice message={feedback.message} error={feedback.error} />
        )}
        {content ?? (
          <Panel>
            <Heading
              title="Record unavailable"
              description="This record is not visible to the current account."
            />
            <AppButton
              label="Return to registry"
              onPress={() => go({ type: 'directory' })}
            />
          </Panel>
        )}
      </View>
    </MobileFormScope>
  );
}
