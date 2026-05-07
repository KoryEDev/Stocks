import 'server-only';
import { getDb } from './db';
import { STRATEGIES, STRATEGIES_BY_ID } from './strategies';
import { getQuotes } from './market';
import { resolvePool } from './scanner';
import { getSnapshot, getSnapshots } from './snapshot';

export type AiAccount = {
  cash: number;
  baseCapital: number;
  maxPositions: number;
  createdAt: string;
  lastRunAt: string | null;
};

export type AiPosition = {
  id: number;
  symbol: string;
  quantity: number;
  avgCost: number;
  openedAt: string;
  closedAt: string | null;
  closePrice: number | null;
  closeReason: string | null;
  strategyId: string | null;
  thesis: string | null;
  priceTarget: number | null;
  stopLoss: number | null;
  peakPrice: number | null;
  signalId: string | null;
};

export type AiAction = {
  id: number;
  ts: string;
  kind: 'BUY' | 'SELL' | 'SKIP' | 'ERROR' | 'RUN_START' | 'RUN_END';
  symbol: string | null;
  quantity: number | null;
  price: number | null;
  reason: string | null;
  strategyId: string | null;
  pl: number | null;
};

export type AiPortfolioState = {
  account: AiAccount;
  positions: (AiPosition & {
    currentPrice: number | null;
    marketValue: number | null;
    costBasis: number;
    pl: number | null;
    plPct: number | null;
    daysHeld: number;
  })[];
  summary: {
    openCount: number;
    totalCostBasis: number;
    totalMarketValue: number;
    cash: number;
    equity: number;             // cash + market value of open positions
    totalReturnPct: number;     // (equity - baseCapital) / baseCapital
    realizedPl: number;         // sum of closed pnl
    unrealizedPl: number;
  };
  recentActions: AiAction[];
};

// ---------- Repo ----------

function getAccount(): AiAccount {
  const row = getDb()
    .prepare(
      'SELECT cash, base_capital AS baseCapital, max_positions AS maxPositions, created_at AS createdAt, last_run_at AS lastRunAt FROM ai_account WHERE id = 1',
    )
    .get() as AiAccount;
  return row;
}

function setAccountCash(cash: number) {
  getDb().prepare('UPDATE ai_account SET cash = ? WHERE id = 1').run(cash);
}

function touchLastRun() {
  getDb().prepare("UPDATE ai_account SET last_run_at = datetime('now') WHERE id = 1").run();
}

function listPositions(includeClosed = false): AiPosition[] {
  const sql = includeClosed
    ? `SELECT id, symbol, quantity, avg_cost AS avgCost, opened_at AS openedAt, closed_at AS closedAt,
              close_price AS closePrice, close_reason AS closeReason, strategy_id AS strategyId,
              thesis, price_target AS priceTarget, stop_loss AS stopLoss, peak_price AS peakPrice, signal_id AS signalId
         FROM ai_positions ORDER BY opened_at DESC`
    : `SELECT id, symbol, quantity, avg_cost AS avgCost, opened_at AS openedAt, closed_at AS closedAt,
              close_price AS closePrice, close_reason AS closeReason, strategy_id AS strategyId,
              thesis, price_target AS priceTarget, stop_loss AS stopLoss, peak_price AS peakPrice, signal_id AS signalId
         FROM ai_positions WHERE closed_at IS NULL ORDER BY opened_at DESC`;
  return getDb().prepare(sql).all() as AiPosition[];
}

function logAction(input: Omit<AiAction, 'id' | 'ts'>) {
  getDb()
    .prepare(
      'INSERT INTO ai_actions (kind, symbol, quantity, price, reason, strategy_id, pl) VALUES (?, ?, ?, ?, ?, ?, ?)',
    )
    .run(
      input.kind,
      input.symbol,
      input.quantity,
      input.price,
      input.reason,
      input.strategyId,
      input.pl,
    );
}

function recentActions(limit = 50): AiAction[] {
  return getDb()
    .prepare(
      'SELECT id, ts, kind, symbol, quantity, price, reason, strategy_id AS strategyId, pl FROM ai_actions ORDER BY ts DESC LIMIT ?',
    )
    .all(limit) as AiAction[];
}

function updatePeakPrice(id: number, peakPrice: number) {
  getDb().prepare('UPDATE ai_positions SET peak_price = ? WHERE id = ?').run(peakPrice, id);
}

