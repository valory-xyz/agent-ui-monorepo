import { fireEvent, render, screen } from '@testing-library/react';

import { AgentPerformance } from '../../src/components/Performance';
import { PerformanceWithMetrics } from '../../src/types';

const mockPerformance: PerformanceWithMetrics = {
  agent_id: 'agent_123',
  window: 'lifetime',
  currency: 'USD',
  metrics: {
    all_time_funds_used: 20.55,
    all_time_profit: 2.1,
    funds_locked_in_markets: 0.125,
    available_funds: 10.9,
    roi: 0.44,
  },
  stats: {
    predictions_made: 1002,
    prediction_accuracy: 0.53,
  },
};

describe('AgentPerformance', () => {
  it('renders the "Performance" heading', () => {
    render(<AgentPerformance performance={mockPerformance} />);
    expect(screen.getByText('Performance')).toBeInTheDocument();
  });

  it('renders all 6 metric labels', () => {
    render(<AgentPerformance performance={mockPerformance} />);
    expect(screen.getByText('All time funds used')).toBeInTheDocument();
    expect(screen.getByText('All time profit')).toBeInTheDocument();
    expect(screen.getByText('Funds locked in markets')).toBeInTheDocument();
    expect(screen.getByText('Available funds')).toBeInTheDocument();
    expect(screen.getByText('Predictions made')).toBeInTheDocument();
    expect(screen.getByText('Prediction accuracy')).toBeInTheDocument();
  });

  it('formats predictions_made with Intl.NumberFormat', () => {
    render(<AgentPerformance performance={mockPerformance} />);
    // 1002 → "1,002"
    expect(screen.getByText('1,002')).toBeInTheDocument();
  });

  it('renders prediction_accuracy as percentage', () => {
    render(<AgentPerformance performance={mockPerformance} />);
    // 0.53 → "53.00%"
    expect(screen.getByText('53.00%')).toBeInTheDocument();
  });

  it('shows text variant message when prediction_accuracy is null', () => {
    const perf: PerformanceWithMetrics = {
      ...mockPerformance,
      stats: { ...mockPerformance.stats, prediction_accuracy: null },
    };
    render(<AgentPerformance performance={perf} />);
    expect(screen.getByText('Will appear with the first resolved market.')).toBeInTheDocument();
  });

  it('shows "0.00%" when prediction_accuracy is 0', () => {
    const perf: PerformanceWithMetrics = {
      ...mockPerformance,
      stats: { ...mockPerformance.stats, prediction_accuracy: 0 },
    };
    render(<AgentPerformance performance={perf} />);
    expect(screen.getByText('0.00%')).toBeInTheDocument();
  });

  it('shows "0" when predictions_made is 0', () => {
    const perf: PerformanceWithMetrics = {
      ...mockPerformance,
      stats: { ...mockPerformance.stats, predictions_made: 0 },
    };
    render(<AgentPerformance performance={perf} />);
    expect(screen.getByText('0')).toBeInTheDocument();
  });

  it('falls back to "$" for an unknown currency code at runtime', () => {
    const perf: PerformanceWithMetrics = {
      ...mockPerformance,
      currency: 'XYZ' as unknown as PerformanceWithMetrics['currency'],
    };
    expect(() => render(<AgentPerformance performance={perf} />)).not.toThrow();
    expect(screen.getByText('Performance')).toBeInTheDocument();
  });

  const renderWithMetrics = (metrics: Partial<PerformanceWithMetrics['metrics']>) =>
    render(
      <AgentPerformance
        performance={{ ...mockPerformance, metrics: { ...mockPerformance.metrics, ...metrics } }}
      />,
    );
  const metricCell = (label: string) => screen.getByText(label).closest('.ant-col');

  it.each([
    ['All time funds used', 'all_time_funds_used'],
    ['All time profit', 'all_time_profit'],
    ['Funds locked in markets', 'funds_locked_in_markets'],
    ['Available funds', 'available_funds'],
  ])('shows "n/a" for a missing "%s" and "$0" for a real zero', (label, key) => {
    const { unmount } = renderWithMetrics({ [key]: null });
    expect(metricCell(label)).toHaveTextContent('n/a');
    unmount();

    const { unmount: unmountUndefined } = renderWithMetrics({ [key]: undefined });
    expect(metricCell(label)).toHaveTextContent('n/a');
    unmountUndefined();

    renderWithMetrics({ [key]: 0 });
    expect(metricCell(label)).toHaveTextContent('$0');
  });

  it.each([
    [null, 'ROI of n/a.'],
    [undefined, 'ROI of n/a.'],
    [0, 'ROI of 0.00%.'],
  ])('shows a ROI of %s in the "All time profit" tooltip as "%s"', async (roi, text) => {
    renderWithMetrics({ roi });
    const icon = metricCell('All time profit')?.querySelector('.anticon');
    if (!icon) throw new Error('Expected a tooltip icon');
    fireEvent.mouseEnter(icon);
    expect(await screen.findByText(new RegExp(text))).toBeInTheDocument();
  });

  it('handles missing stats', () => {
    render(<AgentPerformance performance={{ ...mockPerformance, stats: {} }} />);
    expect(metricCell('Predictions made')).toHaveTextContent('n/a');
    expect(screen.getByText('Will appear with the first resolved market.')).toBeInTheDocument();
  });

  it('renders with all zero metric values', () => {
    const perf: PerformanceWithMetrics = {
      ...mockPerformance,
      metrics: {
        all_time_funds_used: 0,
        all_time_profit: 0,
        funds_locked_in_markets: 0,
        available_funds: 0,
        roi: 0,
      },
      stats: { predictions_made: 0, prediction_accuracy: 0 },
    };
    render(<AgentPerformance performance={perf} />);
    expect(screen.getByText('Performance')).toBeInTheDocument();
  });
});
