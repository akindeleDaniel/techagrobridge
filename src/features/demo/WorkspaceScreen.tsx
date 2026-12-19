import { Redirect, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useRef, useState, type ComponentRef } from 'react';
import {
  AlertCircle,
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
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppButton } from '@/components/AppButton';
import { RegistryScreen } from '@/features/registry/RegistryScreen';
import { FieldWorkspace } from '@/features/field/FieldWorkspace';
import { OutputWorkspace } from '@/features/output/OutputWorkspace';
import { Choice, Panel } from '@/features/registry/RegistryControls';
import { useAgricultureStore } from '@/stores/agricultureStore';
import {
  accountById,
  destinations,
  pathFor,
  roleNames,
  type Role,
  type StaffAccount,
} from '@/features/demo/accounts';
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

function SupervisorReviews({
  account,
  mobile,
  openRegistry,
}: {
  account: StaffAccount;
  mobile: boolean;
  openRegistry: () => void;
}) {
  const [type, setType] = useState<'visits' | 'outputs'>('visits');
  return (
    <View className="gap-5">
      <Panel>
        <Choice
          label="Submission type"
          value={type}
          options={[
            { value: 'visits', label: 'Field visits' },
            { value: 'outputs', label: 'Agricultural outputs' },
          ]}
          onChange={setType}
        />
      </Panel>
      {type === 'visits' ? (
        <FieldWorkspace
          account={account}
          mobile={mobile}
          reviews
          openRegistry={openRegistry}
        />
      ) : (
        <OutputWorkspace account={account} mobile={mobile} reviews />
      )}
    </View>
  );
}

