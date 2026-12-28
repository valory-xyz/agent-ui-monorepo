import { API_V1, THIRTY_SECONDS } from '@agent-ui-monorepo/util-constants-and-types';
import { delay, devMock, exponentialBackoffDelay } from '@agent-ui-monorepo/util-functions';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';

import { REACT_QUERY_KEYS } from '../constants/reactQueryKeys';
import { mockWithdrawalStatus } from '../mocks/mockWithdrawal';
import { WithdrawalMode, WithdrawalStatus } from '../types';
import { getResultKey, isRunningMode } from '../utils/withdrawal';

const POLL_INTERVAL_MS = 2000;
const WITHDRAW_STATUS_KEY = [REACT_QUERY_KEYS.WITHDRAW_STATUS];

const isFinishedMode = (mode: WithdrawalMode | undefined) =>
  mode === 'complete' || mode === 'errored';

const getPollInterval = (mode: WithdrawalMode | undefined) => {
  if (isRunningMode(mode)) return POLL_INTERVAL_MS;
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
  const isAwaitingStatusAfterFailure = useRef(false);
  const hasRunSinceRequest = useRef(false);
  const [hasStartedDespiteError, setHasStartedDespiteError] = useState(false);

  const { data, dataUpdatedAt, failureCount, failureReason } = useQuery<WithdrawalStatus>({
    queryKey: WITHDRAW_STATUS_KEY,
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
      await queryClient.cancelQueries({ queryKey: WITHDRAW_STATUS_KEY });
      // POST returns the full status — push it into the query cache so the UI
      // reflects the new mode immediately without waiting for the next poll tick.
      queryClient.setQueryData<WithdrawalStatus>(WITHDRAW_STATUS_KEY, response);
    },
    onError: async (error) => {
      console.error('Error arming withdrawal:', error);
      // The agent may have started despite a lost reply, which an earlier status request may miss.
      await queryClient.cancelQueries({ queryKey: WITHDRAW_STATUS_KEY });
      isAwaitingStatusAfterFailure.current = true;
      queryClient.invalidateQueries({ queryKey: WITHDRAW_STATUS_KEY });
    },
    onSettled: () => setIsStatusEnabled(true),
  });

  const initiateWithdraw = useCallback(async () => {
    resetMutation();
    hasRunSinceRequest.current = false;
    setHasStartedDespiteError(false);
    await mutateAsync();
  }, [mutateAsync, resetMutation]);

  // Resetting a pending request would drop its answer.
  const clearError = useCallback(() => {
    const isRequestPending = queryClient.isMutating({
      mutationKey: [REACT_QUERY_KEYS.WITHDRAW_INITIATE],
    });
    if (!isRequestPending) resetMutation();
  }, [queryClient, resetMutation]);

  const mode = data?.mode;
  const resultKey = getResultKey(data);

  // The first status after a failure may show an older change, so only a run disproves the error.
  const previousResultKey = useRef('');
  useEffect(() => {
    if (!mode) return;
    if (isRunningMode(mode)) hasRunSinceRequest.current = true;
    // A run seen only later is the agent's own re-check, not this request's.
    if (isAwaitingStatusAfterFailure.current && isRunningMode(mode))
      setHasStartedDespiteError(true);
    const isOutdated = isAwaitingStatusAfterFailure.current
      ? hasRunSinceRequest.current
      : resultKey !== previousResultKey.current;
    isAwaitingStatusAfterFailure.current = false;
    previousResultKey.current = resultKey;
    if (isOutdated) clearError();
  }, [mode, resultKey, dataUpdatedAt, clearError]);

  // A finished sweep, or a later sale, changes funds_locked_in_markets.
  useEffect(() => {
    if (isFinishedMode(mode)) {
      queryClient.refetchQueries({ queryKey: [REACT_QUERY_KEYS.PERFORMANCE] });
    }
  }, [mode, resultKey, queryClient]);

  return {
    isLoading: isArming,
    isError: isArmError,
    hasStartedDespiteError,
    data,
    initiateWithdraw,
    clearError,
  };
};
