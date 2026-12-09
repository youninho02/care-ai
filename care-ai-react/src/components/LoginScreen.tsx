import { LanguageToggle } from './LanguageToggle';
import { useLanguage } from '../i18n';
import React, { useState } from 'react';
import { apiRequest } from '../api';
import { DemoAccountOption, UserProfile } from '../types';

interface LoginScreenProps {
  demoAccounts: DemoAccountOption[];
  passwordRequired: boolean;
  onAuthenticated: (user: UserProfile) => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  demoAccounts,
  passwordRequired,
  onAuthenticated,
}) => {
  const {language,t:translate}=useLanguage();
  const t=(text:string)=>translate(text);
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [name, setName] = useState('');
  const [ageSexLabel, setAgeSexLabel] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pendingConfirmEmail, setPendingConfirmEmail] = useState<string | null>(null);
  const [resending, setResending] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setLoading(true);
    try {
      if (mode === 'signup') {
        const res = await apiRequest<{
          user: UserProfile | null;
          needsEmailConfirmation?: boolean;
          message?: string;
        }>('/api/auth/signup', {
          method: 'POST',
          body: JSON.stringify({
            name,
            email,
            password,
            ageSexLabel: ageSexLabel.trim() || undefined,
          }),
        });
        if (res.needsEmailConfirmation) {
          setPendingConfirmEmail(email.trim());
          setNotice(
            res.message ??
              t("Account created. Check your email inbox to confirm your address before signing in.")
          );
          setMode('signin');
          setPassword('');
        } else if (res.user) {
          setPendingConfirmEmail(null);
          onAuthenticated(res.user);
        }
      } else {
        const res = await apiRequest<{ user: UserProfile }>('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email, password }),
        });
        setPendingConfirmEmail(null);
        onAuthenticated(res.user);
      }
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : mode === 'signup'
          ? t("Sign-up failed.")
          : t("Sign-in failed.");
      setError(msg);
      if (msg.toLowerCase().includes('confirm your email')) {
        setPendingConfirmEmail(email.trim());
      }
    } finally {
      setLoading(false);
    }
  };

  const handleResendConfirmation = async () => {
    const targetEmail = (pendingConfirmEmail || email).trim();
    if (!targetEmail) return;
    setError(null);
    setResending(true);
    try {
      const res = await apiRequest<{ ok: boolean; message?: string }>(
        '/api/auth/resend-confirmation',
        {
          method: 'POST',
          body: JSON.stringify({ email: targetEmail }),
        }
      );
      setNotice(
        res.message ?? t("Confirmation email requested. Check your inbox and spam folder.")
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : t("Unable to resend confirmation email.")
      );
    } finally {
      setResending(false);
    }
  };

  const handleDemoQuickSignIn = async (accountEmail: string) => {
    setError(null);
    setNotice(null);
    if (passwordRequired) {
      setMode('signin');
      setEmail(accountEmail);
      return;
    }
    setLoading(true);
    try {
      const res = await apiRequest<{ user: UserProfile }>('/api/auth/demo-signin', {
        method: 'POST',
        body: JSON.stringify({ email: accountEmail }),
      });
      onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Unable to sign in to demo account."));
    } finally {
      setLoading(false);
    }
  };

  const patientAccounts = demoAccounts.filter((a) => a.role === 'patient');
  const clinicianAccounts = demoAccounts.filter((a) => a.role === 'clinician');

  return (
    <main
      id="main-workspace"
      className="max-w-[1200px] mx-auto px-5 md:px-8 py-10 md:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start"
    >
      <section className="lg:col-span-6 flex flex-col gap-6 pt-2">
        <div className="flex flex-col gap-3">
          <p className="text-[11px] font-semibold uppercase tracking-[1.5px] text-[#5b6e68]"> {t("Pre-consultation clinic role-play")} </p>
          <h1 className="text-[36px] md:text-[42px] font-medium leading-[1.18] tracking-[-1px] text-[#173c39] [text-wrap:balance]"> {t("A quiet clinic workspace for patient intake and clinician review")} </h1>
          <p className="text-[16px] leading-[1.6] text-[#273f3c] max-w-[540px]"> {t("Patients share symptoms in English or Spanish, review their confirmed answers, and return for linked follow-ups. The clinician reviews evidence-linked summaries, curated guidelines, and clinical support suggestions with every source kept within reach.")} </p>
        </div>

        {demoAccounts.length > 0 && (
          <div className="bg-[#ffffff] border border-[#d4dfd7] rounded-[12px] p-6 flex flex-col gap-4">
            <h2 className="text-[16px] font-semibold text-[#173c39]"> {t("Demo role accounts")} </h2>
            <p className="text-[14px] leading-[1.6] text-[#5b6e68]">
              {passwordRequired
                ? t("Select an account below to pre-fill its email, then enter the shared demo password.")
                : t("Select a pre-provisioned account to enter the role-play demonstration directly.")}
            </p>

            {clinicianAccounts.length > 0 && (
              <div className="flex flex-col gap-2">
                <div className="text-[12px] font-semibold text-[#5b6e68]"> {t("Shared clinician account")} </div>
                {clinicianAccounts.map((acc) => (
                  <button
                    key={acc.email}
                    type="button"
                    disabled={loading}
                    onClick={() => handleDemoQuickSignIn(acc.email)}
                    className="w-full min-h-[48px] px-3.5 py-2.5 rounded-[6px] border border-[#d4dfd7] bg-[#fcfcf8] hover:bg-[#f5f8f3] transition-colors duration-150 ease flex items-center justify-between gap-3 text-left cursor-pointer disabled:opacity-60"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-[34px] h-[34px] rounded-full bg-[#e4f0e9] text-[#173c39] text-[13px] font-semibold flex items-center justify-center shrink-0">
                        {acc.initials}
                      </span>
                      <div className="min-w-0">
                        <div className="text-[14px] font-semibold text-[#173c39] truncate">
                          {acc.name}
                        </div>
                        <div className="text-[12px] text-[#5b6e68] truncate">{acc.subtitle}</div>
                      </div>
                    </div>
                    <span className="text-[13px] font-semibold text-[#173c39] shrink-0">
                      {passwordRequired ? t("Fill email") : t("Enter workspace")}
                    </span>
                  </button>
                ))}
              </div>
            )}

            {patientAccounts.length > 0 && (
              <div className="flex flex-col gap-2 pt-2 border-t border-[#d4dfd7]">
                <div className="text-[12px] font-semibold text-[#5b6e68]"> {t("Patient accounts (isolated histories)")} </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {patientAccounts.map((acc) => (
                    <button
                      key={acc.email}
                      type="button"
                      disabled={loading}
                      onClick={() => handleDemoQuickSignIn(acc.email)}
                      className="min-h-[48px] px-3 py-2 rounded-[6px] border border-[#d4dfd7] bg-[#f6f8f5] hover:bg-[#f5f8f3] transition-colors duration-150 ease flex items-center gap-2.5 text-left cursor-pointer disabled:opacity-60"
                    >
                      <span className="w-[34px] h-[34px] rounded-full bg-[#e4f0e9] text-[#173c39] text-[12px] font-semibold flex items-center justify-center shrink-0">
                        {acc.initials}
                      </span>
                      <div className="min-w-0">
                        <div className="text-[14px] font-semibold text-[#273f3c] truncate">
                          {acc.name}
                        </div>
                        <div className="text-[12px] text-[#5b6e68] truncate tabular-nums">
                          {acc.subtitle}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      <section className="lg:col-span-6 flex lg:justify-end">
        <div className="w-full max-w-[460px] bg-[#ffffff] border border-[#d4dfd7] rounded-[12px] p-6 md:p-8 flex flex-col gap-6">
          <div className="flex flex-col gap-3">
            <div className="flex justify-end"><LanguageToggle /></div>
            <div
              role="group"
              aria-label={t("Authentication mode")}
              className="grid grid-cols-2 gap-2 p-1 rounded-[8px] bg-[#f6f8f5] border border-[#d4dfd7]"
            >
              <button
                type="button"
                aria-pressed={mode === 'signin'}
                onClick={() => {
                  setMode('signin');
                  setError(null);
                }}
                className={`min-h-[40px] rounded-[6px] text-[14px] font-semibold transition-colors cursor-pointer ${
                  mode === 'signin'
                    ? 'bg-[#ffffff] text-[#173c39] border border-[#d4dfd7]'
                    : 'text-[#5b6e68] hover:text-[#173c39]'
                }`}
              > {t("Sign in")} </button>
              <button
                type="button"
                aria-pressed={mode === 'signup'}
                onClick={() => {
                  setMode('signup');
                  setError(null);
                  setNotice(null);
                }}
                className={`min-h-[40px] rounded-[6px] text-[14px] font-semibold transition-colors cursor-pointer ${
                  mode === 'signup'
                    ? 'bg-[#ffffff] text-[#173c39] border border-[#d4dfd7]'
                    : 'text-[#5b6e68] hover:text-[#173c39]'
                }`}
              > {t("Create account")} </button>
            </div>

            <div className="flex flex-col gap-1">
              <h2 className="text-[24px] font-medium tracking-[-0.4px] text-[#173c39]">
                {mode === 'signup' ? t("Create patient account") : t("Sign in to Care-AI")}
              </h2>
              <p className="text-[14px] text-[#5b6e68]">
                {mode === 'signup'
                  ? t("Register a patient workspace account. Invented cases only — not for real medical care.")
                  : t("Role follows your assigned account. Invented cases only — not for real patient care.")}
              </p>
            </div>
          </div>

          {notice && (
            <div
              role="status"
              className="p-3.5 rounded-[6px] bg-[#e7f0e5] text-[#173c39] border border-[#d4dfd7] text-[14px] flex flex-col gap-2"
            >
              <span>{notice}</span>
              {pendingConfirmEmail && (
                <button
                  type="button"
                  disabled={resending}
                  onClick={handleResendConfirmation}
                  className="self-start text-[13px] font-semibold underline text-[#173c39] hover:text-[#31584b] cursor-pointer disabled:opacity-60"
                >
                  {resending ? t("Sending…") : `Resend confirmation email to ${pendingConfirmEmail}`}
                </button>
              )}
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="p-3.5 rounded-[6px] bg-[#fbf0e9] text-[#6a3b1f] border border-[#d4dfd7] text-[14px] flex flex-col gap-2"
            >
              <span>{error}</span>
              {pendingConfirmEmail && (
                <button
                  type="button"
                  disabled={resending}
                  onClick={handleResendConfirmation}
                  className="self-start text-[13px] font-semibold underline text-[#6a3b1f] cursor-pointer disabled:opacity-60"
                >
                  {resending ? t("Sending…") : `Resend confirmation email to ${pendingConfirmEmail}`}
                </button>
              )}
            </div>
          )}

          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            {mode === 'signup' && (
              <>
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="signup-name" className="text-[14px] font-semibold text-[#273f3c]"> {t("Full name")} </label>
                  <input
                    id="signup-name"
                    type="text"
                    required
                    autoComplete="name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Jordan Taylor"
                    className="min-h-[48px] px-3.5 rounded-[6px] bg-[#fcfcf8] border border-[#91a198] text-[#173c39] text-[16px] placeholder:text-[#5b6e68]"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label htmlFor="signup-agesex" className="text-[14px] font-semibold text-[#273f3c]"> {t("Age & sex label (optional)")} </label>
                  <input
                    id="signup-agesex"
                    type="text"
                    maxLength={24}
                    value={ageSexLabel}
                    onChange={(e) => setAgeSexLabel(e.target.value)}
                    placeholder={t("e.g. 34F or 42M")}
                    className="min-h-[48px] px-3.5 rounded-[6px] bg-[#fcfcf8] border border-[#91a198] text-[#173c39] text-[16px] placeholder:text-[#5b6e68]"
                  />
                </div>
              </>
            )}

            <div className="flex flex-col gap-1.5">
              <label htmlFor="login-email" className="text-[14px] font-semibold text-[#273f3c]"> {t("Account email")} </label>
              <input
                id="login-email"
                type="email"
                required
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={mode === 'signup' ? 'you@example.com' : 'name@demo.care-ai'}
                className="min-h-[48px] px-3.5 rounded-[6px] bg-[#fcfcf8] border border-[#91a198] text-[#173c39] text-[16px] placeholder:text-[#5b6e68]"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="login-password" className="text-[14px] font-semibold text-[#273f3c]"> {t("Password")} </label>
              <input
                id="login-password"
                type="password"
                required
                minLength={mode === 'signup' ? 8 : 1}
                autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === 'signup' ? t("Minimum 8 characters") : t("Enter account password")}
                className="min-h-[48px] px-3.5 rounded-[6px] bg-[#fcfcf8] border border-[#91a198] text-[#173c39] text-[16px] placeholder:text-[#5b6e68]"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="mt-2 min-h-[48px] px-5 rounded-[6px] bg-[#173c39] hover:bg-[#31584b] text-[#ffffff] text-[14px] font-semibold transition-colors duration-150 ease cursor-pointer disabled:opacity-60"
            >
              {loading
                ? mode === 'signup'
                  ? t("Creating account…")
                  : t("Signing in…")
                : mode === 'signup'
                ? t("Create account")
                : t("Sign in")}
            </button>
          </form>

          <p className="text-[12px] leading-[1.6] text-[#5b6e68] pt-3 border-t border-[#d4dfd7]"> {t("Conversations and clinical reviews persist across reloads. Patient drafts remain private until explicitly confirmed and submitted.")} </p>
        </div>
      </section>
    </main>
  );
};
