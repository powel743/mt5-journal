# MT5 Trade Journal

A fully automated trade journal for MetaTrader 5. Every trade you open and close is logged instantly — no manual entry. Data flows from MT5 → Render (backend) → Supabase (database) → Vercel (frontend dashboard).

```
MT5 EA ──HTTP POST──▶ Render API ──upsert──▶ Supabase
                                                  │
                      Vercel Dashboard ◀──GET──────┘
```

---

## Repository Structure

```
mt5-journal/
├── ea/
│   └── TradeJournalLogger.mq5   # MetaTrader 5 Expert Advisor
├── backend/
│   ├── src/
│   │   ├── index.ts             # Fastify server entry point
│   │   ├── routes.ts            # All API route handlers
│   │   ├── db.ts                # Supabase client
│   │   └── types.ts             # Shared TypeScript types
│   ├── package.json
│   ├── tsconfig.json
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── StatsCards.tsx   # KPI stat cards
│   │   │   ├── PnlChart.tsx     # Daily P&L bar chart
│   │   │   ├── FilterBar.tsx    # Symbol/direction/date filters
│   │   │   └── TradeTable.tsx   # Sortable trade history table
│   │   ├── hooks/
│   │   │   └── useData.ts       # Data-fetching hooks
│   │   ├── lib/
│   │   │   └── api.ts           # API client
│   │   └── pages/
│   │       └── Dashboard.tsx    # Main dashboard page
│   ├── vercel.json
│   └── .env.example
├── render.yaml                  # One-click Render deployment
├── pnpm-workspace.yaml
└── package.json
```

---

## Part 1 — Supabase Setup

### 1.1 Create the `trades` table

Run this SQL in your Supabase project's **SQL Editor**:

```sql
-- Create the trades table
CREATE TABLE public.trades (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket       BIGINT UNIQUE NOT NULL,         -- MT5 position ID (dedup key)
  deal_ticket  BIGINT,                          -- individual deal ticket
  symbol       TEXT NOT NULL,
  direction    TEXT NOT NULL CHECK (direction IN ('BUY', 'SELL')),
  volume       DOUBLE PRECISION NOT NULL DEFAULT 0,
  open_price   DOUBLE PRECISION NOT NULL DEFAULT 0,
  close_price  DOUBLE PRECISION,               -- NULL while trade is open
  open_time    TIMESTAMPTZ,
  close_time   TIMESTAMPTZ,                    -- NULL while trade is open
  profit       DOUBLE PRECISION NOT NULL DEFAULT 0,
  swap         DOUBLE PRECISION NOT NULL DEFAULT 0,
  commission   DOUBLE PRECISION NOT NULL DEFAULT 0,
  magic        INTEGER NOT NULL DEFAULT 0,
  comment      TEXT NOT NULL DEFAULT '',
  entry        TEXT,                            -- DEAL_ENTRY_IN / OUT
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Index for fast filtering
CREATE INDEX idx_trades_symbol    ON public.trades (symbol);
CREATE INDEX idx_trades_direction ON public.trades (direction);
CREATE INDEX idx_trades_open_time ON public.trades (open_time DESC);
CREATE INDEX idx_trades_close_time ON public.trades (close_time DESC);

-- Enable Row Level Security (disable for service key usage — already bypassed)
ALTER TABLE public.trades ENABLE ROW LEVEL SECURITY;

-- Allow the service role full access (used by the backend)
CREATE POLICY "service_role_all" ON public.trades
  FOR ALL TO service_role USING (true) WITH CHECK (true);
```

### 1.2 Get your Supabase credentials

1. Go to **Project Settings → API**
2. Copy:
   - `Project URL` → `SUPABASE_URL`
   - `service_role` secret key → `SUPABASE_SERVICE_KEY` *(keep secret — never expose in frontend)*

---

## Part 2 — Backend (Render)

### API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/health` | Health check |
| `POST` | `/api/trade-log` | Receive trade from EA (upserts by ticket) |
| `GET` | `/api/trades` | List trades (filterable) |
| `GET` | `/api/stats` | Aggregated statistics |
| `GET` | `/api/trades/chart` | Daily P&L for bar chart |
| `DELETE` | `/api/trades/:ticket` | Delete a trade by ticket |

#### `GET /api/trades` query params

| Param | Example | Description |
|-------|---------|-------------|
| `symbol` | `EURUSD` | Partial match, case-insensitive |
| `direction` | `BUY` or `SELL` | Exact match |
| `from` | `2024-01-01` | Open time ≥ date |
| `to` | `2024-12-31` | Open time ≤ date |
| `result` | `win` or `loss` | Profit > 0 or ≤ 0 |

### 2.1 Environment Variables

Create `backend/.env` (copy from `.env.example`):

```env
SUPABASE_URL=https://xxxxxxxxxxxx.supabase.co
SUPABASE_SERVICE_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
PORT=3000
NODE_ENV=development
```

### 2.2 Run locally

```bash
# From repo root
pnpm install
pnpm dev:backend

# Or from backend/ directly
cd backend
pnpm install
pnpm dev
```

API will be available at `http://localhost:3000`.

Test it:
```bash
curl http://localhost:3000/health
curl http://localhost:3000/api/stats
```

### 2.3 Deploy to Render

**Option A — One-click with render.yaml:**

