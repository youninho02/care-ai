export function visiblePatients<T extends {email?:string;name:string}>(patients:T[]) {const emails=(process.env.HIDDEN_PATIENT_EMAILS??'').split(',').map(s=>s.trim().toLowerCase()).filter(Boolean);const prefixes=(process.env.HIDDEN_PATIENT_NAME_PREFIXES??'Synthetic ').split(',').filter(Boolean);return patients.filter(p=>!emails.includes((p.email??'').toLowerCase())&&!prefixes.some(x=>p.name.startsWith(x)));}
export function completeTitle(text:string) {
 let topic=text.split(/Patient amendment during review:/i)[0].trim()
  .replace(/^(?:(?:the )?patient\s+(?:reports?|describes?|has)|[\p{L}'’-]+(?:\s+[\p{L}'’-]+){0,2}\s+(?:reports?|describes?))\s+/iu,'')
  .split(/[,.;:!?\n]|\b(?:that|which|following|after|with|without|since|rated|because|when|while|and|but)\b/i)[0].trim();
 topic=topic.replace(/^pain\s+(?:in|of|at)\s+(?:(?:the|my)\s+)?((?:(?:right|left)\s+)?(?:ankle|knee|shoulder|wrist|hip|elbow|foot|hand))\b/i,'$1 pain');
 const words=topic.split(/\s+/).filter(Boolean).slice(0,5);
 const hanging=/^(?:without|with|and|or|of|for|to|in|on|at|from|after|before|during|a|an|the|no|but|since|than|that|which|following|rated|is|was|y|o|de|del|con|sin|para|por)$/i;
 while(words.length&&hanging.test(words.at(-1)!))words.pop();
 if(!words.length)return 'Consultation review';
 if(words.length<2)words.push('review');
 return words.join(' ').replace(/^./,c=>c.toUpperCase());
}
export function concernTitle(groups:{group:string;statement:string}[],fallback:string) {return completeTitle(groups.find(g=>g.group==='Concern'||g.group==='Concern & Timeline')?.statement??fallback);}
