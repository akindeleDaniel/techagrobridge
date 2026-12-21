import { SyncStatus } from '@/components/SyncStatus';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ArrowLeft, Check, ChevronRight } from 'lucide-react-native';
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

import { AppButton } from '@/components/AppButton';
import {
  accounts,
  accountById,
  pathFor,
  roleNames,
} from '@/features/demo/accounts';
import { useSessionStore } from '@/stores/sessionStore';
import tokens from '@/theme/tokens.json';

export default function AccountScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const wide = width >= 1000;
  const mobile = width < 900;
  const { accountId, ready, storageError, selectAccount } = useSessionStore();
  const [pending, setPending] = useState<string | null>(null);
  const active = accountById(accountId);

  async function switchTo(id: string) {
    if (pending) return;
    setPending(id);
    try {
      if (await selectAccount(id)) {
        const account = accountById(id);
        if (account) router.replace(pathFor(account.role));
      }
    } finally {
      setPending(null);
    }
  }

  async function returnToEntry() {
    if (pending) return;
    setPending('entry');
    try {
      if (await selectAccount(null)) router.replace('/');
    } finally {
      setPending(null);
    }
  }

  if (!ready) {
    return (
      <View className="flex-1 items-center justify-center bg-background">
        <ActivityIndicator
          color={tokens.colors.primary.DEFAULT}
          accessibilityLabel="Loading accounts"
        />
      </View>
    );
  }

  return (
    <SafeAreaView
      className={`flex-1 ${mobile ? 'bg-primary' : 'bg-background'}`}
    >
      <StatusBar style={mobile ? 'light' : 'dark'} />
      <ScrollView contentContainerClassName="mx-auto w-full max-w-6xl px-5 py-6 md:px-10 md:py-10">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back to workspace"
          onPress={() =>
            active ? router.replace(pathFor(active.role)) : router.replace('/')
          }
          className="mb-6 min-h-12 flex-row items-center gap-2 self-start"
        >
          <ArrowLeft
            size={20}
            color={
              mobile
                ? tokens.colors.primary.foreground
                : tokens.colors.primary.DEFAULT
            }
          />
          <Text
            className={`font-jakarta-medium text-label ${mobile ? 'text-primary-foreground' : 'text-primary'}`}
          >
            {active ? 'Back to workspace' : 'Back to role selection'}
          </Text>
        </Pressable>
        <View
          className={`border-b pb-6 ${mobile ? '' : 'border-border'}`}
          style={mobile ? { borderColor: '#608186' } : undefined}
        >
          <Text
            className={`font-jakarta-semibold text-overline uppercase ${mobile ? '' : 'text-muted-foreground'}`}
            style={mobile ? { color: '#D9EDAA' } : undefined}
          >
            Demonstration access
          </Text>
          <Text
            className={`mt-2 font-jakarta-bold text-h1 ${mobile ? 'text-primary-foreground' : 'text-primary'}`}
          >
            Switch account
          </Text>
          <Text
            className={`mt-3 max-w-2xl font-jakarta-regular text-body ${mobile ? 'text-primary-foreground' : 'text-muted-foreground'}`}
          >
            Explore the programme from another staff perspective. Your local
            demonstration records remain on this device.
          </Text>
        </View>
        <View
          style={{
            flexDirection: wide ? 'row' : 'column',
            gap: wide ? 40 : 24,
          }}
          className="pt-6"
        >
          <View className="gap-4" style={{ width: wide ? 280 : undefined }}>
            {active && <SyncStatus account={active} controls />}
            <View className="rounded-xl border border-border bg-surface p-5">
              <Text className="font-jakarta-semibold text-overline uppercase text-muted-foreground">
                Current workspace
              </Text>
              <Text className="mt-3 font-jakarta-bold text-h3 text-primary">
                {active?.name ?? 'No account selected'}
              </Text>
              {active && (
                <>
                  <Text className="mt-1 font-jakarta-medium text-label text-foreground">
                    {roleNames[active.role]}
                  </Text>
                  <Text className="mt-3 font-jakarta-regular text-label text-muted-foreground">
                    {active.assignment}
                  </Text>
                </>
              )}
              <View className="my-5 h-px bg-border" />
              <Text className="font-jakarta-regular text-caption text-muted-foreground">
                Access and permissions are simulated locally for the prototype.
                No account credentials are required.
              </Text>
            </View>
          </View>
          <View className="flex-1">
            <View className="mb-3 flex-row items-center justify-between gap-3">
              <Text
                className={`font-jakarta-semibold text-h3 ${mobile ? 'text-primary-foreground' : 'text-primary'}`}
              >
                Staff accounts
              </Text>
              <Text
                className={`font-jakarta-medium text-label ${mobile ? 'text-primary-foreground' : 'text-muted-foreground'}`}
              >
                {accounts.length} available
              </Text>
            </View>
            <View className="rounded-xl border border-border bg-surface px-4 md:px-5">
              {accounts.map((account, index) => {
                const selected = account.id === accountId;
                return (
                  <Pressable
                    key={account.id}
                    accessibilityRole="button"
                    accessibilityLabel={`Switch to ${account.name}`}
                    accessibilityState={{
                      selected,
                      disabled: pending !== null,
                      busy: pending === account.id,
                    }}
                    disabled={pending !== null}
                    onPress={() => void switchTo(account.id)}
                    className={`min-h-20 flex-row items-center gap-3 py-4 active:bg-muted hover:bg-muted ${index > 0 ? 'border-t border-border' : ''}`}
                  >
                    <View
                      className={`h-11 w-11 items-center justify-center rounded-full ${selected ? 'bg-secondary' : 'bg-muted'}`}
                    >
                      <Text className="font-jakarta-semibold text-label text-primary">
                        {account.name
                          .split(' ')
                          .map((part) => part[0])
                          .join('')}
                      </Text>
                    </View>
                    <View className="flex-1">
                      <Text className="font-jakarta-semibold text-body text-foreground">
                        {account.name}
                      </Text>
                      <Text className="mt-1 font-jakarta-medium text-label text-muted-foreground">
                        {roleNames[account.role]}
                      </Text>
                      <Text className="mt-1 font-jakarta-regular text-caption text-muted-foreground">
                        {account.assignment}
                      </Text>
                    </View>
                    {pending === account.id ? (
                      <ActivityIndicator
                        color={tokens.colors.primary.DEFAULT}
                      />
                    ) : selected ? (
                      <View className="items-end gap-1">
                        <Check
                          size={20}
                          color={tokens.colors.success.DEFAULT}
                        />
                        <Text className="font-jakarta-medium text-caption text-primary">
                          Current
                        </Text>
                      </View>
                    ) : (
                      <ChevronRight
                        size={19}
                        color={tokens.colors.primary.DEFAULT}
                      />
                    )}
                  </Pressable>
                );
              })}
            </View>
            {storageError && (
              <View
                className={mobile ? 'mt-4 rounded-lg bg-surface p-4' : 'mt-4'}
              >
                <Text
                  accessibilityRole="alert"
                  className="font-jakarta-medium text-label text-error"
                >
                  {storageError}
                </Text>
              </View>
            )}
            <View className="mb-6 mt-6 w-full">
              <AppButton
                label="Return to role selection"
                variant="outline"
                icon={
                  <ArrowLeft size={20} color={tokens.colors.primary.DEFAULT} />
                }
                disabled={pending !== null}
                onPress={() => void returnToEntry()}
              />
            </View>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
