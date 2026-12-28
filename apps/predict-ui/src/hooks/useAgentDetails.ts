import { API_V1, FIVE_MINUTES, THIRTY_SECONDS } from '@agent-ui-monorepo/util-constants-and-types';
import { delay, devMock, exponentialBackoffDelay } from '@agent-ui-monorepo/util-functions';
import {
  QueryClient,
  queryOptions,
  QueryState,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';

import { REACT_QUERY_KEYS } from '../constants/reactQueryKeys';
import { mockAgentDetails } from '../mocks/mockAgentDetails';
import { mockPerformance } from '../mocks/mockPerformance';
import { AgentDetailsResponse, AgentMetricsResponse, Profile, RequestState } from '../types';
import { isKnown, isPolystratMetricsUnavailable } from '../utils/metrics';

const detailsQuery = queryOptions({
  queryKey: [REACT_QUERY_KEYS.AGENT_DETAILS],
  queryFn: async (): Promise<AgentDetailsResponse | null> => {
    const mock = devMock(() => delay(mockAgentDetails));
    if (mock !== null) return mock;

    const response = await fetch(`${API_V1}/agent/details`);
    if (!response.ok) throw new Error(`Failed to fetch agent details: ${response.status}`);

    return response.json();
  },
});

const performanceQuery = queryOptions({
  queryKey: [REACT_QUERY_KEYS.PERFORMANCE],
  queryFn: async (): Promise<AgentMetricsResponse | null> => {
    const mock = devMock(() => delay(mockPerformance));
    if (mock !== null) return mock;

    const response = await fetch(`${API_V1}/agent/performance`);
    if (!response.ok) throw new Error(`Failed to fetch agent performance: ${response.status}`);

    return response.json();
  },
});

const getRequestState = (query: QueryState<unknown> | undefined): RequestState => {
  if (query?.data !== undefined) return 'loaded';
  // Without data, a refetch resets status to pending; only errorUpdateCount keeps the failure.
  return query?.errorUpdateCount ? 'error' : 'loading';
};

const getProfile = (queryClient: QueryClient): Profile => {
  const details = queryClient.getQueryState(detailsQuery.queryKey);
  const performance = queryClient.getQueryState(performanceQuery.queryKey);

  if (details?.data === undefined || performance?.data === undefined) {
    const hasFailed = [details, performance].some((query) => getRequestState(query) === 'error');
    return {
      state: hasFailed ? 'error' : 'loading',
      data: { agentDetails: details?.data, performance: performance?.data },
    };
  }

  const data = { agentDetails: details.data, performance: performance.data };
  // Not funds_locked_in_markets: after a withdrawal an unindexed agent can have only that.
  const metrics = data.performance?.metrics;
  const hasNumbers = [metrics?.all_time_funds_used, metrics?.all_time_profit, metrics?.roi].some(
    isKnown,
  );
  if (data.performance && metrics && hasNumbers) {
    return { state: 'full', data: { ...data, performance: { ...data.performance, metrics } } };
  }

  const hasFailedRefresh = details.status === 'error' || performance.status === 'error';
  return { state: hasFailedRefresh ? 'error' : 'waiting', data };
};

export const useAgentDetails = () => {
  const queryClient = useQueryClient();
  const getAgentDetailsState = () =>
    getRequestState(queryClient.getQueryState(detailsQuery.queryKey));
  const getPageState = () =>
    isPolystratMetricsUnavailable ? getAgentDetailsState() : getProfile(queryClient).state;
  const sharedOptions = {
    refetchInterval: () => (getPageState() === 'error' ? THIRTY_SECONDS : FIVE_MINUTES),
    retry: 5,
    retryDelay: exponentialBackoffDelay,
    // The profile is read from the cache, so every change must re-render.
    notifyOnChangeProps: 'all' as const,
  };

  useQuery({ ...detailsQuery, ...sharedOptions });
  useQuery({ ...performanceQuery, ...sharedOptions });

  return {
    ...getProfile(queryClient),
    agentDetailsState: getAgentDetailsState(),
  };
};
