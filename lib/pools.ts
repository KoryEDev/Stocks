// Client-safe pool definitions. Mirror the runtime in lib/scanner.ts.

export type PoolId =
  | 'curated'
  | 'sp500'
  | 'yahoo:most_actives'
  | 'yahoo:day_gainers'
  | 'yahoo:day_losers'
  | 'yahoo:undervalued_growth_stocks'
  | 'yahoo:growth_technology_stocks'
  | 'yahoo:aggressive_small_caps'
  | 'yahoo:most_shorted_stocks'
  | 'yahoo:undervalued_large_caps';

export const ALL_POOL_IDS: PoolId[] = [
  'curated',
  'sp500',
  'yahoo:most_actives',
  'yahoo:day_gainers',
  'yahoo:day_losers',
  'yahoo:undervalued_growth_stocks',
  'yahoo:growth_technology_stocks',
  'yahoo:aggressive_small_caps',
  'yahoo:most_shorted_stocks',
  'yahoo:undervalued_large_caps',
];

export const POOL_LABELS: Record<PoolId, string> = {
  curated: 'Core Universe (~130)',
  sp500: 'S&P 500 (~500)',
  'yahoo:most_actives': 'Most Active',
  'yahoo:day_gainers': "Today's Gainers",
  'yahoo:day_losers': "Today's Losers",
  'yahoo:undervalued_growth_stocks': 'Undervalued Growth',
  'yahoo:growth_technology_stocks': 'Growth Technology',
  'yahoo:aggressive_small_caps': 'Aggressive Small Caps',
  'yahoo:most_shorted_stocks': 'Most Shorted',
  'yahoo:undervalued_large_caps': 'Undervalued Large Caps',
};
