import 'server-only';
import path from 'node:path';
import fs from 'node:fs';
import Database from 'better-sqlite3';

let _db: Database.Database | null = null;

export function getDb(): Database.Database {
  if (_db) return _db;
  const dir = path.join(process.cwd(), 'data');
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, 'alpha.db');
  const db = new Database(file);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  migrate(db);
  _db = db;
  return db;
}

function migrate(db: Database.Database) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS watchlist (
      symbol     TEXT PRIMARY KEY,
      added_at   TEXT NOT NULL DEFAULT (datetime('now')),
      note       TEXT
    );

    CREATE TABLE IF NOT EXISTS positions (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      symbol      TEXT NOT NULL,
      quantity    REAL NOT NULL,
      avg_cost    REAL NOT NULL,
      opened_at   TEXT NOT NULL DEFAULT (datetime('now')),
      closed_at   TEXT,
      close_price REAL,
      notes       TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_positions_symbol ON positions(symbol);
    CREATE INDEX IF NOT EXISTS idx_positions_open ON positions(closed_at);

    CREATE TABLE IF NOT EXISTS signals (
      id            TEXT PRIMARY KEY,
      symbol        TEXT NOT NULL,
      created_at    TEXT NOT NULL DEFAULT (datetime('now')),
      score         INTEGER NOT NULL,
      rating        TEXT NOT NULL,
      thesis        TEXT NOT NULL,
      bull_case     TEXT NOT NULL,
      bear_case     TEXT NOT NULL,
      catalysts     TEXT NOT NULL,
      risks         TEXT NOT NULL,
      price_target  REAL,
      horizon       TEXT,
      confidence    REAL,
      tech_score    INTEGER,
      fundamentals  TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_signals_created ON signals(created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_signals_symbol ON signals(symbol, created_at DESC);

    CREATE TABLE IF NOT EXISTS alerts (
      id            INTEGER PRIMARY KEY AUTOINCREMENT,
      symbol        TEXT NOT NULL,
      kind          TEXT NOT NULL,
      threshold     REAL NOT NULL,
      active        INTEGER NOT NULL DEFAULT 1,
      created_at    TEXT NOT NULL DEFAULT (datetime('now')),
      triggered_at  TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_alerts_active ON alerts(active);

    CREATE TABLE IF NOT EXISTS discovery_runs (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      started_at  TEXT NOT NULL DEFAULT (datetime('now')),
      finished_at TEXT,
      universe_n  INTEGER NOT NULL,
      surfaced_n  INTEGER NOT NULL DEFAULT 0,
      notes       TEXT
    );

    CREATE TABLE IF NOT EXISTS tracked_metrics (
      symbol       TEXT NOT NULL,
      ts           TEXT NOT NULL DEFAULT (datetime('now')),
      price        REAL,
      change_pct   REAL,
      volume       REAL,
      rsi14        REAL,
      tech_score   INTEGER,
      momentum_1m  REAL,
      momentum_3m  REAL,
      PRIMARY KEY (symbol, ts)
    );
    CREATE INDEX IF NOT EXISTS idx_tracked_symbol ON tracked_metrics(symbol, ts DESC);

    -- AI autonomous paper-trading account: a single row keeps cash + base capital.
    CREATE TABLE IF NOT EXISTS ai_account (
      id            INTEGER PRIMARY KEY CHECK (id = 1),
      cash          REAL NOT NULL,
      base_capital  REAL NOT NULL,
      max_positions INTEGER NOT NULL DEFAULT 12,
      created_at    TEXT NOT NULL DEFAULT (datetime('now')),
      last_run_at   TEXT
    );

    CREATE TABLE IF NOT EXISTS ai_positions (
      id            INTEGER PRIMARY KEY AUTOINCREMENT,
      symbol        TEXT NOT NULL,
      quantity      REAL NOT NULL,
      avg_cost      REAL NOT NULL,
      opened_at     TEXT NOT NULL DEFAULT (datetime('now')),
      closed_at     TEXT,
      close_price   REAL,
      close_reason  TEXT,
      strategy_id   TEXT,
      thesis        TEXT,
      price_target  REAL,
      stop_loss     REAL,
      peak_price    REAL,
      signal_id     TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_ai_pos_open ON ai_positions(closed_at);
    CREATE INDEX IF NOT EXISTS idx_ai_pos_symbol ON ai_positions(symbol);

    CREATE TABLE IF NOT EXISTS ai_actions (
      id            INTEGER PRIMARY KEY AUTOINCREMENT,
      ts            TEXT NOT NULL DEFAULT (datetime('now')),
      kind          TEXT NOT NULL,        -- BUY | SELL | SKIP | ERROR | RUN_START | RUN_END
      symbol        TEXT,
      quantity      REAL,
      price         REAL,
      reason        TEXT,
      strategy_id   TEXT,
      pl            REAL
    );
    CREATE INDEX IF NOT EXISTS idx_ai_actions_ts ON ai_actions(ts DESC);
  `);

  // Seed account row with default $100k paper capital.
  const exists = db.prepare('SELECT id FROM ai_account WHERE id = 1').get();
  if (!exists) {
    db.prepare(
      'INSERT INTO ai_account (id, cash, base_capital, max_positions) VALUES (1, 100000, 100000, 12)',
    ).run();
  }
}
