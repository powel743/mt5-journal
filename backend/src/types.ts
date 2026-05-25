export interface Trade {
  id: string;
  ticket: number;
  deal_ticket?: number;
  symbol: string;
  direction: "BUY" | "SELL";
  volume: number;
  open_price: number;
  close_price: number | null;
  open_time: string;
  close_time: string | null;
  profit: number;
  swap: number;
  commission: number;
  magic: number;
  comment: string;
  entry?: string;
  created_at: string;
}

export interface TradeLogPayload {
  ticket: number;
  deal_ticket?: number;
  symbol: string;
  type: "BUY" | "SELL";
  volume: number;
  open_price: number;
  close_price?: number;
  open_time: string;
  close_time?: string;
  profit: number;
  swap: number;
  commission: number;
  magic: number;
  comment?: string;
  entry?: string;
}

export interface TradeStats {
  total_trades: number;
  wins: number;
  losses: number;
  win_rate: number;
  net_pnl: number;
  avg_win: number;
  avg_loss: number;
  best_trade: number;
  worst_trade: number;
  risk_reward: number;
  total_commission: number;
  total_swap: number;
}

export interface TradeFilters {
  symbol?: string;
  direction?: "BUY" | "SELL";
  from?: string;
  to?: string;
  result?: "win" | "loss";
}
