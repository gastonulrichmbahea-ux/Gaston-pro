import React, { useMemo, useState } from 'react';
import { BarChart3, CheckCircle2, Smartphone, XCircle } from 'lucide-react';
import {
  computePerformanceSummary,
  type OutcomeKey,
  type Prediction,
  type UserAccount,
} from '../domain/pronostics';

interface PerformanceWorkspaceProps {
  user: UserAccount | null;
  predictions: Prediction[];
  onSettlePrediction: (predictionId: string, outcome: OutcomeKey) => Promise<void>;
  onRequireAuth: () => void;
  onNavigateMatches: () => void;
}

export function PerformanceWorkspace({
  user,
  predictions,
  onSettlePrediction,
  onRequireAuth,
  onNavigateMatches,
}: PerformanceWorkspaceProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'won' | 'lost'>('all');
  const [settlingId, setSettlingId] = useState<string | null>(null);

  const summary = useMemo(() => computePerformanceSummary(predictions), [predictions]);

  const filteredPredictions = useMemo(() => {
    if (statusFilter === 'all') return predictions;
    return predictions.filter((p) => p.status === statusFilter);
  }, [predictions, statusFilter]);

  if (!user) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white px-6 py-14 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
          <Smartphone className="h-6 w-6" />
        </div>
        <h2 className="mt-4 text-lg font-semibold text-slate-900">
          Connectez votre numéro mobile pour suivre vos performances
        </h2>
        <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-500">
          Consultez votre courbe de progression, votre ROI par sport et l’historique complet de vos pronostics.
        </p>
        <button
          type="button"
          onClick={onRequireAuth}
          className="mt-5 rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800"
        >
          Connexion par mobile
        </button>
      </div>
    );
  }

  async function handleSettle(pred: Prediction, asWin: boolean) {
    setSettlingId(pred.id);
    try {
      const altOutcome: OutcomeKey = pred.pick === 'home' ? 'away' : 'home';
      await onSettlePrediction(pred.id, asWin ? pred.pick : altOutcome);
    } finally {
      setSettlingId(null);
    }
  }

  // Build SVG path for equity curve
  const curvePoints = summary.equityCurve;
  const minVal = Math.min(0, ...curvePoints.map((p) => p.cumulativeProfit));
  const maxVal = Math.max(20, ...curvePoints.map((p) => p.cumulativeProfit));
  const range = Math.max(1, maxVal - minVal);
  const svgW = 640;
  const svgH = 180;
  const padX = 20;
  const padY = 20;

  const coords = curvePoints.map((pt, idx) => {
    const x =
      curvePoints.length === 1
        ? svgW / 2
        : padX + (idx / (curvePoints.length - 1)) * (svgW - padX * 2);
    const y = svgH - padY - ((pt.cumulativeProfit - minVal) / range) * (svgH - padY * 2);
    return { x, y, pt };
  });

  const polyline = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Taux de réussite</p>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {summary.winRatePercent.toFixed(1)}%
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {summary.wonBets} gagnés sur {summary.settledBets} clôturés
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">ROI global</p>
          <p
            className={`mt-2 font-mono text-2xl font-bold tabular-nums ${
              summary.roiPercent >= 0 ? 'text-emerald-700' : 'text-red-600'
            }`}
          >
            {summary.roiPercent >= 0 ? '+' : ''}
            {summary.roiPercent.toFixed(1)}%
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            Mise totale : {summary.totalStaked.toFixed(0)} u
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Gain net cumulé</p>
          <p
            className={`mt-2 font-mono text-2xl font-bold tabular-nums ${
              summary.netProfit >= 0 ? 'text-emerald-700' : 'text-red-600'
            }`}
          >
            {summary.netProfit >= 0 ? '+' : ''}
            {summary.netProfit.toFixed(2)} u
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {summary.pendingBets} pronostic(s) en attente
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Série en cours</p>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {summary.currentStreak}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            Meilleure série : {summary.bestStreak} victoire(s)
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-8">
          <div className="flex items-center justify-between pb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Courbe de progression (unités)</h2>
              <p className="text-xs text-slate-500">Évolution du profit net au fil de vos pronostics clôturés</p>
            </div>
            <BarChart3 className="h-4 w-4 text-slate-400" />
          </div>

          {coords.length === 0 ? (
            <div className="flex h-44 flex-col items-center justify-center rounded-lg bg-slate-50 text-center">
              <p className="text-sm font-medium text-slate-700">Aucun pronostic clôturé pour le moment</p>
              <p className="mt-1 text-xs text-slate-500">
                Placez un pronostic puis clôturez-le pour tracer votre courbe de ROI.
              </p>
            </div>
          ) : (
            <div className="w-full overflow-hidden">
              <svg
                viewBox={`0 0 ${svgW} ${svgH}`}
                className="h-48 w-full"
                role="img"
                aria-label="Courbe de performance cumulée en unités"
              >
                <line
                  x1={padX}
                  y1={svgH - padY - ((0 - minVal) / range) * (svgH - padY * 2)}
                  x2={svgW - padX}
                  y2={svgH - padY - ((0 - minVal) / range) * (svgH - padY * 2)}
                  stroke="#cbd5e1"
                  strokeDasharray="4 4"
                  strokeWidth="1"
                />
                <text
                  x={padX}
                  y={svgH - padY - ((0 - minVal) / range) * (svgH - padY * 2) - 5}
                  fill="#64748b"
                  fontSize="10"
                  fontFamily="JetBrains Mono, monospace"
                >
                  0 u
                </text>
                <text
                  x={padX}
                  y={padY - 4}
                  fill="#64748b"
                  fontSize="10"
                  fontFamily="JetBrains Mono, monospace"
                >
                  +{maxVal.toFixed(1)} u
                </text>
                {coords.length > 1 && (
                  <polyline
                    fill="none"
                    stroke="#047857"
                    strokeWidth="2.5"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    points={polyline}
                  />
                )}
                {coords.map(({ x, y, pt }) => (
                  <g key={pt.index}>
                    <circle
                      cx={x}
                      cy={y}
                      r="4.5"
                      fill={pt.cumulativeProfit >= 0 ? '#047857' : '#dc2626'}
                      stroke="#ffffff"
                      strokeWidth="2"
                    />
                  </g>
                ))}
              </svg>
              <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
                <span>Départ (0.00 u)</span>
                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                  Actuel : {summary.netProfit >= 0 ? '+' : ''}
                  {summary.netProfit.toFixed(2)} u
                </span>
              </div>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-4">
          <h2 className="text-base font-semibold text-slate-900">Bilan par discipline</h2>
          <p className="text-xs text-slate-500">Répartition de vos résultats clôturés</p>

          <div className="mt-5 space-y-4">
            {summary.bySport.map((row) => {
              const rate = row.bets > 0 ? Math.round((row.won / row.bets) * 100) : 0;
              return (
                <div key={row.sport}>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-800">{row.sport}</span>
                    <span className="font-mono text-slate-600 tabular-nums">
                      {row.won}/{row.bets} ·{' '}
                      <strong className={row.netProfit >= 0 ? 'text-emerald-700' : 'text-red-600'}>
                        {row.netProfit >= 0 ? '+' : ''}
                        {row.netProfit.toFixed(1)} u
                      </strong>
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-emerald-600 transition-all"
                      style={{ width: `${rate}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Historique complet des pronostics</h2>
            <p className="text-xs text-slate-500">
              Vous pouvez simuler la clôture d’un pari en attente pour actualiser votre ROI et votre classement.
            </p>
          </div>
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            {[
              { id: 'all', label: 'Tous' },
              { id: 'pending', label: 'En attente' },
              { id: 'won', label: 'Gagnés' },
              { id: 'lost', label: 'Perdus' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id as typeof statusFilter)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  statusFilter === tab.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {filteredPredictions.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-slate-800">Aucun pronostic dans cette catégorie.</p>
            <button
              type="button"
              onClick={onNavigateMatches}
              className="mt-3 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
            >
              Explorer les matchs en direct
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="px-4 py-3">Rencontre</th>
                  <th className="px-4 py-3">Pronostic</th>
                  <th className="px-4 py-3 text-right">Cote</th>
                  <th className="px-4 py-3 text-right">Mise</th>
                  <th className="px-4 py-3 text-right">Résultat</th>
                  <th className="px-4 py-3 text-right">Statut / Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredPredictions.map((pred) => (
                  <tr key={pred.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{pred.matchLabel}</p>
                      <p className="text-xs text-slate-500">
                        {pred.sport} · {pred.league} · {new Date(pred.createdAt).toLocaleDateString('fr-FR')}
                      </p>
                      {pred.note && <p className="mt-0.5 text-xs italic text-slate-500">{pred.note}</p>}
                    </td>
                    <td className="px-4 py-3 text-xs font-medium text-slate-800">{pred.pickLabel}</td>
                    <td className="px-4 py-3 text-right font-mono text-xs font-semibold text-slate-900 tabular-nums">
                      {pred.oddAtPlacement.toFixed(2)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-slate-700 tabular-nums">
                      {pred.stake.toFixed(0)} u
                    </td>
                    <td
                      className={`px-4 py-3 text-right font-mono text-xs font-bold tabular-nums ${
                        pred.status === 'won'
                          ? 'text-emerald-700'
                          : pred.status === 'lost'
                            ? 'text-red-600'
                            : 'text-slate-500'
                      }`}
                    >
                      {pred.status === 'pending'
                        ? `Pot. ${pred.potentialReturn.toFixed(1)} u`
                        : `${pred.netProfit >= 0 ? '+' : ''}${pred.netProfit.toFixed(2)} u`}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {pred.status === 'pending' ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={settlingId === pred.id}
                            onClick={() => handleSettle(pred, true)}
                            aria-label={`Valider comme gagné : ${pred.matchLabel}`}
                            className="rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 disabled:opacity-50"
                          >
                            Gagné
                          </button>
                          <button
                            type="button"
                            disabled={settlingId === pred.id}
                            onClick={() => handleSettle(pred, false)}
                            aria-label={`Valider comme perdu : ${pred.matchLabel}`}
                            className="rounded-md border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50"
                          >
                            Perdu
                          </button>
                        </div>
                      ) : pred.status === 'won' ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>Gagné</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-600">
                          <XCircle className="h-3.5 w-3.5" />
                          <span>Perdu</span>
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
