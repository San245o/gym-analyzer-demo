import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { storage } from './storage';

interface Settings {
  /** For example http://192.168.1.20:4000. Empty until the user types it. */
  server: string;
  code: string;
  demo: boolean;
  debug: boolean;
  set: (change: Partial<Pick<Settings, 'server' | 'code' | 'demo' | 'debug'>>) => void;
}

/** Kept on the phone. Demo mode is on at first, because it needs no Gemini key. */
export const useSettings = create<Settings>()(
  persist(set => ({ server: '', code: '', demo: true, debug: false, set }), {
    name: 'settings',
    storage: createJSONStorage(() => storage),
    partialize: ({ set: _, ...rest }) => rest,
  }),
);

/** Accepts what people type: "192.168.1.20", "192.168.1.20:4000/" or a full address. */
export function cleanAddress(text: string) {
  const bare = text.trim().replace(/\s/g, '').replace(/\/+$/, '');
  if (!bare) return '';
  const [, scheme = 'http://', rest] = bare.match(/^(https?:\/\/)?(.*)$/i)!;
  const host = rest.split('/')[0];
  return `${scheme.toLowerCase()}${/:\d+$/.test(host) ? host : `${host}:4000`}`;
}
