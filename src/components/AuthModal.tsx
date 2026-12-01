import React, { useState } from 'react';
import { Smartphone, X, ShieldCheck, ArrowRight } from 'lucide-react';
import { requestMobileOtp, verifyMobileOtp } from '../api/client';
import type { UserAccount } from '../domain/pronostics';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess: (token: string, user: UserAccount) => void;
}

export function AuthModal({ open, onClose, onSuccess }: AuthModalProps) {
  const [step, setStep] = useState<'phone' | 'otp'>('phone');
  const [phone, setPhone] = useState('');
  const [name, setName] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [previewOtp, setPreviewOtp] = useState<string | null>(null);
  const [maskedPhone, setMaskedPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  async function handleRequestOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await requestMobileOtp(phone, name);
      setPreviewOtp(res.previewOtp);
      setMaskedPhone(res.phoneMasked);
      setStep('otp');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors de l’envoi du code.');
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await verifyMobileOtp(phone, otpCode, name);
      onSuccess(res.token, res.user);
      setStep('phone');
      setOtpCode('');
      setPreviewOtp(null);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Code incorrect.');
    } finally {
      setLoading(false);
    }
  }

  function fillDemoAccount() {
    setPhone('677123456');
    setName('Samuel Nkono');
    setError(null);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
              <Smartphone className="h-5 w-5" />
            </div>
            <div>
              <h2 id="auth-modal-title" className="text-base font-semibold text-slate-900">
                Connexion par mobile
              </h2>
              <p className="text-xs text-slate-500">Authentification rapide par code SMS</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer la fenêtre de connexion"
            className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-6">
          {error && (
            <div
              role="alert"
              className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
            >
              {error}
            </div>
          )}

          {step === 'phone' ? (
            <form onSubmit={handleRequestOtp} className="space-y-4">
              <div>
                <label htmlFor="auth-phone-input" className="block text-sm font-medium text-slate-700">
                  Numéro de téléphone mobile
                </label>
                <input
                  id="auth-phone-input"
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Ex : 677123456 ou +237 677 12 34 56"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 font-mono text-sm text-slate-900 tabular-nums focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                />
              </div>

              <div>
                <label htmlFor="auth-name-input" className="block text-sm font-medium text-slate-700">
                  Nom ou pseudo parieur (nouveau compte)
                </label>
                <input
                  id="auth-name-input"
                  type="text"
                  maxLength={40}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex : Alex Mbarga"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                />
              </div>

              <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
                <span>Tester avec un historique existant</span>
                <button
                  type="button"
                  onClick={fillDemoAccount}
                  className="font-semibold text-emerald-700 hover:underline whitespace-nowrap shrink-0"
                >
                  Remplir 677123456
                </button>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 disabled:opacity-60"
              >
                <span>{loading ? 'Envoi en cours...' : 'Recevoir le code SMS'}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          ) : (
            <form onSubmit={handleVerifyOtp} className="space-y-4">
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-900">
                <div className="flex items-center gap-2 font-medium">
                  <ShieldCheck className="h-4 w-4 text-emerald-700" />
                  <span>Code envoyé au {maskedPhone}</span>
                </div>
                {previewOtp && (
                  <p className="mt-1.5 text-xs text-emerald-800">
                    Code de vérification SMS (mode aperçu) :{' '}
                    <strong className="font-mono text-sm tracking-wider tabular-nums">
                      {previewOtp}
                    </strong>
                    <button
                      type="button"
                      onClick={() => setOtpCode(previewOtp)}
                      className="ml-2 font-semibold underline hover:text-emerald-950"
                    >
                      Saisir automatiquement
                    </button>
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="auth-otp-input" className="block text-sm font-medium text-slate-700">
                  Code SMS à 6 chiffres
                </label>
                <input
                  id="auth-otp-input"
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="000000"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-center font-mono text-lg font-semibold tracking-[0.3em] text-slate-900 tabular-nums focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                />
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setStep('phone');
                    setError(null);
                  }}
                  className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
                >
                  Modifier le numéro
                </button>
                <button
                  type="submit"
                  disabled={loading || otpCode.length !== 6}
                  className="flex-1 rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 disabled:opacity-60"
                >
                  {loading ? 'Vérification...' : 'Valider la connexion'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
