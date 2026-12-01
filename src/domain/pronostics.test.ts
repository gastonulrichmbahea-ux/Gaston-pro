import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MERCHANT_PAYMENT_NUMBER,
  calculatePotentialReturn,
  computePerformanceSummary,
  evaluateOddsAlert,
  generateUnlockCode,
  isValidUnlockCodeFormat,
  maskPhoneNumber,
  normalizePhoneNumber,
  rankLeaderboard,
  settlePrediction,
  tickOddsValue,
  type OddsAlert,
  type Prediction,
  type TipsterProfile,
} from './pronostics';

test('normalizePhoneNumber and maskPhoneNumber handle local and international formats', () => {
  assert.equal(normalizePhoneNumber('658 49 02 81'), MERCHANT_PAYMENT_NUMBER);
  assert.equal(normalizePhoneNumber('+237 677-123-456'), '677123456');
  assert.equal(normalizePhoneNumber('abc'), null);
  assert.equal(maskPhoneNumber('658490281'), '658•••281');
});

test('tickOddsValue clamps bounds and tracks directional trend', () => {
  const initial = { value: 2.1, previous: 2.1, trend: 'stable' as const };
  const up = tickOddsValue(initial, 0.15);
  assert.equal(up.value, 2.25);
  assert.equal(up.previous, 2.1);
  assert.equal(up.trend, 'up');

  const down = tickOddsValue(up, -0.2);
  assert.equal(down.value, 2.05);
  assert.equal(down.trend, 'down');

  const floored = tickOddsValue({ value: 1.06, previous: 1.06, trend: 'stable' }, -0.5);
  assert.equal(floored.value, 1.05);
});

test('settlePrediction and computePerformanceSummary compute accurate ROI, win rate, and streak', () => {
  const base: Prediction = {
    id: 'p1',
    userId: 'u1',
    userName: 'Test',
    userPhoneMasked: '677•••456',
    matchId: 'm1',
    matchLabel: 'PSG vs OM',
    sport: 'Football',
    league: 'Ligue 1',
    pick: 'home',
    pickLabel: 'PSG',
    oddAtPlacement: 2.0,
    stake: 10,
    potentialReturn: calculatePotentialReturn(10, 2.0),
    netProfit: 0,
    status: 'pending',
    note: '',
    createdAt: '2026-11-30T10:00:00Z',
  };

  assert.equal(base.potentialReturn, 20);

  const won1 = settlePrediction(base, 'home', '2026-11-30T12:00:00Z');
  assert.equal(won1.status, 'won');
  assert.equal(won1.netProfit, 10);

  const lost1 = settlePrediction({ ...base, id: 'p2' }, 'away', '2026-11-30T13:00:00Z');
  assert.equal(lost1.status, 'lost');
  assert.equal(lost1.netProfit, -10);

  const won2 = settlePrediction({ ...base, id: 'p3', oddAtPlacement: 3.0 }, 'home', '2026-11-30T14:00:00Z');
  assert.equal(won2.netProfit, 20);

  const summary = computePerformanceSummary([won1, lost1, won2, { ...base, id: 'p4' }]);
  assert.equal(summary.totalBets, 4);
  assert.equal(summary.settledBets, 3);
  assert.equal(summary.pendingBets, 1);
  assert.equal(summary.wonBets, 2);
  assert.equal(summary.netProfit, 20);
  assert.equal(summary.winRatePercent, 66.7);
  assert.equal(summary.roiPercent, 66.7);
  assert.equal(summary.currentStreak, 1);
  assert.equal(summary.bestStreak, 1);
  assert.equal(summary.equityCurve.length, 3);
  assert.equal(summary.equityCurve[2].cumulativeProfit, 20);
});

test('rankLeaderboard orders tipsters by points then ROI', () => {
  const list: TipsterProfile[] = [
    {
      id: 'a',
      name: 'Alpha',
      phoneMasked: '670•••001',
      bio: '',
      specialty: 'Football',
      isVip: false,
      points: 1200,
      totalBets: 20,
      wonBets: 12,
      roiPercent: 18,
      winRatePercent: 60,
      currentStreak: 2,
      netProfitUnits: 36,
      recentForm: ['W', 'W'],
    },
    {
      id: 'b',
      name: 'Beta',
      phoneMasked: '670•••002',
      bio: '',
      specialty: 'Tennis',
      isVip: true,
      points: 1500,
      totalBets: 25,
      wonBets: 17,
      roiPercent: 24,
      winRatePercent: 68,
      currentStreak: 4,
      netProfitUnits: 60,
      recentForm: ['W', 'W', 'W'],
    },
  ];
  const ranked = rankLeaderboard(list);
  assert.equal(ranked[0].id, 'b');
  assert.equal(ranked[1].id, 'a');
});

test('evaluateOddsAlert triggers when threshold condition is satisfied', () => {
  const alertGte: OddsAlert = {
    id: 'al1',
    userId: 'u1',
    matchId: 'm1',
    matchLabel: 'Arsenal vs Chelsea',
    outcome: 'home',
    outcomeLabel: 'Arsenal',
    condition: 'gte',
    targetOdd: 2.3,
    notifySms: true,
    active: true,
    triggered: false,
    createdAt: '2026-11-30T10:00:00Z',
  };

  assert.equal(evaluateOddsAlert(alertGte, 2.25), false);
  assert.equal(evaluateOddsAlert(alertGte, 2.3), true);
  assert.equal(evaluateOddsAlert({ ...alertGte, triggered: true }, 2.5), false);
});

test('generateUnlockCode produces valid VIP unlock codes', () => {
  const bytes = new Uint8Array([12, 45, 78, 99, 134, 211, 55, 19]);
  const code = generateUnlockCode(bytes);
  assert.equal(isValidUnlockCodeFormat(code), true);
  assert.equal(isValidUnlockCodeFormat('VIP-INVALID'), false);
  assert.equal(MERCHANT_PAYMENT_NUMBER, '658490281');
});
