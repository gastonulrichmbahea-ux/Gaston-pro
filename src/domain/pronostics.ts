export type SportType = 'Football' | 'Basketball' | 'Tennis' | 'Rugby';

export type MatchStatus = 'live' | 'upcoming' | 'finished';

export type OutcomeKey = 'home' | 'draw' | 'away';

export type OddTrend = 'up' | 'down' | 'stable';

export interface OddsValue {
  value: number;
  previous: number;
  trend: OddTrend;
}

export interface MatchOdds {
  home: OddsValue;
  draw: OddsValue | null;
  away: OddsValue;
}

export interface VipInsight {
  pick: OutcomeKey;
  pickLabel: string;
  confidence: number;
  summary: string;
  targetOdds: number;
}

export interface SportsEvent {
  id: string;
  sport: SportType;
  league: string;
  homeTeam: string;
  awayTeam: string;
  kickoffTime: string;
  minuteLabel: string;
  status: MatchStatus;
  score: {
    home: number;
    away: number;
  };
  odds: MatchOdds;
  isVip: boolean;
  vipInsight?: VipInsight;
}

export type PredictionStatus = 'pending' | 'won' | 'lost';

export interface Prediction {
  id: string;
  userId: string;
  userName: string;
  userPhoneMasked: string;
  matchId: string;
  matchLabel: string;
  sport: SportType;
  league: string;
  pick: OutcomeKey;
  pickLabel: string;
  oddAtPlacement: number;
  stake: number;
  potentialReturn: number;
  netProfit: number;
  status: PredictionStatus;
  note: string;
  createdAt: string;
  settledAt?: string;
}

export interface TipsterProfile {
  id: string;
  name: string;
  phoneMasked: string;
  avatarUrl?: string;
  bio: string;
  specialty: SportType;
  isVip: boolean;
  points: number;
  totalBets: number;
  wonBets: number;
  roiPercent: number;
  winRatePercent: number;
  currentStreak: number;
  netProfitUnits: number;
  recentForm: ('W' | 'L')[];
}

export interface OddsAlert {
  id: string;
  userId: string;
  matchId: string;
  matchLabel: string;
  outcome: OutcomeKey;
  outcomeLabel: string;
  condition: 'gte' | 'lte';
  targetOdd: number;
  notifySms: boolean;
  active: boolean;
  triggered: boolean;
  createdAt: string;
  triggeredAt?: string;
}

export interface NotificationItem {
  id: string;
  userId: string;
  matchId: string;
  title: string;
  message: string;
  oddBefore: number;
  oddAfter: number;
  createdAt: string;
  read: boolean;
}

export type VipPlanId = 'vip_pro' | 'vip_elite';

export interface VipPlan {
  id: VipPlanId;
  name: string;
  audience: string;
  priceFcfa: number;
  durationDays: number;
  durationLabel: string;
  features: string[];
}

export type MobileOperator = 'Orange Money' | 'MTN Mobile Money';

export interface PaymentRecord {
  id: string;
  userId: string;
  planId: VipPlanId;
  planName: string;
  operator: MobileOperator;
  payerPhone: string;
  merchantPhone: string;
  amountFcfa: number;
  reference: string;
  unlockCode: string;
  status: 'paid_pending_unlock' | 'unlocked';
  createdAt: string;
  unlockedAt?: string;
}

export interface UserAccount {
  id: string;
  name: string;
  phone: string;
  phoneMasked: string;
  isVip: boolean;
  vipPlanName: string | null;
  vipExpiresAt: string | null;
  createdAt: string;
}

export interface EquityPoint {
  index: number;
  label: string;
  cumulativeProfit: number;
  date: string;
}

export interface SportBreakdown {
  sport: SportType;
  bets: number;
  won: number;
  netProfit: number;
}

export interface PerformanceSummary {
  totalBets: number;
  settledBets: number;
  pendingBets: number;
  wonBets: number;
  lostBets: number;
  winRatePercent: number;
  totalStaked: number;
  netProfit: number;
  roiPercent: number;
  currentStreak: number;
  bestStreak: number;
  equityCurve: EquityPoint[];
  bySport: SportBreakdown[];
}

export const MERCHANT_PAYMENT_NUMBER = '658490281';

export const VIP_PLANS: VipPlan[] = [
  {
    id: 'vip_pro',
    name: 'VIP Pro',
    audience: 'Pour les parieurs réguliers',
    priceFcfa: 5000,
    durationDays: 30,
    durationLabel: '30 jours',
    features: [
      'Accès illimité aux pronostics VIP à haute valeur',
      'Alertes de cotes prioritaires par notification et SMS',
      'Indice de confiance et analyse détaillée par match',
      'Badge VIP vérifié dans le classement des parieurs',
    ],
  },
  {
    id: 'vip_elite',
    name: 'VIP Élite',
    audience: 'Pour les analystes intensifs',
    priceFcfa: 12000,
    durationDays: 90,
    durationLabel: '90 jours',
    features: [
      'Tous les avantages VIP Pro inclus sans limitation',
      'Alertes multi-cotes simultanées sur 4 sports en direct',
      'Signaux de retournement de cote avant le coup d’envoi',
      'Économie de 3 000 FCFA sur la durée trimestrielle',
    ],
  },
];

