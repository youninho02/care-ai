import { useLanguage } from '../i18n';
import React, { useEffect, useRef } from 'react';

interface OnboardingDialogProps {
  open: boolean;
  patientName: string;
  onAcknowledge: () => Promise<void>;
}

export const OnboardingDialog: React.FC<OnboardingDialogProps> = ({
  open,
  patientName,
  onAcknowledge,
}) => {
  const {language,t:translate}=useLanguage();
  const t=(text:string)=>translate(text);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="onboarding-title"
      onCancel={(e) => e.preventDefault()}
      className="m-auto w-[calc(100%-2rem)] max-w-[520px] rounded-[12px] border border-[#d4dfd7] bg-[#ffffff] p-0 text-[#273f3c] shadow-[0_12px_40px_#173c391a]"
    >
      <div className="p-6 flex flex-col gap-5">
        <div className="flex flex-col gap-1.5">
          <p className="text-[11px] font-semibold uppercase tracking-[1.5px] text-[#5b6e68]"> {t("First-use demonstration notice")} </p>
          <h2 id="onboarding-title" className="text-[24px] font-medium text-[#173c39]"> {t("Welcome,")} {patientName}
          </h2>
        </div>

        <div className="flex flex-col gap-3 text-[15px] leading-[1.6] text-[#273f3c]">
          <p> {t("Care-AI is a role-play clinic demonstration using invented patient cases. It is not clinically validated and must not be used for real medical care or urgent symptoms.")} </p>
          <p> {t("Your draft conversations stay private to your account until you review and submit them to your assigned clinician. Messages are saved on the server and processed via Gemini AI to ask follow-up questions and prepare a review summary for your GP.")} </p>
        </div>

        <div className="pt-2 flex justify-end">
          <button
            type="button"
            onClick={onAcknowledge}
            className="min-h-[48px] px-5 rounded-[6px] bg-[#173c39] hover:bg-[#31584b] text-[#ffffff] text-[14px] font-semibold transition-colors duration-150 ease cursor-pointer"
          > {t("I understand, continue to workspace")} </button>
        </div>
      </div>
    </dialog>
  );
};
