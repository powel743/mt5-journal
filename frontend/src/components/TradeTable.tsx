import { useState } from "react";
import { Trash2, ChevronDown, ChevronUp, ChevronsUpDown } from "lucide-react";
import type { Trade } from "../lib/api";

interface Props {
  trades: Trade[];
  loading: boolean;
  onDelete: (ticket: number) => Promise<void>;
}

type SortKey = "open_time" | "symbol" | "direction" | "volume" | "profit";
type SortDir = "asc" | "desc";

function formatTime(ts: string | null): string {
  if (!ts) return "—";
  const d = new Date(ts);
  return d.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

function formatPrice(n: number | null): string {
  if (n === null || n === 0) return "—";
  return n.toFixed(5);
}

export function TradeTable({ trades, loading, onDelete }: Props) {
  const [sortKey, setSortKey] = useState<SortKey>("open_time");
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  const [deleting, setDeleting] = useState<number | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<number | null>(null);

  const handleSort = (key: SortKey) => {
    if (key === sortKey) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir("desc");
    }
  };

  const sorted = [...trades].sort((a, b) => {
    let av: string | number = a[sortKey] ?? "";
    let bv: string | number = b[sortKey] ?? "";
    if (sortDir === "asc") return av < bv ? -1 : av > bv ? 1 : 0;
    return av > bv ? -1 : av < bv ? 1 : 0;
  });

  const handleDelete = async (ticket: number) => {
    if (confirmDelete !== ticket) {
      setConfirmDelete(ticket);
      setTimeout(() => setConfirmDelete(null), 3000);
      return;
    }
    setDeleting(ticket);
    setConfirmDelete(null);
    try {
      await onDelete(ticket);
    } finally {
      setDeleting(null);
    }
  };

  const SortIcon = ({ k }: { k: SortKey }) => {
    if (k !== sortKey) return <ChevronsUpDown size={12} className="text-white/20" />;
    return sortDir === "asc" ? (
      <ChevronUp size={12} className="text-accent-green" />
    ) : (
      <ChevronDown size={12} className="text-accent-green" />
    );
  };

  const ColHeader = ({ label, k }: { label: string; k: SortKey }) => (
    <th
      className="px-3 py-3 text-left text-xs font-display font-semibold tracking-widest text-white/30 uppercase cursor-pointer hover:text-white/60 transition-colors select-none"
      onClick={() => handleSort(k)}
    >
      <span className="flex items-center gap-1">
        {label}
        <SortIcon k={k} />
      </span>
    </th>
  );

  if (loading) {
    return (
      <div className="bg-surface-1 rounded-xl border border-border shadow-card overflow-hidden">
        <table className="w-full">
          <tbody>
            {[...Array(8)].map((_, i) => (
              <tr key={i} className="border-b border-border">
                {[...Array(9)].map((_, j) => (
                  <td key={j} className="px-3 py-3.5">
                    <div
                      className="h-4 rounded bg-surface-3 animate-pulse"
                      style={{ width: `${40 + Math.random() * 50}%`, animationDelay: `${i * 40}ms` }}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  if (trades.length === 0) {
    return (
      <div className="bg-surface-1 rounded-xl border border-border shadow-card p-16 text-center">
        <p className="text-white/20 text-sm font-body">No trades match your filters</p>
      </div>
    );
  }

  return (
    <div className="bg-surface-1 rounded-xl border border-border shadow-card overflow-x-auto">
      <table className="w-full min-w-[900px]">
        <thead>
          <tr className="border-b border-border">
            <th className="px-3 py-3 text-left text-xs font-display font-semibold tracking-widest text-white/30 uppercase">
              Ticket
            </th>
            <ColHeader label="Symbol" k="symbol" />
            <ColHeader label="Dir" k="direction" />
            <ColHeader label="Vol" k="volume" />
            <th className="px-3 py-3 text-left text-xs font-display font-semibold tracking-widest text-white/30 uppercase">
              Open
            </th>
            <th className="px-3 py-3 text-left text-xs font-display font-semibold tracking-widest text-white/30 uppercase">
              Close
            </th>
            <ColHeader label="Open Time" k="open_time" />
            <th className="px-3 py-3 text-left text-xs font-display font-semibold tracking-widest text-white/30 uppercase">
              Close Time
            </th>
            <ColHeader label="P&L" k="profit" />
            <th className="px-3 py-3 text-left text-xs font-display font-semibold tracking-widest text-white/30 uppercase">
              Comment
            </th>
            <th className="px-3 py-3" />
          </tr>
        </thead>
        <tbody>
          {sorted.map((trade) => {
            const isWin = trade.profit > 0;
            const isClosed = trade.close_time !== null;
            return (
              <tr
                key={trade.ticket}
                className="border-b border-border last:border-0 hover:bg-surface-2/50 transition-colors group"
              >
                <td className="px-3 py-3 font-mono text-xs text-white/30">
                  #{trade.ticket}
                </td>
                <td className="px-3 py-3 font-display font-semibold text-sm text-white">
                  {trade.symbol}
                </td>
                <td className="px-3 py-3">
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-display font-bold tracking-wider ${
                      trade.direction === "BUY"
                        ? "bg-accent-green/10 text-accent-green"
                        : "bg-accent-red/10 text-accent-red"
                    }`}
                  >
                    {trade.direction}
                  </span>
                </td>
                <td className="px-3 py-3 font-mono text-xs text-white/60">
                  {trade.volume.toFixed(2)}
                </td>
                <td className="px-3 py-3 font-mono text-xs text-white/60">
                  {formatPrice(trade.open_price)}
                </td>
                <td className="px-3 py-3 font-mono text-xs text-white/60">
                  {formatPrice(trade.close_price)}
                </td>
                <td className="px-3 py-3 text-xs text-white/40 font-body">
                  {formatTime(trade.open_time)}
                </td>
                <td className="px-3 py-3 text-xs text-white/40 font-body">
                  {isClosed ? formatTime(trade.close_time) : (
                    <span className="inline-flex items-center gap-1 text-accent-amber">
                      <span className="w-1.5 h-1.5 rounded-full bg-accent-amber animate-pulse" />
                      Open
                    </span>
                  )}
                </td>
                <td className="px-3 py-3">
                  {isClosed ? (
                    <span
                      className={`font-mono text-sm font-bold tabular-nums ${
                        isWin ? "text-accent-green" : "text-accent-red"
                      }`}
                    >
                      {isWin ? "+" : ""}
                      {trade.profit.toFixed(2)}
                    </span>
                  ) : (
                    <span className="text-white/20 text-xs font-mono">—</span>
                  )}
                </td>
                <td className="px-3 py-3 text-xs text-white/30 font-body max-w-[120px] truncate">
                  {trade.comment || "—"}
                </td>
                <td className="px-3 py-3">
                  <button
                    onClick={() => void handleDelete(trade.ticket)}
                    disabled={deleting === trade.ticket}
                    className={`opacity-0 group-hover:opacity-100 transition-all px-2 py-1 rounded text-xs font-display font-semibold ${
                      confirmDelete === trade.ticket
                        ? "opacity-100 bg-accent-red/20 text-accent-red"
                        : "text-white/30 hover:text-accent-red hover:bg-accent-red/10"
                    }`}
                    title={confirmDelete === trade.ticket ? "Click again to confirm" : "Delete trade"}
                  >
                    {deleting === trade.ticket ? (
                      "..."
                    ) : confirmDelete === trade.ticket ? (
                      "Confirm?"
                    ) : (
                      <Trash2 size={13} />
                    )}
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
