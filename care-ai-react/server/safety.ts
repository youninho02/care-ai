// Bounded extra guard for explicit demo red flags, not a medical triage classifier.
// NHS chest-pain / stroke symptom guidance; EU 112. See verification/REPAIRS-2026-12-09.md.
export const EMERGENCY_REPLY = 'These symptoms may need emergency help. Call 112 now if you are in Spain or elsewhere in the EU; otherwise call your local emergency number. Do not wait for your GP appointment or a reply here.';

export function explicitEmergencyReply(text: string): string | null {
  const clauses = text.toLowerCase().split(/[.!?;\n]+/).filter((s) =>
    !/\b(no |not |without |denies |never |sin |niego |sans |pas de )/.test(s) &&
    !/\b(last year|years? ago|used to|in the past|history of|el año pasado|hace años)\b/.test(s));
  const present = clauses.join('. ');
  const chest = /\b(chest pain|pain in my chest|dolor (?:opresivo )?(?:en el |de )pecho|douleur (?:dans la |à la )poitrine)\b/.test(present);
  const severe = /\b(crushing|squeezing|pressure|opresiv\w*|aplast\w*)\b/.test(present);
  const associated = /\b(short of breath|breathless|sweating|sweaty|left arm|right arm|falta (?:el |de )aire|sudando|brazo izquierdo)\b/.test(present);
  const sudden = /\b(sudden\w*|right now|just started|started \d+ minutes|de repente|ahora|soudain\w*)\b/.test(present);
  const strokeSign = /\b(face.{0,30}droop\w*|facial droop\w*|arm.{0,20}(?:weak\w*|numb\w*)|speech.{0,20}slurr\w*|slurr\w*.{0,15}speech|cara.{0,25}ca[ií]d\w*|brazo.{0,20}d[eé]bil|hablar.{0,20}dificultad)\b/.test(present);
  return ((chest && severe && associated) || (sudden && strokeSign)) ? EMERGENCY_REPLY : null;
}
