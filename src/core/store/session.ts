import { create } from 'zustand';
import type { ErrorKind } from '@core/api/errors';
import type { Machine } from '@core/machines';

export const MAX_PHOTOS = 8;

export interface Photo {
  id: string;
  uri: string;
  type: string;
}

export type Result =
  | { state: 'waiting' }
  /** `also`: more machines in the same photo. They go when the user changes the main one. */
  | { state: 'sure' | 'chosen'; machine: Machine; also?: Machine[] }
  | { state: 'unsure'; guesses: Machine[] }
  | { state: 'failed'; error: ErrorKind };

export interface Answers {
  level: 'beginner' | 'intermediate' | 'advanced' | null;
  goal: 'build_muscle' | 'get_stronger' | 'lose_fat' | 'general_fitness' | null;
  focus: string[];
  minutes: number | null;
  injuries: string[];
  body: 'male' | 'female';
  /** More instructions in the person's own words. */
  note: string;
}

interface Debug {
  detection?: number;
  workout?: number;
  load3d?: number;
  fps?: number;
}

/** The stations of the multi-gym. `ticked` is null while the photos are being looked at. */
export interface Stations {
  key: string;
  ticked: string[] | null;
}

interface Session {
  photos: Photo[];
  results: Record<string, Result>;
  /** Machines added by hand, without a photo. */
  extra: Machine[];
  stations: Stations | null;
  answers: Answers;
  debug: Debug;
  addPhotos: (photos: Photo[]) => void;
  removePhotos: (ids: string[]) => void;
  setResult: (id: string, result: Result) => void;
  setExtra: (extra: Machine[]) => void;
  setStations: (stations: Stations | null) => void;
  answer: (change: Partial<Answers>) => void;
  measure: (change: Debug) => void;
}

/** One visit. Nothing in here is written to the phone's storage. */
export const useSession = create<Session>()(set => ({
  photos: [],
  results: {},
  extra: [],
  stations: null,
  answers: { level: null, goal: null, focus: [], minutes: null, injuries: [], body: 'male', note: '' },
  debug: {},
  addPhotos: photos => set(s => ({ photos: [...s.photos, ...photos].slice(0, MAX_PHOTOS) })),
  removePhotos: ids =>
    set(s => ({
      photos: s.photos.filter(photo => !ids.includes(photo.id)),
      results: Object.fromEntries(Object.entries(s.results).filter(([id]) => !ids.includes(id))),
    })),
  // A late answer for a photo that is gone is dropped.
  setResult: (id, result) => set(s => (s.photos.some(p => p.id === id) ? { results: { ...s.results, [id]: result } } : s)),
  setExtra: extra => set({ extra: [...new Set(extra)] }),
  setStations: stations => set({ stations }),
  answer: change => set(s => ({ answers: { ...s.answers, ...change } })),
  measure: change => set(s => ({ debug: { ...s.debug, ...change } })),
}));
