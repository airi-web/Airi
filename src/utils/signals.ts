import type {Signal, SignalStatus, TrackRecordStats} from '../types/signal';

export const SIGNALS_STORAGE_KEY = 'cryptopulse_signals_v1';
const SIGNALS_INIT_KEY = 'cryptopulse_initialized_v1';

/**
 * Lexon sinjalet e ruajtura lokalisht (cache offline) në mënyrë të sigurt.
 */
export function loadSignalsFromStorage(): Signal[] {
  if (typeof window === 'undefined') return [];

  try {
    const raw = window.localStorage.getItem(SIGNALS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed as Signal[];
      }
    }
    return [];
  } catch {
    return [];
  }
}

/**
 * Ruan listën e sinjaleve në localStorage për qasje të shpejtë dhe offline.
 */
export function saveSignalsToStorage(signals: Signal[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SIGNALS_STORAGE_KEY, JSON.stringify(signals));
    window.localStorage.setItem(SIGNALS_INIT_KEY, 'true');
  } catch {
    // Injorojmë gabimet e kuotës në modalitet privat
  }
}

/**
 * Rendit sinjalet: sinjalet aktive gjithmonë në krye (më të rejat të parat),
 * pastaj sinjalet e mbyllura sipas kohës së krijimit.
 */
export function sortSignals(signals: Signal[]): Signal[] {
  return [...signals].sort((a, b) => {
    const aActive = a.status === 'active' ? 1 : 0;
    const bActive = b.status === 'active' ? 1 : 0;
    if (aActive !== bActive) {
      return bActive - aActive;
    }
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });
}

/**
 * Llogarit automatikisht Track Record (Total, Aktive, Win Rate).
 */
export function calculateTrackRecord(signals: Signal[]): TrackRecordStats {
  const total = signals.length;
  let active = 0;
  let wins = 0;
  let losses = 0;

  for (const signal of signals) {
    if (signal.status === 'active') active += 1;
    else if (signal.status === 'hit_tp') wins += 1;
    else if (signal.status === 'stopped_out') losses += 1;
  }

  const closed = wins + losses;
  const winRate = closed > 0 ? Math.round((wins / closed) * 100) : null;

  return {total, active, closed, wins, losses, winRate};
}

/**
 * Llogarit raportin Risk/Reward (R:R) bazuar në Entry, SL dhe TP.
 */
export function calculateRiskReward(
  entryRaw: string,
  slRaw: string,
  tpRaw: string
): string | null {
  const entry = parseFloat(entryRaw.replace(/,/g, ''));
  const sl = parseFloat(slRaw.replace(/,/g, ''));
  const tp = parseFloat(tpRaw.replace(/,/g, ''));

  if (!Number.isFinite(entry) || !Number.isFinite(sl) || !Number.isFinite(tp)) {
    return null;
  }

  const risk = Math.abs(entry - sl);
  const reward = Math.abs(tp - entry);
  if (risk <= 0 || reward <= 0) return null;

  const ratio = reward / risk;
  return `1:${ratio >= 10 ? ratio.toFixed(1) : ratio.toFixed(2).replace(/\.00$/, '')}`;
}

/**
 * Përkthimi i statusit të sinjalit në etiketë të qartë për përdoruesin.
 */
export function getStatusLabel(status: SignalStatus): string {
  switch (status) {
    case 'active':
      return 'Aktiv';
    case 'hit_tp':
      return 'Hit TP';
    case 'stopped_out':
      return 'Stopped Out';
  }
}

/**
 * Formaton kohën e krijimit në shqip në mënyrë të lexueshme.
 */
export function formatSignalTime(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';

  const diffMs = Date.now() - date.getTime();
  const diffMin = Math.floor(diffMs / 60000);

  if (diffMin < 1) return 'Tani';
  if (diffMin < 60) return `${diffMin} min më parë`;

  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours} orë më parë`;

  const months = [
    'Jan',
    'Shk',
    'Mar',
    'Pri',
    'Maj',
    'Qer',
    'Kor',
    'Gus',
    'Sht',
    'Tet',
    'Nën',
    'Dhj',
  ];
  const day = date.getDate();
  const month = months[date.getMonth()];
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${day} ${month}, ${hours}:${minutes}`;
}

/**
 * Gjeneron një ID unike për sinjalet e reja.
 */
export function createSignalId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `sig-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}
