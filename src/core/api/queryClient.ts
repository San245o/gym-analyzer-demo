import { QueryClient } from '@tanstack/react-query';

// Retries are the user's choice: every error state has a button for it.
export const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: false, staleTime: Infinity, networkMode: 'always' }, mutations: { networkMode: 'always' } },
});
