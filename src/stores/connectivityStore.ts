import { create } from 'zustand';

export type ConnectivityMode = 'auto' | 'online' | 'offline';
type ConnectivityState = {
  detected: boolean | null;
  mode: ConnectivityMode;
  setMode: (mode: ConnectivityMode) => void;
};

export const useConnectivityStore = create<ConnectivityState>((set) => ({
  detected: null,
  mode: 'auto',
  setMode: (mode) => set({ mode }),
}));

export function batchConnected(state = useConnectivityStore.getState()) {
  return (
    state.mode === 'online' ||
    (state.mode === 'auto' && state.detected === true)
  );
}