1. Push this repo to GitHub
2. Go to [render.com](https://render.com) → **New → Blueprint**
3. Connect your GitHub repo — Render reads `render.yaml` automatically
4. Set the two secret env vars in the Render dashboard:
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_KEY`
5. Deploy — your API URL will be `https://mt5-trade-journal-api.onrender.com`

**Option B — Manual:**

1. Render → **New → Web Service**
2. Connect repo, set:
   - **Root Directory:** `backend`
   - **Build Command:** `pnpm install && pnpm build`
   - **Start Command:** `node dist/index.js`
3. Add env vars: `SUPABASE_URL`, `SUPABASE_SERVICE_KEY`, `PORT=3000`, `NODE_ENV=production`

> ⚠️ **Render free tier spins down after inactivity.** First request after sleep takes ~30s. Upgrade to Starter ($7/mo) for always-on.

---

## Part 3 — Frontend (Vercel)

### 3.1 Environment Variables

Create `frontend/.env.local` (copy from `.env.example`):

```env
VITE_API_URL=https://mt5-trade-journal-api.onrender.com
```

### 3.2 Run locally

```bash
# From repo root
pnpm dev:frontend

# Or from frontend/ directly
cd frontend
pnpm install
pnpm dev
```

Dashboard at `http://localhost:5173`.

### 3.3 Deploy to Vercel

**Option A — Vercel CLI:**

```bash
cd frontend
npx vercel
# Follow prompts, set VITE_API_URL when asked for environment variables
```

**Option B — Vercel Dashboard:**

1. [vercel.com](https://vercel.com) → **New Project** → Import your GitHub repo
2. Set **Root Directory** to `frontend`
3. Add Environment Variable:
   - `VITE_API_URL` = `https://mt5-trade-journal-api.onrender.com`
4. Deploy — your dashboard URL will be `https://mt5-journal.vercel.app`

---

## Part 4 — MetaTrader 5 EA Setup

### 4.1 Install the EA

1. In MT5: **File → Open Data Folder**
2. Navigate to `MQL5/Experts/`
3. Copy `ea/TradeJournalLogger.mq5` into that folder
4. Back in MT5: **Navigator → Expert Advisors → Refresh**
5. You should see `TradeJournalLogger` appear

### 4.2 Whitelist the Render URL

This is **required** for `WebRequest()` to work:

1. MT5: **Tools → Options → Expert Advisors**
2. Check ✅ **Allow WebRequest for listed URL:**
3. Click **+** and add your full Render URL:
   ```
   https://mt5-trade-journal-api.onrender.com
   ```
4. Click **OK**

### 4.3 Attach the EA to a chart

1. Open any chart (e.g. EURUSD H1)
2. Drag `TradeJournalLogger` from the Navigator onto the chart
3. In the EA settings dialog:
   - **WebhookURL:** `https://mt5-trade-journal-api.onrender.com/api/trade-log`
   - **MagicFilter:** `0` (log all EAs) or a specific magic number
   - **LogOnOpen:** `true` (also send when trades open, not just close)
   - **BackfillHistory:** `true` (sync all past closed trades on startup)
4. ✅ Enable **"Allow live trading"**
5. Click **OK**

The smiley face on the chart corner should be **green** (not grey/red).

### 4.4 Verify it's working

In MT5: **View → Experts tab** — you should see:
```
TradeJournalLogger initialized. Webhook: https://...
Backfilling trade history...
Backfill complete. Sent N closed trades out of N positions.
```

After any trade opens or closes, you'll see:
```
Trade logged successfully [HTTP 200]: {"success":true,"trade":{...}}
```

### 4.5 Troubleshooting

| Problem | Fix |
|---------|-----|
| `WebRequest failed. Error: 4014` | URL not whitelisted — see step 4.2 |
| `WebRequest failed. Error: 4060` | EA "Allow live trading" not enabled |
| `HTTP 500` response | Check Render logs; likely missing Supabase env vars |
| Smiley is grey | "Algo trading" master button is off (toolbar) |
| No backfill | Check that account history is loaded (History tab → right-click → All History) |

---

## Environment Variables Summary

### Backend (`backend/.env`)

| Variable | Description | Required |
|----------|-------------|----------|
| `SUPABASE_URL` | Your Supabase project URL | ✅ |
| `SUPABASE_SERVICE_KEY` | Supabase service_role secret key | ✅ |
| `PORT` | Server port (default: 3000) | Optional |
| `NODE_ENV` | `development` or `production` | Optional |

### Frontend (`frontend/.env.local`)

| Variable | Description | Required |
|----------|-------------|----------|
| `VITE_API_URL` | Full URL of your Render backend | ✅ |

### MT5 EA (Input Parameters)

| Parameter | Default | Description |
|-----------|---------|-------------|
| `WebhookURL` | `https://your-app.onrender.com/api/trade-log` | Backend endpoint |
| `MagicFilter` | `0` | Log only this magic number (0 = all) |
| `LogOnOpen` | `true` | Send payload when trade opens |
| `BackfillHistory` | `true` | Sync history on EA start |

---

## Dashboard Features

- **Stats cards:** Total trades, Win Rate, Net P&L, Avg Win, Avg Loss, Risk/Reward ratio
- **Daily P&L chart:** Bar chart (green = profitable day, red = loss day)
- **Trade history table:**
  - Sort by any column
  - Filter by symbol, direction (BUY/SELL), result (win/loss), date range
  - Live/closed trade status indicator
  - Delete button with confirmation (double-click safety)
- All data is **read-only from the frontend** — MT5 is the single source of truth

---

## Tech Stack

| Layer | Tech |
|-------|------|
| EA | MQL5 (MetaTrader 5) |
| Backend | Fastify, TypeScript strict, Node 20 |
| Database | Supabase (PostgreSQL) |
| Frontend | React 18, Vite, Tailwind CSS, Recharts |
| Package manager | pnpm (monorepo with workspaces) |
| Backend hosting | Render |
| Frontend hosting | Vercel |
