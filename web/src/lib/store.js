import { useSyncExternalStore } from 'react';

// State that lives outside React, for work that carries on between screens: audio, recordings and requests.
export function createStore(initial) {
  let state = initial;
  const listeners = new Set();
  return {
    get: () => state,
    set(change) {
      state = { ...state, ...change };
      listeners.forEach((listener) => listener());
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
export const useStore = (store) => useSyncExternalStore(store.subscribe, store.get);
