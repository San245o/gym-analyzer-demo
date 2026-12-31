import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { api } from '@core/api/api';
import { errorText, toErrorKind } from '@core/api/errors';
import { cleanAddress, useSettings } from '@core/store/settings';

export function useSettingsForm() {
  const saved = useSettings();
  const [address, setAddress] = useState(saved.server);
  const [code, setCode] = useState(saved.code);
  const test = useMutation({ mutationFn: () => api.status(cleanAddress(address), code.trim().toUpperCase()) });

  /** Saves at once, so nothing is lost when the user just goes back. */
  const change = (next: { address?: string; code?: string }) => {
    if (next.address !== undefined) {
      setAddress(next.address);
      saved.set({ server: cleanAddress(next.address) });
    }
    if (next.code !== undefined) {
      setCode(next.code);
      saved.set({ code: next.code.trim().toUpperCase() });
    }
    test.reset();
  };
  const result = test.data
    ? {
        ok: true,
        title: 'Connected',
        text: test.data.hasKey ? 'The server has a Gemini key.' : 'The server has no Gemini key, so only demo mode works.',
      }
    : test.isError
    ? { ok: false, ...errorText(toErrorKind(test.error)) }
    : null;

  return {
    address,
    code,
    demo: saved.demo,
    debug: saved.debug,
    change,
    toggle: (key: 'demo' | 'debug') => saved.set({ [key]: !saved[key] }),
    test: () => test.mutate(),
    testing: test.isPending,
    result,
  };
}
