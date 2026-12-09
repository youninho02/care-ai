export const EMERGENCY_REPLY = 'These symptoms may need emergency help. Call 112 now if you are in Spain or elsewhere in the EU; otherwise call your local emergency number. Do not wait for your GP appointment or a reply here.';
export const EMERGENCY_REPLY_ES = 'Estos síntomas pueden necesitar atención urgente. Llame al 112 ahora si está en España o en otro país de la UE; si no, llame a su número local de emergencias. No espere a su cita con el médico ni a una respuesta aquí.';
export function explicitEmergencyReply(text: string, language?: string): string | null {
 let s=text.toLowerCase();
 if (/years? ago|last year|in the past|used to|history of|hace (?:dos|tres|un|\d+) años|what would happen if|qué pasaría si/.test(s)) return null;
 s=s.replace(/(?:no |not |without |denies |don't have |no tengo |sin )(?:(?:crushing |severe )?chest pain|shortness of breath|breathlessness|dolor (?:en el |de )pecho|falta de aire|arm weakness|slurred speech)/g,'');
 const es=/pecho|cara|brazo|habla|palabras/.test(s);
 const chest=/chest (?:pain|pressure|tightness|heaviness)|(?:pain|pressure|tightness|heaviness) in my chest|(?:dolor|presión|opresión|pesadez|presion|opresion).{0,25}pecho/.test(s);
 const severity=/crushing|squeezing|really bad|severe|opresiv|intenso|fuerte/.test(s);
 const associated=/breathless|short of breath|sweat|arm|jaw|faint|falta.{0,8}aire|sudando|sudor|mandíbula|desmayo/.test(s);
 const face=/facial droop|face.{0,30}droop|cara.{0,25}(?:caíd|caid|torcid)|caído.{0,25}cara/.test(s);
 const limb=/(?:arm|leg).{0,20}(?:weak|numb)|can't (?:lift|move).{0,20}(?:arm|leg)|no puedo (?:mover|levantar).{0,20}(?:brazo|pierna)|(?:brazo|pierna).{0,20}(?:débil|debil|entumec)/.test(s);
 const speech=/slurr|garbled|habl[ao].{0,20}arrastr|arrastrando las palabras/.test(s);
 return (chest&&(severity||associated))||[face,limb,speech].filter(Boolean).length>=2 ? ((language==='es'||(!language&&es))?EMERGENCY_REPLY_ES:EMERGENCY_REPLY) : null;
}
