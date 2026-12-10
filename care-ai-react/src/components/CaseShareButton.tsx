import { useEffect, useRef, useState } from 'react';
import { Share2, X } from 'lucide-react';
import { apiRequest } from '../api';
import { useLanguage } from '../i18n';
import type { CaseShareInfo } from '../sharedCase';

const button = 'min-h-[44px] px-4 rounded-[6px] border border-[#d4dfd7] bg-[#f6f8f5] hover:bg-[#f5f8f3] text-[#173c39] text-[14px] font-semibold cursor-pointer disabled:opacity-45';
export function CaseShareButton({ caseId }: { caseId: string }) {
  const { t, language } = useLanguage();
  const [open, setOpen] = useState(false);
  const [shares, setShares] = useState<CaseShareInfo[]>([]);
  const [qr, setQr] = useState<{ id: string; image: string; url: string; expiresAt: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const dialog = useRef<HTMLDialogElement>(null);
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  useEffect(() => {
    const d = dialog.current;
    if (open && d && !d.open) d.showModal();
    else if (!open && d?.open) d.close();
  }, [open]);
  useEffect(() => {
    if (!qr) return;
    const timer = window.setTimeout(() => setQr(null), Math.max(0, Date.parse(qr.expiresAt) - Date.now()));
    return () => window.clearTimeout(timer);
  }, [qr]);
  const expires = (value: string) => new Date(value).toLocaleString(language === 'es' ? 'es-ES' : 'en-GB');
  const refresh = async () => {
    const data = await apiRequest<{ shares: CaseShareInfo[] }>(`/api/cases/${caseId}/share`);
    if (alive.current) setShares(data.shares);
    return data.shares;
  };
  const create = async () => {
    const data = await apiRequest<CaseShareInfo & { token: string }>(`/api/cases/${caseId}/share`, { method: 'POST' });
    // Generate entirely on this device. Never persist the bearer URL or QR in storage.
    try {
      const { default: QRCode } = await import('qrcode');
      const url = `${window.location.origin}/shared/${data.token}`;
      const image = await QRCode.toDataURL(url, { width: 360, margin: 4, errorCorrectionLevel: 'M' });
      if (alive.current) setQr({ id: data.id, image, url, expiresAt: data.expiresAt });
    } finally { await refresh(); }
  };
  const act = async (work: () => Promise<unknown>) => {
    if (busy) return;
    setBusy(true); setError('');
    try { await work(); }
    catch { if (alive.current) setError(t('Unable to update sharing. Try again.')); }
    finally { if (alive.current) setBusy(false); }
  };
  return <>
    <button className={`${button} inline-flex items-center gap-2`} onClick={() => {
      setOpen(true);
      void act(async () => { const active = await refresh(); if (!qr && active.length === 0) await create(); });
    }}><Share2 className="w-4 h-4" />{t('Share with a doctor')}</button>
    <dialog ref={dialog} onCancel={() => setOpen(false)} aria-labelledby="share-heading" className="w-[min(94vw,520px)] max-h-[90vh] overflow-y-auto rounded-[12px] p-6 bg-white text-[#173c39] shadow-xl backdrop:bg-black/30">
      <div className="flex items-center justify-between gap-3"><h2 id="share-heading" className="text-[22px] font-medium">{t('Share with a doctor')}</h2><button className={button} aria-label={t('Close')} onClick={() => setOpen(false)}><X className="w-4 h-4" /></button></div>
      <p className="mt-3 text-[14px] text-[#5b6e68]">{t('Anyone with this QR code can read this case summary and its source quotes for 24 hours, without signing in. Show it only to your doctor. You can stop sharing at any time.')}</p>
      {busy && <p role="status" className="mt-4">{t('Updating sharing…')}</p>}
      {error && <p role="alert" className="mt-4 text-[#9b3b2e]">{error}</p>}
      {qr && <div className="mt-4 text-center"><img className="mx-auto w-full max-w-[360px]" src={qr.image} alt={t('QR code for your shared summary')} /><p className="text-[14px]">{t('Expires')}: {expires(qr.expiresAt)}</p><a className="inline-block mt-3 underline text-[14px]" href={qr.url} target="_blank" rel="noopener noreferrer">{t('Preview shared summary')}</a></div>}
      <div className="mt-5 space-y-3">{shares.map((share, index) => <div key={share.id} className="flex items-center justify-between gap-3 border-t border-[#d4dfd7] pt-3"><p className="text-[13px]">{t('Share')} {index + 1}<br />{t('Expires')}: {expires(share.expiresAt)}</p><button disabled={busy} className={button} onClick={() => void act(async () => {
        await apiRequest(`/api/cases/${caseId}/share/${share.id}`, { method: 'DELETE' });
        if (qr?.id === share.id) setQr(null);
        await refresh();
      })}>{t('Stop sharing')}</button></div>)}</div>
      {!qr && !busy && <button className={`${button} mt-5`} disabled={shares.length >= 3} onClick={() => void act(create)}>{t('Create a new QR code')}</button>}
      {shares.length >= 3 && <p className="mt-3 text-[13px]">{t('Maximum 3 active shares. Stop an existing share to create another.')}</p>}
    </dialog>
  </>;
}