export function normalizePhoneNumber(raw: string): string | null {
  const cleaned = raw.replace(/[\s\-().]/g, '');
  if (!cleaned) return null;

  // Accept 9-digit local mobile numbers (e.g. 658490281) or +237 / +33 international
  if (/^\d{9}$/.test(cleaned) && cleaned.startsWith('6')) {
    return cleaned;
  }
  if (/^\+?237(6\d{8})$/.test(cleaned)) {
    const match = cleaned.match(/^\+?237(6\d{8})$/);
    return match ? match[1] : null;
  }
  if (/^\+\d{9,14}$/.test(cleaned)) {
    return cleaned;
  }
  if (/^\d{8,14}$/.test(cleaned)) {
    return cleaned;
  }
  return null;
}

export function maskPhoneNumber(phone: string): string {
  if (phone.length <= 5) return phone;
  const start = phone.slice(0, 3);
  const end = phone.slice(-3);
  return `${start}•••${end}`;
}

export function roundOdd(value: number): number {
  const clamped = Math.min(18.0, Math.max(1.05, value));
  return Math.round(clamped * 100) / 100;
}

export function tickOddsValue(current: OddsValue, delta: number): OddsValue {
  const next = roundOdd(current.value + delta);
  if (next > current.value) {
    return { value: next, previous: current.value, trend: 'up' };
  }
  if (next < current.value) {
    return { value: next, previous: current.value, trend: 'down' };
  }
  return { value: next, previous: current.value, trend: 'stable' };
}

export function calculatePotentialReturn(stake: number, odd: number): number {
  if (!Number.isFinite(stake) || !Number.isFinite(odd) || stake <= 0 || odd < 1) {
    return 0;
  }
  return Math.round(stake * odd * 100) / 100;
}

export function settlePrediction(
  prediction: Prediction,
  winningOutcome: OutcomeKey,
  settledAt: string
): Prediction {
  const won = prediction.pick === winningOutcome;
  const netProfit = won
    ? Math.round(prediction.stake * (prediction.oddAtPlacement - 1) * 100) / 100
    : -Math.round(prediction.stake * 100) / 100;

  return {
    ...prediction,
    status: won ? 'won' : 'lost',
    netProfit,
    settledAt,
  };
}

export function computePerformanceSummary(predictions: Prediction[]): PerformanceSummary {
  const sortedSettled = predictions
    .filter((p) => p.status !== 'pending')
    .sort((a, b) => (a.settledAt || a.createdAt).localeCompare(b.settledAt || b.createdAt));

  const totalBets = predictions.length;
  const settledBets = sortedSettled.length;
  const pendingBets = totalBets - settledBets;
  const wonBets = sortedSettled.filter((p) => p.status === 'won').length;
  const lostBets = settledBets - wonBets;

  const totalStaked = Math.round(
    sortedSettled.reduce((acc, p) => acc + p.stake, 0) * 100
  ) / 100;

  const netProfit = Math.round(
    sortedSettled.reduce((acc, p) => acc + p.netProfit, 0) * 100
  ) / 100;

  const winRatePercent =
    settledBets > 0 ? Math.round((wonBets / settledBets) * 1000) / 10 : 0;

  const roiPercent =
    totalStaked > 0 ? Math.round((netProfit / totalStaked) * 1000) / 10 : 0;

  let currentStreak = 0;
  let bestStreak = 0;
  let runningStreak = 0;
  let cumulative = 0;

  const equityCurve: EquityPoint[] = sortedSettled.map((p, idx) => {
    cumulative = Math.round((cumulative + p.netProfit) * 100) / 100;
    if (p.status === 'won') {
      runningStreak += 1;
      if (runningStreak > bestStreak) bestStreak = runningStreak;
    } else {
      runningStreak = 0;
    }
    return {
      index: idx + 1,
      label: p.matchLabel,
      cumulativeProfit: cumulative,
      date: p.settledAt || p.createdAt,
    };
  });

  currentStreak = runningStreak;

  const sports: SportType[] = ['Football', 'Basketball', 'Tennis', 'Rugby'];
  const bySport: SportBreakdown[] = sports.map((sport) => {
    const items = sortedSettled.filter((p) => p.sport === sport);
    return {
      sport,
      bets: items.length,
      won: items.filter((p) => p.status === 'won').length,
      netProfit: Math.round(items.reduce((acc, p) => acc + p.netProfit, 0) * 100) / 100,
    };
  });

  return {
    totalBets,
    settledBets,
    pendingBets,
    wonBets,
    lostBets,
    winRatePercent,
    totalStaked,
    netProfit,
    roiPercent,
    currentStreak,
    bestStreak,
    equityCurve,
    bySport,
  };
}

export function rankLeaderboard(tipsters: TipsterProfile[]): TipsterProfile[] {
  return [...tipsters].sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (b.roiPercent !== a.roiPercent) return b.roiPercent - a.roiPercent;
    return b.winRatePercent - a.winRatePercent;
  });
}

export function evaluateOddsAlert(alert: OddsAlert, currentOdd: number): boolean {
  if (!alert.active || alert.triggered) return false;
  if (alert.condition === 'gte') {
    return currentOdd >= alert.targetOdd;
  }
  return currentOdd <= alert.targetOdd;
}

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateUnlockCode(seedBytes: Uint8Array): string {
  const chars: string[] = [];
  for (let i = 0; i < 8; i++) {
    const byte = seedBytes[i % seedBytes.length] ^ (i * 17);
    chars.push(CODE_ALPHABET[byte % CODE_ALPHABET.length]);
  }
  return `VIP-${chars.slice(0, 4).join('')}-${chars.slice(4, 8).join('')}`;
}

export function isValidUnlockCodeFormat(code: string): boolean {
  return /^VIP-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/.test(code.trim().toUpperCase());
}
