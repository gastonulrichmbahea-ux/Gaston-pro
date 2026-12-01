import React, { useEffect, useState } from 'react';
import { Bell, X } from 'lucide-react';
import type { OutcomeKey, SportsEvent } from '../domain/pronostics';

interface AlertCreatorModalProps {
  match: SportsEvent | null;
  onClose: () => void;
  onCreate: (payload: {
    matchId: string;
    outcome: OutcomeKey;
    condition: 'gte' | 'lte';
    targetOdd: number;
    notifySms: boolean;
  }) => Promise<void>;
}

export function AlertCreatorModal({ match, onClose, onCreate }: AlertCreatorModalProps) {
  const [outcome, setOutcome] = useState<OutcomeKey>('home');
  const [condition, setCondition] = useState<'gte' | 'lte'>('gte');
  const [targetOdd, setTargetOdd] = useState('2.20');
  const [notifySms, setNotifySms] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (match) {
      setOutcome('home');
      setCondition('gte');
      setTargetOdd(String(Math.round((match.odds.home.value + 0.05) * 100) / 100));
      setError(null);
    }
  }, [match]);

  if (!match) return null;

  const currentOdd =
    outcome === 'home'
      ? match.odds.home.value
      : outcome === 'away'
        ? match.odds.away.value
        : match.odds.draw?.value ?? match.odds.home.value;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!match) return;
    setError(null);
    const parsed = Number(targetOdd);
    if (!Number.isFinite(parsed) || parsed < 1.05 || parsed > 18) {
      setError('Veuillez saisir une cote cible valide entre 1.05 et 18.00.');
      return;
    }
    setLoading(true);
    try {
      await onCreate({
        matchId: match.id,
        outcome,
        condition,
        targetOdd: parsed,
        notifySms,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossible de créer cette alerte.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="alert-modal-title"
    >
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-50 text-amber-700">
              <Bell className="h-5 w-5" />
            </div>
            <div>
              <h2 id="alert-modal-title" className="text-base font-semibold text-slate-900">
                Suivre une cote en direct
              </h2>
              <p className="text-xs text-slate-500">
                {match.homeTeam} vs {match.awayTeam}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer la fenêtre d'alerte"
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          {error && (
            <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="modal-alert-outcome" className="block text-sm font-medium text-slate-700">
              Issue surveillée
            </label>
            <select
              id="modal-alert-outcome"
              value={outcome}
              onChange={(e) => setOutcome(e.target.value as OutcomeKey)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
            >
              <option value="home">
                {match.homeTeam} (actuelle : {match.odds.home.value.toFixed(2)})
              </option>
              {match.odds.draw && (
                <option value="draw">
                  Match Nul (actuelle : {match.odds.draw.value.toFixed(2)})
                </option>
              )}
              <option value="away">
                {match.awayTeam} (actuelle : {match.odds.away.value.toFixed(2)})
              </option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="modal-alert-condition" className="block text-sm font-medium text-slate-700">
                Condition
              </label>
              <select
                id="modal-alert-condition"
                value={condition}
                onChange={(e) => setCondition(e.target.value as 'gte' | 'lte')}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
              >
                <option value="gte">Supérieure ou égale (≥)</option>
                <option value="lte">Inférieure ou égale (≤)</option>
              </select>
            </div>
            <div>
              <label htmlFor="modal-alert-target" className="block text-sm font-medium text-slate-700">
                Cote cible
              </label>
              <input
                id="modal-alert-target"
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
          </div>

          <p className="text-xs text-slate-500">
            Cote actuelle observée : <span className="font-mono font-semibold text-slate-900 tabular-nums">{currentOdd.toFixed(2)}</span>
          </p>

          <label className="flex cursor-pointer items-center gap-2.5 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={notifySms}
              onChange={(e) => setNotifySms(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
            />
            <span>Recevoir aussi une notification SMS sur mon mobile</span>
          </label>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={loading}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
            >
              {loading ? 'Activation...' : 'Activer l’alerte'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
