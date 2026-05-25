import { useState } from "react";
import { RefreshCw, Activity, Wifi, WifiOff } from "lucide-react";
import { StatsCards } from "../components/StatsCards";
import { PnlChart } from "../components/PnlChart";
import { FilterBar } from "../components/FilterBar";
import { TradeTable } from "../components/TradeTable";
import { useTrades, useStats, useChartData } from "../hooks/useData";
import type { TradeFilters } from "../lib/api";

export function Dashboard() {
  const [filters, setFilters] = useState<TradeFilters>({});
  const { trades, loading: tradesLoading, error: tradesError, refetch, deleteTrade } = useTrades(filters);
  const { stats, loading: statsLoading, refetch: refetchStats } = useStats();
  const { data: chartData, loading: chartLoading } = useChartData();

  const handleRefresh = () => {
    void refetch();
    void refetchStats();
  };

  const isConnected = !tradesError;

  return (
    <div className="min-h-screen bg-surface-0 font-body">
      {/* Background texture */}
      <div
        className="fixed inset-0 pointer-events-none"
        style={{
          backgroundImage: `radial-gradient(ellipse 80% 50% at 50% -20%, rgba(0,229,160,0.05) 0%, transparent 60%)`,
        }}
      />

      {/* Header */}
      <header className="sticky top-0 z-10 border-b border-border bg-surface-0/80 backdrop-blur-md">
        <div className="max-w-screen-xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-7 h-7 rounded-lg bg-accent-green/10 border border-accent-green/20 flex items-center justify-center">
              <Activity size={14} className="text-accent-green" />
            </div>
            <span className="font-display font-bold text-white tracking-tight">
              MT5 Journal
            </span>
            <span className="hidden sm:inline text-white/20 text-xs font-mono">
              / dashboard
            </span>
          </div>

          <div className="flex items-center gap-3">
            {/* Connection indicator */}
            <div className="flex items-center gap-1.5 text-xs font-display">
              {isConnected ? (
                <>
                  <Wifi size={12} className="text-accent-green" />
                  <span className="text-accent-green hidden sm:inline">Live</span>
                </>
              ) : (
                <>
                  <WifiOff size={12} className="text-accent-red" />
                  <span className="text-accent-red hidden sm:inline">Offline</span>
                </>
              )}
            </div>

            {/* Trade count badge */}
            {!statsLoading && stats && (
              <span className="hidden sm:inline text-xs font-mono text-white/30">
                {stats.total_trades} trades
              </span>
            )}

            <button
              onClick={handleRefresh}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-display font-semibold text-white/40 hover:text-white hover:bg-surface-2 transition-colors"
            >
              <RefreshCw size={13} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main content */}
      <main className="max-w-screen-xl mx-auto px-4 sm:px-6 py-6 space-y-5">
        {/* Error banner */}
        {tradesError && (
          <div className="bg-accent-red/10 border border-accent-red/20 rounded-xl px-4 py-3 flex items-center gap-3">
            <WifiOff size={15} className="text-accent-red shrink-0" />
            <div>
              <p className="text-sm font-display font-semibold text-accent-red">
                Cannot connect to backend
              </p>
              <p className="text-xs text-white/40 font-body mt-0.5">
                {tradesError} — Check that VITE_API_URL is set correctly.
              </p>
            </div>
          </div>
        )}

        {/* Stats */}
        <section>
          <StatsCards stats={stats ?? {
            total_trades: 0, wins: 0, losses: 0, win_rate: 0,
            net_pnl: 0, avg_win: 0, avg_loss: 0, best_trade: 0,
            worst_trade: 0, risk_reward: 0, total_commission: 0, total_swap: 0
          }} loading={statsLoading} />
        </section>

        {/* Chart */}
        <section>
          <PnlChart data={chartData} loading={chartLoading} />
        </section>

        {/* Trade history */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-display font-semibold tracking-widest text-white/40 uppercase">
              Trade History
            </h2>
            {!tradesLoading && (
              <span className="text-xs font-mono text-white/20">
                {trades.length} result{trades.length !== 1 ? "s" : ""}
              </span>
            )}
          </div>

          <FilterBar filters={filters} onChange={setFilters} />
          <TradeTable trades={trades} loading={tradesLoading} onDelete={deleteTrade} />
        </section>

        {/* Footer */}
        <footer className="pt-4 pb-2 text-center text-xs text-white/15 font-body">
          MT5 Trade Journal — data synced automatically from MetaTrader 5
        </footer>
      </main>
    </div>
  );
}
