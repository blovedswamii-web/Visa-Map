import { useEffect, useState } from 'react';
import type { Profile } from './types';

const KEY = 'visa-map-profile-v1';
const EMPTY: Profile = { passports: [], docs: [] };

/** The profile is kept only in this browser (localStorage). It is never sent anywhere. */
export function useProfile(): [Profile, (p: Profile) => void] {
  const [profile, setProfile] = useState<Profile>(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) return { ...EMPTY, ...JSON.parse(raw) };
    } catch { /* ignore */ }
    return EMPTY;
  });
  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(profile)); } catch { /* ignore */ }
  }, [profile]);
  return [profile, setProfile];
}

export const todayIso = () => new Date().toISOString().slice(0, 10);
