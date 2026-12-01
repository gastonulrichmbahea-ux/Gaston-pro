import 'dotenv/config';
import crypto from 'node:crypto';
import express, { type NextFunction, type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'node:path';
import {
  MERCHANT_PAYMENT_NUMBER,
  VIP_PLANS,
  calculatePotentialReturn,
  evaluateOddsAlert,
  generateUnlockCode,
  isValidUnlockCodeFormat,
  maskPhoneNumber,
  normalizePhoneNumber,
  settlePrediction,
  tickOddsValue,
  type MobileOperator,
  type OutcomeKey,
  type PaymentRecord,
  type Prediction,
  type SportsEvent,
  type UserAccount,
  type VipPlanId,
} from './src/domain/pronostics.ts';
import { buildLeaderboardWithUsers, loadStore, saveStore } from './src/server/store.ts';

const PORT = 3000;
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

interface OtpChallenge {
  phone: string;
  name?: string;
  otpHash: string;
  expiresAt: number;
  attempts: number;
}

const otpChallenges = new Map<string, OtpChallenge>();
const sseClients = new Set<{ res: Response; userId: string | null }>();

const db = loadStore();

function signToken(userId: string): string {
  const payload = Buffer.from(
    JSON.stringify({ uid: userId, iat: Date.now(), exp: Date.now() + 1000 * 60 * 60 * 24 * 7 })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyToken(token: string): string | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8')) as {
      uid: string;
      exp: number;
    };
    if (!decoded.uid || typeof decoded.exp !== 'number' || Date.now() > decoded.exp) {
      return null;
    }
    return decoded.uid;
  } catch {
    return null;
  }
}

function getAuthUser(req: Request): UserAccount | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  const userId = verifyToken(token);
  if (!userId) return null;
  return db.users.find((u) => u.id === userId) || null;
}

function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const user = getAuthUser(req);
  if (!user) {
    res.status(401).json({ error: 'Authentification par numéro mobile requise.' });
    return;
  }
  (req as Request & { user: UserAccount }).user = user;
  next();
}

function sanitizeMatchForUser(match: SportsEvent, isVipUser: boolean): SportsEvent {
  if (!match.isVip || isVipUser) {
    return match;
  }
  return {
    ...match,
    vipInsight: undefined,
  };
}

