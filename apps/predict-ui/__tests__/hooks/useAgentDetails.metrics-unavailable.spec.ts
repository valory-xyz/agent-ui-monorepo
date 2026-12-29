import { FIVE_MINUTES, THIRTY_SECONDS } from '@agent-ui-monorepo/util-constants-and-types';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import { createElement, ReactNode } from 'react';

import { useAgentDetails } from '../../src/hooks/useAgentDetails';
import { mockAgentDetails } from '../../src/mocks/mockAgentDetails';
import { mockPerformance } from '../../src/mocks/mockPerformance';
import { ALL_RETRIES } from '../mocks/retries';

jest.mock('../../src/utils/agentMap', () => ({ isPolystratAgent: true }));

jest.mock('../../src/constants/featureFlags', () => ({
  ARE_POLYSTRAT_METRICS_AVAILABLE: false,
}));

describe('useAgentDetails with the metrics switch off', () => {
  const originalFetch = global.fetch;

  beforeEach(() => jest.useFakeTimers());

  afterEach(() => {
    jest.useRealTimers();
    global.fetch = originalFetch;
  });

  it.each([
    ['5 minutes when only performance fails', '/agent/performance', FIVE_MINUTES],
    ['30 seconds when the details fail', '/agent/details', THIRTY_SECONDS],
  ])('asks again after %s', async (_, failingPath, interval) => {
    const fetchMock = jest.fn((url: string) =>
      Promise.resolve({
        ok: !url.includes(failingPath),
        status: 503,
        json: () =>
          Promise.resolve(url.includes('/agent/details') ? mockAgentDetails : mockPerformance),
      }),
    );
    global.fetch = fetchMock as jest.Mock;
    const countRequests = () =>
      fetchMock.mock.calls.filter(([url]) => url.includes(failingPath)).length;
    const advance = (ms: number) => act(() => jest.advanceTimersByTimeAsync(ms));

    const client = new QueryClient();
    renderHook(() => useAgentDetails(), {
      wrapper: ({ children }: { children: ReactNode }) =>
        createElement(QueryClientProvider, { client }, children),
    });
    await advance(ALL_RETRIES);
    expect(countRequests()).toBe(6);

    // The last retry failed a second before ALL_RETRIES, and the next request is retried after one.
    await advance(interval - 2000);
    expect(countRequests()).toBe(6);
    await advance(1500);
    expect(countRequests()).toBe(7);
  });
});
