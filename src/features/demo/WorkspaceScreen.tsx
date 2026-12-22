import { BrandLogo } from '@/components/BrandLogo';
import {
  NavigationTransition,
  useNavigationMotion,
} from '@/components/NavigationTransition';
import { StartupScreen } from '@/components/StartupScreen';
import { SyncStatus } from '@/components/SyncStatus';
import { Redirect, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useLayoutEffect, useRef, useState, type ComponentRef } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CalendarDays,
  ChartNoAxesCombined,
  ChevronRight,
  ClipboardCheck,
  FileText,
  Home,
  PackageCheck,
  Boxes,
  Sprout,
  UserRound,
  Users,
} from 'lucide-react-native';
import {
  Pressable,
  ScrollView,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DashboardIntro, DashboardStatistics } from '@/components/Dashboard';
import { latestVersion, visibleVisits } from '@/domain/fieldRules';
import { latestOutputVersion, visibleOutputs } from '@/domain/outputRules';
import { visibleRegistry } from '@/domain/registryRules';
import type { RegistryEntry } from '@/features/registry/RegistryScreen';
import type { CollectionEntry } from '@/features/collection/CollectionWorkspace';
import { AppButton } from '@/components/AppButton';
import { RegistryScreen } from '@/features/registry/RegistryScreen';
import { FieldWorkspace } from '@/features/field/FieldWorkspace';
import { OutputWorkspace } from '@/features/output/OutputWorkspace';
import { BatchWorkspace } from '@/features/batches/BatchWorkspace';
import { CollectionWorkspace } from '@/features/collection/CollectionWorkspace';
import { Choice, Panel } from '@/features/registry/RegistryControls';
import {
  MobileHeaderContext,
  type MobileHeader,
} from '@/features/registry/MobileListingContext';
import { useAgricultureStore } from '@/stores/agricultureStore';
import {
  accountById,
  destinations,
  pathFor,
  roleNames,
  type Role,
  type StaffAccount,
} from '@/features/demo/accounts';
import { ReportsWorkspace } from '@/features/intelligence/ReportsWorkspace';
import { ExceptionsWorkspace } from '@/features/intelligence/ExceptionsWorkspace';
import { ProgrammeOverview } from '@/features/intelligence/ProgrammeOverview';
import { useSessionStore } from '@/stores/sessionStore';
import tokens from '@/theme/tokens.json';

const navigationIcons = {
  Home,
  Farmers: Users,
  'Field Work': CalendarDays,
  Outputs: Sprout,
  Reviews: ClipboardCheck,
  Registry: Users,
  Exceptions: AlertCircle,
  Collections: PackageCheck,
  Batches: Boxes,
  Overview: ChartNoAxesCombined,
  Reports: FileText,
};

