import 'server-only';
import { randomUUID } from 'node:crypto';
import { getDb } from './db';
import type { AISignal, Alert, Position, WatchlistItem } from './types';

// ---------- Watchlist ----------

export function listWatchlist(): WatchlistItem[] {
  const rows = getDb()
    .prepare('SELECT symbol, added_at AS addedAt, note FROM watchlist ORDER BY added_at DESC')
    .all() as WatchlistItem[];
  return rows;
}

export function addToWatchlist(symbol: string, note?: string): WatchlistItem {
  const sym = symbol.trim().toUpperCase();
  if (!sym) throw new Error('Symbol required');
  getDb()
    .prepare('INSERT OR IGNORE INTO watchlist (symbol, note) VALUES (?, ?)')
    .run(sym, note ?? null);
  if (note !== undefined) {
    getDb().prepare('UPDATE watchlist SET note = ? WHERE symbol = ?').run(note, sym);
  }
  return getDb()
    .prepare('SELECT symbol, added_at AS addedAt, note FROM watchlist WHERE symbol = ?')
    .get(sym) as WatchlistItem;
}

export function removeFromWatchlist(symbol: string): void {
  getDb().prepare('DELETE FROM watchlist WHERE symbol = ?').run(symbol.toUpperCase());
}

// ---------- Positions ----------

export function listPositions(includeClosed = false): Position[] {
  const sql = includeClosed
    ? 'SELECT id, symbol, quantity, avg_cost AS avgCost, opened_at AS openedAt, closed_at AS closedAt, close_price AS closePrice, notes FROM positions ORDER BY opened_at DESC'
    : 'SELECT id, symbol, quantity, avg_cost AS avgCost, opened_at AS openedAt, closed_at AS closedAt, close_price AS closePrice, notes FROM positions WHERE closed_at IS NULL ORDER BY opened_at DESC';
  return getDb().prepare(sql).all() as Position[];
}

export function openPosition(input: {
  symbol: string;
  quantity: number;
  price: number;
  notes?: string;
}): Position {
  const sym = input.symbol.trim().toUpperCase();
  if (!sym) throw new Error('Symbol required');
  if (input.quantity <= 0) throw new Error('Quantity must be > 0');
  if (input.price <= 0) throw new Error('Price must be > 0');
  const info = getDb()
    .prepare('INSERT INTO positions (symbol, quantity, avg_cost, notes) VALUES (?, ?, ?, ?)')
    .run(sym, input.quantity, input.price, input.notes ?? null);
  return getDb()
    .prepare(
      'SELECT id, symbol, quantity, avg_cost AS avgCost, opened_at AS openedAt, closed_at AS closedAt, close_price AS closePrice, notes FROM positions WHERE id = ?',
    )
    .get(info.lastInsertRowid) as Position;
}

export function closePosition(id: number, price: number): Position {
  if (price <= 0) throw new Error('Price must be > 0');
  getDb()
    .prepare(
      "UPDATE positions SET closed_at = datetime('now'), close_price = ? WHERE id = ? AND closed_at IS NULL",
    )
    .run(price, id);
  return getDb()
    .prepare(
      'SELECT id, symbol, quantity, avg_cost AS avgCost, opened_at AS openedAt, closed_at AS closedAt, close_price AS closePrice, notes FROM positions WHERE id = ?',
    )
    .get(id) as Position;
}

export function deletePosition(id: number): void {
  getDb().prepare('DELETE FROM positions WHERE id = ?').run(id);
}

// ---------- Signals ----------

type SignalRow = {
  id: string;
  symbol: string;
  created_at: string;
  score: number;
  rating: string;
  thesis: string;
  bull_case: string;
  bear_case: string;
  catalysts: string;
  risks: string;
  price_target: number | null;
  horizon: string | null;
  confidence: number | null;
  tech_score: number | null;
  fundamentals: string | null;
};

function rowToSignal(r: SignalRow): AISignal {
  return {
    id: r.id,
    symbol: r.symbol,
    createdAt: r.created_at,
    score: r.score,
    rating: r.rating as AISignal['rating'],
    thesis: r.thesis,
    bullCase: JSON.parse(r.bull_case || '[]'),
    bearCase: JSON.parse(r.bear_case || '[]'),
    catalysts: JSON.parse(r.catalysts || '[]'),
    riskFactors: JSON.parse(r.risks || '[]'),
    priceTarget: r.price_target,
    horizon: r.horizon,
    confidence: r.confidence,
    technicalScore: r.tech_score,
    fundamentalsBrief: r.fundamentals ?? undefined,
  };
}

