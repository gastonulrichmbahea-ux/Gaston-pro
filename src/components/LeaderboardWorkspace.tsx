import React, { useMemo, useState } from 'react';
import { Award, Crown, Trophy, X } from 'lucide-react';
import type { SportType, TipsterProfile, UserAccount } from '../domain/pronostics';

interface LeaderboardWorkspaceProps {
  leaderboard: TipsterProfile[];
  currentUser: UserAccount | null;
}

export function LeaderboardWorkspace({
  leaderboard,
  currentUser,
}: LeaderboardWorkspaceProps) {
  const [sportFilter, setSportFilter] = useState<'Tous' | SportType>('Tous');
  const [selectedTipster, setSelectedTipster] = useState<TipsterProfile | null>(null);

  const filtered = useMemo(() => {
    if (sportFilter === 'Tous') return leaderboard;
    return leaderboard.filter((t) => t.specialty === sportFilter);
  }, [leaderboard, sportFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Classement des meilleurs parieurs</h2>
          <p className="text-xs text-slate-500">
            Classement mis à jour automatiquement selon les pronostics clôturés, le ROI et la régularité.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
          {(['Tous', 'Football', 'Basketball', 'Tennis', 'Rugby'] as const).map((sport) => (
            <button
              key={sport}
              type="button"
              onClick={() => setSportFilter(sport)}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                sportFilter === sport
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {sport}
            </button>
          ))}
        </div>
      </div>

      {filtered.length >= 3 && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {filtered.slice(0, 3).map((tipster, idx) => (
            <button
              key={tipster.id}
              type="button"
              onClick={() => setSelectedTipster(tipster)}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 text-left transition-colors hover:border-slate-300"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  {tipster.avatarUrl ? (
                    <img
                      src={tipster.avatarUrl}
                      alt={tipster.name}
                      referrerPolicy="no-referrer"
                      className="h-12 w-12 rounded-full object-cover bg-slate-100"
                    />
                  ) : (
                    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-900 text-sm font-bold text-white">
                      {tipster.name.slice(0, 2).toUpperCase()}
                    </div>
                  )}
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-base font-semibold text-slate-900">{tipster.name}</span>
                      {tipster.isVip && <Crown className="h-4 w-4 text-amber-600" aria-label="Membre VIP" />}
                    </div>
                    <p className="text-xs text-slate-500">
                      {tipster.specialty} · {tipster.phoneMasked}
                    </p>
                  </div>
                </div>
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-100 font-mono text-xs font-bold text-slate-900 tabular-nums">
                  #{idx + 1}
                </span>
              </div>

              <div className="mt-5 grid grid-cols-3 gap-2 border-t border-slate-100 pt-4">
                <div>
                  <p className="text-[11px] text-slate-500">ROI</p>
                  <p className="font-mono text-sm font-bold text-emerald-700 tabular-nums">
                    +{tipster.roiPercent.toFixed(1)}%
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-500">Réussite</p>
                  <p className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                    {tipster.winRatePercent.toFixed(1)}%
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-500">Points</p>
                  <p className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                    {tipster.points.toLocaleString('fr-FR')}
                  </p>
                </div>
              </div>
            </button>
          ))}
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="px-4 py-3">Rang</th>
                <th className="px-4 py-3">Parieur</th>
                <th className="px-4 py-3">Spécialité</th>
                <th className="px-4 py-3 text-right">Paris</th>
                <th className="px-4 py-3 text-right">Réussite</th>
                <th className="px-4 py-3 text-right">ROI</th>
                <th className="px-4 py-3 text-right">Gain net</th>
                <th className="px-4 py-3 text-right">Série</th>
                <th className="px-4 py-3 text-right">Points</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((tipster, index) => {
                const isMe = currentUser?.id === tipster.id;
                return (
                  <tr
                    key={tipster.id}
                    onClick={() => setSelectedTipster(tipster)}
                    className={`cursor-pointer transition-colors hover:bg-slate-50 ${
                      isMe ? 'bg-emerald-50/50' : ''
                    }`}
                  >
                    <td className="px-4 py-3 font-mono text-xs font-bold text-slate-700 tabular-nums">
                      #{index + 1}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        {tipster.avatarUrl ? (
                          <img
                            src={tipster.avatarUrl}
                            alt={tipster.name}
                            referrerPolicy="no-referrer"
                            className="h-8 w-8 rounded-full object-cover bg-slate-100"
                          />
                        ) : (
                          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-200 text-xs font-bold text-slate-700">
                            {tipster.name.slice(0, 2).toUpperCase()}
                          </div>
                        )}
                        <div>
                          <div className="flex items-center gap-1.5 font-semibold text-slate-900">
                            <span>{tipster.name}</span>
                            {isMe && <span className="text-xs font-medium text-emerald-700">(Vous)</span>}
                            {tipster.isVip && <Crown className="h-3.5 w-3.5 text-amber-600" aria-label="VIP" />}
                          </div>
                          <span className="text-xs text-slate-500">{tipster.phoneMasked}</span>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">{tipster.specialty}</td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-slate-700 tabular-nums">
                      {tipster.wonBets}/{tipster.totalBets}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs font-semibold text-slate-900 tabular-nums">
                      {tipster.winRatePercent.toFixed(1)}%
                    </td>
                    <td
                      className={`px-4 py-3 text-right font-mono text-xs font-semibold tabular-nums ${
                        tipster.roiPercent >= 0 ? 'text-emerald-700' : 'text-red-600'
                      }`}
                    >
                      {tipster.roiPercent >= 0 ? '+' : ''}
                      {tipster.roiPercent.toFixed(1)}%
                    </td>
                    <td
                      className={`px-4 py-3 text-right font-mono text-xs font-semibold tabular-nums ${
                        tipster.netProfitUnits >= 0 ? 'text-emerald-700' : 'text-red-600'
                      }`}
                    >
                      {tipster.netProfitUnits >= 0 ? '+' : ''}
                      {tipster.netProfitUnits.toFixed(1)} u
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-slate-700 tabular-nums">
                      {tipster.currentStreak}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs font-bold text-slate-900 tabular-nums">
                      {tipster.points.toLocaleString('fr-FR')}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {selectedTipster && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="tipster-detail-title"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                {selectedTipster.avatarUrl ? (
                  <img
                    src={selectedTipster.avatarUrl}
                    alt={selectedTipster.name}
                    referrerPolicy="no-referrer"
                    className="h-14 w-14 rounded-full object-cover"
                  />
                ) : (
                  <div className="flex h-14 w-14 items-center justify-center rounded-full bg-slate-900 text-base font-bold text-white">
                    {selectedTipster.name.slice(0, 2).toUpperCase()}
                  </div>
                )}
                <div>
                  <h3 id="tipster-detail-title" className="text-lg font-semibold text-slate-900">
                    {selectedTipster.name}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {selectedTipster.specialty} · {selectedTipster.isVip ? 'Statut VIP vérifié' : 'Parieur standard'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTipster(null)}
                aria-label="Fermer la fiche parieur"
                className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mt-4 text-sm leading-relaxed text-slate-600">{selectedTipster.bio}</p>

            <div className="mt-5 grid grid-cols-2 gap-3 rounded-lg bg-slate-50 p-4">
              <div>
                <p className="text-xs text-slate-500">Gain cumulé</p>
                <p className="font-mono text-base font-bold text-emerald-700 tabular-nums">
                  {selectedTipster.netProfitUnits >= 0 ? '+' : ''}
                  {selectedTipster.netProfitUnits.toFixed(1)} u
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Taux de réussite</p>
                <p className="font-mono text-base font-bold text-slate-900 tabular-nums">
                  {selectedTipster.winRatePercent.toFixed(1)}%
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Série en cours</p>
                <p className="font-mono text-base font-bold text-slate-900 tabular-nums">
                  {selectedTipster.currentStreak} succès
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Forme récente</p>
                <div className="mt-1 flex items-center gap-1.5 font-mono text-xs font-bold">
                  {selectedTipster.recentForm.length > 0 ? (
                    selectedTipster.recentForm.map((res, i) => (
                      <span
                        key={i}
                        className={res === 'W' ? 'text-emerald-700' : 'text-red-600'}
                      >
                        {res === 'W' ? 'G' : 'P'}
                      </span>
                    ))
                  ) : (
                    <span className="text-slate-400">—</span>
                  )}
                </div>
              </div>
            </div>

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedTipster(null)}
                className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
              >
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
