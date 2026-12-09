import { useLanguage } from './i18n';
import { useCallback, useEffect, useRef, useState } from 'react';
import { apiRequest } from './api';
import { ClinicianWorkspace } from './components/ClinicianWorkspace';
import { Header } from './components/Header';
import { LoginScreen } from './components/LoginScreen';
import { OnboardingDialog } from './components/OnboardingDialog';
import { PatientWorkspace } from './components/PatientWorkspace';
import { DemoAccountOption, UserProfile } from './types';

export default function App() {
  const {t}=useLanguage();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [demoAccounts, setDemoAccounts] = useState<DemoAccountOption[]>([]);
  const [passwordRequired, setPasswordRequired] = useState(false);
  const [loadingAuth, setLoadingAuth] = useState(true);
  const [signOutConfirmOpen, setSignOutConfirmOpen] = useState(false);

  const unsavedGuardRef = useRef<() => boolean>(() => false);
  const signOutDialogRef = useRef<HTMLDialogElement>(null);

  const loadSession = useCallback(async () => {
    setLoadingAuth(true);
    try {
      const res = await apiRequest<{
        user: UserProfile | null;
        passwordRequired: boolean;
        demoAccounts: DemoAccountOption[];
      }>('/api/auth/me');
      setUser(res.user);
      setPasswordRequired(res.passwordRequired);
      setDemoAccounts(res.demoAccounts);
    } catch {
      setUser(null);
    } finally {
      setLoadingAuth(false);
    }
  }, []);

  useEffect(() => {
    void loadSession();
  }, [loadSession]);

  useEffect(() => {
    const d = signOutDialogRef.current;
    if (!d) return;
    if (signOutConfirmOpen && !d.open) d.showModal();
    else if (!signOutConfirmOpen && d.open) d.close();
  }, [signOutConfirmOpen]);

  const performSignOut = async () => {
    setSignOutConfirmOpen(false);
    try {
      await apiRequest('/api/auth/logout', { method: 'POST', body: JSON.stringify({}) });
    } finally {
      unsavedGuardRef.current = () => false;
      setUser(null);
    }
  };

  const handleSignOutClick = () => {
    if (unsavedGuardRef.current()) {
      setSignOutConfirmOpen(true);
    } else {
      void performSignOut();
    }
  };

  const handleAcknowledgeOnboarding = async () => {
    try {
      const res = await apiRequest<{ user: UserProfile | null }>('/api/auth/acknowledge', {
        method: 'POST',
        body: JSON.stringify({}),
      });
      if (res.user) {
        setUser(res.user);
      }
    } catch {
      if (user) {
        setUser({ ...user, acknowledgedOnboarding: true });
      }
    }
  };

  return (
    <div className="min-h-screen bg-[#f6f8f5] text-[#273f3c]">
      <Header user={user} onSignOut={handleSignOutClick} />

      {loadingAuth ? (
        <main id="main-workspace" className="max-w-[1664px] mx-auto px-8 py-16 text-[15px] text-[#5b6e68]">
          {user?.role === 'clinician' ? 'Loading Care-AI workspace…' : t("Loading Care-AI workspace…")}
        </main>
      ) : !user ? (
        <LoginScreen
          demoAccounts={demoAccounts}
          passwordRequired={passwordRequired}
          onAuthenticated={(authedUser) => setUser(authedUser)}
        />
      ) : user.role === 'patient' ? (
        <>
          <PatientWorkspace user={user} />
          <OnboardingDialog
            open={!user.acknowledgedOnboarding}
            patientName={user.name}
            onAcknowledge={handleAcknowledgeOnboarding}
          />
        </>
      ) : (
        <ClinicianWorkspace
          user={user}
          onRegisterUnsavedGuard={(guard) => {
            unsavedGuardRef.current = guard;
          }}
        />
      )}

      <dialog
        ref={signOutDialogRef}
        aria-labelledby="signout-unsaved-title"
        onCancel={(e) => {
          e.preventDefault();
          setSignOutConfirmOpen(false);
        }}
        className="m-auto w-[calc(100%-2rem)] max-w-[440px] rounded-[12px] border border-[#d4dfd7] bg-[#ffffff] p-0 text-[#273f3c] shadow-[0_12px_40px_#173c391a]"
      >
        <div className="p-6 flex flex-col gap-4">
          <h2 id="signout-unsaved-title" className="text-[20px] font-medium text-[#173c39]">
            Sign out with unsaved edits?
          </h2>
          <p className="text-[14px] leading-[1.6] text-[#5b6e68]">
            You have unsaved clinician note or summary edits. Signing out now will discard them.
          </p>
          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setSignOutConfirmOpen(false)}
              className="min-h-[44px] px-4 rounded-[6px] border border-[#d4dfd7] bg-[#ffffff] text-[#273f3c] text-[14px] font-semibold cursor-pointer"
            >
              Keep editing
            </button>
            <button
              type="button"
              onClick={performSignOut}
              className="min-h-[44px] px-4 rounded-[6px] bg-[#fbf0e9] border border-[#d4dfd7] text-[#6a3b1f] text-[14px] font-semibold cursor-pointer"
            >
              Sign out anyway
            </button>
          </div>
        </div>
      </dialog>
    </div>
  );
}