export function recordSignal(s: Omit<AISignal, 'id' | 'createdAt'> & { id?: string; createdAt?: string }): AISignal {
  const id = s.id ?? randomUUID();
  const createdAt = s.createdAt ?? new Date().toISOString();
  getDb()
    .prepare(
      `INSERT INTO signals (id, symbol, created_at, score, rating, thesis, bull_case, bear_case, catalysts, risks, price_target, horizon, confidence, tech_score, fundamentals)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      id,
      s.symbol,
      createdAt,
      s.score,
      s.rating,
      s.thesis,
      JSON.stringify(s.bullCase ?? []),
      JSON.stringify(s.bearCase ?? []),
      JSON.stringify(s.catalysts ?? []),
      JSON.stringify(s.riskFactors ?? []),
      s.priceTarget ?? null,
      s.horizon ?? null,
      s.confidence ?? null,
      s.technicalScore ?? null,
      s.fundamentalsBrief ?? null,
    );
  return { ...s, id, createdAt } as AISignal;
}

export function listSignals(opts: { limit?: number; symbol?: string } = {}): AISignal[] {
  const limit = opts.limit ?? 50;
  let rows: SignalRow[];
  if (opts.symbol) {
    rows = getDb()
      .prepare('SELECT * FROM signals WHERE symbol = ? ORDER BY created_at DESC LIMIT ?')
      .all(opts.symbol.toUpperCase(), limit) as SignalRow[];
  } else {
    rows = getDb()
      .prepare('SELECT * FROM signals ORDER BY created_at DESC LIMIT ?')
      .all(limit) as SignalRow[];
  }
  return rows.map(rowToSignal);
}

export function getSignal(id: string): AISignal | null {
  const row = getDb().prepare('SELECT * FROM signals WHERE id = ?').get(id) as SignalRow | undefined;
  return row ? rowToSignal(row) : null;
}

// ---------- Alerts ----------

export function listAlerts(activeOnly = false): Alert[] {
  const sql = activeOnly
    ? 'SELECT id, symbol, kind, threshold, active, created_at AS createdAt, triggered_at AS triggeredAt FROM alerts WHERE active = 1 ORDER BY created_at DESC'
    : 'SELECT id, symbol, kind, threshold, active, created_at AS createdAt, triggered_at AS triggeredAt FROM alerts ORDER BY created_at DESC';
  return getDb().prepare(sql).all() as Alert[];
}

export function createAlert(input: {
  symbol: string;
  kind: Alert['kind'];
  threshold: number;
}): Alert {
  const info = getDb()
    .prepare('INSERT INTO alerts (symbol, kind, threshold) VALUES (?, ?, ?)')
    .run(input.symbol.toUpperCase(), input.kind, input.threshold);
  return getDb()
    .prepare(
      'SELECT id, symbol, kind, threshold, active, created_at AS createdAt, triggered_at AS triggeredAt FROM alerts WHERE id = ?',
    )
    .get(info.lastInsertRowid) as Alert;
}

export function deleteAlert(id: number): void {
  getDb().prepare('DELETE FROM alerts WHERE id = ?').run(id);
}

export function setAlertActive(id: number, active: boolean): void {
  getDb().prepare('UPDATE alerts SET active = ? WHERE id = ?').run(active ? 1 : 0, id);
}

export function markAlertTriggered(id: number): void {
  getDb()
    .prepare("UPDATE alerts SET triggered_at = datetime('now'), active = 0 WHERE id = ?")
    .run(id);
}

// ---------- Discovery / metrics ----------

export function startDiscoveryRun(universeN: number): number {
  const info = getDb()
    .prepare('INSERT INTO discovery_runs (universe_n) VALUES (?)')
    .run(universeN);
  return Number(info.lastInsertRowid);
}

export function finishDiscoveryRun(id: number, surfacedN: number, notes?: string): void {
  getDb()
    .prepare(
      "UPDATE discovery_runs SET finished_at = datetime('now'), surfaced_n = ?, notes = ? WHERE id = ?",
    )
    .run(surfacedN, notes ?? null, id);
}

export function lastDiscoveryRun(): {
  id: number;
  startedAt: string;
  finishedAt: string | null;
  universeN: number;
  surfacedN: number;
  notes: string | null;
} | null {
  const row = getDb()
    .prepare(
      'SELECT id, started_at AS startedAt, finished_at AS finishedAt, universe_n AS universeN, surfaced_n AS surfacedN, notes FROM discovery_runs ORDER BY id DESC LIMIT 1',
    )
    .get() as any;
  return row ?? null;
}

export function recordTrackedMetric(input: {
  symbol: string;
  price: number | null;
  changePct: number | null;
  volume: number | null;
  rsi14: number | null;
  techScore: number | null;
  momentum1m: number | null;
  momentum3m: number | null;
}): void {
  getDb()
    .prepare(
      `INSERT INTO tracked_metrics (symbol, price, change_pct, volume, rsi14, tech_score, momentum_1m, momentum_3m)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      input.symbol.toUpperCase(),
      input.price,
      input.changePct,
      input.volume,
      input.rsi14,
      input.techScore,
      input.momentum1m,
      input.momentum3m,
    );
}

export function latestTrackedMetric(symbol: string) {
  return getDb()
    .prepare(
      'SELECT * FROM tracked_metrics WHERE symbol = ? ORDER BY ts DESC LIMIT 1',
    )
    .get(symbol.toUpperCase());
}
