"use client";

import { useCallback, useSyncExternalStore, type SetStateAction } from "react";

const storageListeners = new Set<() => void>();

export function usePersistentState<T>(
  key: string,
  fallback: T,
): [T, (action: SetStateAction<T>) => void] {
  const fallbackSnapshot = JSON.stringify(fallback);
  const getSnapshot = useCallback(
    () => window.localStorage.getItem(key) ?? fallbackSnapshot,
    [fallbackSnapshot, key],
  );
  const subscribe = useCallback((listener: () => void) => {
    storageListeners.add(listener);
    const handleStorage = (event: StorageEvent) => {
      if (event.key === key || event.key === null) listener();
    };
    window.addEventListener("storage", handleStorage);
    return () => {
      storageListeners.delete(listener);
      window.removeEventListener("storage", handleStorage);
    };
  }, [key]);
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, () => fallbackSnapshot);
  const value = JSON.parse(snapshot) as T;
  const setValue = useCallback((action: SetStateAction<T>) => {
    const current = JSON.parse(getSnapshot()) as T;
    const next = typeof action === "function"
      ? (action as (previous: T) => T)(current)
      : action;
    window.localStorage.setItem(key, JSON.stringify(next));
    storageListeners.forEach((listener) => listener());
  }, [getSnapshot, key]);
  return [value, setValue];
}
