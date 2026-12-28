import { CurrencyCode } from './constants/currency';

export type TradingType = 'risky' | 'balanced';

export type AgentDetailsResponse = {
  id: string | null;
  created_at: string | null;
  last_active_at: string | null;
};

export type TradingDetailsResponse = {
  agent_id: string;
  trading_type: TradingType;
  trading_type_description: string;
};

export type AgentWindow = '7d' | '30d' | '90d' | 'lifetime';

/** A missing field and `null` both mean the agent has no data for it yet. */
export type AgentMetricsResponse = {
  agent_id: string;
  window: AgentWindow;
  currency: 'USD'; // other currencies may be added in the future
  metrics: {
    all_time_funds_used?: number | null;
    all_time_profit?: number | null;
    funds_locked_in_markets?: number | null;
    available_funds?: number | null;
    roi?: number | null;
  };
  stats: {
    predictions_made?: number | null;
    /** 0-1 (e.g. 0.53 = 53%). */
    prediction_accuracy?: number | null;
  };
};

/** What the Profile tab shows, worked out from the details and performance requests. */
export type ProfileState = 'loading' | 'error' | 'waiting' | 'full';

export type PredictionStatus = 'pending' | 'won' | 'lost' | 'invalid';

export type PredictionSide = 'yes' | 'no';

export type TradeHistoryItem = {
  id: string;
  market: {
    id: string;
    title: string;
    external_url: string;
  };
  prediction_side: PredictionSide;
  /** amount placed on this prediction */
  bet_amount: number;
  status: PredictionStatus;
  /** gross_reward - bet_amount; null when data is unavailable (e.g. partial API response) */
  net_profit: number | null;
  /** ISO 8601 timestamp */
  created_at: string;
  /** ISO 8601 timestamp or null while pending */
  settled_at: string | null;
};

export type AgentPredictionHistoryResponse = {
  agent_id: string;
  currency: CurrencyCode;
  page: number;
  page_size: number;
  total: number;
  items: TradeHistoryItem[];
};

type PositionSide = 'yes' | 'no';

export type TradeDetails = {
  id: string;
  bet: {
    amount: number;
    side: PositionSide;
    external_url?: string;
    placed_at?: string; // ISO 8601 timestamp (date and time)
  };
  intelligence: {
    prediction_tool: string | null;
    implied_probability: number;
    confidence_score: number;
    utility_score: number;
  };
  strategy: TradingType | null;
};

export type PositionDetails = {
  id: string;
  question: string;
  currency: CurrencyCode;
  total_bet: number;
  payout: number;
  /** For pending status, display remaining_seconds; for won/lost/invalid, display net_profit */
  status: PredictionStatus;
  /** time left in seconds */
  remaining_seconds?: number;
  net_profit: number;
  bets: Array<TradeDetails>;
  external_url: string;
};

export type AgentProfitPoint = {
  /** ISO 8601 timestamp */
  timestamp: string;
  /**
   * Window-relative cumulative PnL at this timestamp.
   * Starts at 0 at the beginning of the selected window, may go negative.
   * Units: same `currency` as the surrounding timeseries response.
   */
  cumulative_profit: number;
};

export type AgentProfitTimeseriesResponse = {
  agent_id: string;
  currency: CurrencyCode;
  window: AgentWindow;
  points: AgentProfitPoint[];
};

export type LeaderboardWindow = '7d' | '30d' | '90d' | '1y';

export type LeaderboardStatus = 'ranked' | 'not_ranked' | 'unavailable';

export type NotRankedReason = 'not_ranked_yet' | 'not_enough_trades_in_window' | 'not_eligible';

export type AgentLeaderboardResponse = {
  agent_id: string;
  agent_type: 'omenstrat' | 'polystrat';
  window: LeaderboardWindow;
  status: LeaderboardStatus;
  rank_by_roi: number | null;
  rank_by_pnl: number | null;
  total_ranked: number | null;
  not_ranked_reason: NotRankedReason | null;
  /** Ready-made deep link from olas-predict; rendered as is. */
  leaderboard_url: string;
  /** ISO 8601 timestamp, null when unavailable */
  last_updated: string | null;
};

export type WithdrawalMode = 'idle' | 'armed' | 'selling' | 'complete' | 'errored';

export type WithdrawalVenue = 'polymarket' | 'omen';

export type WithdrawalFill = {
  token_id: string;
  shares_sold: number;
  fill_price: number;
  ts: number;
};

export type WithdrawalErrorRecord = {
  token_id: string;
  shares_remaining: number;
  reason: string;
  ts: number;
};

export type WithdrawalStatus = {
  mode: WithdrawalMode;
  venue: WithdrawalVenue;
  positions_total: number;
  positions_sold: number;
  positions_stuck: number;
  fills: WithdrawalFill[];
  errors: WithdrawalErrorRecord[];
};
