export type Quote = {
  symbol: string;
  shortName?: string;
  longName?: string;
  exchange?: string;
  currency?: string;
  price: number | null;
  change: number | null;
  changePct: number | null;
  prevClose?: number | null;
  open?: number | null;
  dayLow?: number | null;
  dayHigh?: number | null;
  volume?: number | null;
  avgVolume?: number | null;
  marketCap?: number | null;
  fiftyTwoWeekLow?: number | null;
  fiftyTwoWeekHigh?: number | null;
  trailingPE?: number | null;
  forwardPE?: number | null;
  trailingEps?: number | null;
  dividendYield?: number | null;
  beta?: number | null;
  sector?: string | null;
  industry?: string | null;
  marketState?: string;
  postMarketPrice?: number | null;
  postMarketChangePct?: number | null;
};

export type Candle = {
  date: string; // ISO
  open: number;
  high: number;
  low: number;
  close: number;
  adjClose?: number;
  volume: number;
};

export type AISignal = {
  id: string;
  symbol: string;
  createdAt: string;
  score: number; // 0-100
  rating: 'STRONG_BUY' | 'BUY' | 'HOLD' | 'AVOID';
  thesis: string;
  bullCase: string[];
  bearCase: string[];
  catalysts: string[];
  riskFactors: string[];
  priceTarget?: number | null;
  horizon?: string | null;
  confidence?: number | null; // 0-1
  technicalScore?: number | null;
  fundamentalsBrief?: string;
};

export type WatchlistItem = {
  symbol: string;
  addedAt: string;
  note?: string | null;
};

export type Position = {
  id: number;
  symbol: string;
  quantity: number;
  avgCost: number;
  openedAt: string;
  closedAt?: string | null;
  closePrice?: number | null;
  notes?: string | null;
};

export type Alert = {
  id: number;
  symbol: string;
  kind: 'PRICE_ABOVE' | 'PRICE_BELOW' | 'PCT_CHANGE' | 'RSI_ABOVE' | 'RSI_BELOW';
  threshold: number;
  active: 0 | 1;
  createdAt: string;
  triggeredAt?: string | null;
};
