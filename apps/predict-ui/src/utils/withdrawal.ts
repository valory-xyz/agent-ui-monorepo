import { RunningWithdrawalMode, WithdrawalMode, WithdrawalStatus } from '../types';

export const isRunningMode = (mode: WithdrawalMode | undefined): mode is RunningWithdrawalMode =>
  mode === 'armed' || mode === 'selling';

// Errors are left out: the agent's own re-check only renews their timestamps.
export const getResultKey = (status: WithdrawalStatus | undefined) =>
  `${status?.mode}:${status?.fills.length}`;
