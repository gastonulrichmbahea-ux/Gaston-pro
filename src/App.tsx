import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  BarChart2,
  Bell,
  Crown,
  LogOut,
  Menu,
  Smartphone,
  Trophy,
  X,
} from 'lucide-react';
import {
  createOddsAlert,
  deleteOddsAlert,
  fetchAlertsAndNotifications,
  fetchLeaderboard,
  fetchMatches,
  fetchPayments,
  fetchPredictions,
  initiateVipPayment,
  markNotificationsRead,
  redeemVipCode,
  settlePredictionRequest,
  submitPrediction,
} from './api/client';
import { AlertCreatorModal } from './components/AlertCreatorModal';
import { AlertsWorkspace } from './components/AlertsWorkspace';
import { AuthModal } from './components/AuthModal';
import { LeaderboardWorkspace } from './components/LeaderboardWorkspace';
import { MatchesWorkspace } from './components/MatchesWorkspace';
import { PerformanceWorkspace } from './components/PerformanceWorkspace';
import { VipPaymentWorkspace } from './components/VipPaymentWorkspace';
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
  VipPlanId,
} from './domain/pronostics';

type ActiveView = 'matches' | 'leaderboard' | 'performance' | 'alerts' | 'vip';

const NAV_ITEMS: { id: ActiveView; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'matches', label: 'Pronostics en direct', icon: Activity },
  { id: 'leaderboard', label: 'Classement', icon: Trophy },
  { id: 'performance', label: 'Performances', icon: BarChart2 },
  { id: 'alerts', label: 'Alertes & Cotes', icon: Bell },
  { id: 'vip', label: 'VIP & Paiement', icon: Crown },
];

