import React, { useMemo, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  Bell,
  Crown,
  Lock,
  Search,
  Send,
  TrendingUp,
} from 'lucide-react';
import {
  calculatePotentialReturn,
  type OutcomeKey,
  type SportType,
  type SportsEvent,
  type UserAccount,
} from '../domain/pronostics';

interface MatchesWorkspaceProps {
  matches: SportsEvent[];
  user: UserAccount | null;
  selectedPick: { matchId: string; outcome: OutcomeKey } | null;
  onSelectPick: (matchId: string, outcome: OutcomeKey) => void;
  onClearPick: () => void;
  onSubmitPrediction: (payload: {
    matchId: string;
    pick: OutcomeKey;
    stake: number;
    note: string;
  }) => Promise<void>;
  onOpenAlertModal: (match: SportsEvent) => void;
  onNavigateVip: () => void;
  onRequireAuth: () => void;
}

const SPORTS_FILTERS: ('Tous' | SportType)[] = [
  'Tous',
  'Football',
  'Basketball',
  'Tennis',
  'Rugby',
];

export function MatchesWorkspace({
  matches,
  user,
  selectedPick,
  onSelectPick,
  onClearPick,
  onSubmitPrediction,
  onOpenAlertModal,
  onNavigateVip,
  onRequireAuth,
}: MatchesWorkspaceProps) {
  const [sportFilter, setSportFilter] = useState<'Tous' | SportType>('Tous');
  const [statusFilter, setStatusFilter] = useState<'all' | 'live' | 'upcoming' | 'vip'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [stakeInput, setStakeInput] = useState('25');
  const [noteInput, setNoteInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const filteredMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return matches.filter((m) => {
      if (sportFilter !== 'Tous' && m.sport !== sportFilter) return false;
      if (statusFilter === 'live' && m.status !== 'live') return false;
      if (statusFilter === 'upcoming' && m.status !== 'upcoming') return false;
      if (statusFilter === 'vip' && !m.isVip) return false;
      if (
        q &&
        !m.homeTeam.toLowerCase().includes(q) &&
        !m.awayTeam.toLowerCase().includes(q) &&
        !m.league.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [matches, sportFilter, statusFilter, searchQuery]);

  const activeMatch = useMemo(
    () => (selectedPick ? matches.find((m) => m.id === selectedPick.matchId) || null : null),
    [matches, selectedPick]
  );

  const activeOdd = useMemo(() => {
    if (!activeMatch || !selectedPick) return null;
    if (selectedPick.outcome === 'home') return activeMatch.odds.home.value;
    if (selectedPick.outcome === 'away') return activeMatch.odds.away.value;
    return activeMatch.odds.draw?.value ?? null;
  }, [activeMatch, selectedPick]);

  const activePickLabel = useMemo(() => {
    if (!activeMatch || !selectedPick) return '';
    if (selectedPick.outcome === 'home') return activeMatch.homeTeam;
    if (selectedPick.outcome === 'away') return activeMatch.awayTeam;
    return 'Match Nul';
  }, [activeMatch, selectedPick]);

  const stakeNumber = Number(stakeInput);
  const potentialReturn =
    activeOdd && Number.isFinite(stakeNumber) && stakeNumber > 0
      ? calculatePotentialReturn(stakeNumber, activeOdd)
      : 0;

  async function handleTicketSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedPick || !activeMatch) return;
    if (!user) {
      onRequireAuth();
      return;
    }
    if (activeMatch.isVip && !user.isVip) {
      setFeedback({
        type: 'error',
        text: 'Cet événement est réservé aux membres VIP. Activez un pass VIP pour pronostiquer.',
      });
      return;
    }
    setFeedback(null);
    setSubmitting(true);
    try {
      await onSubmitPrediction({
        matchId: activeMatch.id,
        pick: selectedPick.outcome,
        stake: stakeNumber,
        note: noteInput,
      });
      setNoteInput('');
      setFeedback({
        type: 'success',
        text: `Pronostic enregistré sur ${activePickLabel} (cote ${activeOdd?.toFixed(2)}).`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Erreur lors de la validation.',
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
      <div className="space-y-5 xl:col-span-8">
        <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 overflow-x-auto" role="tablist" aria-label="Filtrer par sport">
              {SPORTS_FILTERS.map((sport) => (
                <button
                  key={sport}
                  type="button"
                  role="tab"
                  aria-selected={sportFilter === sport}
                  onClick={() => setSportFilter(sport)}
                  className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    sportFilter === sport
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {sport}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
              {[
                { id: 'all', label: 'Tout' },
                { id: 'live', label: 'En direct' },
                { id: 'upcoming', label: 'À venir' },
                { id: 'vip', label: 'VIP' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id as typeof statusFilter)}
                  className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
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

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between pt-1 border-t border-slate-100">
            <div className="relative flex-1 max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Rechercher un match ou une compétition"
                placeholder="Rechercher une équipe ou une compétition..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:bg-white focus:outline-none"
              />
            </div>
            <p className="text-xs text-slate-500 tabular-nums">
              {filteredMatches.length} événement(s) · Cotes actualisées en direct
            </p>
          </div>
        </div>

        {filteredMatches.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white px-6 py-12 text-center">
            <p className="text-sm font-medium text-slate-900">Aucun événement ne correspond à vos filtres.</p>
            <p className="mt-1 text-xs text-slate-500">
              Réinitialisez les filtres de sport ou la recherche pour afficher les cotes en direct.
            </p>
            <button
              type="button"
              onClick={() => {
                setSportFilter('Tous');
                setStatusFilter('all');
                setSearchQuery('');
              }}
              className="mt-4 rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Afficher tous les matchs
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredMatches.map((match) => {
              const isSelectedMatch = selectedPick?.matchId === match.id;
              const canAccessVip = !match.isVip || Boolean(user?.isVip);

              return (
                <article
                  key={match.id}
                  data-testid={`match-card-${match.id}`}
                  className="rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-slate-300"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span className="font-semibold text-slate-700">{match.sport}</span>
                      <span aria-hidden="true">·</span>
                      <span>{match.league}</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={`font-mono font-medium tabular-nums ${
                          match.status === 'live' ? 'text-emerald-700' : 'text-slate-600'
                        }`}
                      >
                        {match.status === 'live' ? `En direct ${match.minuteLabel}` : match.minuteLabel}
                      </span>
                      {match.isVip && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 font-semibold text-amber-700">
                            <Crown className="h-3.5 w-3.5" />
                            <span>Sélection VIP</span>
                          </span>
                        </>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        if (!user) {
                          onRequireAuth();
                          return;
                        }
                        onOpenAlertModal(match);
                      }}
                      aria-label={`Créer une alerte de cote pour ${match.homeTeam} vs ${match.awayTeam}`}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 transition-colors hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 whitespace-nowrap shrink-0"
                    >
                      <Bell className="h-3.5 w-3.5 text-amber-600" />
                      <span>Alerte cote</span>
                    </button>
                  </div>

                  <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-12 md:items-center">
                    <div className="md:col-span-5">
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-base font-semibold text-slate-900">{match.homeTeam}</span>
                        {match.status === 'live' && (
                          <span className="font-mono text-base font-bold text-slate-900 tabular-nums">
                            {match.score.home}
                          </span>
                        )}
                      </div>
                      <div className="mt-1 flex items-center justify-between gap-3">
                        <span className="text-base font-semibold text-slate-900">{match.awayTeam}</span>
                        {match.status === 'live' && (
                          <span className="font-mono text-base font-bold text-slate-900 tabular-nums">
                            {match.score.away}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="md:col-span-7">
                      <div
                        className={`grid gap-2 ${
                          match.odds.draw ? 'grid-cols-3' : 'grid-cols-2'
                        }`}
                      >
                        {(
                          [
                            { key: 'home' as const, label: '1 · Dom.', odd: match.odds.home },
                            ...(match.odds.draw
                              ? [{ key: 'draw' as const, label: 'N · Nul', odd: match.odds.draw }]
                              : []),
                            { key: 'away' as const, label: '2 · Ext.', odd: match.odds.away },
                          ] as const
                        ).map((item) => {
                          const isSelected =
                            isSelectedMatch && selectedPick?.outcome === item.key;

                          return (
                            <button
                              key={item.key}
                              type="button"
                              onClick={() => onSelectPick(match.id, item.key)}
                              aria-pressed={isSelected}
                              className={`flex flex-col items-center justify-center rounded-lg border px-3 py-2.5 text-center transition-colors ${
                                isSelected
                                  ? 'border-emerald-700 bg-emerald-700 text-white'
                                  : 'border-slate-200 bg-slate-50 text-slate-900 hover:border-emerald-600/50 hover:bg-emerald-50/50'
                              }`}
                            >
                              <span
                                className={`text-[11px] font-medium ${
                                  isSelected ? 'text-emerald-100' : 'text-slate-500'
                                }`}
                              >
                                {item.label}
                              </span>
                              <div className="mt-0.5 flex items-center gap-1">
                                <span className="font-mono text-sm font-bold tabular-nums">
                                  {item.odd.value.toFixed(2)}
                                </span>
                                {item.odd.trend === 'up' && (
                                  <ArrowUpRight
                                    aria-label="Cote en hausse"
                                    className={`h-3.5 w-3.5 ${
                                      isSelected ? 'text-emerald-200' : 'text-emerald-600'
                                    }`}
                                  />
                                )}
                                {item.odd.trend === 'down' && (
                                  <ArrowDownRight
                                    aria-label="Cote en baisse"
                                    className={`h-3.5 w-3.5 ${
                                      isSelected ? 'text-emerald-200' : 'text-red-600'
                                    }`}
                                  />
                                )}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {match.isVip && (
                    <div className="mt-4 rounded-lg border border-amber-200/80 bg-amber-50/60 px-4 py-3">
                      {canAccessVip && match.vipInsight ? (
                        <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between">
                          <div>
                            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-amber-900">
                              <span>Analyse VIP : {match.vipInsight.pickLabel}</span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums">
                                Confiance {match.vipInsight.confidence}%
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums">
                                Cote cible ≥ {match.vipInsight.targetOdds.toFixed(2)}
                              </span>
                            </div>
                            <p className="mt-1 text-xs leading-relaxed text-slate-700">
                              {match.vipInsight.summary}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => onSelectPick(match.id, match.vipInsight!.pick)}
                            className="mt-2 self-start rounded-lg bg-amber-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-800 whitespace-nowrap shrink-0 sm:mt-0"
                          >
                            Suivre ce conseil
                          </button>
                        </div>
                      ) : (
                        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                          <div className="flex items-center gap-2.5 text-xs text-amber-900">
                            <Lock className="h-4 w-4 shrink-0 text-amber-700" />
                            <span>
                              Pronostic d’expert VIP et indice de confiance réservés aux abonnés.
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={onNavigateVip}
                            className="self-start rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap shrink-0"
                          >
                            Débloquer avec VIP
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>

      <aside className="xl:col-span-4">
        <div className="sticky top-20 rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-emerald-700" />
              <h2 className="text-base font-semibold text-slate-900">Ticket de pronostic</h2>
            </div>
            {selectedPick && (
              <button
                type="button"
                onClick={onClearPick}
                className="text-xs font-medium text-slate-500 hover:text-slate-900"
              >
                Effacer
              </button>
            )}
          </div>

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

          {!activeMatch || !selectedPick || activeOdd === null ? (
            <div className="py-10 text-center">
              <p className="text-sm font-medium text-slate-700">Aucune cote sélectionnée</p>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
                Cliquez sur une cote (1, N ou 2) dans la liste des matchs en direct pour préparer votre pronostic.
              </p>
            </div>
          ) : (
            <form onSubmit={handleTicketSubmit} className="mt-4 space-y-4">
              <div className="rounded-lg bg-slate-50 p-3.5">
                <p className="text-xs text-slate-500">
                  {activeMatch.sport} · {activeMatch.league}
                </p>
                <p className="mt-1 text-sm font-semibold text-slate-900">
                  {activeMatch.homeTeam} vs {activeMatch.awayTeam}
                </p>
                <div className="mt-2.5 flex items-center justify-between border-t border-slate-200/80 pt-2.5 text-xs">
                  <span className="text-slate-600">
                    Choix : <strong className="text-slate-900">{activePickLabel}</strong>
                  </span>
                  <span className="font-mono text-sm font-bold text-emerald-700 tabular-nums">
                    @{activeOdd.toFixed(2)}
                  </span>
                </div>
              </div>

              <div>
                <label htmlFor="ticket-stake" className="block text-xs font-medium text-slate-700">
                  Mise (en unités de confiance, 1 à 500)
                </label>
                <div className="mt-1.5 flex items-center gap-2">
                  <input
                    id="ticket-stake"
                    type="number"
                    min="1"
                    max="500"
                    step="1"
                    required
                    value={stakeInput}
                    onChange={(e) => setStakeInput(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 tabular-nums focus:border-emerald-600 focus:outline-none"
                  />
                  {[10, 25, 50].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setStakeInput(String(preset))}
                      className="rounded-lg border border-slate-200 px-2.5 py-2 font-mono text-xs font-medium text-slate-700 hover:bg-slate-50 tabular-nums whitespace-nowrap shrink-0"
                    >
                      {preset}u
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label htmlFor="ticket-note" className="block text-xs font-medium text-slate-700">
                  Note d’analyse (optionnel)
                </label>
                <textarea
                  id="ticket-note"
                  rows={2}
                  maxLength={180}
                  value={noteInput}
                  onChange={(e) => setNoteInput(e.target.value)}
                  placeholder="Ex : Domination territoriale et xG élevé..."
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-emerald-600 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-sm">
                <span className="text-slate-600">Retour potentiel</span>
                <span className="font-mono text-base font-bold text-slate-900 tabular-nums">
                  {potentialReturn.toFixed(2)} u
                </span>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 disabled:opacity-60"
              >
                <Send className="h-4 w-4" />
                <span>
                  {user
                    ? submitting
                      ? 'Validation...'
                      : 'Valider le pronostic'
                    : 'Se connecter pour valider'}
                </span>
              </button>
            </form>
          )}
        </div>
      </aside>
    </div>
  );
}
