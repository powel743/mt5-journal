import { useState, useEffect, useCallback } from "react";
import { api, type Trade, type TradeStats, type ChartPoint, type TradeFilters } from "../lib/api";

export function useTrades(filters: TradeFilters = {}) {
  const [trades, setTrades] = useState<Trade[]>([]);
  const [count, setCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const filterKey = JSON.stringify(filters);

  const fetch = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await api.getTrades(filters);
      setTrades(res.trades);
      setCount(res.count);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load trades");
    } finally {
      setLoading(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterKey]);

  useEffect(() => {
    void fetch();
  }, [fetch]);

  const deleteTrade = useCallback(async (ticket: number) => {
    await api.deleteTrade(ticket);
    setTrades((prev) => prev.filter((t) => t.ticket !== ticket));
    setCount((prev) => prev - 1);
  }, []);

  return { trades, count, loading, error, refetch: fetch, deleteTrade };
}

export function useStats() {
  const [stats, setStats] = useState<TradeStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetch = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await api.getStats();
      setStats(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load stats");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetch();
  }, [fetch]);

  return { stats, loading, error, refetch: fetch };
}

export function useChartData() {
  const [data, setData] = useState<ChartPoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .getChartData()
      .then((res) => setData(res.data))
      .catch((e) => setError(e instanceof Error ? e.message : "Failed to load chart"))
      .finally(() => setLoading(false));
  }, []);

  return { data, loading, error };
}
