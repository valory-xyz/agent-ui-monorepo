// Mock agentMap to simulate polystrat environment (isPolystratAgent=true)
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { createElement } from 'react';

import { Agent } from '../../src/app/agent';
import { useAgentDetails } from '../../src/hooks/useAgentDetails';

jest.mock('../../src/utils/agentMap', () => ({
  agentType: 'polystrat_trader',
  isOmenstratAgent: false,
  isPolystratAgent: true,
}));

jest.mock('../../src/constants/featureFlags', () => ({
  ARE_POLYSTRAT_METRICS_AVAILABLE: false,
}));

jest.mock('../../src/hooks/useAgentDetails');

const createWrapper = () => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return ({ children }: { children: React.ReactNode }) =>
    createElement(QueryClientProvider, { client: queryClient }, children);
};

const mockAgentDetails = {
  id: '0xabc',
  created_at: '2024-01-01T00:00:00Z',
  last_active_at: '2024-06-01T00:00:00Z',
};

const mockUseAgentDetails = (
  details: ReturnType<typeof useAgentDetails> = {
    state: 'full',
    agentDetailsState: 'loaded',
    data: {
      agentDetails: mockAgentDetails,
      performance: {
        agent_id: '0xabc',
        window: 'lifetime',
        currency: 'USD',
        metrics: {
          all_time_funds_used: 20,
          all_time_profit: 2,
          funds_locked_in_markets: 0.1,
          available_funds: 10,
          roi: 0.1,
        },
        stats: { predictions_made: 100, prediction_accuracy: 0.5 },
      },
    },
  },
) => jest.mocked(useAgentDetails).mockReturnValue(details);

// Metrics-unavailable state (ARE_POLYSTRAT_METRICS_AVAILABLE mocked to false).
describe('Agent – polystrat agent, metrics unavailable', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUseAgentDetails();
  });

  it('renders the metrics-unavailable card instead of the metric sections', () => {
    render(<Agent />, { wrapper: createWrapper() });
    expect(screen.getByText('Activity data unavailable in this app version')).toBeInTheDocument();
    expect(screen.getByText('View agent activity')).toBeInTheDocument();
  });

  it('does not render the metric sections', () => {
    render(<Agent />, { wrapper: createWrapper() });
    expect(screen.queryByText('Performance')).toBeNull();
    expect(screen.queryByText('Profit Over Time')).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Leaderboard' })).toBeNull();
    expect(screen.queryByText('Trade History')).toBeNull();
  });

  it('still renders the non-metric sections (strategy, withdraw)', () => {
    render(<Agent />, { wrapper: createWrapper() });
    expect(screen.getByText('Withdraw funds locked in markets')).toBeInTheDocument();
  });

  it('treats the open positions value as unknown', () => {
    render(<Agent />, { wrapper: createWrapper() });
    expect(screen.queryByText('Open positions value')).toBeNull();
    expect(screen.getByText(/Sell all existing positions on Polymarket/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /sell positions and withdraw/i })).toBeEnabled();
  });

  // The card is gated on the agent-details query alone, so it must render even
  // when /agent/performance errors or is missing (subgraph not yet indexed).
  it('renders the card when performance is missing (performance query failed)', () => {
    mockUseAgentDetails({
      state: 'error',
      agentDetailsState: 'loaded',
      data: { agentDetails: mockAgentDetails },
    });
    render(<Agent />, { wrapper: createWrapper() });
    expect(screen.getByText('Activity data unavailable in this app version')).toBeInTheDocument();
    expect(screen.getByText('Withdraw funds locked in markets')).toBeInTheDocument();
    expect(screen.queryByText('Error loading data')).toBeNull();
  });

  it('shows the loader while only the agent-details query is loading', () => {
    mockUseAgentDetails({ state: 'loading', agentDetailsState: 'loading', data: {} });
    const { container } = render(<Agent />, { wrapper: createWrapper() });
    expect(container.querySelector('.ant-skeleton')).toBeInTheDocument();
  });

  it('shows the error state when the agent-details query errors', () => {
    mockUseAgentDetails({ state: 'error', agentDetailsState: 'error', data: {} });
    render(<Agent />, { wrapper: createWrapper() });
    expect(screen.getByText('Error loading data')).toBeInTheDocument();
  });

  it('shows not-found when agent details are missing', () => {
    mockUseAgentDetails({
      state: 'waiting',
      agentDetailsState: 'loaded',
      data: { agentDetails: null, performance: null },
    });
    render(<Agent />, { wrapper: createWrapper() });
    expect(screen.getByText('404 | Agent not found')).toBeInTheDocument();
  });
});
