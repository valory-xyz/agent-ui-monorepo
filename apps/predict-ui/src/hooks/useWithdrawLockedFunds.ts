import { API_V1, THIRTY_SECONDS } from '@agent-ui-monorepo/util-constants-and-types';
import { delay, devMock, exponentialBackoffDelay } from '@agent-ui-monorepo/util-functions';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';

import { REACT_QUERY_KEYS } from '../constants/reactQueryKeys';
import { mockWithdrawalStatus } from '../mocks/mockWithdrawal';
import { WithdrawalMode, WithdrawalStatus } from '../types';

const POLL_INTERVAL_MS = 2000;

const isFinishedMode = (mode: WithdrawalMode | undefined) =>
  mode === 'complete' || mode === 'errored';

const getPollInterval = (mode: WithdrawalMode | undefined) => {
  if (mode === 'armed' || mode === 'selling') return POLL_INTERVAL_MS;
  // The agent keeps checking after a withdrawal, and a later check can change its result.
  return isFinishedMode(mode) ? THIRTY_SECONDS : false;
};

const fetchWithdrawalStatus = async (): Promise<WithdrawalStatus> => {
  const mock = devMock(() => delay(mockWithdrawalStatus));
  if (mock !== null) return mock;

  const response = await fetch(`${API_V1}/withdrawal`);
  if (!response.ok) throw new Error(`Failed to fetch withdrawal status: ${response.status}`);
  return response.json();
};

const armWithdrawal = async (): Promise<WithdrawalStatus> => {
  const mock = devMock(() => delay(mockWithdrawalStatus));
  if (mock !== null) return mock;

  const response = await fetch(`${API_V1}/withdrawal`, { method: 'POST' });
  if (!response.ok) throw new Error(`Failed to arm withdrawal: ${response.status}`);
  return response.json();
};

export const useWithdrawLockedFunds = () => {
  const queryClient = useQueryClient();
  // The status is only needed after a withdrawal request, so opening the page does not fetch it.
  const [isStatusEnabled, setIsStatusEnabled] = useState(false);

  const { data, failureCount, failureReason } = useQuery<WithdrawalStatus>({
    queryKey: [REACT_QUERY_KEYS.WITHDRAW_STATUS],
    queryFn: fetchWithdrawalStatus,
    enabled: isStatusEnabled,
    refetchInterval: ({ state }) => getPollInterval(state.data?.mode),
    // Infinite retries keep transient network failures from surfacing as a hard error
    // — the status query has no terminal "errored" state from the UI's perspective.
    retry: Infinity,
    retryDelay: exponentialBackoffDelay,
  });

  // Endless retries never reach the query cache's onError, so log the first failure here.
  useEffect(() => {
    if (failureCount === 1) console.error('Error fetching withdrawal status:', failureReason);
  }, [failureCount, failureReason]);

  const {
    isPending: isArming,
    isError: isArmError,
    mutateAsync,
    reset: resetMutation,
  } = useMutation<WithdrawalStatus>({
    mutationKey: [REACT_QUERY_KEYS.WITHDRAW_INITIATE],
    mutationFn: armWithdrawal,
    onSuccess: async (response) => {
      // A status reply still on its way is older than this answer.
      await queryClient.cancelQueries({ queryKey: [REACT_QUERY_KEYS.WITHDRAW_STATUS] });
      // POST returns the full status — push it into the query cache so the UI
      // reflects the new mode immediately without waiting for the next poll tick.
      queryClient.setQueryData<WithdrawalStatus>([REACT_QUERY_KEYS.WITHDRAW_STATUS], response);
    },
    onError: async (error) => {
      console.error('Error arming withdrawal:', error);
      // The agent may have started the withdrawal even if its reply was lost, which a
      // status request already on its way may not show.
      await queryClient.cancelQueries({ queryKey: [REACT_QUERY_KEYS.WITHDRAW_STATUS] });
      queryClient.invalidateQueries({ queryKey: [REACT_QUERY_KEYS.WITHDRAW_STATUS] });
    },
    onSettled: () => setIsStatusEnabled(true),
  });

  const initiateWithdraw = useCallback(async () => {
    resetMutation();
    await mutateAsync();
  }, [mutateAsync, resetMutation]);

  // Resetting a pending request would drop its answer.
  const clearError = useCallback(() => {
    const isRequestPending = queryClient.isMutating({
      mutationKey: [REACT_QUERY_KEYS.WITHDRAW_INITIATE],
    });
    if (!isRequestPending) resetMutation();
  }, [queryClient, resetMutation]);

  // A finished sweep, or a later sale, changes funds_locked_in_markets.
  const mode = data?.mode;
  const fillsCount = data?.fills.length;
  const previousMode = useRef(mode);
  useEffect(() => {
    const isFirstStatus = previousMode.current === undefined;
    previousMode.current = mode;
    // A change of status outdates a request's error, unless the agent is not withdrawing at all.
    if (!isFirstStatus && mode !== 'idle') clearError();
    if (isFinishedMode(mode)) {
      queryClient.refetchQueries({ queryKey: [REACT_QUERY_KEYS.PERFORMANCE] });
    }
  }, [mode, fillsCount, queryClient, clearError]);

  return {
    isLoading: isArming,
    isError: isArmError,
    data,
    initiateWithdraw,
    clearError,
  };
};
