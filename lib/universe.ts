// Curated universe used by the discovery engine and screener defaults.
// Mix of mega-caps, growth, defensives, and high-beta names so the AI has a
// diverse pool to evaluate. Users can override via DISCOVERY_UNIVERSE env.

export const DEFAULT_UNIVERSE: string[] = [
  // Mega-cap tech
  'AAPL', 'MSFT', 'NVDA', 'GOOGL', 'AMZN', 'META', 'TSLA', 'AVGO', 'ORCL', 'CRM',
  'ADBE', 'AMD', 'NFLX', 'INTC', 'QCOM', 'TXN', 'CSCO', 'IBM', 'NOW', 'PANW',
  // Semis & hardware
  'ASML', 'TSM', 'ARM', 'MU', 'LRCX', 'AMAT', 'KLAC', 'MRVL', 'ON', 'SMCI',
  // Comms & internet
  'DIS', 'CMCSA', 'VZ', 'T', 'NFLX', 'SPOT', 'UBER', 'ABNB', 'SHOP', 'SNOW',
  // Financials
  'JPM', 'BAC', 'WFC', 'C', 'GS', 'MS', 'BLK', 'SCHW', 'AXP', 'V', 'MA', 'PYPL',
  'COIN', 'HOOD', 'KKR', 'BX',
  // Healthcare
  'UNH', 'JNJ', 'LLY', 'PFE', 'MRK', 'ABBV', 'TMO', 'DHR', 'ABT', 'ISRG',
  'REGN', 'VRTX', 'GILD', 'AMGN', 'BMY',
  // Consumer
  'WMT', 'COST', 'HD', 'LOW', 'TGT', 'NKE', 'SBUX', 'MCD', 'KO', 'PEP',
  'PG', 'CL', 'KHC',
  // Energy & industrials
  'XOM', 'CVX', 'COP', 'SLB', 'OXY', 'CAT', 'DE', 'BA', 'GE', 'HON', 'LMT',
  'RTX', 'NOC', 'UPS', 'FDX',
  // High-beta / momentum
  'PLTR', 'NET', 'DDOG', 'CRWD', 'ZS', 'MDB', 'SNAP', 'PINS', 'RBLX',
  'SOFI', 'AFRM',
  // ETFs for context
  'SPY', 'QQQ', 'IWM', 'DIA', 'VTI',
];

export const INDEX_TICKERS = ['^GSPC', '^IXIC', '^DJI', '^RUT', '^VIX'];

export function getUniverse(): string[] {
  const env = process.env.DISCOVERY_UNIVERSE;
  if (env && env.trim()) {
    return Array.from(
      new Set(
        env
          .split(',')
          .map((s) => s.trim().toUpperCase())
          .filter(Boolean),
      ),
    );
  }
  return Array.from(new Set(DEFAULT_UNIVERSE));
}
