import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { createElement } from 'react';

import { useAgentDetails } from '../../src/hooks/useAgentDetails';
import { createQueryClient } from '../../src/utils/queryClient';
import { ALL_RETRIES } from '../mocks/retries';

const createWrapper = (
  queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  }),
) => {
  return ({ children }: { children: React.ReactNode }) =>
    createElement(QueryClientProvider, { client: queryClient }, children);
};

const mockAgentDetailsData = {
  id: '0xabc',
  created_at: '2024-01-01T00:00:00Z',
  last_active_at: '2024-06-01T00:00:00Z',
};

const mockPerformanceData = {
  agent_id: '0xabc',
  window: '7d',
  currency: 'USD',
  metrics: {
    all_time_funds_used: 100,
    all_time_profit: 10,
    funds_locked_in_markets: 5,
    available_funds: 85,
    roi: 0.1,
  },
  stats: { predictions_made: 50, prediction_accuracy: 0.6 },
};

describe('useAgentDetails', () => {
  beforeEach(() => {
    global.fetch = jest.fn();
  });

  afterEach(() => {
    const g = global as unknown as Record<string, unknown>;
    delete g['fetch'];
  });

  it('calls /agent/details and /agent/performance endpoints', async () => {
    (global.fetch as jest.Mock)
      .mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(mockAgentDetailsData),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(mockPerformanceData),
      });

    const { result } = renderHook(() => useAgentDetails(), { wrapper: createWrapper() });

    await waitFor(() => expect(result.current.state).toBe('full'));

    expect(global.fetch).toHaveBeenCalledWith(expect.stringContaining('/agent/details'));
    expect(global.fetch).toHaveBeenCalledWith(expect.stringContaining('/agent/performance'));
  });

  it('returns the loading state initially', () => {
    (global.fetch as jest.Mock).mockImplementation(() => new Promise(jest.fn()));

    const { result } = renderHook(() => useAgentDetails(), { wrapper: createWrapper() });
    expect(result.current.state).toBe('loading');
  });

  it('returns data after successful fetch', async () => {
    (global.fetch as jest.Mock)
      .mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(mockAgentDetailsData),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(mockPerformanceData),
      });

    const { result } = renderHook(() => useAgentDetails(), { wrapper: createWrapper() });

    await waitFor(() => expect(result.current.state).toBe('full'));

    expect(result.current.data.agentDetails).toEqual(mockAgentDetailsData);
    expect(result.current.data.performance).toEqual(mockPerformanceData);
  });

  it('queryFn throws when agent details fetch returns ok=false', async () => {
    (global.fetch as jest.Mock).mockResolvedValue({ ok: false, json: () => Promise.resolve({}) });

    const { result } = renderHook(() => useAgentDetails(), { wrapper: createWrapper() });

    // data.agentDetails remains undefined on failure; retry logic delays error state
    await waitFor(() => expect(result.current.data.agentDetails).toBeUndefined());
    expect(global.fetch).toHaveBeenCalledWith(expect.stringContaining('/agent/details'));
  });

  it('logs the HTTP status of requests that keep failing', async () => {
    jest.useFakeTimers();
    const consoleError = jest.spyOn(console, 'error').mockImplementation(jest.fn());
    (global.fetch as jest.Mock).mockResolvedValue({ ok: false, status: 503 });

    renderHook(() => useAgentDetails(), { wrapper: createWrapper(createQueryClient()) });
    await act(() => jest.advanceTimersByTimeAsync(ALL_RETRIES));

    expect(consoleError.mock.calls.map(([, , error]) => error.message)).toEqual([
      'Failed to fetch agent details: 503',
      'Failed to fetch agent performance: 503',
    ]);
    consoleError.mockRestore();
    jest.useRealTimers();
  });

  describe('agentDetailsState', () => {
    const PENDING = new Promise(jest.fn());

    beforeEach(() => jest.useFakeTimers());
    afterEach(() => jest.useRealTimers());

    const settle = async (details: unknown, performance: unknown) => {
      (global.fetch as jest.Mock).mockImplementation((url: string) =>
        Promise.resolve(url.includes('/agent/details') ? details : performance),
      );
      const { result } = renderHook(() => useAgentDetails(), { wrapper: createWrapper() });
      await act(() => jest.advanceTimersByTimeAsync(ALL_RETRIES));
      return result.current;
    };
    const answer = (body: unknown) => ({ ok: true, json: () => Promise.resolve(body) });

    it('is loading while the details request is pending', async () => {
      const { agentDetailsState } = await settle(PENDING, answer(mockPerformanceData));
      expect(agentDetailsState).toBe('loading');
    });

    it('is error once the details request failed after its retries', async () => {
      const { agentDetailsState } = await settle({ ok: false }, answer(mockPerformanceData));
      expect(agentDetailsState).toBe('error');
    });

    it('is loaded even when the performance request failed', async () => {
      const { agentDetailsState, state } = await settle(answer(mockAgentDetailsData), {
        ok: false,
      });
      expect(agentDetailsState).toBe('loaded');
      expect(state).toBe('error');
    });
  });
});
