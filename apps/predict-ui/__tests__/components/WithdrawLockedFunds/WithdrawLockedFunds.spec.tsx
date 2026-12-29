import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';

import { WithdrawLockedFunds } from '../../../src/components/WithdrawLockedFunds';
import { useWithdrawLockedFunds } from '../../../src/hooks/useWithdrawLockedFunds';
import { RunningWithdrawalMode, WithdrawalFill, WithdrawalStatus } from '../../../src/types';
import { closeAlert } from '../../mocks/closeAlert';

const fakeFill: WithdrawalFill = {
  token_id: '0xabc',
  shares_sold: 1,
  fill_price: 0.5,
  ts: 1715021978,
};

jest.mock('../../../src/hooks/useWithdrawLockedFunds');

const mockedHook = jest.mocked(useWithdrawLockedFunds);

const buildStatus = (overrides: Partial<WithdrawalStatus> = {}): WithdrawalStatus => ({
  mode: 'idle',
  venue: 'polymarket',
  positions_total: 0,
  positions_sold: 0,
  positions_stuck: 0,
  fills: [],
  errors: [],
  ...overrides,
});

const mockHook = (overrides: Partial<ReturnType<typeof useWithdrawLockedFunds>> = {}) =>
  mockedHook.mockReturnValue({
    isLoading: false,
    isError: false,
    hasStartedDespiteError: false,
    data: buildStatus(),
    initiateWithdraw: jest.fn(),
    clearError: jest.fn(),
    ...overrides,
  });

const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Computed styles depend on whether antd's or styled-components' sheet is
// inserted first, so read the rules styled-components emitted for the element.
// `selectorSuffix` picks a nested rule, e.g. ':not(:disabled):hover'.
const styledRulesFor = (element: HTMLElement, selectorSuffix = '') => {
  const css = Array.from(document.querySelectorAll('style[data-styled]'))
    .map((tag) => tag.textContent ?? '')
    .join('');
  const suffix = escapeRegExp(selectorSuffix);
  return Array.from(element.classList)
    .flatMap((cls) => css.match(new RegExp(`\\.${cls}${suffix}(?:,[^{]*)?\\{[^}]*\\}`, 'g')) ?? [])
    .join('');
};

const renderCard = (props?: Partial<React.ComponentProps<typeof WithdrawLockedFunds>>) =>
  render(<WithdrawLockedFunds lockedAmount={120.32} marketName="Polymarket" {...(props ?? {})} />);

