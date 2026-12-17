import { Redirect, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import {
  ArrowRight,
  ChartNoAxesCombined,
  ClipboardCheck,
  PackageCheck,
  Sprout,
} from 'lucide-react-native';
import { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';

import {
  accountById,
  pathFor,
  primaryAccounts,
  roleNames,
  type Role,
} from '@/features/demo/accounts';
import { useSessionStore } from '@/stores/sessionStore';
import tokens from '@/theme/tokens.json';

const roles = [
  {
    role: 'field',
    description: 'Farmer enrolment, farm records and field visits',
    Icon: Sprout,
  },
  {
    role: 'supervisor',
    description: 'Review submissions, evidence and exceptions',
    Icon: ClipboardCheck,
  },
  {
    role: 'collection',
    description: 'Receive produce, issue receipts and reconcile batches',
    Icon: PackageCheck,
  },
  {
    role: 'manager',
    description: 'Programme intelligence, traceability and reporting',
    Icon: ChartNoAxesCombined,
  },
] as const;

// Decorative field contours, not a replacement for the approved logo.
function FieldContours({ compact = false }: { compact?: boolean }) {
  return (
    <View
      pointerEvents="none"
      accessible={false}
      style={{ height: compact ? 72 : 160, overflow: 'hidden' }}
    >
      <Svg
        width="100%"
        height="100%"
        viewBox="0 0 440 160"
        preserveAspectRatio="xMidYMid slice"
      >
        <Circle cx={330} cy={37} r={22} fill="#B0D62B" opacity={0.85} />
        <Path
          d="M-40 77 C65 10 155 17 251 67 S385 113 490 41"
          fill="none"
          stroke="#D9EDAA"
          strokeWidth={1.5}
          opacity={0.65}
        />
        <Path
          d="M-40 97 C76 25 169 31 258 82 S390 125 490 57"
          fill="none"
          stroke="#D9EDAA"
          strokeWidth={1.5}
          opacity={0.46}
        />
        <Path
          d="M-40 119 C88 42 185 48 266 98 S397 144 490 75"
          fill="none"
          stroke="#D9EDAA"
          strokeWidth={1.5}
          opacity={0.38}
        />
        <Path
          d="M-40 141 C100 59 193 66 276 116 S407 160 490 94"
          fill="none"
          stroke="#D9EDAA"
          strokeWidth={1.5}
          opacity={0.28}
        />
        <Path
          d="M-40 164 C112 76 211 82 288 134 S419 180 490 114"
          fill="none"
          stroke="#D9EDAA"
          strokeWidth={1.5}
          opacity={0.2}
        />
        <Path
          d="M-30 160 Q95 70 246 69 T470 9"
          fill="none"
          stroke="#B0D62B"
          strokeWidth={2}
          opacity={0.7}
        />
      </Svg>
    </View>
  );
}

export default function DemoEntryScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const wide = width >= 900;
  const { accountId, ready, storageError, selectAccount } = useSessionStore();
  const [entering, setEntering] = useState<Role | null>(null);
  const account = accountById(accountId);

  if (!ready) {
    return (
      <View className="flex-1 items-center justify-center bg-background">
        <ActivityIndicator
          color={tokens.colors.primary.DEFAULT}
          accessibilityLabel="Loading demonstration"
        />
      </View>
    );
  }
  if (account) return <Redirect href={pathFor(account.role)} />;

  async function enter(role: Role) {
    if (entering) return;
    setEntering(role);
    try {
      if (await selectAccount(primaryAccounts[role]))
        router.replace(pathFor(role));
    } finally {
      setEntering(null);
    }
  }

  return (
    <SafeAreaView className={`flex-1 ${wide ? 'bg-background' : 'bg-primary'}`}>
      <StatusBar style={wide ? 'dark' : 'light'} />
      <ScrollView contentContainerStyle={{ flexGrow: 1 }}>
        <View style={{ flex: 1, flexDirection: wide ? 'row' : 'column' }}>
          <View
            className="bg-primary"
            style={{ flex: wide ? 0.85 : undefined }}
          >
            <View
              className="justify-between px-6 pt-7 md:px-12 md:pt-10"
              style={{ flex: 1 }}
            >
              <View className="flex-row flex-wrap items-center justify-between gap-3">
                <Text className="font-jakarta-bold text-h4 text-primary-foreground">
                  TechAgroBridge
                </Text>
                <View className="rounded border border-border-interactive px-3 py-1">
                  <Text className="font-jakarta-medium text-caption text-primary-foreground">
                    Prototype
                  </Text>
                </View>
              </View>
              <View className={`max-w-xl ${wide ? 'py-10 md:py-16' : 'py-6'}`}>
                <View className="mb-5 h-1 w-10 bg-accent" />
                <Text className="font-jakarta-semibold text-overline uppercase text-secondary">
                  Agricultural intelligence platform
                </Text>
                <Text className="mt-3 font-jakarta-bold text-display text-primary-foreground">
                  From Field to Insight.
                </Text>
                <Text className="mt-4 max-w-md font-jakarta-regular text-body text-primary-foreground">
                  Follow agricultural activity from the farm to the collection
                  point and into programme decisions.
                </Text>
                <View className="mt-7 flex-row flex-wrap items-center gap-2">
                  <Text className="font-jakarta-medium text-label text-primary-foreground">
                    Field
                  </Text>
                  <ArrowRight size={14} color="#B0D62B" />
                  <Text className="font-jakarta-medium text-label text-primary-foreground">
                    Collection
                  </Text>
                  <ArrowRight size={14} color="#B0D62B" />
                  <Text className="font-jakarta-medium text-label text-primary-foreground">
                    Insight
                  </Text>
                </View>
              </View>
              <View className="border-t border-border-interactive pt-4">
                <Text className="font-jakarta-semibold text-label text-primary-foreground">
                  TechAgroBridge Agricultural Pilot
                </Text>
                <Text className="mt-1 font-jakarta-regular text-caption text-secondary">
                  Nigeria · Crop and livestock operations
                </Text>
              </View>
            </View>
            <FieldContours compact={!wide} />
          </View>
          <View
            className={`justify-center ${wide ? 'px-5 py-10 md:px-12' : 'mx-3 mb-4 rounded-xl bg-background px-4 py-6'}`}
            style={{ flex: wide ? 1.15 : undefined }}
          >
            <View className="w-full max-w-xl self-center">
              <Text className="font-jakarta-semibold text-overline uppercase text-muted-foreground">
                Demonstration access
              </Text>
              <Text className="mt-2 font-jakarta-bold text-h1 text-primary">
                Choose your workspace
              </Text>
              <Text className="mb-7 mt-3 font-jakarta-regular text-body text-muted-foreground">
                Explore the pilot from any of four staff roles. No credentials
                required.
              </Text>
              <View className="border-t border-border">
                {roles.map(({ role, description, Icon }) => (
                  <Pressable
                    key={role}
                    accessibilityRole="button"
                    accessibilityLabel={`Enter as ${roleNames[role]}`}
                    accessibilityState={{
                      disabled: entering !== null,
                      busy: entering === role,
                    }}
                    disabled={entering !== null}
                    onPress={() => void enter(role)}
                    className="min-h-20 flex-row items-center gap-4 border-b border-border py-4 active:bg-muted hover:bg-muted focus:border-border-interactive"
                  >
                    <View className="h-12 w-12 items-center justify-center rounded-lg bg-muted">
                      <Icon
                        size={23}
                        color={tokens.colors.primary.DEFAULT}
                        strokeWidth={1.8}
                      />
                    </View>
                    <View className="flex-1">
                      <Text className="font-jakarta-semibold text-h4 text-primary">
                        {roleNames[role]}
                      </Text>
                      <Text className="mt-1 font-jakarta-regular text-label text-muted-foreground">
                        {description}
                      </Text>
                    </View>
                    {entering === role ? (
                      <ActivityIndicator
                        color={tokens.colors.primary.DEFAULT}
                      />
                    ) : (
                      <ArrowRight
                        size={20}
                        color={tokens.colors.primary.DEFAULT}
                      />
                    )}
                  </Pressable>
                ))}
              </View>
              {storageError && (
                <Text
                  accessibilityRole="alert"
                  className="mt-4 font-jakarta-medium text-label text-error"
                >
                  {storageError}
                </Text>
              )}
              <View className="mt-6 flex-row items-start gap-2">
                <View className="mt-1.5 h-2 w-2 rounded-full bg-primary" />
                <Text className="flex-1 font-jakarta-regular text-caption text-muted-foreground">
                  Fictional demonstration data. Changes are stored on this
                  device only; no live agricultural service is connected.
                </Text>
              </View>
            </View>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
