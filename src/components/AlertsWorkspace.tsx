import React, { useEffect, useState } from 'react';
import { Bell, BellRing, Check, Smartphone, Trash2 } from 'lucide-react';
import type {
  NotificationItem,
  OddsAlert,
  OutcomeKey,
  SportsEvent,
  UserAccount,
} from '../domain/pronostics';

interface AlertsWorkspaceProps {
  user: UserAccount | null;
  matches: SportsEvent[];
  alerts: OddsAlert[];
  notifications: NotificationItem[];
  onCreateAlert: (payload: {
    matchId: string;
    outcome: OutcomeKey;
    condition: 'gte' | 'lte';
    targetOdd: number;
    notifySms: boolean;
  }) => Promise<void>;
  onDeleteAlert: (alertId: string) => Promise<void>;
  onMarkAllRead: () => Promise<void>;
  onGoToMatch: (matchId: string) => void;
  onRequireAuth: () => void;
}

export function AlertsWorkspace({
  user,
  matches,
  alerts,
  notifications,
  onCreateAlert,
  onDeleteAlert,
  onMarkAllRead,
  onGoToMatch,
  onRequireAuth,
}: AlertsWorkspaceProps) {
  const [matchId, setMatchId] = useState(matches[0]?.id || '');
  const [outcome, setOutcome] = useState<OutcomeKey>('home');
  const [condition, setCondition] = useState<'gte' | 'lte'>('gte');
  const [targetOdd, setTargetOdd] = useState('2.25');
  const [notifySms, setNotifySms] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    if (!matchId && matches.length > 0) {
      setMatchId(matches[0].id);
    }
  }, [matches, matchId]);

  const selectedMatch = matches.find((m) => m.id === matchId) || matches[0];

  if (!user) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white px-6 py-14 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
          <Bell className="h-6 w-6" />
        </div>
        <h2 className="mt-4 text-lg font-semibold text-slate-900">
          Notifications personnalisées sur les cotes en direct
        </h2>
        <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-500">
          Connectez-vous avec votre numéro de téléphone mobile pour recevoir des alertes instantanées dès qu’une cote franchit votre seuil.
        </p>
        <button
          type="button"
          onClick={onRequireAuth}
          className="mt-5 inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800"
        >
          <Smartphone className="h-4 w-4" />
          <span>Connexion par mobile</span>
        </button>
      </div>
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedMatch) return;
    setFeedback(null);
    const parsedOdd = Number(targetOdd);
    if (!Number.isFinite(parsedOdd) || parsedOdd < 1.05 || parsedOdd > 18) {
      setFeedback({ type: 'error', text: 'La cote cible doit être comprise entre 1.05 et 18.00.' });
      return;
    }

    setSubmitting(true);
    try {
      await onCreateAlert({
        matchId: selectedMatch.id,
        outcome,
        condition,
        targetOdd: parsedOdd,
        notifySms,
      });
      setFeedback({
        type: 'success',
        text: `Alerte activée sur ${selectedMatch.homeTeam} vs ${selectedMatch.awayTeam}.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Erreur lors de la création.',
      });
    } finally {
      setSubmitting(false);
    }
  }

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <div className="space-y-6 lg:col-span-5">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-base font-semibold text-slate-900">Créer une alerte de cote</h2>
          <p className="mt-1 text-xs text-slate-500">
            Surveillez les variations en temps réel et soyez prévenu au meilleur moment.
          </p>

          {feedback && (
            <div
              role="status"
              className={`mt-4 rounded-lg border px-3.5 py-2.5 text-xs font-medium ${
                feedback.type === 'success'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-red-200 bg-red-50 text-red-700'
              }`}
            >
              {feedback.text}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            <div>
              <label htmlFor="alert-match-select" className="block text-xs font-medium text-slate-700">
                Événement sportif
              </label>
              <select
                id="alert-match-select"
                value={matchId}
                onChange={(e) => setMatchId(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
              >
                {matches.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.homeTeam} vs {m.awayTeam} ({m.sport})
                  </option>
                ))}
              </select>
            </div>

            {selectedMatch && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="alert-outcome-select" className="block text-xs font-medium text-slate-700">
                    Issue
                  </label>
                  <select
                    id="alert-outcome-select"
                    value={outcome}
                    onChange={(e) => setOutcome(e.target.value as OutcomeKey)}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                  >
                    <option value="home">
                      {selectedMatch.homeTeam} ({selectedMatch.odds.home.value.toFixed(2)})
                    </option>
                    {selectedMatch.odds.draw && (
                      <option value="draw">
                        Match Nul ({selectedMatch.odds.draw.value.toFixed(2)})
                      </option>
                    )}
                    <option value="away">
                      {selectedMatch.awayTeam} ({selectedMatch.odds.away.value.toFixed(2)})
                    </option>
                  </select>
                </div>

                <div>
                  <label htmlFor="alert-condition-select" className="block text-xs font-medium text-slate-700">
                    Déclencheur
                  </label>
                  <select
                    id="alert-condition-select"
                    value={condition}
                    onChange={(e) => setCondition(e.target.value as 'gte' | 'lte')}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                  >
                    <option value="gte">Cote ≥ cible</option>
                    <option value="lte">Cote ≤ cible</option>
                  </select>
                </div>
              </div>
            )}

            <div>
              <label htmlFor="alert-target-input" className="block text-xs font-medium text-slate-700">
                Cote cible
              </label>
              <input
                id="alert-target-input"
                type="number"
                step="0.01"
                min="1.05"
                max="18.00"
                required
                value={targetOdd}
                onChange={(e) => setTargetOdd(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-mono text-sm text-slate-900 tabular-nums focus:border-emerald-600 focus:outline-none"
              />
            </div>

            <label className="flex cursor-pointer items-center gap-2.5 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={notifySms}
                onChange={(e) => setNotifySms(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
              />
              <span>Envoyer un SMS sur le {user.phoneMasked} au déclenchement</span>
            </label>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 disabled:opacity-60"
            >
              {submitting ? 'Enregistrement...' : 'Activer la surveillance'}
            </button>
          </form>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h3 className="text-base font-semibold text-slate-900">Mes alertes configurées</h3>
          {alerts.length === 0 ? (
            <p className="mt-3 text-xs text-slate-500">
              Aucune alerte configurée. Ajoutez un seuil ci-dessus pour suivre une cote automatiquement.
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-slate-100">
              {alerts.map((al) => (
                <li key={al.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900">{al.matchLabel}</p>
                    <p className="mt-0.5 text-xs text-slate-600">
                      {al.outcomeLabel} ·{' '}
                      <span className="font-mono font-semibold tabular-nums">
                        {al.condition === 'gte' ? '≥' : '≤'} {al.targetOdd.toFixed(2)}
                      </span>{' '}
                      ·{' '}
                      <span
                        className={
                          al.triggered ? 'font-semibold text-emerald-700' : 'text-amber-700'
                        }
                      >
                        {al.triggered ? 'Déclenchée' : 'Surveillance active'}
                      </span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteAlert(al.id)}
                    aria-label={`Supprimer l’alerte sur ${al.matchLabel}`}
                    className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600 shrink-0"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-7">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Flux des notifications en direct</h2>
            <p className="text-xs text-slate-500 tabular-nums">
              {unreadCount > 0 ? `${unreadCount} notification(s) non lue(s)` : 'Toutes les notifications sont lues'}
            </p>
          </div>
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={onMarkAllRead}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <Check className="h-3.5 w-3.5 text-emerald-700" />
              <span>Tout marquer comme lu</span>
            </button>
          )}
        </div>

        {notifications.length === 0 ? (
          <div className="py-12 text-center">
            <BellRing className="mx-auto h-8 w-8 text-slate-300" />
            <p className="mt-3 text-sm font-medium text-slate-700">Aucune notification reçue</p>
            <p className="mt-1 text-xs text-slate-500">
              Dès qu’une cote surveillée atteint votre objectif, l’alerte apparaît ici en temps réel.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {notifications.map((notif) => (
              <li
                key={notif.id}
                className={`flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between ${
                  !notif.read ? 'bg-emerald-50/35 px-3 -mx-3 rounded-lg' : ''
                }`}
              >
                <div>
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-semibold text-slate-900">{notif.title}</p>
                    {!notif.read && (
                      <span className="text-[11px] font-semibold text-emerald-700">· Nouveau</span>
                    )}
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">{notif.message}</p>
                  <p className="mt-1 font-mono text-[11px] text-slate-400 tabular-nums">
                    {new Date(notif.createdAt).toLocaleTimeString('fr-FR', {
                      hour: '2-digit',
                      minute: '2-digit',
                      second: '2-digit',
                    })}
                  </p>
                </div>

                {notif.matchId !== 'vip' && (
                  <button
                    type="button"
                    onClick={() => onGoToMatch(notif.matchId)}
                    className="self-start rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 sm:self-center"
                  >
                    Voir le match
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
