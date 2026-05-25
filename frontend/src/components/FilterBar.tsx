import { useState } from "react";
import { Search, X, SlidersHorizontal } from "lucide-react";
import type { TradeFilters } from "../lib/api";

interface Props {
  filters: TradeFilters;
  onChange: (filters: TradeFilters) => void;
}

const DIRECTIONS = ["", "BUY", "SELL"] as const;
const RESULTS = ["", "win", "loss"] as const;

export function FilterBar({ filters, onChange }: Props) {
  const [open, setOpen] = useState(false);

  const hasActive =
    !!filters.symbol ||
    !!filters.direction ||
    !!filters.result ||
    !!filters.from ||
    !!filters.to;

  const clear = () =>
    onChange({ symbol: "", direction: "", result: "", from: "", to: "" });

  return (
    <div className="bg-surface-1 rounded-xl border border-border shadow-card">
      {/* Header row */}
      <div className="flex items-center gap-3 px-4 py-3">
        <Search size={15} className="text-white/30 shrink-0" />
        <input
          type="text"
          placeholder="Filter by symbol… EURUSD, XAUUSD"
          value={filters.symbol ?? ""}
          onChange={(e) => onChange({ ...filters, symbol: e.target.value })}
          className="flex-1 bg-transparent text-sm font-mono text-white/80 placeholder-white/20 outline-none"
        />
        <button
          onClick={() => setOpen((v) => !v)}
          className={`flex items-center gap-1.5 text-xs font-display font-semibold px-3 py-1.5 rounded-lg transition-colors ${
            open || hasActive
              ? "bg-accent-green/10 text-accent-green"
              : "text-white/30 hover:text-white/60"
          }`}
        >
          <SlidersHorizontal size={13} />
          Filters
          {hasActive && (
            <span className="w-1.5 h-1.5 rounded-full bg-accent-green" />
          )}
        </button>
        {hasActive && (
          <button
            onClick={clear}
            className="text-white/30 hover:text-white/60 transition-colors"
            title="Clear filters"
          >
            <X size={15} />
          </button>
        )}
      </div>

      {/* Expandable filters */}
      {open && (
        <div className="border-t border-border px-4 py-3 flex flex-wrap gap-3">
          {/* Direction */}
          <div className="flex flex-col gap-1">
            <label className="text-xs text-white/30 font-display font-semibold tracking-widest uppercase">
              Direction
            </label>
            <div className="flex gap-1">
              {DIRECTIONS.map((d) => (
                <button
                  key={d || "all"}
                  onClick={() => onChange({ ...filters, direction: d })}
                  className={`px-3 py-1.5 rounded-lg text-xs font-display font-semibold transition-colors ${
                    (filters.direction ?? "") === d
                      ? d === "BUY"
                        ? "bg-accent-green/20 text-accent-green"
                        : d === "SELL"
                        ? "bg-accent-red/20 text-accent-red"
                        : "bg-white/10 text-white"
                      : "text-white/30 hover:text-white/60 hover:bg-white/5"
                  }`}
                >
                  {d || "ALL"}
                </button>
              ))}
            </div>
          </div>

          {/* Result */}
          <div className="flex flex-col gap-1">
            <label className="text-xs text-white/30 font-display font-semibold tracking-widest uppercase">
              Result
            </label>
            <div className="flex gap-1">
              {RESULTS.map((r) => (
                <button
                  key={r || "all"}
                  onClick={() => onChange({ ...filters, result: r })}
                  className={`px-3 py-1.5 rounded-lg text-xs font-display font-semibold transition-colors ${
                    (filters.result ?? "") === r
                      ? r === "win"
                        ? "bg-accent-green/20 text-accent-green"
                        : r === "loss"
                        ? "bg-accent-red/20 text-accent-red"
                        : "bg-white/10 text-white"
                      : "text-white/30 hover:text-white/60 hover:bg-white/5"
                  }`}
                >
                  {r ? r.toUpperCase() : "ALL"}
                </button>
              ))}
            </div>
          </div>

          {/* Date range */}
          <div className="flex flex-col gap-1">
            <label className="text-xs text-white/30 font-display font-semibold tracking-widest uppercase">
              Date Range
            </label>
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={filters.from ?? ""}
                onChange={(e) => onChange({ ...filters, from: e.target.value })}
                className="bg-surface-2 border border-border rounded-lg px-2 py-1.5 text-xs font-mono text-white/70 outline-none focus:border-white/20"
              />
              <span className="text-white/20 text-xs">to</span>
              <input
                type="date"
                value={filters.to ?? ""}
                onChange={(e) => onChange({ ...filters, to: e.target.value })}
                className="bg-surface-2 border border-border rounded-lg px-2 py-1.5 text-xs font-mono text-white/70 outline-none focus:border-white/20"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
