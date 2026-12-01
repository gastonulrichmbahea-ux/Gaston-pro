import fs from 'node:fs';
import path from 'node:path';
import {
  type NotificationItem,
  type OddsAlert,
  type PaymentRecord,
  type Prediction,
  type SportsEvent,
  type TipsterProfile,
  type UserAccount,
  computePerformanceSummary,
  rankLeaderboard,
} from '../domain/pronostics.ts';
import {
  DEMO_USER_ID,
  SEED_DEMO_ALERTS,
  SEED_DEMO_PREDICTIONS,
  SEED_DEMO_USER,
  SEED_MATCHES,
  SEED_TIPSTERS,
} from './seedData.ts';

export interface AppDatabase {
  users: UserAccount[];
  matches: SportsEvent[];
  tipsters: TipsterProfile[];
  predictions: Prediction[];
  alerts: OddsAlert[];
  notifications: NotificationItem[];
  payments: PaymentRecord[];
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const STORE_PATH = path.resolve(DATA_DIR, 'cotepro-store.json');

function createInitialDb(): AppDatabase {
  return {
    users: [structuredClone(SEED_DEMO_USER)],
    matches: structuredClone(SEED_MATCHES),
    tipsters: structuredClone(SEED_TIPSTERS),
    predictions: structuredClone(SEED_DEMO_PREDICTIONS),
    alerts: structuredClone(SEED_DEMO_ALERTS),
    notifications: [
      {
        id: 'notif-seed-1',
        userId: DEMO_USER_ID,
        matchId: 'm-psg-om',
        title: 'Mouvement de cote détecté',
        message: 'Paris SG vs Olympique de Marseille : la cote Nul est passée à 3.95.',
        oddBefore: 3.8,
        oddAfter: 3.95,
        createdAt: new Date(Date.now() - 1000 * 60 * 12).toISOString(),
        read: false,
      },
    ],
    payments: [],
  };
}

export function loadStore(): AppDatabase {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(STORE_PATH)) {
      const initial = createInitialDb();
      saveStore(initial);
      return initial;
    }
    const raw = fs.readFileSync(STORE_PATH, 'utf-8');
    const parsed = JSON.parse(raw) as AppDatabase;
    if (!Array.isArray(parsed.matches) || parsed.matches.length === 0) {
      const initial = createInitialDb();
      saveStore(initial);
      return initial;
    }
    return parsed;
  } catch {
    const initial = createInitialDb();
    saveStore(initial);
    return initial;
  }
}

export function saveStore(db: AppDatabase): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpPath = `${STORE_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), 'utf-8');
  fs.renameSync(tmpPath, STORE_PATH);
}

export function buildLeaderboardWithUsers(db: AppDatabase): TipsterProfile[] {
  const userProfiles: TipsterProfile[] = db.users
    .map((user): TipsterProfile | null => {
      const userPreds = db.predictions.filter((p) => p.userId === user.id);
      if (userPreds.length === 0) return null;
      const perf = computePerformanceSummary(userPreds);
      const basePoints = 1500 + perf.wonBets * 110 + Math.round(perf.netProfit * 4);
      const recentForm = userPreds
        .filter((p) => p.status !== 'pending')
        .slice(-5)
        .map((p) => (p.status === 'won' ? 'W' : 'L')) as ('W' | 'L')[];

      return {
        id: user.id,
        name: user.name,
        phoneMasked: user.phoneMasked,
        bio: user.isVip
          ? 'Membre VIP Gaston pro · Pronostics vérifiés en temps réel.'
          : 'Parieur actif Gaston pro.',
        specialty: userPreds[0]?.sport || 'Football',
        isVip: user.isVip,
        points: Math.max(800, basePoints),
        totalBets: perf.settledBets,
        wonBets: perf.wonBets,
        roiPercent: perf.roiPercent,
        winRatePercent: perf.winRatePercent,
        currentStreak: perf.currentStreak,
        netProfitUnits: perf.netProfit,
        recentForm,
      };
    })
    .filter((x): x is TipsterProfile => x !== null);

  return rankLeaderboard([...db.tipsters, ...userProfiles]);
}
