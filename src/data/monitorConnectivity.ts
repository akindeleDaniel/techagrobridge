import { addNetworkStateListener, getNetworkStateAsync } from 'expo-network';
import { useConnectivityStore } from '@/stores/connectivityStore';

// Reads connectivity only. No agricultural data enters the network API.
export function monitorConnectivity() {
  let active = true;
  let eventReceived = false;
  const update = (state: { isConnected?: boolean }) => {
    if (active)
      useConnectivityStore.setState({ detected: state.isConnected ?? null });
  };
  const subscription = addNetworkStateListener((state) => {
    eventReceived = true;
    update(state);
  });
  void getNetworkStateAsync()
    .then((state) => {
      if (!eventReceived) update(state);
    })
    .catch(() => {
      if (active && !eventReceived)
        useConnectivityStore.setState({ detected: null });
    });
  return () => {
    active = false;
    subscription.remove();
  };
}
