import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
  ReferenceLine,
} from "recharts";
import type { ChartPoint } from "../lib/api";

interface Props {
  data: ChartPoint[];
  loading: boolean;
}

interface TooltipProps {
  active?: boolean;
  payload?: Array<{ value: number }>;
  label?: string;
}

function CustomTooltip({ active, payload, label }: TooltipProps) {
  if (!active || !payload?.length) return null;
  const val = payload[0].value;
  const color = val >= 0 ? "#00e5a0" : "#ff4757";
  return (
    <div className="bg-surface-2 border border-border rounded-lg px-3 py-2 shadow-card">
      <p className="text-xs text-white/40 font-body mb-1">{label}</p>
      <p className="text-sm font-display font-bold tabular-nums" style={{ color }}>
        {val >= 0 ? "+" : ""}${val.toFixed(2)}
      </p>
    </div>
  );
}

function formatDate(dateStr: string): string {
  const d = new Date(dateStr);
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export function PnlChart({ data, loading }: Props) {
  return (
    <div className="bg-surface-1 rounded-xl p-5 shadow-card border border-border">
      <div className="flex items-center justify-between mb-5">
        <h2 className="text-sm font-display font-semibold tracking-widest text-white/40 uppercase">
          P&L per Day
        </h2>
        <span className="text-xs font-mono text-white/20">
          {data.length} trading days
        </span>
      </div>

      {loading ? (
        <div className="h-48 flex items-center justify-center">
          <div className="flex gap-1">
            {[...Array(12)].map((_, i) => (
              <div
                key={i}
                className="w-5 rounded-sm bg-surface-3 animate-pulse"
                style={{ height: `${20 + Math.random() * 80}px`, animationDelay: `${i * 60}ms` }}
              />
            ))}
          </div>
        </div>
      ) : data.length === 0 ? (
        <div className="h-48 flex items-center justify-center text-white/20 text-sm font-body">
          No closed trades yet
        </div>
      ) : (
        <ResponsiveContainer width="100%" height={200}>
          <BarChart data={data} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
            <CartesianGrid
              strokeDasharray="3 3"
              stroke="rgba(255,255,255,0.04)"
              vertical={false}
            />
            <XAxis
              dataKey="date"
              tickFormatter={formatDate}
              tick={{ fill: "rgba(255,255,255,0.25)", fontSize: 11, fontFamily: "DM Sans" }}
              axisLine={false}
              tickLine={false}
              interval="preserveStartEnd"
            />
            <YAxis
              tick={{ fill: "rgba(255,255,255,0.25)", fontSize: 11, fontFamily: "JetBrains Mono" }}
              axisLine={false}
              tickLine={false}
              tickFormatter={(v: number) => `$${v}`}
              width={52}
            />
            <Tooltip content={<CustomTooltip />} cursor={{ fill: "rgba(255,255,255,0.03)" }} />
            <ReferenceLine y={0} stroke="rgba(255,255,255,0.12)" strokeWidth={1} />
            <Bar dataKey="pnl" radius={[3, 3, 0, 0]} maxBarSize={40}>
              {data.map((entry, index) => (
                <Cell
                  key={`cell-${index}`}
                  fill={entry.pnl >= 0 ? "#00e5a0" : "#ff4757"}
                  fillOpacity={0.85}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      )}
    </div>
  );
}
