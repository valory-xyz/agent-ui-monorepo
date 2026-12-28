import {
  FIVE_MINUTES,
  FIVE_SECONDS,
  THIRTY_SECONDS,
} from '@agent-ui-monorepo/util-constants-and-types';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen } from '@testing-library/react';

import { Agent } from '../../src/app/agent';
import { mockAgentDetails } from '../../src/mocks/mockAgentDetails';
import { getMockLeaderboard } from '../../src/mocks/mockLeaderboard';
import { mockPerformance } from '../../src/mocks/mockPerformance';
import { getMockProfitOverTime } from '../../src/mocks/mockProfitOverTime';
import { mockTradeHistory } from '../../src/mocks/mockTradeHistory';
import { mockTradingDetails } from '../../src/mocks/mockTradingDetails';
import { mockWithdrawalStatus } from '../../src/mocks/mockWithdrawal';
import { WithdrawalFill, WithdrawalMode, WithdrawalStatus } from '../../src/types';
import { closeAlert } from '../mocks/closeAlert';
import { ALL_RETRIES } from '../mocks/retries';

jest.mock('../../src/utils/agentMap', () => ({}));

const setAgent = (isPolystratAgent: boolean) =>
  Object.assign(jest.requireMock('../../src/utils/agentMap'), {
    agentType: isPolystratAgent ? 'polystrat_trader' : 'omenstrat_trader',
    isOmenstratAgent: !isPolystratAgent,
    isPolystratAgent,
  });

const FAILS = Symbol('fails');

const withoutValues = (data: object) =>
  Object.fromEntries(Object.keys(data).map((key) => [key, null]));
const noDetails = withoutValues(mockAgentDetails);
const noMetrics = withoutValues(mockPerformance.metrics);
const noPerformance = {
  ...mockPerformance,
  metrics: noMetrics,
  stats: withoutValues(mockPerformance.stats ?? {}),
};

const WAITING = "Your agent's data is on its way";
const ERROR = 'Error loading data';
const FULL = 'Performance';

let responses: Record<string, unknown>;

const advance = (ms: number) => act(() => jest.advanceTimersByTimeAsync(ms));

const renderPage = async () => {
  const queryClient = new QueryClient();
  const view = render(
    <QueryClientProvider client={queryClient}>
      <Agent />
    </QueryClientProvider>,
  );
  await advance(100);
  return view;
};

const expectState = (title: string) => {
  [WAITING, ERROR, FULL].forEach((other) => {
    const card = screen.queryByText(other);
    if (other === title) expect(card).toBeInTheDocument();
    else expect(card).toBeNull();
  });
  const isFull = title === FULL;
  ['Profit Over Time', 'Trade History'].forEach((section) =>
    expect(screen.queryAllByText(section).length > 0).toBe(isFull),
  );
  expect(screen.queryAllByRole('heading', { name: 'Leaderboard' }).length > 0).toBe(isFull);
};

const countRequests = (path: string) =>
  (global.fetch as jest.Mock).mock.calls.filter(([url]) => url.includes(path)).length;

const withdrawButton = () => screen.getByRole('button', { name: /sell positions and withdraw/i });

const expectUsableWithdrawCard = (marketName = 'Polymarket') => {
  expect(withdrawButton()).toBeEnabled();
  expect(screen.queryByText('Open positions value')).toBeNull();
  expect(
    screen.getByText(new RegExp(`Sell all existing positions on ${marketName}`)),
  ).toBeInTheDocument();
};

// Whole-page renders over minutes of fake time can outlast the default on a busy machine.
jest.setTimeout(30_000);

