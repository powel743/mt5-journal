import type { FastifyInstance } from "fastify";
import { supabase } from "./db.js";
import type { TradeLogPayload, TradeFilters, TradeStats } from "./types.js";

export async function tradeRoutes(fastify: FastifyInstance): Promise<void> {
  // POST /api/trade-log — receive trade from EA
  fastify.post<{ Body: TradeLogPayload }>(
    "/api/trade-log",
    async (request, reply) => {
      const body = request.body;

      if (!body || typeof body.ticket !== "number" || !body.symbol) {
        return reply.status(400).send({
          error: "Invalid payload: ticket (number) and symbol are required",
        });
      }

      // Normalize direction
      const direction = (body.type ?? "BUY").toUpperCase() as "BUY" | "SELL";

      // Upsert — skip duplicates by ticket (position ID)
      // If close_time is provided, this is a closing deal — update existing row
      const upsertData: Record<string, unknown> = {
        ticket: body.ticket,
        symbol: body.symbol,
        direction,
        volume: body.volume ?? 0,
        open_price: body.open_price ?? 0,
        profit: body.profit ?? 0,
        swap: body.swap ?? 0,
        commission: body.commission ?? 0,
        magic: body.magic ?? 0,
        comment: body.comment ?? "",
      };

      if (body.open_time && body.open_time !== "Z" && body.open_time !== "") {
        upsertData.open_time = sanitizeTimestamp(body.open_time);
      }

      if (body.close_price !== undefined && body.close_price !== 0) {
        upsertData.close_price = body.close_price;
      }

      if (
        body.close_time &&
        body.close_time !== "Z" &&
        body.close_time !== ""
      ) {
        upsertData.close_time = sanitizeTimestamp(body.close_time);
      }

      const { data, error } = await supabase
        .from("trades")
        .upsert(upsertData, {
          onConflict: "ticket",
          ignoreDuplicates: false, // merge updates
        })
        .select()
        .single();

      if (error) {
        fastify.log.error({ error }, "Failed to upsert trade");
        return reply.status(500).send({ error: error.message });
      }

      return reply.status(200).send({ success: true, trade: data });
    }
  );

  // GET /api/trades — list trades with filters
  fastify.get<{ Querystring: TradeFilters }>("/api/trades", async (request, reply) => {
    const { symbol, direction, from, to, result } = request.query;

    let query = supabase
      .from("trades")
      .select("*")
      .order("open_time", { ascending: false });

    if (symbol) {
      query = query.ilike("symbol", `%${symbol}%`);
    }

    if (direction && (direction === "BUY" || direction === "SELL")) {
      query = query.eq("direction", direction);
    }

    if (from) {
      query = query.gte("open_time", from);
    }

    if (to) {
      query = query.lte("open_time", to);
    }

    if (result === "win") {
      query = query.gt("profit", 0);
    } else if (result === "loss") {
      query = query.lte("profit", 0);
    }

    const { data, error } = await query;

    if (error) {
      fastify.log.error({ error }, "Failed to fetch trades");
      return reply.status(500).send({ error: error.message });
    }

    return reply.send({ trades: data ?? [], count: (data ?? []).length });
  });

  // GET /api/stats — trading statistics
  fastify.get("/api/stats", async (_request, reply) => {
    const { data, error } = await supabase
      .from("trades")
      .select("profit, swap, commission")
      .not("close_time", "is", null); // only closed trades

    if (error) {
      fastify.log.error({ error }, "Failed to fetch stats");
      return reply.status(500).send({ error: error.message });
    }

    const trades = data ?? [];
    const total_trades = trades.length;

    if (total_trades === 0) {
      const empty: TradeStats = {
        total_trades: 0,
        wins: 0,
        losses: 0,
        win_rate: 0,
        net_pnl: 0,
        avg_win: 0,
        avg_loss: 0,
        best_trade: 0,
        worst_trade: 0,
        risk_reward: 0,
        total_commission: 0,
        total_swap: 0,
      };
      return reply.send(empty);
    }

    const profits = trades.map((t) => t.profit as number);
    const wins = profits.filter((p) => p > 0);
    const losses = profits.filter((p) => p <= 0);

    const net_pnl = profits.reduce((a, b) => a + b, 0);
    const avg_win = wins.length > 0 ? wins.reduce((a, b) => a + b, 0) / wins.length : 0;
    const avg_loss =
      losses.length > 0
        ? Math.abs(losses.reduce((a, b) => a + b, 0) / losses.length)
        : 0;
    const risk_reward = avg_loss > 0 ? avg_win / avg_loss : 0;

    const total_commission = trades.reduce(
      (a, t) => a + ((t.commission as number) ?? 0),
      0
    );
    const total_swap = trades.reduce(
      (a, t) => a + ((t.swap as number) ?? 0),
      0
    );

    const stats: TradeStats = {
      total_trades,
      wins: wins.length,
      losses: losses.length,
      win_rate: total_trades > 0 ? (wins.length / total_trades) * 100 : 0,
      net_pnl: round2(net_pnl),
      avg_win: round2(avg_win),
      avg_loss: round2(avg_loss),
      best_trade: round2(Math.max(...profits)),
      worst_trade: round2(Math.min(...profits)),
      risk_reward: round2(risk_reward),
      total_commission: round2(total_commission),
      total_swap: round2(total_swap),
    };

    return reply.send(stats);
  });

  // DELETE /api/trades/:ticket
  fastify.delete<{ Params: { ticket: string } }>(
    "/api/trades/:ticket",
    async (request, reply) => {
      const ticket = parseInt(request.params.ticket, 10);

      if (isNaN(ticket)) {
        return reply.status(400).send({ error: "Invalid ticket number" });
      }

      const { error } = await supabase
        .from("trades")
        .delete()
        .eq("ticket", ticket);

      if (error) {
        fastify.log.error({ error }, "Failed to delete trade");
        return reply.status(500).send({ error: error.message });
      }

      return reply.send({ success: true, deleted_ticket: ticket });
    }
  );

  // GET /api/trades/chart — P&L per day for bar chart
  fastify.get("/api/trades/chart", async (_request, reply) => {
    const { data, error } = await supabase
      .from("trades")
      .select("close_time, profit")
      .not("close_time", "is", null)
      .order("close_time", { ascending: true });

    if (error) {
      return reply.status(500).send({ error: error.message });
    }

    // Group by date
    const byDate: Record<string, number> = {};
    for (const trade of data ?? []) {
      const date = (trade.close_time as string).slice(0, 10);
      byDate[date] = (byDate[date] ?? 0) + (trade.profit as number);
    }

    const chartData = Object.entries(byDate).map(([date, pnl]) => ({
      date,
      pnl: round2(pnl),
    }));

    return reply.send({ data: chartData });
  });
}

function sanitizeTimestamp(ts: string): string {
  // Convert "2024-01-15T10:30:00Z" style or similar
  if (!ts || ts === "Z" || ts === "") return new Date().toISOString();
  try {
    return new Date(ts).toISOString();
  } catch {
    return new Date().toISOString();
  }
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