function recordClose(id: number, price: number, reason: string) {
  getDb()
    .prepare(
      "UPDATE ai_positions SET closed_at = datetime('now'), close_price = ?, close_reason = ? WHERE id = ?",
    )
    .run(price, reason, id);
}

function recordOpen(input: {
  symbol: string;
  quantity: number;
  avgCost: number;
  strategyId: string;
  thesis: string;
  priceTarget: number | null;
  stopLoss: number;
  peakPrice: number;
}): number {
  const info = getDb()
    .prepare(
      `INSERT INTO ai_positions (symbol, quantity, avg_cost, strategy_id, thesis, price_target, stop_loss, peak_price)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      input.symbol,
      input.quantity,
      input.avgCost,
      input.strategyId,
      input.thesis,
      input.priceTarget,
      input.stopLoss,
      input.peakPrice,
    );
  return Number(info.lastInsertRowid);
}

// ---------- Public state read ----------

export async function getPortfolioState(): Promise<AiPortfolioState> {
  const account = getAccount();
  const open = listPositions(false);
  const closed = listPositions(true).filter((p) => p.closedAt);

  const symbols = Array.from(new Set(open.map((p) => p.symbol)));
  const quotes = symbols.length ? await getQuotes(symbols) : [];
  const priceBy = new Map(quotes.map((q) => [q.symbol, q.price ?? null]));

  const positions = open.map((p) => {
    const cur = priceBy.get(p.symbol) ?? null;
    const cost = p.avgCost * p.quantity;
    const value = cur != null ? cur * p.quantity : null;
    const pl = value != null ? value - cost : null;
    const plPct = pl != null && cost > 0 ? pl / cost : null;
    const daysHeld = Math.max(
      0,
      Math.round((Date.now() - new Date(p.openedAt + 'Z').getTime()) / 86400000),
    );
    return {
      ...p,
      currentPrice: cur,
      marketValue: value,
      costBasis: cost,
      pl,
      plPct,
      daysHeld,
    };
  });

  let totalCost = 0;
  let totalValue = 0;
  let unrealized = 0;
  for (const p of positions) {
    totalCost += p.costBasis;
    if (p.marketValue != null) totalValue += p.marketValue;
    if (p.pl != null) unrealized += p.pl;
  }

  let realized = 0;
  for (const p of closed) {
    if (p.closePrice != null) realized += (p.closePrice - p.avgCost) * p.quantity;
  }

  const equity = account.cash + totalValue;

  return {
    account,
    positions,
    summary: {
      openCount: positions.length,
      totalCostBasis: totalCost,
      totalMarketValue: totalValue,
      cash: account.cash,
      equity,
      totalReturnPct: account.baseCapital > 0 ? (equity - account.baseCapital) / account.baseCapital : 0,
      realizedPl: realized,
      unrealizedPl: unrealized,
    },
    recentActions: recentActions(40),
  };
}

// ---------- Manager logic ----------

let _running = false;
export function isManagerRunning() {
  return _running;
}

export type RebalanceResult = {
  buys: { symbol: string; qty: number; price: number; strategy: string; reason: string }[];
  sells: { symbol: string; qty: number; price: number; reason: string; pl: number }[];
  skipped: number;
};

/**
 * Run the autonomous AI Portfolio manager once.
 *
 * Flow:
 *   1. Mark positions to market, update peak prices.
 *   2. Apply exit rules (stop loss, trailing stop, target, time stop, broken thesis).
 *   3. Hunt for new entries: scan strategies, score candidates, allocate equal-weight slots.
 */
export async function runManager(opts: { reserveCashPct?: number } = {}): Promise<RebalanceResult> {
  if (_running) throw new Error('Manager already running');
  _running = true;

  const result: RebalanceResult = { buys: [], sells: [], skipped: 0 };
  logAction({ kind: 'RUN_START', symbol: null, quantity: null, price: null, reason: null, strategyId: null, pl: null });

  try {
    let account = getAccount();
    let cash = account.cash;
    const reserveCashPct = opts.reserveCashPct ?? 0.05; // keep 5% in cash for opportunities

    // ---- Step 1 + 2: manage existing positions ----
    const open = listPositions(false);
    if (open.length) {
      const symbols = Array.from(new Set(open.map((p) => p.symbol)));
      const quotes = await getQuotes(symbols);
      const priceBy = new Map(quotes.map((q) => [q.symbol, q.price ?? null]));

      for (const pos of open) {
        const cur = priceBy.get(pos.symbol);
        if (cur == null) continue;
        const peak = Math.max(pos.peakPrice ?? pos.avgCost, cur);
        if (peak !== pos.peakPrice) updatePeakPrice(pos.id, peak);

        const ret = (cur - pos.avgCost) / pos.avgCost;
        const drawdownFromPeak = peak > 0 ? (cur - peak) / peak : 0;
        const daysHeld =
          (Date.now() - new Date(pos.openedAt + 'Z').getTime()) / 86400000;

        let exitReason: string | null = null;
        // Hard stop loss
        if (pos.stopLoss != null && cur <= pos.stopLoss) exitReason = 'Stop loss hit';
        // Price target reached
        else if (pos.priceTarget != null && cur >= pos.priceTarget) exitReason = 'Price target reached';
        // Trailing stop after a 10% gain: -8% from peak
        else if (ret > 0.10 && drawdownFromPeak <= -0.08)
          exitReason = `Trailing stop ${(drawdownFromPeak * 100).toFixed(1)}% from peak`;
        // Time stop: 90 days held with no gain
        else if (daysHeld > 90 && ret < 0.02) exitReason = 'Time stop (90d, no gain)';

        // Strategy-broken check: re-evaluate snapshot vs original thesis.
        if (!exitReason && pos.strategyId) {
          try {
            const snap = await getSnapshot(pos.symbol);
            if (snap) {
              // If technical score collapsed below 35, exit.
              if (snap.metrics.techScore < 35 && ret < -0.04)
                exitReason = 'Trend broke (tech score < 35)';
            }
          } catch {}
        }

        if (exitReason) {
          recordClose(pos.id, cur, exitReason);
          const pl = (cur - pos.avgCost) * pos.quantity;
          cash += cur * pos.quantity;
          logAction({
            kind: 'SELL',
            symbol: pos.symbol,
            quantity: pos.quantity,
            price: cur,
            reason: exitReason,
            strategyId: pos.strategyId,
            pl,
          });
          result.sells.push({ symbol: pos.symbol, qty: pos.quantity, price: cur, reason: exitReason, pl });
        }
      }
    }

    // Persist cash after exits.
    setAccountCash(cash);

    // ---- Step 3: hunt for new entries ----
    const stillOpen = listPositions(false);
    const slotsAvailable = Math.max(0, account.maxPositions - stillOpen.length);

    if (slotsAvailable > 0 && cash > 200) {
      const candidates = await harvestCandidates(stillOpen.map((p) => p.symbol));
      // Take the best-scoring across strategies, dedup by symbol.
      const seen = new Set<string>(stillOpen.map((p) => p.symbol));
      const ordered = candidates
        .filter((c) => !seen.has(c.symbol))
        .sort((a, b) => b.score - a.score);

      const targetSlotSize = (cash * (1 - reserveCashPct)) / Math.max(1, slotsAvailable);

      for (const c of ordered) {
        if (slotsAvailable <= 0) break;
        if (cash < targetSlotSize * 0.5) break;
        if (c.price == null || c.price <= 0) continue;

        const allocate = Math.min(targetSlotSize, cash * (1 - reserveCashPct));
        const qty = Math.floor(allocate / c.price);
        if (qty <= 0) continue;
        const cost = qty * c.price;
        if (cost > cash) continue;

        const stop = +(c.price * 0.85).toFixed(2);   // -15% hard stop
        const target = c.priceTarget ?? +(c.price * 1.25).toFixed(2);

        const id = recordOpen({
          symbol: c.symbol,
          quantity: qty,
          avgCost: c.price,
          strategyId: c.strategyId,
          thesis: c.thesis,
          priceTarget: target,
          stopLoss: stop,
          peakPrice: c.price,
        });
        cash -= cost;
        seen.add(c.symbol);
        logAction({
          kind: 'BUY',
          symbol: c.symbol,
          quantity: qty,
          price: c.price,
          reason: c.thesis,
          strategyId: c.strategyId,
          pl: null,
        });
        result.buys.push({ symbol: c.symbol, qty, price: c.price, strategy: c.strategyId, reason: c.thesis });

        // Persist incremental cash so a crash mid-loop preserves state.
        setAccountCash(cash);
      }
    }

    setAccountCash(cash);
    touchLastRun();
    logAction({ kind: 'RUN_END', symbol: null, quantity: null, price: null, reason: `${result.buys.length} buys / ${result.sells.length} sells`, strategyId: null, pl: null });
  } catch (err: any) {
    logAction({ kind: 'ERROR', symbol: null, quantity: null, price: null, reason: err?.message ?? 'unknown', strategyId: null, pl: null });
    throw err;
  } finally {
    _running = false;
  }

  return result;
}

type Candidate = {
  symbol: string;
  price: number | null;
  score: number;
  strategyId: string;
  thesis: string;
  priceTarget: number | null;
};

/**
 * Harvest candidates by evaluating multiple strategies against a shared snapshot pool.
 * Strategies cross-vote — a symbol matched by 2+ strategies gets bonus weight.
 */
async function harvestCandidates(excludeSymbols: string[]): Promise<Candidate[]> {
  // Combine pools we want to consider. Bias toward broader S&P 500 + a few themes.
  const pools: Parameters<typeof resolvePool>[0][] = ['sp500', 'curated'];
  const tickerSet = new Set<string>();
  for (const p of pools) {
    const list = await resolvePool(p, 200);
    for (const t of list) tickerSet.add(t);
  }
  for (const s of excludeSymbols) tickerSet.delete(s);

  // Cheap quote pre-filter (any prefilter from strategies must be true for at least one)
  const all = Array.from(tickerSet);
  const quotes = await getQuotes(all);
  const survivors = quotes.filter((q) => {
    return STRATEGIES.some((strat) => (strat.prefilter ? strat.prefilter(q) : true));
  });
  const focusSymbols = survivors.slice(0, 60).map((q) => q.symbol);

  const snaps = await getSnapshots(focusSymbols, { concurrency: 5 });

  const byKey = new Map<string, Candidate>(); // dedup by symbol; keep best score
  for (const snap of snaps) {
    const triggered: { stratId: string; score: number; reasons: string[] }[] = [];
    for (const strat of STRATEGIES) {
      if (!strat.match(snap)) continue;
      const sc = strat.score(snap);
      const reasons = strat.reasons(snap);
      triggered.push({ stratId: strat.id, score: sc, reasons });
    }
    if (triggered.length === 0) continue;

    triggered.sort((a, b) => b.score - a.score);
    const top = triggered[0];
    // Multi-strategy bonus
    const bonus = Math.min(20, (triggered.length - 1) * 6);
    const score = Math.min(100, top.score + bonus);
    const stratNames = triggered
      .slice(0, 3)
      .map((t) => STRATEGIES_BY_ID[t.stratId]?.name ?? t.stratId);

    const thesis =
      `${stratNames.join(' + ')} — ` + top.reasons.slice(0, 2).join('; ');
    const price = snap.quote.price ?? null;
    const pt = snap.metrics.analystTargetMean ?? null;
    const cand: Candidate = {
      symbol: snap.symbol,
      price,
      score,
      strategyId: top.stratId,
      thesis,
      priceTarget: pt && price && pt > price ? pt : (price ? +(price * 1.25).toFixed(2) : null),
    };
    byKey.set(snap.symbol, cand);
  }
  return Array.from(byKey.values());
}

// ---------- Admin: reset / configure ----------

export function resetAccount(baseCapital = 100000, maxPositions = 12) {
  const db = getDb();
  db.prepare('DELETE FROM ai_positions').run();
  db.prepare('DELETE FROM ai_actions').run();
  db.prepare(
    "UPDATE ai_account SET cash = ?, base_capital = ?, max_positions = ?, last_run_at = NULL, created_at = datetime('now') WHERE id = 1",
  ).run(baseCapital, baseCapital, maxPositions);
}

export function configureAccount(input: { baseCapital?: number; maxPositions?: number }) {
  const acct = getAccount();
  const base = input.baseCapital ?? acct.baseCapital;
  const max = input.maxPositions ?? acct.maxPositions;
  // Adjust cash by the same delta as base capital (only when no positions held).
  const open = listPositions(false);
  if (open.length === 0) {
    getDb().prepare('UPDATE ai_account SET cash = ?, base_capital = ?, max_positions = ? WHERE id = 1').run(base, base, max);
  } else {
    getDb().prepare('UPDATE ai_account SET max_positions = ? WHERE id = 1').run(max);
  }
}