export function SupervisorReviews({
  account,
  mobile,
  openRegistry,
}: {
  account: StaffAccount;
  mobile: boolean;
  openRegistry: (view?: RegistryEntry) => void;
}) {
  const [type, setType] = useState<'visits' | 'outputs'>('visits');
  useNavigationMotion(`reviews:${type}`, type === 'visits' ? 0 : 1);
  const [queueVersion, setQueueVersion] = useState(0);
  const data = useAgricultureStore((state) => state.data);
  const pendingVisits = visibleVisits(data, account).filter(
    (visit) => latestVersion(visit).reviewStatus === 'pending',
  ).length;
  const pendingOutputs = visibleOutputs(data, account).filter(
    (output) => latestOutputVersion(data, output).reviewStatus === 'pending',
  ).length;
  const investigations = visibleRegistry(data, account).duplicates.filter(
    (item) => !['registered', 'same'].includes(item.status),
  ).length;
  const openQueue = (queue: 'visits' | 'outputs') => {
    setType(queue);
    setQueueVersion((version) => version + 1);
  };
  const options = [
    { value: 'visits', label: 'Field visits' },
    { value: 'outputs', label: 'Agricultural outputs' },
  ] as const;
  const typeControl = mobile ? (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel="Submission type"
      className="w-full flex-row rounded-lg bg-muted p-1"
    >
      {options.map((option) => (
        <Pressable
          key={option.value}
          accessibilityRole="radio"
          accessibilityLabel={option.label}
          accessibilityState={{ selected: type === option.value }}
          onPress={() => setType(option.value)}
          className={`min-h-12 min-w-0 flex-1 items-center justify-center rounded-md px-2 py-2 ${type === option.value ? 'bg-brand-cloud' : ''}`}
        >
          <Text className="text-center font-jakarta-medium text-label text-primary">
            {option.label}
          </Text>
        </Pressable>
      ))}
    </View>
  ) : (
    <Panel>
      <Choice
        label="Submission type"
        value={type}
        options={options}
        onChange={setType}
      />
    </Panel>
  );
  const intro = (
    <DashboardIntro
      photo="supervisor"
      title="Submission oversight"
      name={account.name}
      assignment={account.assignment}
    />
  );
  const header = mobile ? (
    <View className="gap-5">
      {intro}
      <DashboardStatistics
        title="Review workspace"
        items={[
          {
            label: 'Pending field visits',
            note: 'Awaiting review',
            value: pendingVisits,
            onPress: () => openQueue('visits'),
          },
          {
            label: 'Pending agricultural outputs',
            note: 'Awaiting review',
            value: pendingOutputs,
            onPress: () => openQueue('outputs'),
          },
          {
            label: 'Duplicate investigations',
            note: 'Review flagged records',
            value: investigations,
            onPress: () => openRegistry('duplicates'),
          },
        ]}
      />
      <AppButton
        label="View pending reviews"
        variant="accent"
        onPress={() => openQueue('visits')}
      />
      {typeControl}
    </View>
  ) : undefined;
  return (
    <View className="gap-5">
      {!mobile && (
        <>
          {intro}
          {typeControl}
        </>
      )}
      {type === 'visits' ? (
        <FieldWorkspace
          key={`visits:${queueVersion}`}
          listHeader={header}
          account={account}
          mobile={mobile}
          reviews
          openRegistry={() => openRegistry()}
        />
      ) : (
        <OutputWorkspace
          key={`outputs:${queueVersion}`}
          account={account}
          mobile={mobile}
          reviews
          listHeader={header}
        />
      )}
    </View>
  );
}

type WorkspaceEntry = {
  registry?: RegistryEntry;
  collection?: CollectionEntry;
};

function SectionContent({
  role,
  section,
  navigate,
  mobile,
  account,
  onNavigate,
  entry,
}: {
  role: Role;
  section: string;
  navigate: (section: string, entry?: WorkspaceEntry) => void;
  mobile: boolean;
  account: StaffAccount;
  onNavigate: () => void;
  entry: WorkspaceEntry;
}) {
  if (role === 'manager' && section === 'Overview')
    return mobile ? (
      <OutputWorkspace
        account={account}
        mobile
        listHeader={
          <ProgrammeOverview
            account={account}
            openRegistry={(registry) => navigate('Registry', { registry })}
            openBatches={() => navigate('Batches')}
          />
        }
        onNavigate={onNavigate}
      />
    ) : (
      <View className="gap-8">
        <ProgrammeOverview
          account={account}
          openRegistry={(registry) => navigate('Registry', { registry })}
          openBatches={() => navigate('Batches')}
        />
        <OutputWorkspace account={account} mobile={mobile} />
      </View>
    );
  if (role === 'field' && section === 'Field Work')
    return (
      <FieldWorkspace key={account.id} account={account} mobile={mobile} />
    );
  if (role === 'field' && section === 'Outputs')
    return (
      <OutputWorkspace key={account.id} account={account} mobile={mobile} />
    );
  if (role === 'collection' && section === 'Home')
    return (
      <CollectionWorkspace
        key={account.id}
        account={account}
        mobile={mobile}
        home
        openCollections={(collection) =>
          navigate('Collections', { collection })
        }
      />
    );
  if (role === 'collection' && section === 'Collections')
    return (
      <CollectionWorkspace
        key={account.id}
        account={account}
        mobile={mobile}
        initialView={entry.collection}
      />
    );
  if (
    (role === 'field' && (section === 'Home' || section === 'Farmers')) ||
    ((role === 'manager' || role === 'supervisor') && section === 'Registry')
  ) {
    return (
      <RegistryScreen
        key={`${account.id}:${section}`}
        account={account}
        mobile={mobile}
        initialView={entry.registry}
        home={section === 'Home'}
        onNavigate={onNavigate}
      />
    );
  }
  if (role === 'supervisor' && section === 'Reviews') {
    return (
      <SupervisorReviews
        key={account.id}
        account={account}
        mobile={mobile}
        openRegistry={(registry) => navigate('Registry', { registry })}
      />
    );
  }
  if ((role === 'manager' || role === 'collection') && section === 'Batches')
    return (
      <BatchWorkspace
        key={account.id}
        account={account}
        mobile={mobile}
        onNavigate={onNavigate}
      />
    );

  if (role === 'manager' && section === 'Reports')
    return (
      <ReportsWorkspace
        key={account.id}
        account={account}
        mobile={mobile}
        onNavigate={onNavigate}
      />
    );
  if (role === 'supervisor' && section === 'Exceptions')
    return (
      <ExceptionsWorkspace
        key={account.id}
        account={account}
        mobile={mobile}
        onNavigate={onNavigate}
      />
    );
  return null;
}

