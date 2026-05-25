import type { TradeStats } from "../lib/api";
import { TrendingUp, TrendingDown, Target, BarChart2, Award, AlertTriangle } from "lucide-react";

interface Props {
  stats: TradeStats;
  loading: boolean;
}

function fmt(n: number, prefix = "$"): string {
  if (n === undefined || n === null) return "—";
  const sign = n >= 0 ? "+" : "";
  return `${sign}${prefix}${Math.abs(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function pct(n: number): string {
  return `${n.toFixed(1)}%`;
}

function Skeleton() {
  return <div className="h-8 w-24 rounded bg-surface-3 animate-pulse" />;
}

const cards = [
  {
    label: "Net P&L",
    icon: TrendingUp,
    getValue: (s: TradeStats) => fmt(s.net_pnl),
    getColor: (s: TradeStats) => (s.net_pnl >= 0 ? "text-accent-green" : "text-accent-red"),
    sub: (s: TradeStats) => `${s.total_trades} closed trades`,
  },
  {
    label: "Win Rate",
    icon: Target,
    getValue: (s: TradeStats) => pct(s.win_rate),
    getColor: (s: TradeStats) => (s.win_rate >= 50 ? "text-accent-green" : "text-accent-red"),
    sub: (s: TradeStats) => `${s.wins}W / ${s.losses}L`,
  },
  {
    label: "Avg Win",
    icon: Award,
    getValue: (s: TradeStats) => fmt(s.avg_win),
    getColor: () => "text-accent-green",
    sub: () => "per winning trade",
  },
  {
    label: "Avg Loss",
    icon: AlertTriangle,
    getValue: (s: TradeStats) => `$${s.avg_loss.toFixed(2)}`,
    getColor: () => "text-accent-red",
    sub: () => "per losing trade",
  },
  {
    label: "Risk / Reward",
    icon: BarChart2,
    getValue: (s: TradeStats) => `${s.risk_reward.toFixed(2)}R`,
    getColor: (s: TradeStats) => (s.risk_reward >= 1 ? "text-accent-green" : "text-accent-amber"),
    sub: () => "avg win ÷ avg loss",
  },
  {
    label: "Best Trade",
    icon: TrendingUp,
    getValue: (s: TradeStats) => fmt(s.best_trade),
    getColor: () => "text-accent-green",
    sub: (s: TradeStats) => `Worst: ${fmt(s.worst_trade)}`,
  },
];

export function StatsCards({ stats, loading }: Props) {
  return (
    <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <div
            key={card.label}
            className="bg-surface-1 rounded-xl p-4 shadow-card border border-border flex flex-col gap-3 hover:border-white/10 transition-colors"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-display font-semibold tracking-widest text-white/30 uppercase">
                {card.label}
              </span>
              <Icon size={14} className="text-white/20" />
            </div>

            {loading ? (
              <Skeleton />
            ) : (
              <>
                <span
                  className={`text-2xl font-display font-bold tabular-nums tracking-tight ${card.getColor(stats)}`}
                >
                  {card.getValue(stats)}
                </span>
                <span className="text-xs text-white/30 font-body">{card.sub(stats)}</span>
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}
