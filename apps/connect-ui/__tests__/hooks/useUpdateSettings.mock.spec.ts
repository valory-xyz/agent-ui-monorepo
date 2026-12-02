import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { createElement } from 'react';

import { UPDATE_FAILED } from '../../src/constants/messages';
import { useUpdateSettings } from '../../src/hooks/useUpdateSettings';
import { getMockSettings } from '../../src/mocks/mockSettings';
import { WholeMinutes } from '../../src/utils/minutes';

jest.mock('@agent-ui-monorepo/util-functions', () => ({
  ...jest.requireActual('@agent-ui-monorepo/util-functions'),
  devMock: <T>(fn: () => T) => fn(),
  delay: <T>(value: T) => Promise.resolve(value),
}));

const createWrapper = () => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return ({ children }: { children: React.ReactNode }) =>
    createElement(QueryClientProvider, { client: queryClient }, children);
};

describe('useUpdateSettings – dev mock mode', () => {
  beforeEach(() => {
    global.fetch = jest.fn();
  });
  afterEach(() => jest.restoreAllMocks());

  it('applies the patch to the stateful mock without calling fetch', async () => {
    const { result } = renderHook(() => useUpdateSettings(), { wrapper: createWrapper() });

    result.current.mutate({
      password: 'anything',
      protected: { mode: 'unrestricted' },
      harness: 'claude_code_cli',
    });

    await waitFor(() => expect(result.current.data?.protected.mode).toBe('unrestricted'));
    expect(result.current.data?.harness).toBe('claude_code_cli');
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('applies minutes per run to the stateful mock', async () => {
    const { result } = renderHook(() => useUpdateSettings(), { wrapper: createWrapper() });

    result.current.mutate({ minutes_per_run: 30 as WholeMinutes });

    await waitFor(() => expect(result.current.data?.minutes_per_run).toBe(30));
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('saves 0 minutes per run, the boundary the scope calls out', async () => {
    const { result } = renderHook(() => useUpdateSettings(), { wrapper: createWrapper() });

    result.current.mutate({ minutes_per_run: 0 as WholeMinutes });

    await waitFor(() => expect(result.current.data?.minutes_per_run).toBe(0));
    expect(getMockSettings().minutes_per_run).toBe(0);
  });

  it('refuses minutes per run the server would refuse, keeping the saved value', async () => {
    const before = getMockSettings().minutes_per_run;
    const { result } = renderHook(() => useUpdateSettings(), { wrapper: createWrapper() });

    // only a cast gets past parseMinutes: the mock still refuses as the server does
    result.current.mutate({ minutes_per_run: -1 as WholeMinutes });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error?.message).toBe(UPDATE_FAILED);
    expect(getMockSettings().minutes_per_run).toBe(before);
  });
});
