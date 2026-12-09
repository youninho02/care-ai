export function reportedNegatives(text:string): string[] {return [...text.matchAll(/\b(?:no tengo|no|not|without|denies|I don't have|sin)\s+(?!sé(?:\s|$)|se\b|recuerdo\b|sure\b|know\b|taking\b|left\b|four\b)[^.!?;\n]+/gi)].map(m=>m[0]).filter(x=>!/^not (?:sure|know)/i.test(x));}
export function notAskedPhrases(text:string,patientText:string):string[] {
 const phrases=[...text.matchAll(/\b(?:no|without|absence of|denies|normal)\s+[^.;\n“”"]+/gi)].map(m=>m[0]);
 // Bounded bilingual terminology matching, not a medical translation engine.
 // Only compare feature words here; "not asked" does not validate polarity.
 const canonical=(value:string)=>value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
   .replace(/\b(?:tragar|swallowing)\b/g,'swallow')
   .replace(/\b(?:respirar|breathing)\b/g,'breathe')
   .replace(/\b(?:normally|normalmente)\b/g,'normal')
   .replace(/\b(?:medicines|medications|medicamentos|medicacion|meds)\b/g,'medicine')
   .replace(/\b(?:allergies|alergias)\b/g,'allergy')
   .replace(/\bfiebre\b/g,'fever')
   .replace(/\bconocidas?\b/g,'known')
   .replace(/\blesion(?:es)?\b/g,'injury')
   .replace(/\bhinchazon\b/g,'swelling')
   .replace(/\benrojecimiento\b/g,'redness')
   .replace(/\bfalta de aire\b/g,'breathlessness');
 const ignored=new Set(['no','without','absence','of','denies','normal','the','a','an','or','and','any','reported','patient','has','is','with','to','in','on','there','are','current','known']);
 const evidence=canonical(patientText).split(/[^a-z]+/);
 return phrases.filter(p=>canonical(p).split(/[^a-z]+/).filter(w=>w.length>2&&!ignored.has(w)).some(feature=>!evidence.includes(feature)));
}