function SectionContent({
  role,
  section,
  navigate,
  mobile,
  account,
  onNavigate,
}: {
  role: Role;
  section: string;
  navigate: (section: string) => void;
  mobile: boolean;
  account: StaffAccount;
  onNavigate: () => void;
}) {
  const batches = useAgricultureStore((state) => state.data.batches);
  if (role === 'manager' && section === 'Overview')
    return (
      <View className="gap-8">
        <ProgrammeOverview openBatches={() => navigate('Batches')} />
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
  if (role === 'collection' && section === 'Collections')
    return (
      <OutputWorkspace key={account.id} account={account} mobile={mobile} />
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
        openRegistry={() => navigate('Registry')}
      />
    );
  }
  if ((role === 'manager' || role === 'collection') && section === 'Batches') {
    return (
      <View
        className={
          mobile
            ? 'rounded-xl border border-border bg-surface px-4'
            : 'border-t border-border'
        }
      >
        {batches.map((batch) => (
          <View
            key={batch.id}
            className={`min-h-20 justify-between border-b border-border py-4 ${mobile ? 'gap-2' : 'flex-row items-center'}`}
          >
            <View>
              <Text className="font-jakarta-semibold text-body text-foreground">
                {batch.reference}
              </Text>
              <Text className="font-jakarta-regular text-label text-muted-foreground">
                {batch.product}
              </Text>
            </View>
            <Text className="font-jakarta-medium text-label text-primary">
              {batch.status === 'ready'
                ? 'Ready for closure review'
                : batch.status === 'discrepancy'
                  ? 'Discrepancy'
                  : 'Review pending'}
            </Text>
          </View>
        ))}
      </View>
    );
  }

  const copy: Record<Role, string> = {
    field:
      'Field visits, farmer updates and output capture are planned for a later sprint. Your assigned records will appear here when those workflows are built.',
    supervisor:
      'Submission review and exception actions are planned for a later sprint. No review decisions can be made here yet.',
    collection:
      'Collection capture and reconciliation are planned for a later sprint. The seeded batch register is available for inspection.',
    manager:
      'Interactive reports and deeper intelligence are planned for a later sprint. The overview currently shows the shared pilot baseline.',
  };
  return (
    <View className="max-w-2xl rounded-xl border border-border bg-surface p-6">
      <Text className="font-jakarta-semibold text-h4 text-primary">
        Workspace in preparation
      </Text>
      <Text className="mt-3 font-jakarta-regular text-body text-muted-foreground">
        {copy[role]}
      </Text>
    </View>
  );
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
  const { accountId, ready } = useSessionStore();
  const account = accountById(accountId);
  const routeSection = destinations[role].find(
    (item) => item.toLowerCase().replaceAll(' ', '-') === sectionSlug,
  );
  const section = routeSection;

  if (!ready)
    return (
      <View
        className={`flex-1 items-center justify-center ${desktop ? 'bg-background' : 'bg-primary'}`}
      >
        <ActivityIndicator color={tokens.colors.primary.DEFAULT} />
      </View>
    );
  if (!account) return <Redirect href="/" />;
  if (account.role !== role) return <Redirect href={pathFor(account.role)} />;
  if (!routeSection) return <Redirect href={pathFor(role)} />;
  if (!agricultureReady) {
    return (
      <SafeAreaView
        className={`flex-1 items-center justify-center gap-4 px-5 ${desktop ? 'bg-background' : 'bg-primary'}`}
      >
        {storageError ? (
          <>
            <Text
              accessibilityRole="alert"
              className="font-jakarta-medium text-body text-error"
            >
              {storageError}
            </Text>
            <AppButton
              label="Retry loading records"
              onPress={() => void hydrateAgriculture()}
            />
          </>
        ) : (
          <ActivityIndicator
            color={tokens.colors.primary.DEFAULT}
            accessibilityLabel="Loading local agricultural records"
          />
        )}
      </SafeAreaView>
    );
  }
  const navigate = (target: string) => {
    if (target === section || !destinations[role].includes(target)) return;
    router.setParams({ section: target.toLowerCase().replaceAll(' ', '-') });
  };
  const renderPage = (item: string) => {
    const compactContent =
      (role === 'field' &&
        ['Home', 'Farmers', 'Field Work', 'Outputs'].includes(item)) ||
      ((role === 'manager' || role === 'supervisor') && item === 'Registry') ||
      (role === 'collection' && item === 'Collections') ||
      (role === 'supervisor' && item === 'Reviews');
    return (
      <ScrollView
        ref={(node) => {
          scrollRefs.current[item] = node;
        }}
        keyboardShouldPersistTaps="handled"
        className="flex-1"
        contentContainerClassName="mx-auto w-full max-w-7xl px-5 py-6 md:px-8 md:py-8"
        contentContainerStyle={{ flexGrow: 1 }}
      >
        {item !== 'Overview' && !compactContent && (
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
        <SectionContent
          role={role}
          section={item}
          navigate={navigate}
          mobile={!desktop}
          account={account}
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
        style={
          desktop
            ? undefined
            : {
                borderTopWidth: 2,
                borderTopColor: selected ? '#B0D62B' : 'transparent',
              }
        }
      >
        {!desktop && <Icon size={21} color={mobileColor} strokeWidth={1.8} />}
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
              <Text className="px-4 font-jakarta-bold text-h4 text-primary-foreground">
                TechAgroBridge
              </Text>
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
            className={`flex-row items-center justify-between px-5 py-3 md:px-8 ${desktop ? 'border-b border-border bg-surface' : 'bg-primary'}`}
          >
            <View>
              <Text
                className={`font-jakarta-semibold text-overline uppercase ${desktop ? 'text-muted-foreground' : ''}`}
                style={desktop ? undefined : { color: '#D9EDAA' }}
              >
                {roleNames[role]}
              </Text>
              <Text
                className={`font-jakarta-semibold text-h4 ${desktop ? 'text-primary' : 'text-primary-foreground'}`}
              >
                {section}
              </Text>
            </View>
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
          </View>
          <View key={section} className="flex-1">
            {renderPage(routeSection)}
          </View>
        </View>
      </View>
      {!desktop && (
        <View
          accessibilityRole="tablist"
          className="flex-row bg-primary px-2"
          style={{ borderTopWidth: 1, borderTopColor: '#608186' }}
        >
          {nav}
        </View>
      )}
    </SafeAreaView>
  );
}
