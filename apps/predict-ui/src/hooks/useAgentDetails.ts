import { API_V1, FIVE_MINUTES, THIRTY_SECONDS } from '@agent-ui-monorepo/util-constants-and-types';
import { delay, devMock, exponentialBackoffDelay } from '@agent-ui-monorepo/util-functions';
import { QueryClient, useQuery, useQueryClient } from '@tanstack/react-query';

import { REACT_QUERY_KEYS } from '../constants/reactQueryKeys';
import { mockAgentDetails } from '../mocks/mockAgentDetails';
import { mockPerformance } from '../mocks/mockPerformance';
import { AgentDetailsResponse, AgentMetricsResponse, ProfileState } from '../types';

const AGENT_DETAILS_KEY = [REACT_QUERY_KEYS.AGENT_DETAILS];
const PERFORMANCE_KEY = [REACT_QUERY_KEYS.PERFORMANCE];

const getRequest = <T>(queryClient: QueryClient, queryKey: string[]) => {
  const query = queryClient.getQueryState<T>(queryKey);
  const isLoaded = query?.data !== undefined;
  return {
    data: query?.data,
    isLoaded,
    // Without data, a refetch resets `status` to pending, so a past failure
    // shows only in the update count.
    isFailed: query?.status === 'error' || (!isLoaded && !!query?.errorUpdateCount),
  };
};

const getProfileState = (queryClient: QueryClient): ProfileState => {
  const details = getRequest<AgentDetailsResponse>(queryClient, AGENT_DETAILS_KEY);
  const performance = getRequest<AgentMetricsResponse>(queryClient, PERFORMANCE_KEY);
  const requests = [details, performance];

  if (requests.some(({ isLoaded, isFailed }) => !isLoaded && isFailed)) return 'error';
  if (requests.some(({ isLoaded }) => !isLoaded)) return 'loading';

  // Funds locked in markets is left out: after a withdrawal it can be the only
  // number an unindexed agent has.
  const metrics = performance.data?.metrics;
  const hasNumbers = [metrics?.all_time_funds_used, metrics?.all_time_profit, metrics?.roi].some(
    (value) => typeof value === 'number',
  );
  if (hasNumbers) return 'full';

  return requests.some(({ isFailed }) => isFailed) ? 'error' : 'waiting';
};

export const useAgentDetails = () => {
  const queryClient = useQueryClient();
  const refetchInterval = () =>
    getProfileState(queryClient) === 'error' ? THIRTY_SECONDS : FIVE_MINUTES;

  const {
    data: agentDetails,
    isLoading: isAgentDetailsLoading,
    isError: isAgentDetailsError,
  } = useQuery<AgentDetailsResponse>({
    queryKey: AGENT_DETAILS_KEY,
    queryFn: async () => {
      const mock = devMock(() => delay(mockAgentDetails));
      if (mock !== null) return mock;

      const response = await fetch(`${API_V1}/agent/details`);
      if (!response.ok) throw new Error('Failed to fetch agent details');

      return response.json();
    },
    refetchInterval,
    retry: 5,
    retryDelay: exponentialBackoffDelay,
    // The profile state is read from the cache, so every change must re-render.
    notifyOnChangeProps: 'all',
  });

  const { data: performance } = useQuery<AgentMetricsResponse>({
    queryKey: PERFORMANCE_KEY,
    queryFn: async () => {
      const mock = devMock(() => delay(mockPerformance));
      if (mock !== null) return mock;

      const response = await fetch(`${API_V1}/agent/performance`);
      if (!response.ok) throw new Error('Failed to fetch agent performance');

      return response.json();
    },
    refetchInterval,
    retry: 5,
    retryDelay: exponentialBackoffDelay,
    notifyOnChangeProps: 'all',
  });

  return {
    data: { agentDetails, performance },
    state: getProfileState(queryClient),
    // Details-only state, so the Polystrat metrics-unavailable page can render
    // without waiting on (or failing with) the performance query.
    isAgentDetailsLoading,
    isAgentDetailsError,
  };
};
