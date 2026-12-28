import { QueryCache, QueryClient } from '@tanstack/react-query';

export const createQueryClient = () =>
  new QueryClient({
    queryCache: new QueryCache({
      // A failed refresh keeps the old numbers on the page, so the log is its only trace.
      onError: (error, { queryKey }) => console.error(`Error fetching ${queryKey[0]}:`, error),
    }),
  });