export function WorkspaceScreen({
  role,
  sectionSlug,
}: {
  role: Role;
  sectionSlug: string;
}) {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const scrollRefs = useRef<
    Record<string, ComponentRef<typeof ScrollView> | null>
  >({});
  const agricultureReady = useAgricultureStore((state) => state.ready);
  const storageError = useAgricultureStore((state) => state.storageError);
  const hydrateAgriculture = useAgricultureStore((state) => state.hydrate);
  const desktop = width >= 900;
  const [mobileHeader, setMobileHeader] = useState<MobileHeader | null>(null);
  const { accountId, ready } = useSessionStore();
  const account = accountById(accountId);
  const routeSection = destinations[role].find(
    (item) => item.toLowerCase().replaceAll(' ', '-') === sectionSlug,
  );
  const [navigation, setNavigation] = useState({
    route: routeSection,
    section: routeSection,
  });
  // Route parameters still support direct links and external navigation. Tab
  // presses also update local content immediately, without waiting for Router.
  if (navigation.route !== routeSection) {
    setNavigation({ route: routeSection, section: routeSection });
  }
  const section = navigation.section;
  const requestedSection = useRef(routeSection);
  useLayoutEffect(() => {
    requestedSection.current = routeSection;
  }, [routeSection]);
  const [entry, setEntry] = useState<WorkspaceEntry>({});

  if (!ready) return <StartupScreen />;
  if (!account) return <Redirect href="/" />;
  if (account.role !== role) return <Redirect href={pathFor(account.role)} />;
  if (!routeSection) return <Redirect href={pathFor(role)} />;
  if (!agricultureReady)
    return (
      <StartupScreen
        label="Loading local agricultural records"
        error={storageError ?? undefined}
      >
        {storageError && (
          <AppButton
            label="Retry loading records"
            onPress={() => void hydrateAgriculture()}
          />
        )}
      </StartupScreen>
    );
  const navigate = (target: string, nextEntry: WorkspaceEntry = {}) => {
    if (
      target === requestedSection.current ||
      !destinations[role].includes(target)
    )
      return;
    requestedSection.current = target;
    setNavigation({ route: routeSection, section: target });
    setEntry(nextEntry);
    router.setParams({ section: target.toLowerCase().replaceAll(' ', '-') });
  };
  const landing = section === destinations[role][0];
  // Content panes need their surface on the first render, before child header
  // and listing effects run. Teal belongs to the surrounding navigation shell.
  const mobileListingSurface = !desktop;
  const renderPage = (item: string) => {
    const compactContent =
      (role === 'field' &&
        ['Home', 'Farmers', 'Field Work', 'Outputs'].includes(item)) ||
      ((role === 'manager' || role === 'supervisor') && item === 'Registry') ||
      (role === 'collection' && item === 'Collections') ||
      (role === 'collection' && item === 'Home') ||
      (role === 'supervisor' && item === 'Reviews');
    return (
      <ScrollView
        ref={(node) => {
          scrollRefs.current[item] = node;
        }}
        keyboardShouldPersistTaps="handled"
        className="flex-1"
        style={
          mobileListingSurface
            ? { backgroundColor: tokens.colors.surface }
            : undefined
        }
        contentContainerClassName={
          mobileListingSurface
            ? 'w-full px-4 py-5'
            : 'mx-auto w-full max-w-7xl px-5 py-6 md:px-8 md:py-8'
        }
        contentContainerStyle={{
          flexGrow: 1,
          ...(mobileListingSurface
            ? { backgroundColor: tokens.colors.surface }
            : {}),
        }}
      >
        {item !== 'Overview' && !compactContent && !mobileListingSurface && (
          <View className="mb-7">
            <Text
              className={`font-jakarta-semibold text-overline uppercase ${desktop ? 'text-muted-foreground' : ''}`}
              style={desktop ? undefined : { color: '#D9EDAA' }}
            >
              {roleNames[role].toUpperCase()} WORKSPACE
            </Text>
            <Text
              className={`mt-2 font-jakarta-bold text-h1 ${desktop ? 'text-primary' : 'text-primary-foreground'}`}
            >
              {item}
            </Text>
            <Text
              className={`mt-2 font-jakarta-regular text-body ${desktop ? 'text-muted-foreground' : 'text-primary-foreground'}`}
            >
              {account.name} · {account.assignment}
            </Text>
          </View>
        )}
        {item === 'Home' && (role === 'field' || role === 'collection') && (
          <View className="mb-4">
            <SyncStatus account={account} />
          </View>
        )}
        <SectionContent
          role={role}
          section={item}
          navigate={navigate}
          mobile={!desktop}
          account={account}
          entry={entry}
          onNavigate={() =>
            scrollRefs.current[item]?.scrollTo({ y: 0, animated: false })
          }
        />
      </ScrollView>
    );
  };
  const nav = destinations[role].map((item) => {
    const selected = item === section;
    const Icon = navigationIcons[item as keyof typeof navigationIcons] ?? Home;
    const mobileColor = selected ? '#B0D62B' : tokens.colors.primary.foreground;
    return (
      <Pressable
        key={item}
        accessibilityRole="tab"
        accessibilityState={{ selected }}
        accessibilityLabel={item}
        onPress={() => navigate(item)}
        className={`${desktop ? 'min-h-12 flex-row items-center rounded-lg px-4' : 'min-h-16 flex-1 items-center justify-center gap-1 px-1 py-2'} ${selected && desktop ? 'bg-secondary' : ''} focus:border-2 focus:border-border-interactive`}
      >
        {!desktop && (
          <View
            className="items-center justify-center"
            style={{
              width: 60,
              height: 32,
              borderRadius: 16,
              flexShrink: 0,
              overflow: 'hidden',
              backgroundColor: selected ? '#24565B' : 'transparent',
            }}
          >
            <Icon size={21} color={mobileColor} strokeWidth={1.8} />
          </View>
        )}
        <Text
          className={`font-jakarta-medium ${desktop ? `text-navigation ${selected ? 'text-primary' : 'text-primary-foreground'}` : 'text-navigationCompact text-center'}`}
          style={desktop ? undefined : { color: mobileColor }}
        >
          {item}
        </Text>
      </Pressable>
    );
  });

  return (
    <SafeAreaView
      className={`flex-1 ${desktop ? 'bg-background' : 'bg-primary'}`}
    >
      <StatusBar style={desktop ? 'dark' : 'light'} />
      <View
        className="flex-1"
        style={{
          flexDirection: desktop ? 'row' : 'column',
          backgroundColor: desktop
            ? tokens.colors.background
            : tokens.colors.primary.DEFAULT,
        }}
      >
        {desktop && (
          <View className="w-60 justify-between bg-primary px-4 py-6">
            <View>
              <View className="px-4">
                <BrandLogo variant="horizontal" color="reversed" size={176} />
              </View>
              <Text className="mt-2 px-4 font-jakarta-regular text-caption text-secondary">
                AGRICULTURAL PILOT
              </Text>
              <View className="mt-10 gap-1">{nav}</View>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Switch account"
              onPress={() => router.push('/account')}
              className="min-h-14 flex-row items-center gap-3 rounded-lg px-3 focus:border-2 focus:border-border-interactive"
            >
              <UserRound size={20} color={tokens.colors.primary.foreground} />
              <View className="flex-1">
                <Text className="font-jakarta-semibold text-label text-primary-foreground">
                  {account.name}
                </Text>
                <Text className="font-jakarta-regular text-caption text-secondary">
                  Switch account
                </Text>
              </View>
              <ChevronRight
                size={16}
                color={tokens.colors.primary.foreground}
              />
            </Pressable>
          </View>
        )}
        <View className="flex-1">
          <View
            className={`flex-row items-center justify-between px-5 md:px-8 ${!desktop && !landing && !['Home', 'Overview', 'Reports'].includes(section ?? '') ? 'py-4' : 'py-3'} ${desktop ? 'border-b border-border bg-surface' : 'bg-primary'}`}
          >
            {!desktop && mobileHeader ? (
              <View className="min-w-0 flex-1 flex-row items-center gap-2">
                {mobileHeader.onBack && (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Go back"
                    onPress={mobileHeader.onBack}
                    className="min-h-12 min-w-12 items-center justify-center"
                  >
                    <ArrowLeft
                      size={21}
                      color={tokens.colors.primary.foreground}
                    />
                  </Pressable>
                )}
                <Text className="min-w-0 flex-1 font-jakarta-semibold text-h3 text-primary-foreground">
                  {mobileHeader.title}
                </Text>
              </View>
            ) : (
              <View className="min-w-0 flex-1 pr-3">
                <Text
                  className={`font-jakarta-semibold text-overline uppercase ${desktop ? 'text-muted-foreground' : ''}`}
                  style={desktop ? undefined : { color: '#D9EDAA' }}
                >
                  {roleNames[role]}
                </Text>
                <Text
                  className={`font-jakarta-semibold ${desktop ? 'text-h4' : 'text-h2'} ${desktop ? 'text-primary' : 'text-primary-foreground'}`}
                >
                  {section}
                </Text>
                {role === 'collection' &&
                  !desktop &&
                  section === 'Collections' && (
                    <Text className="font-jakarta-regular text-caption text-secondary">
                      {account.assignment}
                    </Text>
                  )}
              </View>
            )}
            {(desktop || !mobileHeader) && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Switch account, current ${account.name}`}
                onPress={() => router.push('/account')}
                className={`min-h-12 min-w-12 items-center justify-center rounded-full border focus:border-2 focus:border-border-interactive ${desktop ? 'border-border' : ''}`}
                style={desktop ? undefined : { borderColor: '#608186' }}
              >
                <UserRound
                  size={20}
                  color={
                    desktop
                      ? tokens.colors.primary.DEFAULT
                      : tokens.colors.primary.foreground
                  }
                />
              </Pressable>
            )}
          </View>
          <NavigationTransition
            screen={`${account.id}:${section}`}
            position={destinations[role].indexOf(section ?? routeSection)}
            backgroundColor={
              mobileListingSurface
                ? tokens.colors.surface
                : tokens.colors.background
            }
          >
            <View
              className="flex-1"
              style={
                mobileListingSurface
                  ? { backgroundColor: tokens.colors.surface }
                  : undefined
              }
            >
              <MobileHeaderContext.Provider value={setMobileHeader}>
                {renderPage(section ?? routeSection)}
              </MobileHeaderContext.Provider>
            </View>
          </NavigationTransition>
        </View>
      </View>
      {!desktop && (
        <View
          accessibilityRole="tablist"
          className="flex-row bg-primary px-2"
          style={
            role === 'collection'
              ? undefined
              : { borderTopWidth: 1, borderTopColor: '#608186' }
          }
        >
          {nav}
        </View>
      )}
    </SafeAreaView>
  );
}
