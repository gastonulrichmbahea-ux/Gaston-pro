import React, { useEffect, useState } from 'react';
import { Check, Copy, Crown, KeyRound, ShieldCheck, Smartphone } from 'lucide-react';
import {
  MERCHANT_PAYMENT_NUMBER,
  VIP_PLANS,
  type MobileOperator,
  type PaymentRecord,
  type UserAccount,
  type VipPlanId,
} from '../domain/pronostics';

interface VipPaymentWorkspaceProps {
  user: UserAccount | null;
  payments: PaymentRecord[];
  onInitiatePayment: (payload: {
    planId: VipPlanId;
    operator: MobileOperator;
    payerPhone: string;
  }) => Promise<PaymentRecord>;
  onRedeemCode: (code: string) => Promise<void>;
  onRequireAuth: () => void;
}

export function VipPaymentWorkspace({
  user,
  payments,
  onInitiatePayment,
  onRedeemCode,
  onRequireAuth,
}: VipPaymentWorkspaceProps) {
  const [selectedPlan, setSelectedPlan] = useState<VipPlanId>('vip_pro');
  const [operator, setOperator] = useState<MobileOperator>('Orange Money');
  const [payerPhone, setPayerPhone] = useState(user?.phone || '');
  const [latestPayment, setLatestPayment] = useState<PaymentRecord | null>(null);
  const [unlockCodeInput, setUnlockCodeInput] = useState('');
  const [copiedMerchant, setCopiedMerchant] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [paying, setPaying] = useState(false);
  const [redeeming, setRedeeming] = useState(false);
  const [paymentMessage, setPaymentMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );
  const [redeemMessage, setRedeemMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  useEffect(() => {
    if (user?.phone && !payerPhone) {
      setPayerPhone(user.phone);
    }
  }, [user?.phone, payerPhone]);

  async function copyText(value: string, target: 'merchant' | 'code') {
    try {
      await navigator.clipboard.writeText(value);
      if (target === 'merchant') {
        setCopiedMerchant(true);
        setTimeout(() => setCopiedMerchant(false), 1800);
      } else {
        setCopiedCode(true);
        setTimeout(() => setCopiedCode(false), 1800);
      }
    } catch {
      // Clipboard fallback ignored cleanly
    }
  }

  async function handlePaymentSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }
    setPaymentMessage(null);
    setPaying(true);
    try {
      const payment = await onInitiatePayment({
        planId: selectedPlan,
        operator,
        payerPhone,
      });
      setLatestPayment(payment);
      setUnlockCodeInput(payment.unlockCode);
      setPaymentMessage({
        type: 'success',
        text: `Paiement enregistré vers le ${MERCHANT_PAYMENT_NUMBER}. Votre code de déblocage a été généré ci-dessous.`,
      });
    } catch (err) {
      setPaymentMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Échec du paiement mobile.',
      });
    } finally {
      setPaying(false);
    }
  }

  async function handleRedeemSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }
    setRedeemMessage(null);
    setRedeeming(true);
    try {
      await onRedeemCode(unlockCodeInput);
      setRedeemMessage({
        type: 'success',
        text: 'Abonnement VIP débloqué avec succès. Toutes les analyses exclusives sont accessibles.',
      });
    } catch (err) {
      setRedeemMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Code de déblocage invalide.',
      });
    } finally {
      setRedeeming(false);
    }
  }

  const activePlan = VIP_PLANS.find((p) => p.id === selectedPlan) || VIP_PLANS[0];

  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-900">
        <img
          src="/src/assets/images/vip_club_banner_1796084034624.jpg"
          alt="Carte d’adhésion Gaston pro VIP"
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full object-cover opacity-55"
        />
        <div className="relative bg-gradient-to-r from-slate-950/95 via-slate-900/85 to-slate-900/60 px-6 py-8 sm:px-8">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-2xl">
              <div className="flex items-center gap-2 text-xs font-semibold text-amber-400">
                <Crown className="h-4 w-4" />
                <span>Espace Abonnement VIP & Paiement Mobile</span>
              </div>
              <h2 className="mt-2 text-2xl font-bold text-white sm:text-3xl">
                Débloquez les pronostics VIP et alertes prioritaires
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-300">
                Réglez directement par Mobile Money au numéro marchand{' '}
                <strong className="font-mono text-white tabular-nums">{MERCHANT_PAYMENT_NUMBER}</strong>{' '}
                et recevez instantanément un code unique pour activer votre abonnement.
              </p>
            </div>

            <div className="rounded-xl border border-white/15 bg-white/10 px-5 py-4 text-white backdrop-blur-xs shrink-0">
              <p className="text-xs text-slate-300">Statut du compte</p>
              {user?.isVip ? (
                <>
                  <p className="mt-1 text-base font-bold text-amber-300">
                    {user.vipPlanName || 'VIP Actif'}
                  </p>
                  <p className="mt-0.5 font-mono text-xs text-slate-200 tabular-nums">
                    Valide jusqu’au{' '}
                    {user.vipExpiresAt
                      ? new Date(user.vipExpiresAt).toLocaleDateString('fr-FR')
                      : '—'}
                  </p>
                </>
              ) : (
                <>
                  <p className="mt-1 text-base font-bold text-white">Accès Standard</p>
                  <p className="mt-0.5 text-xs text-slate-300">
                    {user ? `Mobile : ${user.phoneMasked}` : 'Connectez votre numéro mobile'}
                  </p>
                </>
              )}
            </div>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {VIP_PLANS.map((plan) => {
          const isSelected = selectedPlan === plan.id;
          return (
            <button
              key={plan.id}
              type="button"
              onClick={() => setSelectedPlan(plan.id)}
              aria-pressed={isSelected}
              className={`flex flex-col justify-between rounded-xl border p-6 text-left transition-colors ${
                isSelected
                  ? 'border-emerald-700 bg-white ring-2 ring-emerald-700/15'
                  : 'border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-medium text-slate-500">{plan.audience}</p>
                    <h3 className="mt-1 text-xl font-bold text-slate-900">{plan.name}</h3>
                  </div>
                  <div className="text-right">
                    <p className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
                      {plan.priceFcfa.toLocaleString('fr-FR')} FCFA
                    </p>
                    <p className="text-xs text-slate-500">Durée : {plan.durationLabel}</p>
                  </div>
                </div>

                <ul className="mt-5 space-y-2.5 border-t border-slate-100 pt-4 text-xs text-slate-700">
                  {plan.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-700" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-5 pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-semibold">
                <span className={isSelected ? 'text-emerald-700' : 'text-slate-600'}>
                  {isSelected ? 'Formule sélectionnée' : 'Choisir cette formule'}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                1. Paiement en ligne par Mobile Money
              </h3>
              <p className="text-xs text-slate-500">
                Numéro officiel de paiement marchand vérifié
              </p>
            </div>
            <ShieldCheck className="h-5 w-5 text-emerald-700" />
          </div>

          <div className="mt-4 flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Numéro de paiement en ligne</p>
              <p
                data-testid="merchant-payment-number"
                className="mt-0.5 font-mono text-2xl font-bold tracking-wider text-slate-900 tabular-nums"
              >
                {MERCHANT_PAYMENT_NUMBER}
              </p>
              <p className="mt-0.5 text-xs text-slate-600">
                Montant pour {activePlan.name} :{' '}
                <strong className="font-mono tabular-nums">
                  {activePlan.priceFcfa.toLocaleString('fr-FR')} FCFA
                </strong>
              </p>
            </div>

            <button
              type="button"
              onClick={() => copyText(MERCHANT_PAYMENT_NUMBER, 'merchant')}
              className="inline-flex items-center gap-1.5 self-start rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 sm:self-center"
            >
              {copiedMerchant ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-700" />
                  <span>Numéro copié</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>Copier {MERCHANT_PAYMENT_NUMBER}</span>
                </>
              )}
            </button>
          </div>

          {paymentMessage && (
            <div
              role="status"
              className={`mt-4 rounded-lg border px-3.5 py-2.5 text-xs font-medium ${
                paymentMessage.type === 'success'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-red-200 bg-red-50 text-red-700'
              }`}
            >
              {paymentMessage.text}
            </div>
          )}

          <form onSubmit={handlePaymentSubmit} className="mt-5 space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="payment-operator" className="block text-xs font-medium text-slate-700">
                  Opérateur Mobile Money
                </label>
                <select
                  id="payment-operator"
                  value={operator}
                  onChange={(e) => setOperator(e.target.value as MobileOperator)}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                >
                  <option value="Orange Money">Orange Money</option>
                  <option value="MTN Mobile Money">MTN Mobile Money</option>
                </select>
              </div>

              <div>
                <label htmlFor="payment-payer-phone" className="block text-xs font-medium text-slate-700">
                  Votre numéro Mobile Money
                </label>
                <input
                  id="payment-payer-phone"
                  type="tel"
                  required
                  value={payerPhone}
                  onChange={(e) => setPayerPhone(e.target.value)}
                  placeholder="Ex : 677123456"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-mono text-sm text-slate-900 tabular-nums focus:border-emerald-600 focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={paying}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 disabled:opacity-60"
            >
              <Smartphone className="h-4 w-4" />
              <span>
                {user
                  ? paying
                    ? 'Validation du paiement...'
                    : `Payer ${activePlan.priceFcfa.toLocaleString('fr-FR')} FCFA au ${MERCHANT_PAYMENT_NUMBER} et générer le code`
                  : 'Se connecter pour payer'}
              </span>
            </button>
          </form>

          {latestPayment && (
            <div
              data-testid="generated-unlock-code-box"
              className="mt-5 rounded-xl border border-amber-300 bg-amber-50 p-4"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-xs font-semibold text-amber-900">
                    Code de déblocage généré ({latestPayment.reference})
                  </p>
                  <p
                    data-testid="generated-unlock-code"
                    className="mt-1 font-mono text-xl font-bold tracking-wider text-slate-900 tabular-nums"
                  >
                    {latestPayment.unlockCode}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => copyText(latestPayment.unlockCode, 'code')}
                  className="inline-flex items-center gap-1.5 self-start rounded-lg border border-amber-300 bg-white px-3 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100 whitespace-nowrap shrink-0 sm:self-center"
                >
                  {copiedCode ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copiedCode ? 'Copié' : 'Copier le code'}</span>
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                2. Débloquer l’abonnement VIP
              </h3>
              <p className="text-xs text-slate-500">
                Saisissez le code généré après votre paiement
              </p>
            </div>
            <KeyRound className="h-5 w-5 text-amber-600" />
          </div>

          {redeemMessage && (
            <div
              role="status"
              className={`mt-4 rounded-lg border px-3.5 py-2.5 text-xs font-medium ${
                redeemMessage.type === 'success'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-red-200 bg-red-50 text-red-700'
              }`}
            >
              {redeemMessage.text}
            </div>
          )}

          <form onSubmit={handleRedeemSubmit} className="mt-5 space-y-4">
            <div>
              <label htmlFor="vip-unlock-code-input" className="block text-xs font-medium text-slate-700">
                Code d’activation VIP
              </label>
              <input
                id="vip-unlock-code-input"
                type="text"
                required
                value={unlockCodeInput}
                onChange={(e) => setUnlockCodeInput(e.target.value.toUpperCase())}
                placeholder="VIP-XXXX-XXXX"
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 font-mono text-base font-semibold tracking-wider text-slate-900 uppercase tabular-nums focus:border-emerald-600 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={redeeming}
              className="w-full rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 disabled:opacity-60"
            >
              {redeeming ? 'Activation en cours...' : 'Débloquer mon abonnement VIP'}
            </button>
          </form>

          <div className="mt-6 border-t border-slate-100 pt-5">
            <h4 className="text-xs font-semibold text-slate-700">Historique des paiements & codes</h4>
            {payments.length === 0 ? (
              <p className="mt-2 text-xs text-slate-500">
                Aucun paiement enregistré sur ce compte pour le moment.
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-slate-100">
                {payments.map((pay) => (
                  <li key={pay.id} className="py-2.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-900">
                        {pay.planName} · {pay.operator}
                      </span>
                      <span className="font-mono font-bold text-slate-900 tabular-nums">
                        {pay.amountFcfa.toLocaleString('fr-FR')} FCFA
                      </span>
                    </div>
                    <div className="mt-1 flex items-center justify-between text-slate-500">
                      <span className="font-mono tabular-nums">{pay.unlockCode}</span>
                      <span
                        className={
                          pay.status === 'unlocked'
                            ? 'font-semibold text-emerald-700'
                            : 'font-semibold text-amber-700'
                        }
                      >
                        {pay.status === 'unlocked' ? 'Activé' : 'En attente d’activation'}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
