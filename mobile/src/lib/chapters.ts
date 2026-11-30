import { useEffect, useMemo, useState } from 'react';
import { Linking, Platform } from 'react-native';

import { api, errorText } from './api';
import { COUNTRIES, distanceKm, kmLabel, locateMe, Place, savedPlace } from './location';
import type { Chapter } from './types';

export const ANY = 'Any';
export const countryNames = COUNTRIES.map((c) => c.name);
export const codeOf = (name: string) => COUNTRIES.find((c) => c.name === name)?.code ?? null;

export type ChapterHit = { c: Chapter; km: number | null; distance: string | null };

/** Every active chapter, with search, area filters and distance from you. */
export function useChapterSearch(initialCountry = 'NG') {
  const [chapters, setChapters] = useState<Chapter[] | null>(null);
  const [error, setError] = useState('');
  const [place, setPlace] = useState<Place | null>(null);
  const [locating, setLocating] = useState(false);
  const [locationOff, setLocationOff] = useState(false);
  const [query, setQuery] = useState('');
  const [country, setCountry] = useState(initialCountry);
  const [state, setState] = useState(ANY);
  const [city, setCity] = useState(ANY);

  const load = () => {
    setError('');
    api<Chapter[]>('/chapters')
      .then(setChapters)
      .catch((e) => setError(errorText(e)));
  };

  useEffect(() => {
    void Promise.resolve().then(load);
    savedPlace().then((p) => {
      if (p) setPlace(p);
      else setLocationOff(true);
    });
  }, []);

  const useMyLocation = async () => {
    setLocating(true);
    try {
      const p = await locateMe();
      if (!p) {
        setLocationOff(true);
        return null;
      }
      setPlace(p);
      setLocationOff(false);
      if (p.countryCode) setCountry(p.countryCode);
      return p;
    } catch {
      setLocationOff(true);
      return null;
    } finally {
      setLocating(false);
    }
  };

  const inCountry = useMemo(() => (chapters ?? []).filter((c) => c.is_active && (!country || c.country_code === country)), [chapters, country]);
  const states = useMemo(() => [ANY, ...Array.from(new Set(inCountry.map((c) => c.state).filter(Boolean) as string[])).sort()], [inCountry]);
  const cities = useMemo(
    () => [ANY, ...Array.from(new Set(inCountry.filter((c) => state === ANY || c.state === state).map((c) => c.city).filter(Boolean) as string[])).sort()],
    [inCountry, state],
  );

  const hits: ChapterHit[] = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = (q ? (chapters ?? []).filter((c) => c.is_active) : inCountry).filter(
      (c) =>
        (!q || `${c.name} ${c.city ?? ''} ${c.state ?? ''}`.toLowerCase().includes(q)) &&
        (q || state === ANY || c.state === state) &&
        (q || city === ANY || c.city === city),
    );
    return list
      .map((c) => {
        const km = place ? distanceKm(place, c) : null;
        return { c, km, distance: kmLabel(km) };
      })
      .sort((a, b) => {
        if (a.c.is_mine !== b.c.is_mine) return a.c.is_mine ? -1 : 1;
        if (a.km != null && b.km != null) return a.km - b.km;
        if (a.km != null) return -1;
        if (b.km != null) return 1;
        return a.c.name.localeCompare(b.c.name);
      });
  }, [chapters, inCountry, query, state, city, place]);

  return {
    chapters, error, reload: load, place, locating, locationOff, useMyLocation,
    query, setQuery, country, setCountry: (c: string) => { setCountry(c); setState(ANY); setCity(ANY); },
    state, setState: (s: string) => { setState(s); setCity(ANY); }, states, city, setCity, cities, hits,
  };
}

/** Open the phone's maps app at a chapter (or a search for CYC chapters near you). */
export function openMap(c?: Pick<Chapter, 'name' | 'latitude' | 'longitude' | 'address' | 'city'>) {
  const label = c ? `${c.name}${c.address ? `, ${c.address}` : c.city ? `, ${c.city}` : ''}` : 'CYC chapter';
  const q = encodeURIComponent(label);
  const coords = c?.latitude != null && c?.longitude != null ? `${c.latitude},${c.longitude}` : null;
  const url =
    Platform.OS === 'ios'
      ? `http://maps.apple.com/?q=${q}${coords ? `&ll=${coords}` : ''}`
      : coords
        ? `geo:${coords}?q=${coords}(${q})`
        : `https://www.google.com/maps/search/?api=1&query=${q}`;
  Linking.openURL(url).catch(() => Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${coords ?? q}`));
}
