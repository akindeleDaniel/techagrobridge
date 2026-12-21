import { syncQueue } from '@/domain/syncRules';
import { useAgricultureStore } from '@/stores/agricultureStore';
import {
  batchConnected,
  useConnectivityStore,
} from '@/stores/connectivityStore';

// Local status processing only. This service has no network transport.
export function startSimulatedSync() {
  let active = true;
  let scheduled = false;
  const request = () => {
    const state = useAgricultureStore.getState();
    if (
      !active ||
      scheduled ||
      !state.ready ||
      state.busy ||
      state.syncError ||
      !batchConnected() ||
      !syncQueue(state.data).some((item) => !item.blocked)
    )
      return;
    scheduled = true;
    void Promise.resolve().then(() => {
      scheduled = false;
      if (active) void useAgricultureStore.getState().processQueue();
    });
  };
  const unsubscribeRecords = useAgricultureStore.subscribe(request);
  const unsubscribeConnectivity = useConnectivityStore.subscribe(request);
  request();
  return () => {
    active = false;
    unsubscribeRecords();
    unsubscribeConnectivity();
  };
}
