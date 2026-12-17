import { Redirect, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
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

import { batches, farmers } from '@/data/seed/programme';
import {
  accountById,
  destinations,
  pathFor,
  roleNames,
  type Role,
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

function SectionContent({
  role,
  section,
  navigate,
  mobile,
}: {
  role: Role;
  section: string;
  navigate: (section: string) => void;
  mobile: boolean;
}) {
  if (role === 'manager' && section === 'Overview')
    return <ProgrammeOverview openBatches={() => navigate('Batches')} />;

  if ((role === 'manager' || role === 'supervisor') && section === 'Registry') {
    return (
      <View
        className={
          mobile
            ? 'rounded-xl border border-border bg-surface px-4'
            : 'border-t border-border'
        }
      >
        {farmers.map((farmer) => (
          <View
            key={farmer.id}
            className={`min-h-20 justify-between border-b border-border py-4 ${mobile ? 'gap-2' : 'flex-row items-center'}`}
          >
            <View>
              <Text className="font-jakarta-semibold text-body text-foreground">
                {farmer.name}
              </Text>
              <Text className="font-jakarta-regular text-label text-muted-foreground">
                {farmer.reference} · {farmer.kind}
              </Text>
            </View>
            <Text className="font-jakarta-medium text-caption text-muted-foreground">
              Fictional record
            </Text>
          </View>
        ))}
      </View>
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
  const desktop = width >= 900;
  const { accountId, ready } = useSessionStore();
  const account = accountById(accountId);
  const section = destinations[role].find(
    (item) => item.toLowerCase().replaceAll(' ', '-') === sectionSlug,
  );

  if (!ready)
    return (
      <View className="flex-1 items-center justify-center bg-background">
        <ActivityIndicator color={tokens.colors.primary.DEFAULT} />
      </View>
    );
  if (!account) return <Redirect href="/" />;
  if (account.role !== role) return <Redirect href={pathFor(account.role)} />;
  if (!section) return <Redirect href={pathFor(role)} />;

  const navigate = (target: string) => router.replace(pathFor(role, target));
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
        style={{ flexDirection: desktop ? 'row' : 'column' }}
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
          <ScrollView
            className="flex-1"
            contentContainerClassName="mx-auto w-full max-w-7xl px-5 py-6 md:px-8 md:py-8"
            contentContainerStyle={{ flexGrow: 1 }}
          >
            {section !== 'Overview' && (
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
                  {section}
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
              section={section}
              navigate={navigate}
              mobile={!desktop}
            />
          </ScrollView>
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
