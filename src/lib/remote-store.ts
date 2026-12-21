import { useSyncExternalStore } from 'react';

/** `error` only when nothing was ever loaded; a failed refresh keeps the last good data. */
export type RemoteState<T> =
  | { status: 'loading'; data: null }
  | { status: 'error'; data: null }
  | { status: 'ready'; data: T };

/** How old the data may be before returning to the tab refetches it (cheap: the server answers 304 if unchanged). */
const STALE_MS = 60_000;

/**
 * One shared copy of something loaded from the backend, for the whole page: fetched when the first component
 * subscribes, refreshed when the tab comes back after a while, and kept across route changes.
 */
export function createRemoteStore<T>(name: string, fetcher: () => Promise<T>) {
  let state: RemoteState<T> = { status: 'loading', data: null };
  let loadedAt = 0;
  let inflight: Promise<void> | null = null;
  const listeners = new Set<() => void>();

  const setState = (next: RemoteState<T>) => {
    state = next;
    listeners.forEach((l) => l());
  };

  const load = () => {
    inflight ??= fetcher()
      .then((data) => {
        loadedAt = Date.now();
        setState({ status: 'ready', data });
      })
      .catch((err: unknown) => {
        console.error(`Could not load ${name}`, err);
        if (state.status !== 'ready') setState({ status: 'error', data: null });
      })
      .finally(() => {
        inflight = null;
      });
    return inflight;
  };

  const refreshIfStale = () => {
    if (document.visibilityState === 'visible' && state.status !== 'loading' && Date.now() - loadedAt > STALE_MS) {
      void load();
    }
  };

  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    if (listeners.size === 1) {
      if (state.status !== 'ready') {
        if (state.status === 'error') setState({ status: 'loading', data: null });
        void load();
      } else refreshIfStale();
      document.addEventListener('visibilitychange', refreshIfStale);
    }
    return () => {
      listeners.delete(listener);
      if (listeners.size === 0) document.removeEventListener('visibilitychange', refreshIfStale);
    };
  };

  const getSnapshot = () => state;

  return {
    useState: () => useSyncExternalStore(subscribe, getSnapshot),
    /** Reload now, keeping what is shown until the new data arrives (e.g. after an admin edit). */
    refresh: () => {
      if (state.status === 'ready' || listeners.size) void load();
    },
    retry: () => {
      setState({ status: 'loading', data: null });
      void load();
    },
  };
}
