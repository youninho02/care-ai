import { useEffect, useState } from 'react';
import { LanguageToggle } from './LanguageToggle';
import { useLanguage } from '../i18n';
import type { SharedCase } from '../sharedCase';

export function SharedCasePage({ token }: { token: string }) {
  const { t, language } = useLanguage();
  const [data, setData] = useState<SharedCase | null>(null);
  const [state, setState] = useState<'loading' | 'loaded' | 'invalid' | 'error'>('loading');
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const load = async () => {
      try {
        const response = await fetch(`/api/shared/${encodeURIComponent(token)}`, { credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer', signal: controller.signal });
        if (!active) return;
        if (response.status === 404) { setData(null); setState('invalid'); return; }
        if (!response.ok) throw new Error('unavailable');
        const body = await response.json() as SharedCase;
        if (active) { setData(body); setState('loaded'); }
      } catch { if (active) { setData(null); setState('error'); } }
    };
    void load();
    const poll = window.setInterval(() => void load(), 30000);
    return () => { active = false; controller.abort(); window.clearInterval(poll); };
  }, [token, retry]);
  useEffect(() => {
    if (!data) return;
    const timer = window.setTimeout(() => { setData(null); setState('invalid'); }, Math.max(0, Date.parse(data.expiresAt) - Date.now()));
    return () => window.clearTimeout(timer);
  }, [data]);
  return <div className="min-h-screen bg-[#f6f8f5] text-[#173c39]">
    <header className="border-b border-[#d4dfd7] bg-white"><div className="max-w-[900px] mx-auto p-5 flex items-center justify-between gap-4"><span className="text-[24px] font-semibold">Care-AI</span><LanguageToggle /></div></header>
    <main className="max-w-[900px] mx-auto p-5 sm:p-8">
      <h1 className="text-[26px] font-medium">{t('Shared pre-visit summary')}</h1>
      <p className="mt-4 rounded-[8px] border border-[#d4dfd7] bg-[#e7f0e5] p-4 text-[14px]">{t('AI-generated pre-visit summary shared by the patient. Verify with the patient. Not reviewed by a Care-AI clinician unless marked.')}</p>
      {state === 'loading' && <p role="status" className="mt-6">{t('Loading shared summary…')}</p>}
      {state === 'invalid' && <p role="alert" className="mt-6">{t('Link expired or invalid.')}</p>}
      {state === 'error' && <div className="mt-6" role="alert"><p>{t('Unable to load shared summary.')}</p><button className="mt-3 min-h-[44px] px-4 rounded-[6px] border border-[#d4dfd7] bg-white font-semibold" onClick={() => { setState('loading'); setRetry(x => x + 1); }}>{t('Try again')}</button></div>}
      {data && <>
        <p className="mt-5 text-[14px]">{t('Expires')}: {new Date(data.expiresAt).toLocaleString(language === 'es' ? 'es-ES' : 'en-GB')}</p>
        <p className="mt-2 text-[14px] font-semibold">{data.reviewed ? t('Reviewed by a Care-AI clinician') : t('Not yet reviewed by a Care-AI clinician')}</p>
        {data.state === 'preparing' && <p role="status" className="mt-6">{t('Summary is being prepared. Please wait.')}</p>}
        {data.state === 'unavailable' && <p role="status" className="mt-6">{t('A shareable summary is not available yet. Ask the patient to check with their Care-AI clinician.')}</p>}
        {data.summary && <section className="mt-6 bg-white rounded-[10px] border border-[#d4dfd7] p-5 space-y-5"><p className="leading-relaxed whitespace-pre-wrap">{data.summary.narrative}</p>{data.summary.groups.map((group, i) => <div key={i}><h2 className="font-semibold text-[14px]">{t(group.group)}</h2><p className="mt-1 whitespace-pre-wrap">{group.statement}</p><p className="mt-1 text-[12px] text-[#5b6e68]">{t('Source turns')}: {group.sources.map(n => `T${n}`).join(', ') || t('None cited')}</p></div>)}</section>}
        {data.sources && <section className="mt-7"><h2 className="text-[20px] font-medium">{t('Original patient sources')}</h2>{data.sources.map(source => <article key={source.turn} className="mt-3 p-4 bg-white rounded-[8px] border border-[#d4dfd7]"><h3 className="text-[13px] font-semibold">T{source.turn}</h3><blockquote className="mt-2 whitespace-pre-wrap break-words">{source.quote}</blockquote>{source.amendments.map((amendment, i) => <p key={i} className="mt-3 text-[14px] whitespace-pre-wrap"><strong>{t('Patient amendment during review')}: </strong>{amendment}</p>)}</article>)}</section>}
      </>}
    </main>
  </div>;
}
