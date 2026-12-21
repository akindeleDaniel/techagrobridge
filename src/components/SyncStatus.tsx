import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { ChevronRight, CloudOff, RefreshCw } from 'lucide-react-native';
import { AppButton } from './AppButton';
import { syncQueue } from '@/domain/syncRules';
import type { StaffAccount } from '@/features/demo/accounts';
import { OptionDropdown } from '@/features/registry/FormOptions';
import { useAgricultureStore } from '@/stores/agricultureStore';
import {
  batchConnected,
  useConnectivityStore,
} from '@/stores/connectivityStore';
import tokens from '@/theme/tokens.json';

export function SyncStatus({
  account,
  controls = false,
}: {
  account: StaffAccount;
  controls?: boolean;
}) {
  const connectivity = useConnectivityStore();
  const {
    data,
    ready,
    busy,
    syncingKeys,
    failedSyncKeys,
    syncError,
    syncMessage,
    failNextSync,
    armSyncFailure,
    processQueue,
  } = useAgricultureStore();
  const [expanded, setExpanded] = useState(controls);
  useEffect(() => {
    if (!syncMessage) return;
    const timer = setTimeout(() => {
      if (useAgricultureStore.getState().syncMessage === syncMessage)
        useAgricultureStore.setState({ syncMessage: '' });
    }, 4000);
    return () => clearTimeout(timer);
  }, [syncMessage]);
  const queue = syncQueue(data, account);
  const connected = batchConnected(connectivity);
  const blocked = queue.filter((item) => item.blocked).length;
  const failed = queue.filter((item) =>
    failedSyncKeys.includes(item.key),
  ).length;
  const label =
    connectivity.mode === 'online'
      ? 'Demo online'
      : connectivity.mode === 'offline'
        ? 'Demo offline'
        : connectivity.detected === null
          ? 'Auto · checking network'
          : connected
            ? 'Auto · network available'
            : 'Auto · offline';
  const error = failed > 0 ? syncError : null;
  const processing = queue.filter((item) =>
    syncingKeys.includes(item.key),
  ).length;
  const checking =
    connectivity.mode === 'auto' && connectivity.detected === null;
  const title = processing
    ? 'Synchronising...'
    : checking
      ? 'Checking connectivity'
      : !connected
        ? "You're offline"
        : error
          ? 'Synchronisation paused'
          : queue.length
            ? 'Waiting to share locally'
            : 'All records shared locally';
  const detail = processing
    ? `Processing ${processing} local ${processing === 1 ? 'record' : 'records'}`
    : queue.length
      ? `${queue.length} ${queue.length === 1 ? 'record' : 'records'} waiting to sync`
      : 'No pending records';
  return (
    <View className="rounded-xl bg-surface">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Connectivity and queue"
        accessibilityHint={`${title}. ${detail}. Open local queue controls.`}
        accessibilityState={{ expanded, busy: processing > 0 }}
        onPress={() => setExpanded(!expanded)}
        className="min-h-20 flex-row items-center gap-3 rounded-xl p-4 active:bg-muted focus:border-2 focus:border-border-interactive"
      >
        {processing > 0 ? (
          <RefreshCw
            size={22}
            strokeWidth={1.8}
            color={tokens.colors.primary.DEFAULT}
          />
        ) : !connected && !checking ? (
          <CloudOff
            size={22}
            strokeWidth={1.8}
            color={tokens.colors.warning.DEFAULT}
          />
        ) : null}
        <View className="min-w-0 flex-1 gap-2" accessibilityLiveRegion="polite">
          <Text className="font-jakarta-semibold text-body text-primary">
            {title}
          </Text>
          <Text className="font-jakarta-regular text-label text-muted-foreground">
            {detail}
          </Text>
        </View>
        {!processing && (
          <ChevronRight
            size={18}
            strokeWidth={1.8}
            color={tokens.colors.primary.DEFAULT}
          />
        )}
      </Pressable>
      {expanded && (
        <View className="gap-3 px-4 pb-4">
          <Text className="font-jakarta-medium text-label text-primary">
            {label}
          </Text>
          {(blocked > 0 || failed > 0) && (
            <Text className="font-jakarta-regular text-label text-muted-foreground">
              {blocked} waiting for dependencies · {failed} failed
            </Text>
          )}
          {(error || syncMessage) && (
            <Text
              accessibilityRole={error ? 'alert' : 'text'}
              accessibilityLiveRegion="polite"
              className={`font-jakarta-medium text-caption ${error ? 'text-error' : 'text-muted-foreground'}`}
            >
              {error ?? syncMessage}
            </Text>
          )}
          <OptionDropdown
            compact
            label="Connectivity"
            value={connectivity.mode}
            onChange={connectivity.setMode}
            options={[
              { value: 'auto', label: 'Auto' },
              { value: 'online', label: 'Demo online' },
              { value: 'offline', label: 'Demo offline' },
            ]}
          />
          <Text className="font-jakarta-regular text-caption text-muted-foreground">
            Synchronisation is simulated locally. No agricultural data is
            uploaded or acknowledged by a server.
          </Text>
          {queue.map((item) => (
            <View key={item.key} className="gap-1 border-t border-border py-3">
              <Text className="font-jakarta-semibold text-label text-foreground">
                {item.label}
              </Text>
              <Text className="font-jakarta-regular text-caption text-muted-foreground">
                {syncingKeys.includes(item.key)
                  ? 'Simulating local sync'
                  : failedSyncKeys.includes(item.key)
                    ? 'Failed · retained in local queue'
                    : (item.blocked ?? 'Queued locally')}
              </Text>
            </View>
          ))}
          {queue.length > 0 && (
            <AppButton
              label={error ? 'Retry simulated sync' : 'Simulate sync'}
              disabled={!ready || busy || !connected}
              onPress={() => void processQueue(account.id, true)}
            />
          )}
          {(account.role === 'field' || account.role === 'collection') && (
            <AppButton
              label={
                failNextSync
                  ? 'Cancel simulated failure'
                  : 'Simulate next sync failure'
              }
              variant="outline"
              disabled={busy}
              onPress={armSyncFailure}
            />
          )}
        </View>
      )}
    </View>
  );
}