function broadcastEvent(eventName: string, payload: unknown, targetUserId?: string): void {
  const data = `event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const client of sseClients) {
    if (targetUserId && client.userId !== targetUserId) continue;
    try {
      client.res.write(data);
    } catch {
      sseClients.delete(client);
    }
  }
}

// Server-side live odds engine ticking every 3.5 seconds
setInterval(() => {
  const activeMatches = db.matches.filter((m) => m.status !== 'finished');
  if (activeMatches.length === 0) return;

  const updatedMatches: SportsEvent[] = [];
  const countToTick = Math.min(3, activeMatches.length);
  const startIdx = Math.floor(Math.random() * activeMatches.length);

  for (let i = 0; i < countToTick; i++) {
    const m = activeMatches[(startIdx + i) % activeMatches.length];
    const deltaHome = Number(((Math.random() - 0.48) * 0.14).toFixed(2));
    const deltaAway = Number(((Math.random() - 0.52) * 0.14).toFixed(2));
    m.odds.home = tickOddsValue(m.odds.home, deltaHome === 0 ? 0.03 : deltaHome);
    m.odds.away = tickOddsValue(m.odds.away, deltaAway === 0 ? -0.03 : deltaAway);
    if (m.odds.draw) {
      const deltaDraw = Number(((Math.random() - 0.5) * 0.12).toFixed(2));
      m.odds.draw = tickOddsValue(m.odds.draw, deltaDraw);
    }
    updatedMatches.push(m);

    // Check active odds alerts for this match
    for (const alert of db.alerts) {
      if (alert.matchId !== m.id || !alert.active || alert.triggered) continue;
      const oddObj =
        alert.outcome === 'home'
          ? m.odds.home
          : alert.outcome === 'away'
            ? m.odds.away
            : m.odds.draw;
      if (!oddObj) continue;

      if (evaluateOddsAlert(alert, oddObj.value)) {
        alert.triggered = true;
        alert.triggeredAt = new Date().toISOString();
        const notif = {
          id: `notif-${crypto.randomUUID()}`,
          userId: alert.userId,
          matchId: m.id,
          title: `Alerte Cote atteinte · ${m.homeTeam} vs ${m.awayTeam}`,
          message: `La cote "${alert.outcomeLabel}" a atteint ${oddObj.value.toFixed(2)} (seuil ${
            alert.condition === 'gte' ? '≥' : '≤'
          } ${alert.targetOdd.toFixed(2)})${alert.notifySms ? ' · Alerte SMS envoyée' : ''}.`,
          oddBefore: oddObj.previous,
          oddAfter: oddObj.value,
          createdAt: new Date().toISOString(),
          read: false,
        };
        db.notifications.unshift(notif);
        broadcastEvent('notification', notif, alert.userId);
      }
    }
  }

  saveStore(db);

  for (const client of sseClients) {
    const user = client.userId ? db.users.find((u) => u.id === client.userId) : null;
    const isVip = Boolean(user?.isVip);
    const sanitized = updatedMatches.map((m) => sanitizeMatchForUser(m, isVip));
    try {
      client.res.write(`event: odds\ndata: ${JSON.stringify(sanitized)}\n\n`);
    } catch {
      sseClients.delete(client);
    }
  }
}, 3500);

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '256kb' }));

  // SSE stream for live odds & personalized notifications
  app.get('/api/stream', (req, res) => {
    const tokenParam = typeof req.query.token === 'string' ? req.query.token : '';
    const userId = tokenParam ? verifyToken(tokenParam) : null;

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();

    const client = { res, userId };
    sseClients.add(client);
    res.write(`event: connected\ndata: ${JSON.stringify({ ok: true })}\n\n`);

    req.on('close', () => {
      sseClients.delete(client);
    });
  });

  // Auth: Request mobile OTP
  app.post('/api/auth/request-otp', (req, res) => {
    const rawPhone = typeof req.body?.phone === 'string' ? req.body.phone : '';
    const rawName = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const phone = normalizePhoneNumber(rawPhone);

    if (!phone) {
      res.status(400).json({
        error: 'Numéro de téléphone invalide. Exemple : 677123456 ou +237 677 12 34 56.',
      });
      return;
    }

    const code = String(crypto.randomInt(100000, 999999));
    const otpHash = crypto.createHash('sha256').update(code).digest('hex');

    otpChallenges.set(phone, {
      phone,
      name: rawName.slice(0, 40) || undefined,
      otpHash,
      expiresAt: Date.now() + 5 * 60 * 1000,
      attempts: 0,
    });

    res.json({
      phone,
      phoneMasked: maskPhoneNumber(phone),
      expiresInSeconds: 300,
      // Returned in preview/dev mode so users can authenticate smoothly without external SMS carrier
      previewOtp: code,
    });
  });

  // Auth: Verify mobile OTP
  app.post('/api/auth/verify-otp', (req, res) => {
    const rawPhone = typeof req.body?.phone === 'string' ? req.body.phone : '';
    const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
    const rawName = typeof req.body?.name === 'string' ? req.body.name.trim() : '';

    const phone = normalizePhoneNumber(rawPhone);
    if (!phone || !/^\d{6}$/.test(code)) {
      res.status(400).json({ error: 'Numéro ou code de vérification à 6 chiffres invalide.' });
      return;
    }

    const challenge = otpChallenges.get(phone);
    if (!challenge || Date.now() > challenge.expiresAt) {
      res.status(400).json({ error: 'Code expiré ou inexistant. Demandez un nouveau code SMS.' });
      return;
    }

    challenge.attempts += 1;
    if (challenge.attempts > 5) {
      otpChallenges.delete(phone);
      res.status(429).json({ error: 'Trop de tentatives. Demandez un nouveau code.' });
      return;
    }

    const hash = crypto.createHash('sha256').update(code).digest('hex');
    if (hash !== challenge.otpHash) {
      res.status(401).json({ error: 'Code SMS incorrect. Vérifiez les 6 chiffres.' });
      return;
    }

    otpChallenges.delete(phone);

    let user = db.users.find((u) => u.phone === phone);
    if (!user) {
      const displayName = rawName || challenge.name || `Parieur ${phone.slice(-4)}`;
      user = {
        id: `usr-${crypto.randomUUID()}`,
        name: displayName.slice(0, 40),
        phone,
        phoneMasked: maskPhoneNumber(phone),
        isVip: false,
        vipPlanName: null,
        vipExpiresAt: null,
        createdAt: new Date().toISOString(),
      };
      db.users.push(user);
      saveStore(db);
    }

    const token = signToken(user.id);
    res.json({ token, user });
  });

  app.get('/api/auth/me', requireAuth, (req, res) => {
    const user = (req as Request & { user: UserAccount }).user;
    res.json({ user });
  });

  // Public + VIP-aware matches
  app.get('/api/matches', (req, res) => {
    const user = getAuthUser(req);
    const isVip = Boolean(user?.isVip);
    res.json({
      matches: db.matches.map((m) => sanitizeMatchForUser(m, isVip)),
    });
  });

  // Public leaderboard
  app.get('/api/leaderboard', (_req, res) => {
    res.json({
      leaderboard: buildLeaderboardWithUsers(db),
    });
  });

  // Predictions: get user predictions + community recent feed
  app.get('/api/predictions', requireAuth, (req, res) => {
    const user = (req as Request & { user: UserAccount }).user;
    const predictions = db.predictions
      .filter((p) => p.userId === user.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    res.json({ predictions });
  });

  app.post('/api/predictions', requireAuth, (req, res) => {
    const user = (req as Request & { user: UserAccount }).user;
    const matchId = typeof req.body?.matchId === 'string' ? req.body.matchId : '';
    const pick = req.body?.pick as OutcomeKey;
    const stake = Number(req.body?.stake);
    const note = typeof req.body?.note === 'string' ? req.body.note.trim().slice(0, 180) : '';

    const match = db.matches.find((m) => m.id === matchId);
    if (!match) {
      res.status(404).json({ error: 'Événement sportif introuvable.' });
      return;
    }

    if (match.isVip && !user.isVip) {
      res.status(403).json({ error: 'Cet événement VIP nécessite un abonnement actif.' });
      return;
    }

    if (pick !== 'home' && pick !== 'draw' && pick !== 'away') {
      res.status(400).json({ error: 'Issue de pronostic invalide.' });
      return;
    }

    const oddObj =
      pick === 'home' ? match.odds.home : pick === 'away' ? match.odds.away : match.odds.draw;
    if (!oddObj) {
      res.status(400).json({ error: 'Le match nul n’est pas disponible pour ce sport.' });
      return;
    }

    if (!Number.isFinite(stake) || stake < 1 || stake > 500) {
      res.status(400).json({ error: 'La mise en unités doit être comprise entre 1 et 500.' });
      return;
    }

    const pickLabel =
      pick === 'home' ? match.homeTeam : pick === 'away' ? match.awayTeam : 'Match Nul';

    const prediction: Prediction = {
      id: `pred-${crypto.randomUUID()}`,
      userId: user.id,
      userName: user.name,
      userPhoneMasked: user.phoneMasked,
      matchId: match.id,
      matchLabel: `${match.homeTeam} vs ${match.awayTeam}`,
      sport: match.sport,
      league: match.league,
      pick,
      pickLabel,
      oddAtPlacement: oddObj.value,
      stake: Math.round(stake * 100) / 100,
      potentialReturn: calculatePotentialReturn(stake, oddObj.value),
      netProfit: 0,
      status: 'pending',
      note,
      createdAt: new Date().toISOString(),
    };

    db.predictions.unshift(prediction);
    saveStore(db);

    res.status(201).json({
      prediction,
      leaderboard: buildLeaderboardWithUsers(db),
    });
  });

  // Settle a pending prediction (simulate match completion to inspect real-time performance & leaderboard updates)
  app.post('/api/predictions/:id/settle', requireAuth, (req, res) => {
    const user = (req as Request & { user: UserAccount }).user;
    const predId = req.params.id;
    const outcomeParam = req.body?.outcome as OutcomeKey | undefined;

    const index = db.predictions.findIndex((p) => p.id === predId && p.userId === user.id);
    if (index === -1) {
      res.status(404).json({ error: 'Pronostic introuvable.' });
      return;
    }

    const current = db.predictions[index];
    if (current.status !== 'pending') {
      res.status(400).json({ error: 'Ce pronostic est déjà clôturé.' });
      return;
    }

    const winningOutcome: OutcomeKey =
      outcomeParam === 'home' || outcomeParam === 'draw' || outcomeParam === 'away'
        ? outcomeParam
        : current.pick;

    const settled = settlePrediction(current, winningOutcome, new Date().toISOString());
    db.predictions[index] = settled;
    saveStore(db);

    res.json({
      prediction: settled,
      leaderboard: buildLeaderboardWithUsers(db),
    });
  });

  // Alerts & Notifications
  app.get('/api/alerts', requireAuth, (req, res) => {
    const user = (req as Request & { user: UserAccount }).user;
    const alerts = db.alerts
      .filter((a) => a.userId === user.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const notifications = db.notifications
      .filter((n) => n.userId === user.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    res.json({ alerts, notifications });
  });

  app.post('/api/alerts', requireAuth, (req, res) => {
    const user = (req as Request & { user: UserAccount }).user;
    const matchId = typeof req.body?.matchId === 'string' ? req.body.matchId : '';
    const outcome = req.body?.outcome as OutcomeKey;
    const condition = req.body?.condition === 'lte' ? 'lte' : 'gte';
    const targetOdd = Number(req.body?.targetOdd);
    const notifySms = Boolean(req.body?.notifySms);

    const match = db.matches.find((m) => m.id === matchId);
    if (!match) {
      res.status(404).json({ error: 'Match introuvable.' });
      return;
    }

    if (outcome !== 'home' && outcome !== 'draw' && outcome !== 'away') {
      res.status(400).json({ error: 'Issue invalide.' });
      return;
    }

    const oddObj =
      outcome === 'home' ? match.odds.home : outcome === 'away' ? match.odds.away : match.odds.draw;
    if (!oddObj) {
      res.status(400).json({ error: 'Option indisponible pour ce match.' });
      return;
    }

    if (!Number.isFinite(targetOdd) || targetOdd < 1.05 || targetOdd > 18) {
      res.status(400).json({ error: 'La cote cible doit être entre 1.05 et 18.00.' });
      return;
    }

    const outcomeLabel =
      outcome === 'home' ? match.homeTeam : outcome === 'away' ? match.awayTeam : 'Match Nul';

    const alert = {
      id: `al-${crypto.randomUUID()}`,
      userId: user.id,
      matchId: match.id,
      matchLabel: `${match.homeTeam} vs ${match.awayTeam}`,
      outcome,
      outcomeLabel,
      condition: condition as 'gte' | 'lte',
      targetOdd: Math.round(targetOdd * 100) / 100,
      notifySms,
      active: true,
      triggered: false,
      createdAt: new Date().toISOString(),
    };

    // Check immediate trigger if current odd already meets threshold
    let immediateNotification = null;
    if (evaluateOddsAlert(alert, oddObj.value)) {
      alert.triggered = true;
      (alert as typeof alert & { triggeredAt?: string }).triggeredAt = new Date().toISOString();
      immediateNotification = {
        id: `notif-${crypto.randomUUID()}`,
        userId: user.id,
        matchId: match.id,
        title: `Alerte Cote atteinte · ${match.homeTeam} vs ${match.awayTeam}`,
        message: `La cote "${outcomeLabel}" est déjà à ${oddObj.value.toFixed(2)} (seuil ${
          condition === 'gte' ? '≥' : '≤'
        } ${alert.targetOdd.toFixed(2)}).`,
        oddBefore: oddObj.previous,
        oddAfter: oddObj.value,
        createdAt: new Date().toISOString(),
        read: false,
      };
      db.notifications.unshift(immediateNotification);
    }

    db.alerts.unshift(alert);
    saveStore(db);

    res.status(201).json({ alert, notification: immediateNotification });
  });

  app.delete('/api/alerts/:id', requireAuth, (req, res) => {
    const user = (req as Request & { user: UserAccount }).user;
    const before = db.alerts.length;
    db.alerts = db.alerts.filter((a) => !(a.id === req.params.id && a.userId === user.id));
    if (db.alerts.length === before) {
      res.status(404).json({ error: 'Alerte introuvable.' });
      return;
    }
    saveStore(db);
    res.json({ ok: true });
  });

  app.post('/api/notifications/read', requireAuth, (req, res) => {
    const user = (req as Request & { user: UserAccount }).user;
    for (const n of db.notifications) {
      if (n.userId === user.id) n.read = true;
    }
    saveStore(db);
    res.json({ ok: true });
  });

  // VIP Payments (658490281) & Unlock Code Generation / Redemption
  app.get('/api/payments', requireAuth, (req, res) => {
    const user = (req as Request & { user: UserAccount }).user;
    const payments = db.payments
      .filter((p) => p.userId === user.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    res.json({ payments, merchantNumber: MERCHANT_PAYMENT_NUMBER, plans: VIP_PLANS });
  });

  app.post('/api/payments/initiate', requireAuth, (req, res) => {
    const user = (req as Request & { user: UserAccount }).user;
    const planId = req.body?.planId as VipPlanId;
    const operator = req.body?.operator as MobileOperator;
    const rawPayerPhone = typeof req.body?.payerPhone === 'string' ? req.body.payerPhone : user.phone;

    const plan = VIP_PLANS.find((p) => p.id === planId);
    if (!plan) {
      res.status(400).json({ error: 'Formule VIP invalide.' });
      return;
    }

    if (operator !== 'Orange Money' && operator !== 'MTN Mobile Money') {
      res.status(400).json({ error: 'Opérateur mobile non pris en charge.' });
      return;
    }

    const payerPhone = normalizePhoneNumber(rawPayerPhone);
    if (!payerPhone) {
      res.status(400).json({ error: 'Numéro de téléphone payeur invalide.' });
      return;
    }

    const unlockCode = generateUnlockCode(crypto.randomBytes(8));
    const reference = `PAY-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

    const payment: PaymentRecord = {
      id: `pay-${crypto.randomUUID()}`,
      userId: user.id,
      planId: plan.id,
      planName: plan.name,
      operator,
      payerPhone,
      merchantPhone: MERCHANT_PAYMENT_NUMBER,
      amountFcfa: plan.priceFcfa,
      reference,
      unlockCode,
      status: 'paid_pending_unlock',
      createdAt: new Date().toISOString(),
    };

    db.payments.unshift(payment);
    saveStore(db);

    res.status(201).json({
      payment,
      message: `Paiement de ${plan.priceFcfa.toLocaleString('fr-FR')} FCFA validé vers le ${MERCHANT_PAYMENT_NUMBER}. Utilisez le code généré pour débloquer votre accès ${plan.name}.`,
    });
  });

  app.post('/api/payments/redeem', requireAuth, (req, res) => {
    const user = (req as Request & { user: UserAccount }).user;
    const rawCode = typeof req.body?.code === 'string' ? req.body.code.trim().toUpperCase() : '';

    if (!isValidUnlockCodeFormat(rawCode)) {
      res.status(400).json({ error: 'Format de code invalide. Exemple attendu : VIP-XXXX-XXXX.' });
      return;
    }

    const payment = db.payments.find(
      (p) => p.unlockCode === rawCode && p.userId === user.id
    );
    if (!payment) {
      res.status(404).json({
        error: 'Code de déblocage introuvable ou associé à un autre compte mobile.',
      });
      return;
    }

    if (payment.status === 'unlocked') {
      res.status(400).json({ error: 'Ce code a déjà été utilisé pour activer un abonnement.' });
      return;
    }

    const plan = VIP_PLANS.find((p) => p.id === payment.planId) || VIP_PLANS[0];
    const now = new Date();
    const expiresAt = new Date(now.getTime() + plan.durationDays * 24 * 60 * 60 * 1000);

    payment.status = 'unlocked';
    payment.unlockedAt = now.toISOString();

    user.isVip = true;
    user.vipPlanName = plan.name;
    user.vipExpiresAt = expiresAt.toISOString();

    const notif = {
      id: `notif-${crypto.randomUUID()}`,
      userId: user.id,
      matchId: 'vip',
      title: `Abonnement ${plan.name} activé`,
      message: `Code ${payment.unlockCode} validé. Vos analyses VIP et alertes prioritaires sont actives jusqu’au ${expiresAt.toLocaleDateString('fr-FR')}.`,
      oddBefore: 0,
      oddAfter: 0,
      createdAt: now.toISOString(),
      read: false,
    };
    db.notifications.unshift(notif);

    saveStore(db);

    res.json({
      user,
      payment,
      matches: db.matches.map((m) => sanitizeMatchForUser(m, true)),
      leaderboard: buildLeaderboardWithUsers(db),
    });
  });

  // Vite dev middleware or static dist
  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Gaston pro server running at http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
