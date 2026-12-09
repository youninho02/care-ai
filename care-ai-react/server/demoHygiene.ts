export function visiblePatients<T extends {email?:string;name:string}>(patients:T[]) {const emails=(process.env.HIDDEN_PATIENT_EMAILS??'').split(',').map(s=>s.trim().toLowerCase()).filter(Boolean);const prefixes=(process.env.HIDDEN_PATIENT_NAME_PREFIXES??'Synthetic ').split(',').filter(Boolean);return patients.filter(p=>!emails.includes((p.email??'').toLowerCase())&&!prefixes.some(x=>p.name.startsWith(x)));}
export function completeTitle(text:string) {
 let topic=text.split(/Patient amendment during review:/i)[0].trim()
  .replace(/^(?:(?:the )?patient\s+(?:reports?|describes?|has)|[\p{L}'’-]+(?:\s+[\p{L}'’-]+){0,2}\s+(?:reports?|describes?))\s+/iu,'')
  .split(/[,.;:!?\n]|\d|\b(?:zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|million|billion|first|second|third)\b|\b[a-z]+(?:ing|ed)\b|\b(?:that|which|after|with|without|since|for|from|because|when|while|and|but)\b/i)[0].trim();
 topic=topic.replace(/^pain\s+(?:in|of|at)\s+(?:(?:the|my)\s+)?((?:(?:right|left)\s+)?(?:ankle|knee|shoulder|wrist|hip|elbow|foot|hand))\b/i,'$1 pain');
 let words=topic.split(/\s+/).filter(Boolean);
 if(words.length>4&&/^(?:mild|moderate|severe)$/i.test(words[0]))words.shift();
 words=words.slice(0,5);
 const hanging=/^(?:without|with|and|or|of|for|to|in|on|at|from|after|before|during|a|an|the|no|but|since|than|that|which|following|rated|is|was|y|o|de|del|con|sin|para|por|about|above|across|against|along|among|around|as|below|beneath|beside|between|beyond|by|despite|down|except|inside|into|like|near|off|onto|out|outside|over|past|per|regarding|through|throughout|toward|towards|under|underneath|until|up|upon|via|within|yet|nor|so|either|neither|each|every|some|any|this|these|those|its|my|their)$/i;
 while(words.length&&hanging.test(words.at(-1)!))words.pop();
 if(!words.length)return 'Consultation review';
 if(words.length<2)words.push('review');
 return words.join(' ').replace(/^./,c=>c.toUpperCase());
}
export function concernTitle(groups:{group:string;statement:string}[],fallback:string) {return completeTitle(groups.find(g=>g.group==='Concern'||g.group==='Concern & Timeline')?.statement??fallback);}
