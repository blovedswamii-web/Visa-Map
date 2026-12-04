import { useEffect, useState } from 'react';
import type { Profile } from './types';

/** State kept only in this browser (localStorage). It is never sent anywhere. */
export function useLocalState<T>(key: string, initial: T): [T, (v: T) => void] {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(key);
      if (raw) {
        const parsed = JSON.parse(raw);
        return typeof initial === 'object' && !Array.isArray(initial) ? { ...initial, ...parsed } : parsed;
      }
    } catch { /* ignore */ }
    return initial;
  });
  useEffect(() => {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* ignore */ }
  }, [key, value]);
  return [value, setValue];
}

const EMPTY: Profile = { passports: [], docs: [] };
export const useProfile = () => useLocalState<Profile>('visa-map-profile-v1', EMPTY);

export const todayIso = () => new Date().toISOString().slice(0, 10);
