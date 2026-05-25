const BASE_URL = import.meta.env.VITE_API_URL ?? "http://localhost:3000";

export interface Trade {
  id: string;
  ticket: number;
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
  created_at: string;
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

export interface ChartPoint {
  date: string;
  pnl: number;
}

export interface TradeFilters {
  symbol?: string;
  direction?: string;
  from?: string;
  to?: string;
  result?: string;
}

async function apiFetch<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error((body as { error?: string }).error ?? `HTTP ${res.status}`);
  }

  return res.json() as Promise<T>;
}

export const api = {
  async getTrades(filters: TradeFilters = {}): Promise<{ trades: Trade[]; count: number }> {
    const params = new URLSearchParams();
    if (filters.symbol) params.set("symbol", filters.symbol);
    if (filters.direction) params.set("direction", filters.direction);
    if (filters.from) params.set("from", filters.from);
    if (filters.to) params.set("to", filters.to);
    if (filters.result) params.set("result", filters.result);
    const qs = params.toString();
    return apiFetch(`/api/trades${qs ? `?${qs}` : ""}`);
  },

  async getStats(): Promise<TradeStats> {
    return apiFetch("/api/stats");
  },

  async getChartData(): Promise<{ data: ChartPoint[] }> {
    return apiFetch("/api/trades/chart");
  },

  async deleteTrade(ticket: number): Promise<void> {
    await apiFetch(`/api/trades/${ticket}`, { method: "DELETE" });
  },
};