export default function App() {
  const [activeView, setActiveView] = useState<ActiveView>('matches');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  // In-memory session token (securecoder-persona: never store session tokens in localStorage)
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [user, setUser] = useState<UserAccount | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const [matches, setMatches] = useState<SportsEvent[]>([]);
  const [leaderboard, setLeaderboard] = useState<TipsterProfile[]>([]);
  const [predictions, setPredictions] = useState<Prediction[]>([]);
  const [alerts, setAlerts] = useState<OddsAlert[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);

  const [loadingInitial, setLoadingInitial] = useState(true);
  const [selectedPick, setSelectedPick] = useState<{ matchId: string; outcome: OutcomeKey } | null>(
    null
  );
  const [alertTargetMatch, setAlertTargetMatch] = useState<SportsEvent | null>(null);

  const loadPublicData = useCallback(async (token: string | null) => {
    const [mRes, lRes] = await Promise.all([fetchMatches(token), fetchLeaderboard()]);
    setMatches(mRes.matches);
    setLeaderboard(lRes.leaderboard);
  }, []);

  const loadUserData = useCallback(async (token: string) => {
    const [predRes, alertRes, payRes] = await Promise.all([
      fetchPredictions(token),
      fetchAlertsAndNotifications(token),
      fetchPayments(token),
    ]);
    setPredictions(predRes.predictions);
    setAlerts(alertRes.alerts);
    setNotifications(alertRes.notifications);
    setPayments(payRes.payments);
  }, []);

  useEffect(() => {
    let active = true;
    setLoadingInitial(true);
    loadPublicData(authToken)
      .then(() => {
        if (active && authToken) {
          return loadUserData(authToken);
        }
      })
      .catch(() => {
        // Handled cleanly in empty/fallback UI
      })
      .finally(() => {
        if (active) setLoadingInitial(false);
      });
    return () => {
      active = false;
    };
  }, [authToken, loadPublicData, loadUserData]);

  // Real-time SSE subscription for live odds ticks and triggered alerts
  useEffect(() => {
    const url = authToken
      ? `/api/stream?token=${encodeURIComponent(authToken)}`
      : '/api/stream';
    const source = new EventSource(url);

    source.addEventListener('odds', (event) => {
      try {
        const updated = JSON.parse((event as MessageEvent).data) as SportsEvent[];
        setMatches((prev) => {
          const map = new Map(updated.map((m) => [m.id, m]));
          return prev.map((item) => map.get(item.id) || item);
        });
      } catch {
        // Ignore malformed tick
      }
    });

    source.addEventListener('notification', (event) => {
      try {
        const notif = JSON.parse((event as MessageEvent).data) as NotificationItem;
        setNotifications((prev) => [notif, ...prev]);
        setAlerts((prev) =>
          prev.map((a) => (a.matchId === notif.matchId ? { ...a, triggered: true } : a))
        );
      } catch {
        // Ignore malformed notification
      }
    });

    return () => {
      source.close();
    };
  }, [authToken]);

  const unreadNotificationsCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  function handleAuthSuccess(token: string, nextUser: UserAccount) {
    setAuthToken(token);
    setUser(nextUser);
  }

  function handleLogout() {
    setAuthToken(null);
    setUser(null);
    setPredictions([]);
    setAlerts([]);
    setNotifications([]);
    setPayments([]);
  }

  async function handleSubmitPrediction(payload: {
    matchId: string;
    pick: OutcomeKey;
    stake: number;
    note: string;
  }) {
    if (!authToken) {
      setAuthModalOpen(true);
      return;
    }
    const res = await submitPrediction(authToken, payload);
    setPredictions((prev) => [res.prediction, ...prev]);
    setLeaderboard(res.leaderboard);
  }

  async function handleSettlePrediction(predictionId: string, outcome: OutcomeKey) {
    if (!authToken) return;
    const res = await settlePredictionRequest(authToken, predictionId, outcome);
    setPredictions((prev) =>
      prev.map((p) => (p.id === res.prediction.id ? res.prediction : p))
    );
    setLeaderboard(res.leaderboard);
  }

  async function handleCreateAlert(payload: {
    matchId: string;
    outcome: OutcomeKey;
    condition: 'gte' | 'lte';
    targetOdd: number;
    notifySms: boolean;
  }) {
    if (!authToken) {
      setAuthModalOpen(true);
      return;
    }
    const res = await createOddsAlert(authToken, payload);
    setAlerts((prev) => [res.alert, ...prev]);
    if (res.notification) {
      setNotifications((prev) => [res.notification!, ...prev]);
    }
  }

  async function handleDeleteAlert(alertId: string) {
    if (!authToken) return;
    await deleteOddsAlert(authToken, alertId);
    setAlerts((prev) => prev.filter((a) => a.id !== alertId));
  }

  async function handleMarkAllRead() {
    if (!authToken) return;
    await markNotificationsRead(authToken);
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }

  async function handleInitiatePayment(payload: {
    planId: VipPlanId;
    operator: MobileOperator;
    payerPhone: string;
  }) {
    if (!authToken) {
      setAuthModalOpen(true);
      throw new Error('Authentification requise.');
    }
    const res = await initiateVipPayment(authToken, payload);
    setPayments((prev) => [res.payment, ...prev]);
    return res.payment;
  }

  async function handleRedeemCode(code: string) {
    if (!authToken) {
      setAuthModalOpen(true);
      throw new Error('Authentification requise.');
    }
    const res = await redeemVipCode(authToken, code);
    setUser(res.user);
    setMatches(res.matches);
    setLeaderboard(res.leaderboard);
    setPayments((prev) => prev.map((p) => (p.id === res.payment.id ? res.payment : p)));
    const alertData = await fetchAlertsAndNotifications(authToken);
    setNotifications(alertData.notifications);
  }

  const activeNavMeta = NAV_ITEMS.find((n) => n.id === activeView) || NAV_ITEMS[0];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-slate-900 text-slate-100 border-r border-slate-800">
        <div className="flex h-16 items-center px-6 border-b border-slate-800">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveView('matches');
            }}
            className="font-display text-xl font-bold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            Gaston pro
          </a>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-5" aria-label="Navigation principale">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveView(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`flex w-full items-center justify-between rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-emerald-700 text-white'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {item.id === 'alerts' && unreadNotificationsCount > 0 && (
                  <span className="font-mono text-xs font-bold text-amber-300 tabular-nums">
                    {unreadNotificationsCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-800 p-4">
          {user ? (
            <div className="space-y-3">
              <div>
                <p className="truncate text-sm font-semibold text-white">{user.name}</p>
                <p className="font-mono text-xs text-slate-400 tabular-nums">
                  {user.phoneMasked} · {user.isVip ? 'VIP Actif' : 'Standard'}
                </p>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-white"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Déconnexion</span>
              </button>
            </div>
          ) : (
            <div className="space-y-1">
              <p className="text-xs font-medium text-slate-300">Session visiteur</p>
              <p className="text-[11px] leading-relaxed text-slate-400">
                Connectez votre mobile pour enregistrer vos pronostics et alertes.
              </p>
            </div>
          )}
        </div>
      </aside>

      {/* Mobile Drawer Navigation */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/60"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative flex w-64 max-w-[80vw] flex-col bg-slate-900 text-slate-100">
            <div className="flex h-16 items-center justify-between px-5 border-b border-slate-800">
              <span className="font-display text-lg font-bold text-white">Gaston pro</span>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                aria-label="Fermer le menu"
                className="rounded-lg p-2 text-slate-400 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 p-3">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeView === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveView(item.id);
                      setMobileNavOpen(false);
                    }}
                    className={`flex w-full items-center justify-between rounded-lg px-3.5 py-2.5 text-sm font-medium ${
                      active ? 'bg-emerald-700 text-white' : 'text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <Icon className="h-4 w-4" />
                      <span>{item.label}</span>
                    </span>
                    {item.id === 'alerts' && unreadNotificationsCount > 0 && (
                      <span className="font-mono text-xs font-bold text-amber-300 tabular-nums">
                        {unreadNotificationsCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex flex-1 flex-col lg:pl-64">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-8 border-b border-slate-200 bg-white/95 px-4 backdrop-blur-xs sm:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Ouvrir le menu de navigation"
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="truncate text-base font-semibold text-slate-900 sm:text-lg">
              {activeNavMeta.label}
            </h1>
          </div>

          <nav className="hidden xl:flex items-center gap-6 text-sm font-medium text-slate-600">
            <button
              type="button"
              onClick={() => setActiveView('matches')}
              className={`hover:text-slate-900 whitespace-nowrap shrink-0 ${
                activeView === 'matches' ? 'text-slate-900 underline underline-offset-4' : ''
              }`}
            >
              Cotes en direct
            </button>
            <button
              type="button"
              onClick={() => setActiveView('leaderboard')}
              className={`hover:text-slate-900 whitespace-nowrap shrink-0 ${
                activeView === 'leaderboard' ? 'text-slate-900 underline underline-offset-4' : ''
              }`}
            >
              Classement
            </button>
            <button
              type="button"
              onClick={() => setActiveView('performance')}
              className={`hover:text-slate-900 whitespace-nowrap shrink-0 ${
                activeView === 'performance' ? 'text-slate-900 underline underline-offset-4' : ''
              }`}
            >
              Historique
            </button>
            <button
              type="button"
              onClick={() => setActiveView('vip')}
              className={`hover:text-slate-900 whitespace-nowrap shrink-0 ${
                activeView === 'vip' ? 'text-slate-900 underline underline-offset-4' : ''
              }`}
            >
              Abonnement VIP
            </button>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            {user ? (
              <button
                type="button"
                onClick={() => setActiveView(user.isVip ? 'performance' : 'vip')}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-900 hover:bg-slate-100 whitespace-nowrap shrink-0"
              >
                {user.isVip ? (
                  <Crown className="h-3.5 w-3.5 text-amber-600" />
                ) : (
                  <Smartphone className="h-3.5 w-3.5 text-emerald-700" />
                )}
                <span className="font-mono tabular-nums">{user.phoneMasked}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0"
              >
                <Smartphone className="h-3.5 w-3.5" />
                <span>Connexion Mobile</span>
              </button>
            )}
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6 lg:p-8">
          {loadingInitial ? (
            <div className="space-y-4">
              <div className="h-14 w-full animate-pulse rounded-xl bg-slate-200/70" />
              <div className="h-40 w-full animate-pulse rounded-xl bg-slate-200/70" />
              <div className="h-40 w-full animate-pulse rounded-xl bg-slate-200/70" />
            </div>
          ) : (
            <>
              {activeView === 'matches' && (
                <MatchesWorkspace
                  matches={matches}
                  user={user}
                  selectedPick={selectedPick}
                  onSelectPick={(matchId, outcome) => setSelectedPick({ matchId, outcome })}
                  onClearPick={() => setSelectedPick(null)}
                  onSubmitPrediction={handleSubmitPrediction}
                  onOpenAlertModal={(match) => setAlertTargetMatch(match)}
                  onNavigateVip={() => setActiveView('vip')}
                  onRequireAuth={() => setAuthModalOpen(true)}
                />
              )}

              {activeView === 'leaderboard' && (
                <LeaderboardWorkspace leaderboard={leaderboard} currentUser={user} />
              )}

              {activeView === 'performance' && (
                <PerformanceWorkspace
                  user={user}
                  predictions={predictions}
                  onSettlePrediction={handleSettlePrediction}
                  onRequireAuth={() => setAuthModalOpen(true)}
                  onNavigateMatches={() => setActiveView('matches')}
                />
              )}

              {activeView === 'alerts' && (
                <AlertsWorkspace
                  user={user}
                  matches={matches}
                  alerts={alerts}
                  notifications={notifications}
                  onCreateAlert={handleCreateAlert}
                  onDeleteAlert={handleDeleteAlert}
                  onMarkAllRead={handleMarkAllRead}
                  onGoToMatch={(matchId) => {
                    setSelectedPick({ matchId, outcome: 'home' });
                    setActiveView('matches');
                  }}
                  onRequireAuth={() => setAuthModalOpen(true)}
                />
              )}

              {activeView === 'vip' && (
                <VipPaymentWorkspace
                  user={user}
                  payments={payments}
                  onInitiatePayment={handleInitiatePayment}
                  onRedeemCode={handleRedeemCode}
                  onRequireAuth={() => setAuthModalOpen(true)}
                />
              )}
            </>
          )}
        </main>
      </div>

      <AuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onSuccess={handleAuthSuccess}
      />

      <AlertCreatorModal
        match={alertTargetMatch}
        onClose={() => setAlertTargetMatch(null)}
        onCreate={handleCreateAlert}
      />
    </div>
  );
}
