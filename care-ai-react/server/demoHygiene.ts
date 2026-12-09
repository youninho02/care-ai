export function visiblePatients<T extends {email?:string;name:string}>(patients:T[]) {const emails=(process.env.HIDDEN_PATIENT_EMAILS??'').split(',').map(s=>s.trim().toLowerCase()).filter(Boolean);const prefixes=(process.env.HIDDEN_PATIENT_NAME_PREFIXES??'Synthetic ').split(',').filter(Boolean);return patients.filter(p=>!emails.includes((p.email??'').toLowerCase())&&!prefixes.some(x=>p.name.startsWith(x)));}
export function completeTitle(text:string) {
 const words=text.replace(/^(?:the patient (?:reports?|describes?|has)|patient (?:reports?|describes?|has)|reports? of)\s+/i,'').split(/[.;:!?]/)[0].trim().split(/\s+/).filter(Boolean).slice(0,6);
 const hanging=/^(?:without|with|and|or|of|for|to|in|on|at|from|after|before|during|a|an|the|no|but|since|than|y|o|de|del|con|sin|para|por)$/i;
 while(words.length&&(hanging.test(words.at(-1)!)||/^(?:long|short|mild|severe|normal)$/i.test(words.at(-1)!)))words.pop();
 if(words.length<3)words.push('consultation','review');
 return words.slice(0,6).join(' ');
}
export function concernTitle(groups:{group:string;statement:string}[],fallback:string) {return completeTitle(groups.find(g=>g.group==='Concern'||g.group==='Concern & Timeline')?.statement??fallback);}