describe('Agent profile state', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    jest.useFakeTimers();
    setAgent(true);
    responses = {
      '/agent/details': mockAgentDetails,
      '/agent/performance': mockPerformance,
      '/agent/leaderboard': getMockLeaderboard('30d'),
      '/agent/profit-over-time': getMockProfitOverTime('lifetime'),
      '/agent/prediction-history': mockTradeHistory,
      '/agent/trading-details': mockTradingDetails,
      '/withdrawal': mockWithdrawalStatus,
    };
    global.fetch = jest.fn((url: string, init?: RequestInit) => {
      const path = Object.keys(responses).find((key) => url.includes(key));
      const isOwnPost = init?.method === 'POST' && 'POST' in responses;
      const body = isOwnPost ? responses['POST'] : path && responses[path];
      return Promise.resolve({
        ok: body !== FAILS,
        status: body === FAILS ? 503 : 200,
        json: () => Promise.resolve(body),
      });
    }) as jest.Mock;
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
    global.fetch = originalFetch;
  });

  describe('waiting', () => {
    it.each([
      ['Polystrat', true, 'Polymarket'],
      ['Omenstrat', false, 'Omen'],
    ])('shows the waiting card for a %s agent without data', async (_, isPolystrat, market) => {
      setAgent(isPolystrat);
      responses['/agent/details'] = noDetails;
      responses['/agent/performance'] = noPerformance;
      await renderPage();

      expectState(WAITING);
      expect(
        screen.getByText(
          'Performance and trade history will appear here automatically. Your agent can keep trading in the meantime.',
        ),
      ).toBeInTheDocument();
      expect(screen.queryByText('Created:')).toBeNull();
      expect(screen.getByText(/strategy/i)).toBeInTheDocument();
      expectUsableWithdrawCard(market);
    });

    it.each([
      ['empty objects', {}],
      ['only zero funds locked in markets', { ...noMetrics, funds_locked_in_markets: 0 }],
      ['only some funds locked in markets', { ...noMetrics, funds_locked_in_markets: 3 }],
    ])('waits when the metrics hold %s', async (_, metrics) => {
      responses['/agent/performance'] = { ...mockPerformance, metrics, stats: {} };
      await renderPage();

      expectState(WAITING);
      expectUsableWithdrawCard();
    });

    it.each([
      ['no body', null],
      ['no metrics', { ...mockPerformance, metrics: null }],
    ])('waits when the performance response has %s', async (_, body) => {
      responses['/agent/performance'] = body;
      await renderPage();

      expectState(WAITING);
      expectUsableWithdrawCard();
    });

    it.each([
      ['created_at', 'Created:', 'Last active:'],
      ['last_active_at', 'Last active:', 'Created:'],
    ] as const)('shows the dates row when only %s is known', async (key, known, missing) => {
      responses['/agent/details'] = { ...noDetails, [key]: mockAgentDetails[key] };
      responses['/agent/performance'] = noPerformance;
      await renderPage();

      expect(screen.getByText(known).nextSibling).toHaveTextContent('ago');
      expect(screen.getByText(missing).nextSibling).toHaveTextContent('n/a');
    });

    it('becomes the full page with dates within 5 minutes of the data arriving', async () => {
      responses['/agent/details'] = noDetails;
      responses['/agent/performance'] = noPerformance;
      await renderPage();
      responses['/agent/details'] = mockAgentDetails;
      responses['/agent/performance'] = mockPerformance;
      await advance(FIVE_MINUTES);

      expectState(FULL);
      expect(screen.getByText('Created:').nextSibling).toHaveTextContent('ago');
    });

    it.each(['/agent/details', '/agent/performance'])(
      'becomes the error state when a refresh of %s fails',
      async (path) => {
        responses['/agent/performance'] = noPerformance;
        await renderPage();
        responses[path] = FAILS;
        await advance(FIVE_MINUTES + ALL_RETRIES);

        expectState(ERROR);
      },
    );

    it('asks again only every 5 minutes', async () => {
      responses['/agent/performance'] = noPerformance;
      await renderPage();
      await advance(FIVE_MINUTES - 1000);
      expect(countRequests('/agent/details')).toBe(1);
      expect(countRequests('/agent/performance')).toBe(1);
      await advance(1000);
      expect(countRequests('/agent/details')).toBe(2);
      expect(countRequests('/agent/performance')).toBe(2);
    });
  });

  it.each([
    [FULL, mockPerformance],
    [WAITING, noPerformance],
  ])('takes empty details as an answer: %s', async (title, performance) => {
    responses['/agent/details'] = null;
    responses['/agent/performance'] = performance;
    await renderPage();

    expectState(title);
  });

  describe('error', () => {
    it.each(['/agent/details', '/agent/performance'])(
      'shows the error card when only %s fails to load',
      async (path) => {
        responses[path] = FAILS;
        const { container } = await renderPage();
        await advance(ALL_RETRIES - 2000);
        expect(container.querySelector('.ant-skeleton')).toBeInTheDocument();
        expect(screen.queryByText(ERROR)).toBeNull();
        await advance(2000);

        expectState(ERROR);
        expect(screen.getByText(/strategy/i)).toBeInTheDocument();
        expectUsableWithdrawCard();
        expect(screen.queryAllByText('Created:')).toHaveLength(path === '/agent/details' ? 0 : 1);
      },
    );

    it('wins over a request that is still on its first try', async () => {
      responses['/agent/details'] = FAILS;
      responses['/agent/performance'] = new Promise(jest.fn());
      await renderPage();
      await advance(ALL_RETRIES);

      expectState(ERROR);
    });

    it('stays while the failed request is retried', async () => {
      responses['/agent/performance'] = FAILS;
      await renderPage();
      await advance(ALL_RETRIES);
      responses['/agent/performance'] = new Promise(jest.fn());
      await advance(THIRTY_SECONDS);

      expectState(ERROR);
    });

    it.each([
      ['full page', 'both requests', FAILS, mockPerformance, FULL],
      ['waiting state', 'both requests', FAILS, noPerformance, WAITING],
      ['full page', 'only performance', mockAgentDetails, mockPerformance, FULL],
    ])('becomes the %s within 30 seconds after %s failed', async (_, __, details, body, title) => {
      responses['/agent/details'] = details;
      responses['/agent/performance'] = FAILS;
      await renderPage();
      await advance(ALL_RETRIES);
      expectState(ERROR);
      responses['/agent/details'] = mockAgentDetails;
      responses['/agent/performance'] = body;
      await advance(THIRTY_SECONDS);

      expectState(title);
    });
  });

  describe('full', () => {
    it('keeps the last numbers when a refresh fails', async () => {
      await renderPage();
      responses['/agent/details'] = FAILS;
      responses['/agent/performance'] = FAILS;
      await advance(FIVE_MINUTES + ALL_RETRIES);

      expectState(FULL);
      expect(screen.getByText('~$0.13')).toBeInTheDocument();
    });

    it.each([[{}], [null]])('shows the metrics when the stats are %j', async (stats) => {
      responses['/agent/performance'] = { ...mockPerformance, stats };
      await renderPage();

      expectState(FULL);
      expect(screen.getByText('Predictions made').parentElement).toHaveTextContent('n/a');
      expect(screen.getByText('Will appear with the first resolved market.')).toBeInTheDocument();
    });

    it('keeps the dates row while both dates are missing', async () => {
      responses['/agent/details'] = noDetails;
      await renderPage();

      expectState(FULL);
      expect(screen.getByText('Created:').nextSibling).toHaveTextContent('n/a');
      expect(screen.getByText('Last active:').nextSibling).toHaveTextContent('n/a');
    });

    it.each(['all_time_funds_used', 'all_time_profit', 'roi'])(
      'shows when %s is the only number, even if it is 0',
      async (key) => {
        responses['/agent/performance'] = {
          ...noPerformance,
          metrics: { ...noMetrics, [key]: 0 },
        };
        await renderPage();

        expectState(FULL);
        expectUsableWithdrawCard();
      },
    );
  });

  it('keeps a running withdrawal on the card when the state changes', async () => {
    responses['/agent/performance'] = noPerformance;
    responses['/withdrawal'] = { ...mockWithdrawalStatus, mode: 'selling' };
    await renderPage();
    fireEvent.click(withdrawButton());
    await advance(100);
    expect(screen.getByText(/Selling open positions/)).toBeInTheDocument();

    responses['/agent/performance'] = mockPerformance;
    await advance(FIVE_MINUTES);

    expectState(FULL);
    expect(screen.getByText(/Selling open positions/)).toBeInTheDocument();
  });

  describe('withdrawal result', () => {
    const fill = { token_id: '0xdef', shares_sold: 1, fill_price: 0.5, ts: 1 };
    const status = (mode: WithdrawalMode, fills: WithdrawalFill[] = []): WithdrawalStatus => ({
      ...mockWithdrawalStatus,
      mode,
      fills,
    });
    const requestWithdrawal = async () => {
      fireEvent.click(withdrawButton());
      await advance(100);
    };
    const renderAndRequestWithdrawal = async (withdrawal: unknown) => {
      responses['/withdrawal'] = withdrawal;
      await renderPage();
      await requestWithdrawal();
    };
    const holdRequest = async () => {
      let failRequest: () => void = jest.fn();
      responses['POST'] = new Promise((_, reject) => {
        failRequest = () => reject(new Error('timeout'));
      });
      await requestWithdrawal();
      return async () => {
        failRequest();
        await advance(100);
      };
    };
    const holdRetryAfterPartialResult = async () => {
      await renderAndRequestWithdrawal(status('errored', [fill]));
      return holdRequest();
    };

    it('stays while status requests fail, then shows a later sale', async () => {
      await renderAndRequestWithdrawal(status('complete'));
      responses['/withdrawal'] = FAILS;
      await advance(THIRTY_SECONDS);
      expect(screen.getByText('No open positions found')).toBeInTheDocument();

      responses['/withdrawal'] = status('complete', [fill]);
      await advance(THIRTY_SECONDS);
      expect(screen.getByText('Withdrawal complete!')).toBeInTheDocument();
    });

    it.each([
      ['nothing sold', status('complete'), 'No open positions found'],
      ['partial', status('errored', [fill]), 'Partial withdrawal completed'],
    ])('does not answer a failed request with an earlier %s result', async (_, earlier, title) => {
      await renderAndRequestWithdrawal(earlier);
      closeAlert();
      responses['/withdrawal'] = FAILS;
      await requestWithdrawal();

      expect(screen.getByText('Withdrawal failed')).toBeInTheDocument();
      expect(screen.queryByText(title)).toBeNull();
    });

    it('shows that a request failed even if the status changed while it was pending', async () => {
      const failRetry = await holdRetryAfterPartialResult();
      responses['/withdrawal'] = status('errored', [fill, fill]);
      const performanceRequests = countRequests('/agent/performance');
      await advance(THIRTY_SECONDS);
      expect(countRequests('/agent/performance')).toBe(performanceRequests + 1);
      expect(withdrawButton()).toHaveClass('ant-btn-loading');
      await failRetry();

      expect(screen.getByText('Withdrawal failed')).toBeInTheDocument();
    });

    it('keeps a pending request when the earlier result is closed', async () => {
      const failRetry = await holdRetryAfterPartialResult();
      closeAlert();
      await advance(100);
      expect(withdrawButton()).toHaveClass('ant-btn-loading');
      await failRetry();

      expect(screen.getByText('Withdrawal failed')).toBeInTheDocument();
    });

    it.each<[WithdrawalMode, RegExp]>([
      ['armed', /Withdrawal requested/],
      ['selling', /Selling open positions/],
    ])('shows it as %s even if the reply to its request was lost', async (mode, text) => {
      const failRetry = await holdRetryAfterPartialResult();
      responses['/withdrawal'] = status(mode);
      await advance(THIRTY_SECONDS);
      await failRetry();

      expect(screen.queryByText('Withdrawal failed')).toBeNull();
      expect(screen.getByText(text)).toBeInTheDocument();
    });

    it.each<[string, WithdrawalMode, number]>([
      ['after', 'armed', 100],
      ['after', 'selling', 100],
      ['before', 'armed', FIVE_SECONDS],
      ['before', 'selling', FIVE_SECONDS],
    ])('shows a sale that ended just %s its request failed (seen as %s)', async (_, mode, wait) => {
      const failRetry = await holdRetryAfterPartialResult();
      responses['/withdrawal'] = status(mode);
      await advance(THIRTY_SECONDS);
      responses['/withdrawal'] = status('complete', [fill]);
      await advance(wait);
      await failRetry();

      expect(screen.queryByText('Withdrawal failed')).toBeNull();
      expect(screen.getByText('Withdrawal complete!')).toBeInTheDocument();
    });

    it('shows that a request failed even if an earlier one had sold', async () => {
      await renderAndRequestWithdrawal(status('selling'));
      responses['/withdrawal'] = status('errored', [fill]);
      await advance(FIVE_SECONDS);
      responses['/withdrawal'] = status('errored', [fill, fill]);
      responses['POST'] = FAILS;
      await requestWithdrawal();

      expect(screen.getByText('Withdrawal failed')).toBeInTheDocument();
    });

    it('drops the error of a failed request once the agent has finished', async () => {
      await renderAndRequestWithdrawal(status('errored', [fill]));
      responses['POST'] = FAILS;
      await requestWithdrawal();
      responses['/withdrawal'] = status('complete', [fill]);
      await advance(THIRTY_SECONDS);

      expect(screen.queryByText('Withdrawal failed')).toBeNull();
      expect(screen.getByText('Withdrawal complete!')).toBeInTheDocument();
    });

    it('ignores a status reply that is older than the answer to the request', async () => {
      const earlier = status('errored', [fill]);
      await renderAndRequestWithdrawal(earlier);
      let answerStatus: (body: unknown) => void = jest.fn();
      responses['/withdrawal'] = new Promise((resolve) => {
        answerStatus = resolve;
      });
      await advance(THIRTY_SECONDS);
      responses['/withdrawal'] = status('armed');
      await requestWithdrawal();
      answerStatus(earlier);
      await advance(100);

      expect(screen.queryByText('Partial withdrawal completed')).toBeNull();
      expect(screen.getByText(/Withdrawal requested/)).toBeInTheDocument();
    });

    it('logs once when status requests keep failing', async () => {
      const consoleError = jest.spyOn(console, 'error').mockImplementation(jest.fn());
      await renderAndRequestWithdrawal(status('selling'));
      responses['/withdrawal'] = FAILS;
      await advance(FIVE_MINUTES);

      const logged = consoleError.mock.calls.filter(([text]) => /withdrawal status/.test(text));
      expect(logged).toEqual([
        ['Error fetching withdrawal status:', new Error('Failed to fetch withdrawal status: 503')],
      ]);
      expect(screen.getByText(/Selling open positions/)).toBeInTheDocument();
    });

    it.each([
      ['sold more', status('errored', [fill, fill])],
      ['finished', status('complete', [fill, fill])],
    ])('shows that a request failed after the agent had %s', async (_, unseen) => {
      await renderAndRequestWithdrawal(status('errored', [fill]));
      responses['/withdrawal'] = unseen;
      responses['POST'] = FAILS;
      await requestWithdrawal();
      expect(screen.getByText('Withdrawal failed')).toBeInTheDocument();

      await advance(FIVE_MINUTES);
      expect(screen.getByText('Withdrawal failed')).toBeInTheDocument();
    });

    it.each([
      ['has sold more', status('errored', [fill, fill]), true],
      ['has restarted', status('idle'), false],
    ])('drops the error of a failed request once the agent %s', async (_, later, isPartial) => {
      await renderAndRequestWithdrawal(status('errored', [fill]));
      responses['POST'] = FAILS;
      await requestWithdrawal();
      expect(screen.getByText('Withdrawal failed')).toBeInTheDocument();
      responses['/withdrawal'] = later;
      await advance(THIRTY_SECONDS);

      expect(screen.queryByText('Withdrawal failed')).toBeNull();
      expect(!!screen.queryByText('Partial withdrawal completed')).toBe(isPartial);
      expect(withdrawButton()).toBeEnabled();
    });

    it('drops the error of a failed request once the agent is selling', async () => {
      await renderAndRequestWithdrawal(status('errored'));
      responses['/withdrawal'] = FAILS;
      await requestWithdrawal();
      responses['/withdrawal'] = status('selling');
      await advance(THIRTY_SECONDS);

      expect(screen.queryByText('Withdrawal failed')).toBeNull();
      expect(screen.getByText(/Selling open positions/)).toBeInTheDocument();
    });

    it('shows that a request failed after the agent restarted', async () => {
      await renderAndRequestWithdrawal(status('complete'));
      closeAlert();
      responses['/withdrawal'] = status('idle');
      responses['POST'] = FAILS;
      await requestWithdrawal();

      expect(screen.getByText('Withdrawal failed')).toBeInTheDocument();
      expect(withdrawButton()).toBeEnabled();
    });

    it.each([
      ['a sale the user has not seen', 1, status('complete', [fill, fill]), 1],
      ['a sale the user has not seen', 2, status('complete', [fill, fill]), 1],
      ['no result the user had seen', 1, status('errored', [fill]), 0],
    ])(
      'shows %s after closing the error of %i failed request(s)',
      async (_, failures, later, alerts) => {
        await renderAndRequestWithdrawal(status('errored', [fill]));
        responses['/withdrawal'] = later;
        responses['POST'] = FAILS;
        for (let i = 0; i < failures; i++) await requestWithdrawal();
        expect(screen.getByText('Withdrawal failed')).toBeInTheDocument();
        closeAlert();
        await advance(THIRTY_SECONDS);

        expect(screen.queryAllByRole('alert')).toHaveLength(alerts);
        expect(screen.queryAllByText('Withdrawal complete!')).toHaveLength(alerts);
      },
    );

    it.each<[WithdrawalMode, WithdrawalMode, RegExp, string]>([
      ['errored', 'armed', /Withdrawal requested/, 'Partial withdrawal completed'],
      ['errored', 'selling', /Selling open positions/, 'Partial withdrawal completed'],
      ['complete', 'armed', /Withdrawal requested/, 'Withdrawal complete!'],
      ['complete', 'selling', /Selling open positions/, 'Withdrawal complete!'],
    ])(
      'shows each new %s result equal to the closed one, first seen %s',
      async (mode, started, text, title) => {
        await renderAndRequestWithdrawal(status(mode, [fill]));
        for (let lostReplies = 0; lostReplies < 2; lostReplies++) {
          closeAlert();
          responses['/withdrawal'] = FAILS;
          await requestWithdrawal();
          closeAlert();
          responses['/withdrawal'] = status(started);
          await advance(THIRTY_SECONDS);
          expect(screen.getByText(text)).toBeInTheDocument();
          responses['/withdrawal'] = status(mode, [fill]);
          await advance(FIVE_SECONDS);

          expect(screen.getByText(title)).toBeInTheDocument();
        }
      },
    );

    it('shows the result of a retry whose reply was lost like that of the first request', async () => {
      const expectNewPartialResult = async () => {
        responses['/withdrawal'] = status('selling');
        await advance(THIRTY_SECONDS);
        expect(screen.getByText(/Selling open positions/)).toBeInTheDocument();
        responses['/withdrawal'] = status('errored', [fill]);
        await advance(FIVE_SECONDS);
        expect(screen.getByText('Partial withdrawal completed')).toBeInTheDocument();
      };
      await renderAndRequestWithdrawal(status('errored', [fill]));
      closeAlert();
      responses['/withdrawal'] = FAILS;
      await requestWithdrawal();
      const failRetry = await holdRequest();
      await expectNewPartialResult();
      closeAlert();
      responses['/withdrawal'] = FAILS;
      await failRetry();
      expect(screen.getByText('Withdrawal failed')).toBeInTheDocument();
      closeAlert();

      await expectNewPartialResult();
    });

    it.each([
      ['a partial', [fill]],
      ['a failed', []],
    ])('keeps %s result closed when the agent checks again by itself', async (_, fills) => {
      await renderAndRequestWithdrawal(status('errored', fills));
      closeAlert();
      responses['POST'] = FAILS;
      await requestWithdrawal();
      closeAlert();
      await advance(THIRTY_SECONDS);
      responses['/withdrawal'] = status('selling');
      await advance(THIRTY_SECONDS);
      expect(screen.getByText(/Selling open positions/)).toBeInTheDocument();
      responses['/withdrawal'] = status('errored', fills);
      await advance(FIVE_SECONDS);

      expect(withdrawButton()).toBeEnabled();
      expect(screen.queryByRole('alert')).toBeNull();
    });

    it('keeps a result closed that was closed while a failed request was pending', async () => {
      const failRetry = await holdRetryAfterPartialResult();
      responses['/withdrawal'] = status('complete', [fill]);
      await advance(THIRTY_SECONDS);
      expect(screen.getByText('Withdrawal complete!')).toBeInTheDocument();
      closeAlert();
      await failRetry();
      expect(screen.getByText('Withdrawal failed')).toBeInTheDocument();
      closeAlert();
      await advance(THIRTY_SECONDS);

      expect(screen.queryByText('Withdrawal complete!')).toBeNull();
    });

    it('does not show a closed result while a failed request is retried', async () => {
      await renderAndRequestWithdrawal(status('complete', [fill]));
      closeAlert();
      responses['POST'] = FAILS;
      await requestWithdrawal();
      expect(screen.getByText('Withdrawal failed')).toBeInTheDocument();
      responses['POST'] = new Promise(jest.fn());
      await requestWithdrawal();

      expect(screen.queryByText('Withdrawal complete!')).toBeNull();
      expect(withdrawButton()).toHaveClass('ant-btn-loading');
    });

    it('shows the error of a new request after a closed one', async () => {
      await renderAndRequestWithdrawal(status('errored', [fill]));
      responses['/withdrawal'] = status('errored');
      responses['POST'] = FAILS;
      await requestWithdrawal();
      closeAlert();
      await advance(THIRTY_SECONDS);
      await requestWithdrawal();

      expect(screen.getByText('Withdrawal failed')).toBeInTheDocument();
    });

    it('does not bring the error back once the sale that followed it is done', async () => {
      await renderAndRequestWithdrawal(status('errored'));
      responses['/withdrawal'] = FAILS;
      await requestWithdrawal();
      responses['/withdrawal'] = status('selling');
      await advance(THIRTY_SECONDS);
      responses['/withdrawal'] = status('complete', [fill]);
      await advance(THIRTY_SECONDS);

      expect(screen.getByText('Withdrawal complete!')).toBeInTheDocument();
    });

    describe('when the first request fails', () => {
      beforeEach(() => {
        responses['POST'] = FAILS;
      });

      it('shows the withdrawal if the agent started it anyway, up to its result', async () => {
        await renderAndRequestWithdrawal(status('armed'));
        expect(screen.getByText(/Withdrawal requested/)).toBeInTheDocument();

        responses['/withdrawal'] = status('complete', [fill]);
        await advance(THIRTY_SECONDS);
        expect(screen.getByText('Withdrawal complete!')).toBeInTheDocument();
      });

      it.each<WithdrawalMode>(['idle', 'complete'])(
        'stays failed if the agent is still %s',
        async (mode) => {
          await renderAndRequestWithdrawal(status(mode));

          expect(screen.getByText('Withdrawal failed')).toBeInTheDocument();
        },
      );

      it.each<WithdrawalMode>(['idle', 'complete'])(
        'shows at once that a second request started the withdrawal after %s',
        async (mode) => {
          await renderAndRequestWithdrawal(status(mode));
          responses['/withdrawal'] = status('selling');
          await requestWithdrawal();

          expect(screen.queryByText('Withdrawal failed')).toBeNull();
          expect(screen.getByText(/Selling open positions/)).toBeInTheDocument();
        },
      );

      it.each([
        ['unanswered', new Promise(jest.fn())],
        ['being retried', FAILS],
      ])('replaces a status request still %s after a second request', async (_, earlier) => {
        await renderAndRequestWithdrawal(earlier);
        await advance(FIVE_MINUTES);
        responses['/withdrawal'] = status('selling');
        await requestWithdrawal();

        expect(screen.queryByText('Withdrawal failed')).toBeNull();
        expect(screen.getByText(/Selling open positions/)).toBeInTheDocument();
      });

      it('stays closed when the status arrives after it was closed', async () => {
        await renderAndRequestWithdrawal(FAILS);
        closeAlert();
        responses['/withdrawal'] = status('idle');
        await advance(THIRTY_SECONDS);

        expect(screen.queryByText('Withdrawal failed')).toBeNull();
        expect(withdrawButton()).toBeEnabled();
      });
    });
  });
});
