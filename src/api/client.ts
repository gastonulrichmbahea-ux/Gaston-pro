import type {
  MobileOperator,
  NotificationItem,
  OddsAlert,
  OutcomeKey,
  PaymentRecord,
  Prediction,
  SportsEvent,
  TipsterProfile,
  UserAccount,
  VipPlan,
  VipPlanId,
} from '../domain/pronostics';

async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(path, {
    ...options,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      typeof data?.error === 'string'
        ? data.error
        : 'Une erreur est survenue lors de la communication avec le serveur.'
    );
  }
  return data as T;
}

export function fetchMatches(token?: string | null) {
  return apiRequest<{ matches: SportsEvent[] }>('/api/matches', {}, token);
}

export function fetchLeaderboard() {
  return apiRequest<{ leaderboard: TipsterProfile[] }>('/api/leaderboard');
}

export function requestMobileOtp(phone: string, name?: string) {
  return apiRequest<{
    phone: string;
    phoneMasked: string;
    expiresInSeconds: number;
    previewOtp: string;
  }>('/api/auth/request-otp', {
    method: 'POST',
    body: JSON.stringify({ phone, name }),
  });
}

export function verifyMobileOtp(phone: string, code: string, name?: string) {
  return apiRequest<{ token: string; user: UserAccount }>('/api/auth/verify-otp', {
    method: 'POST',
    body: JSON.stringify({ phone, code, name }),
  });
}

export function fetchPredictions(token: string) {
  return apiRequest<{ predictions: Prediction[] }>('/api/predictions', {}, token);
}

export function submitPrediction(
  token: string,
  payload: { matchId: string; pick: OutcomeKey; stake: number; note: string }
) {
  return apiRequest<{ prediction: Prediction; leaderboard: TipsterProfile[] }>(
    '/api/predictions',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    token
  );
}

export function settlePredictionRequest(
  token: string,
  predictionId: string,
  outcome: OutcomeKey
) {
  return apiRequest<{ prediction: Prediction; leaderboard: TipsterProfile[] }>(
    `/api/predictions/${encodeURIComponent(predictionId)}/settle`,
    {
      method: 'POST',
      body: JSON.stringify({ outcome }),
    },
    token
  );
}

export function fetchAlertsAndNotifications(token: string) {
  return apiRequest<{ alerts: OddsAlert[]; notifications: NotificationItem[] }>(
    '/api/alerts',
    {},
    token
  );
}

export function createOddsAlert(
  token: string,
  payload: {
    matchId: string;
    outcome: OutcomeKey;
    condition: 'gte' | 'lte';
    targetOdd: number;
    notifySms: boolean;
  }
) {
  return apiRequest<{ alert: OddsAlert; notification: NotificationItem | null }>(
    '/api/alerts',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    token
  );
}

export function deleteOddsAlert(token: string, alertId: string) {
  return apiRequest<{ ok: boolean }>(
    `/api/alerts/${encodeURIComponent(alertId)}`,
    { method: 'DELETE' },
    token
  );
}

export function markNotificationsRead(token: string) {
  return apiRequest<{ ok: boolean }>('/api/notifications/read', { method: 'POST' }, token);
}

export function fetchPayments(token: string) {
  return apiRequest<{
    payments: PaymentRecord[];
    merchantNumber: string;
    plans: VipPlan[];
  }>('/api/payments', {}, token);
}

export function initiateVipPayment(
  token: string,
  payload: { planId: VipPlanId; operator: MobileOperator; payerPhone: string }
) {
  return apiRequest<{ payment: PaymentRecord; message: string }>(
    '/api/payments/initiate',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    token
  );
}

export function redeemVipCode(token: string, code: string) {
  return apiRequest<{
    user: UserAccount;
    payment: PaymentRecord;
    matches: SportsEvent[];
    leaderboard: TipsterProfile[];
  }>(
    '/api/payments/redeem',
    {
      method: 'POST',
      body: JSON.stringify({ code }),
    },
    token
  );
}
