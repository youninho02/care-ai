import { LanguageToggle } from './LanguageToggle';
import { useLanguage } from '../i18n';
import React from 'react';
import { UserProfile } from '../types';

interface HeaderProps {
  user: UserProfile | null;
  onSignOut: () => void;
}

export const CareAiLogoMark: React.FC<{ className?: string }> = ({ className = 'w-8 h-8' }) => (
  <svg
    viewBox="0 0 36 36"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <rect width="36" height="36" rx="9" fill="#173c39" />
    <path
      d="M18 8.5V27.5M8.5 18H27.5"
      stroke="#e4f0e9"
      strokeWidth="3.2"
      strokeLinecap="round"
    />
    <circle cx="18" cy="18" r="3.2" fill="#f6f8f5" />
  </svg>
);

export const Header: React.FC<HeaderProps> = ({ user, onSignOut }) => {
  const {t:translate}=useLanguage();
  const t=(text:string)=>user?.role === 'clinician' ? text : translate(text);
  const workspaceLabel = user
    ? user.role === 'clinician'
      ? 'Clinician Workspace'
      : t("Patient Intake")
    : t("Clinic Workspace");

  return (
    <header className="sticky top-0 z-30 bg-[#ffffff] border-b border-[#d4dfd7]">
      <a
        href="#main-workspace"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:px-4 focus:py-2 focus:rounded-[6px] focus:bg-[#173c39] focus:text-white focus:font-semibold"
      > {t("Skip to workspace")} </a>
      <div className="max-w-[1664px] mx-auto px-5 md:px-8 min-h-[76px] md:h-[78px] py-2 md:py-0 flex flex-wrap items-center justify-between gap-3 md:gap-8">
        <div className="flex items-center gap-3 min-w-0">
          <CareAiLogoMark className="w-8 h-8 shrink-0" />
          <span className="text-[22px] font-semibold tracking-tight text-[#173c39] whitespace-nowrap">
            Care-AI
          </span>
          <span className="text-[#d4dfd7] hidden sm:inline" aria-hidden="true">
            /
          </span>
          <span className="text-[14px] font-medium text-[#273f3c] hidden sm:inline whitespace-nowrap">
            {t(workspaceLabel)}
          </span>
          <span className="px-2 py-0.5 rounded-[4px] border border-[#d4dfd7] bg-[#edf3ee] text-[#5b6e68] text-[11px] font-medium tracking-wider uppercase whitespace-nowrap"> {t("Demo")} </span>
        </div>

        {user ? (
          <div className="flex flex-wrap items-center gap-4 max-w-full">
            {user.role === 'patient' && <LanguageToggle />}
            <div className="hidden min-[381px]:flex items-center gap-2.5">
              <span
                className="w-[34px] h-[34px] rounded-full bg-[#e4f0e9] text-[#173c39] text-[13px] font-semibold flex items-center justify-center shrink-0"
                aria-hidden="true"
              >
                {user.initials}
              </span>
              <div className="flex flex-col text-left leading-tight">
                <span className="text-[14px] font-semibold text-[#273f3c] whitespace-nowrap">
                  {user.name}
                </span>
                <span className="text-[12px] text-[#5b6e68] whitespace-nowrap">
                  {user.role === 'clinician' ? 'GP Consultant' : user.nhsDisplayId ?? t("Patient Account")}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={onSignOut}
              className="min-h-[44px] px-4 rounded-[6px] border border-[#d4dfd7] bg-[#ffffff] text-[#173c39] hover:bg-[#f5f8f3] transition-colors duration-150 ease text-[14px] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            > {t("Sign out")} </button>
          </div>
        ) : (
          <div className="flex items-center gap-3"><LanguageToggle /><span className="text-[13px] text-[#5b6e68] whitespace-nowrap">{t("Role-play clinic demonstration")}</span></div>
        )}
      </div>
    </header>
  );
};
