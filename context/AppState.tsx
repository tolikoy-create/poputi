import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';

import type { Lang } from '@/constants/i18n';
import { mockTrips } from '@/data/mockTrips';
import type { Trip } from '@/context/types';

export type Profile = {
  name: string;
  phone: string;
  lang: Lang;
};

type AppStateValue = {
  trips: Trip[];
  addTrip: (trip: Trip) => void;
  profile: Profile;
  setProfile: (patch: Partial<Profile>) => void;
  lang: Lang;
};

const AppStateContext = createContext<AppStateValue | null>(null);

const initialProfile: Profile = {
  name: 'Сардана',
  phone: '+7 924 100-20-30',
  lang: 'ru',
};

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [trips, setTrips] = useState<Trip[]>(mockTrips);
  const [profile, setProfileState] = useState<Profile>(initialProfile);

  const value = useMemo<AppStateValue>(
    () => ({
      trips,
      addTrip: (trip) => setTrips((current) => [trip, ...current]),
      profile,
      setProfile: (patch) => setProfileState((current) => ({ ...current, ...patch })),
      lang: profile.lang,
    }),
    [trips, profile],
  );

  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>;
}

export function useAppState() {
  const value = useContext(AppStateContext);
  if (!value) {
    throw new Error('useAppState must be used inside AppStateProvider');
  }
  return value;
}
