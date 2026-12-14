export type SignalDirection = 'LONG' | 'SHORT';

export type SignalTimeframe = '15m' | '1h' | '4h' | '1D';

export type SignalStatus = 'active' | 'hit_tp' | 'stopped_out';

export type SignalFilter = 'all' | SignalStatus;

/**
 * Struktura bazë e një sinjali tregtimi në CryptoPulse.
 */
export interface Signal {
  id: string;
  pair: string;
  direction: SignalDirection;
  entry: string;
  sl: string;
  tp1: string;
  tp2?: string;
  timeframe: SignalTimeframe;
  note: string;
  status: SignalStatus;
  createdAt: string;
}

/**
 * Të dhënat që plotësohen nga administratori gjatë krijimit të sinjalit.
 */
export interface SignalInput {
  pair: string;
  direction: SignalDirection;
  entry: string;
  sl: string;
  tp1: string;
  tp2?: string;
  timeframe: SignalTimeframe;
  note: string;
}

/**
 * Statistikat e llogaritura automatikisht për Track Record.
 */
export interface TrackRecordStats {
  total: number;
  active: number;
  closed: number;
  wins: number;
  losses: number;
  winRate: number | null;
}