describe('WithdrawLockedFunds', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('header', () => {
    it('renders the title and the market-specific description', () => {
      mockHook();
      renderCard();
      expect(screen.getByText('Withdraw funds locked in markets')).toBeInTheDocument();
      expect(screen.getByText(/Closes all open positions on Polymarket/)).toBeInTheDocument();
    });

    it.each<[string, Partial<WithdrawalStatus>]>([
      ['idle', { mode: 'idle' }],
      ['armed', { mode: 'armed' }],
      ['selling', { mode: 'selling' }],
      ['complete', { mode: 'complete' }],
      ['partial', { mode: 'errored', fills: [fakeFill] }],
      ['errored', { mode: 'errored', fills: [] }],
    ])('shows the Danger zone pill in the %s state', (_, status) => {
      mockHook({ data: buildStatus(status) });
      renderCard();
      expect(screen.getByText('Danger zone')).toBeInTheDocument();
    });

    it('styles the pill and the withdraw button in the agent danger colours', () => {
      mockHook();
      renderCard();
      const pillRules = styledRulesFor(screen.getByText('Danger zone'));
      expect(pillRules).toContain('color:#FF4D91;');
      expect(pillRules).toContain('background:rgba(255,77,145,0.1);');
      const buttonRules = styledRulesFor(
        screen.getByRole('button', { name: /sell positions and withdraw/i }),
      );
      expect(buttonRules).toContain('background:#E50058;');
    });

    it('applies the withdraw button hover and focus styles only while it is enabled', () => {
      mockHook();
      renderCard();
      const button = screen.getByRole('button', { name: /sell positions and withdraw/i });
      const hoverRules = styledRulesFor(button, ':not(:disabled):hover');
      const focusRules = styledRulesFor(button, ':not(:disabled):focus');
      expect(hoverRules).toContain('background:#E50058 !important;');
      expect(hoverRules).toContain('opacity:0.85;');
      expect(focusRules).toContain('background:#E50058 !important;');
      expect(focusRules).toContain('opacity:0.85;');
      expect(styledRulesFor(button, ':hover')).toBe('');
      expect(styledRulesFor(button, ':focus')).toBe('');
    });

    it('uses the custom market name for cross-agent reuse', () => {
      mockHook();
      renderCard({ marketName: 'Omen' });
      expect(screen.getByText(/Closes all open positions on Omen/)).toBeInTheDocument();
    });
  });

  describe('idle / initial state', () => {
    it('shows the locked amount and the initiate button when mode is idle', () => {
      mockHook();
      renderCard();
      expect(screen.getByText('Open positions value')).toBeInTheDocument();
      expect(screen.getByText('~$120.32')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /sell positions and withdraw/i })).toBeEnabled();
    });

    it('disables the initiate button when there are no locked funds', () => {
      mockHook();
      renderCard({ lockedAmount: 0 });
      expect(screen.getByRole('button', { name: /sell positions and withdraw/i })).toBeDisabled();
    });

    it('falls through to the initiate body when no status data has loaded yet', () => {
      mockHook({ data: undefined });
      renderCard();
      expect(
        screen.getByRole('button', { name: /sell positions and withdraw/i }),
      ).toBeInTheDocument();
    });

    it('calls initiateWithdraw when the button is clicked', () => {
      const initiateWithdraw = jest.fn().mockResolvedValue(undefined);
      mockHook({ initiateWithdraw });
      renderCard();
      fireEvent.click(screen.getByRole('button', { name: /sell positions and withdraw/i }));
      expect(initiateWithdraw).toHaveBeenCalledTimes(1);
    });

    it('swallows initiateWithdraw rejections so isError can drive the UI', async () => {
      const initiateWithdraw = jest.fn().mockRejectedValue(new Error('boom'));
      mockHook({ initiateWithdraw });
      renderCard();
      fireEvent.click(screen.getByRole('button', { name: /sell positions and withdraw/i }));
      await waitFor(() => expect(initiateWithdraw).toHaveBeenCalled());
    });
  });

  describe('in-progress state', () => {
    it('shows the armed-state message when the agent has been armed but not started', () => {
      mockHook({ data: buildStatus({ mode: 'armed' }) });
      const { container } = renderCard();
      expect(
        screen.getByText(
          'Withdrawal requested. Waiting for the agent to complete its current actions...',
        ),
      ).toBeInTheDocument();
      expect(screen.getByText('~$120.32')).toBeInTheDocument();
      expect(container.querySelector('.ant-spin')).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /sell positions and withdraw/i })).toBeNull();
    });

    it('shows the selling-state message when the sweep is in progress', () => {
      mockHook({
        data: buildStatus({
          mode: 'selling',
          positions_sold: 4,
          positions_total: 7,
        }),
      });
      renderCard();
      expect(
        screen.getByText('Withdrawal initiated. Selling open positions...'),
      ).toBeInTheDocument();
      expect(screen.getByText('~$120.32')).toBeInTheDocument();
    });

    it.each<[RunningWithdrawalMode, RegExp]>([
      ['armed', /Withdrawal requested/],
      ['selling', /Selling open positions/],
    ])('shows a withdrawal seen as %s before a request error', (mode, text) => {
      mockHook({ isError: true, data: buildStatus({ mode }) });
      renderCard();
      expect(screen.getByText(text)).toBeInTheDocument();
      expect(screen.queryByText('Withdrawal failed')).toBeNull();
    });
  });

  describe('complete state', () => {
    it('shows the success alert with the marketName-specific copy', () => {
      mockHook({ data: buildStatus({ mode: 'complete', fills: [fakeFill] }) });
      renderCard();
      expect(screen.getByText('Withdrawal complete!')).toBeInTheDocument();
      expect(screen.getByText(/Polymarket positions have been sold/)).toBeInTheDocument();
      expect(screen.queryByText('Open positions value')).toBeNull();
    });

    it('returns to the initiate body when the success alert is dismissed', () => {
      mockHook({ data: buildStatus({ mode: 'complete', fills: [fakeFill] }) });
      renderCard();
      closeAlert();
      expect(screen.queryByText('Withdrawal complete!')).toBeNull();
      expect(
        screen.getByRole('button', { name: /sell positions and withdraw/i }),
      ).toBeInTheDocument();
    });
  });

  describe('result changes', () => {
    const showResult = (status: Partial<WithdrawalStatus>) =>
      mockHook({ data: buildStatus(status) });
    // A new element each time: React skips a re-render with the same one.
    const card = () => <WithdrawLockedFunds lockedAmount={120.32} marketName="Polymarket" />;
    const stuck = (ts: number) => ({ token_id: '0xdef', shares_remaining: 1, reason: 'x', ts });

    it('says nothing was sold, then shows a later sale', () => {
      showResult({ mode: 'complete' });
      const { rerender } = render(card());
      expect(screen.getByText('No open positions found')).toBeInTheDocument();
      expect(
        screen.getByText(
          'Nothing was sold. If your agent traded recently, restart it and try again later. The agent has stopped trading and will continue when restarted.',
        ),
      ).toBeInTheDocument();
      expect(screen.queryByText('Withdrawal complete!')).toBeNull();

      showResult({ mode: 'complete', fills: [fakeFill] });
      rerender(card());
      expect(screen.getByText('Withdrawal complete!')).toBeInTheDocument();
      expect(screen.queryByText('No open positions found')).toBeNull();
    });

    it('keeps a closed result closed when a retry ends the same way', () => {
      showResult({ mode: 'errored', errors: [stuck(1)] });
      const { rerender } = render(card());
      closeAlert();
      showResult({ mode: 'selling' });
      rerender(card());
      showResult({ mode: 'errored', errors: [stuck(2)] });
      rerender(card());
      expect(screen.queryByText('Withdrawal failed')).toBeNull();
    });

    it.each<[string, Partial<WithdrawalStatus>, string]>([
      ['mode', { mode: 'complete', fills: [fakeFill] }, 'Withdrawal complete!'],
      ['fills', { mode: 'errored', fills: [fakeFill, fakeFill] }, 'Partial withdrawal completed'],
    ])('shows a new result after a closed one when the %s changes', (_, status, title) => {
      showResult({ mode: 'errored', fills: [fakeFill] });
      const { rerender } = render(card());
      closeAlert();
      expect(screen.queryByText('Partial withdrawal completed')).toBeNull();
      showResult(status);
      rerender(card());
      expect(screen.getByText(title)).toBeInTheDocument();
    });

    it.each(['resolve', 'reject'] as const)(
      'shows a result equal to the closed one only once the new request %ss',
      async (outcome) => {
        let settle: () => void = jest.fn();
        const request = new Promise<void>((resolve, reject) => {
          settle = () => (outcome === 'resolve' ? resolve() : reject(new Error('boom')));
        });
        mockHook({
          data: buildStatus({ mode: 'complete' }),
          initiateWithdraw: () => request,
        });
        render(card());
        closeAlert();
        fireEvent.click(screen.getByRole('button', { name: /sell positions and withdraw/i }));
        await act(async () => undefined);
        expect(screen.queryByText('No open positions found')).toBeNull();

        await act(async () => settle());
        expect(screen.getByText('No open positions found')).toBeInTheDocument();
      },
    );
  });

  describe('errored state', () => {
    it('shows the failure alert above the initiate body when mode is errored with no fills', () => {
      mockHook({ data: buildStatus({ mode: 'errored', positions_stuck: 2, fills: [] }) });
      renderCard();
      expect(screen.getByText('Withdrawal failed')).toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: /sell positions and withdraw/i }),
      ).toBeInTheDocument();
    });

    it('shows the failure alert when isError is true even without status data', () => {
      mockHook({
        isError: true,
        data: undefined,
      });
      renderCard();
      expect(screen.getByText('Withdrawal failed')).toBeInTheDocument();
    });

    it('retries via the initiate button after a failure', () => {
      const initiateWithdraw = jest.fn().mockResolvedValue(undefined);
      mockHook({
        isError: true,
        data: undefined,
        initiateWithdraw,
      });
      renderCard();
      fireEvent.click(screen.getByRole('button', { name: /sell positions and withdraw/i }));
      expect(initiateWithdraw).toHaveBeenCalledTimes(1);
    });

    it('falls back to the initiate body (not the spinner) after dismissing a failure', () => {
      mockHook({ data: buildStatus({ mode: 'errored' }) });
      const { container } = renderCard();
      closeAlert();

      expect(screen.queryByText('Withdrawal failed')).toBeNull();
      expect(
        screen.getByRole('button', { name: /sell positions and withdraw/i }),
      ).toBeInTheDocument();
      expect(container.querySelector('.ant-spin')).toBeNull();
    });

    it('disables the retry button when there are no locked funds', () => {
      mockHook({ data: buildStatus({ mode: 'errored' }) });
      renderCard({ lockedAmount: 0 });
      expect(screen.getByRole('button', { name: /sell positions and withdraw/i })).toBeDisabled();
    });
  });

  describe('partial withdrawal state', () => {
    it('shows the partial-withdrawal alert when mode=errored and at least one fill landed', () => {
      mockHook({
        data: buildStatus({
          mode: 'errored',
          positions_total: 3,
          positions_sold: 2,
          positions_stuck: 1,
          fills: [fakeFill, fakeFill],
        }),
      });
      renderCard();
      expect(screen.getByText('Partial withdrawal completed')).toBeInTheDocument();
      expect(
        screen.getByText(
          /Some positions couldn't be sold\. Please try again to withdraw the remaining funds\./,
        ),
      ).toBeInTheDocument();
      expect(screen.queryByText('Withdrawal failed')).toBeNull();
      expect(
        screen.getByRole('button', { name: /sell positions and withdraw/i }),
      ).toBeInTheDocument();
    });

    it('keeps showing the full-failure alert when mode=errored has no fills', () => {
      mockHook({ data: buildStatus({ mode: 'errored', positions_stuck: 3, fills: [] }) });
      renderCard();
      expect(screen.getByText('Withdrawal failed')).toBeInTheDocument();
      expect(screen.queryByText('Partial withdrawal completed')).toBeNull();
    });

    it('falls back to the initiate body after dismissing the partial alert', () => {
      mockHook({ data: buildStatus({ mode: 'errored', fills: [fakeFill] }) });
      renderCard();
      closeAlert();
      expect(screen.queryByText('Partial withdrawal completed')).toBeNull();
      expect(screen.getByText('Open positions value')).toBeInTheDocument();
    });

    it('retries via the initiate button from the partial state', () => {
      const initiateWithdraw = jest.fn().mockResolvedValue(undefined);
      mockHook({
        data: buildStatus({ mode: 'errored', fills: [fakeFill] }),
        initiateWithdraw,
      });
      renderCard();
      fireEvent.click(screen.getByRole('button', { name: /sell positions and withdraw/i }));
      expect(initiateWithdraw).toHaveBeenCalledTimes(1);
    });

    it('disables the retry button on the partial state when there are no locked funds', () => {
      mockHook({ data: buildStatus({ mode: 'errored', fills: [fakeFill] }) });
      renderCard({ lockedAmount: 0 });
      expect(screen.getByRole('button', { name: /sell positions and withdraw/i })).toBeDisabled();
    });
  });

  describe('unknown locked amount', () => {
    it('uses the alternate description and hides the open-positions value', () => {
      mockHook();
      renderCard({ lockedAmount: undefined });
      expect(screen.getByText(/Sell all existing positions on Polymarket/)).toBeInTheDocument();
      expect(screen.queryByText(/Closes all open positions/)).toBeNull();
      expect(screen.queryByText('Open positions value')).toBeNull();
    });

    it.each([null, undefined])('keeps the initiate button enabled for %s', (lockedAmount) => {
      mockHook();
      renderCard({ lockedAmount });
      expect(screen.getByRole('button', { name: /sell positions and withdraw/i })).toBeEnabled();
    });

    it('hides the open-positions value while selling', () => {
      mockHook({ data: buildStatus({ mode: 'selling' }) });
      renderCard({ lockedAmount: undefined });
      expect(
        screen.getByText('Withdrawal initiated. Selling open positions...'),
      ).toBeInTheDocument();
      expect(screen.queryByText('Open positions value')).toBeNull();
    });

    it('hides the open-positions value in the partial-withdrawal state', () => {
      mockHook({ data: buildStatus({ mode: 'errored', fills: [fakeFill] }) });
      renderCard({ lockedAmount: undefined });
      expect(screen.getByText('Partial withdrawal completed')).toBeInTheDocument();
      expect(screen.queryByText('Open positions value')).toBeNull();
    });

    it('hides the open-positions value in the errored state', () => {
      mockHook({ data: buildStatus({ mode: 'errored', fills: [] }) });
      renderCard({ lockedAmount: undefined });
      expect(screen.getByText('Withdrawal failed')).toBeInTheDocument();
      expect(screen.queryByText('Open positions value')).toBeNull();
    });
  });

  describe('loading state propagation', () => {
    it.each<[string, Partial<WithdrawalStatus>]>([
      ['idle', { mode: 'idle' }],
      ['partial', { mode: 'errored', fills: [fakeFill] }],
      ['errored', { mode: 'errored' }],
    ])('shows the button loading in the %s state while a request is pending', (_, status) => {
      mockHook({
        isLoading: true,
        data: buildStatus(status),
      });
      renderCard();
      const button = screen.getByRole('button', {
        name: /sell positions and withdraw/i,
      });
      expect(button).toHaveClass('ant-btn-loading');
    });
  });
});
