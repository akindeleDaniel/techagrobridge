import { addNetworkStateListener, getNetworkStateAsync } from 'expo-network';
import { useConnectivityStore } from '@/stores/connectivityStore';
import { AppState } from 'react-native';

// Reads connectivity only. No agricultural data enters the network API.
export function monitorConnectivity() {
  let active = true;
  let revision = 0;
  const update = (state: {
    isConnected?: boolean;
    isInternetReachable?: boolean;
  }) => {
    if (active)
      useConnectivityStore.setState({
        detected:
          state.isConnected === undefined
            ? null
            : state.isConnected && state.isInternetReachable !== false,
      });
  };
  const refresh = () => {
    const requestedAt = ++revision;
    void getNetworkStateAsync()
      .then((state) => {
        if (requestedAt === revision) update(state);
      })
      .catch(() => {
        if (active && requestedAt === revision)
          useConnectivityStore.setState({ detected: null });
      });
  };
  let subscription: { remove: () => void } | undefined;
  try {
    subscription = addNetworkStateListener((state) => {
      revision++;
      update(state);
    });
  } catch {
    // Initial and foreground reads still work if a platform cannot subscribe.
  }
  const foreground = AppState.addEventListener('change', (state) => {
    if (state === 'active') refresh();
  });
  refresh();
  return () => {
    active = false;
    revision++;
    subscription?.remove();
    foreground.remove();
  };
}
