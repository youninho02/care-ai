export function reportedNegatives(text:string): string[] {
 const symptom='(?:(?:una |un |major |marked )?(?:(?:chest |abdominal |joint |severe |current |important )?(?:pain|pressure|injury|swelling|redness|fever|breathlessness|cough|rash|nausea|vomiting|bleeding|headache|numbness|tingling|weakness)|shortness of breath|mechanical locking|systemic symptoms|dolor (?:en el pecho|de cabeza)|fiebre|hinchazón(?: grande)?|moratones|bruising|enrojecimiento|falta de aire|tos|vómitos|sangrado))';
 const denial="(?:no tengo|no|not|without|denies|I don't have|sin)";
 return [...text.matchAll(new RegExp('\\b'+denial+'\\s+'+symptom+'(?:\\s*(?:,\\s*(?:(?:and|or|ni|y|o)\\s+)?|(?:and|or|ni|y|o)\\s+)(?:'+denial+'\\s+)?'+symptom+')*\\b','gi'))].map(m=>m[0]);
}
export function notAskedPhrases(text:string,patientText:string):string[] {
 const absence=[...text.matchAll(/\b(?:no|without|absence of|denies|normal)\s+[^.;\n“”"]+/gi)].map(m=>m[0]);
 const findings=[...text.matchAll(/\b(?:twist(?:ing|ed)?|fall|fell|impact|tenderness|deformity|effusion|crepitus|bruising|swelling|range of (?:motion|movement)|on examination[^.;\n“”"]*|exam(?:ination)? (?:shows|reveals)[^.;\n“”"]*)\b/gi)].map(m=>m[0]);
 const phrases=[...new Set([...absence,...findings.filter(f=>!absence.some(a=>a.toLowerCase().includes(f.toLowerCase())))])];
 // Bounded bilingual terminology matching, not a medical translation engine.
 // Only compare feature words here; "not asked" does not validate polarity.
 const canonical=(value:string)=>value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
   .replace(/\bno tomo nada\b/g,'no current medicine')
   .replace(/\b(?:caminar normalmente|camino normalmente|marcha normal)\b/g,'walking')
   .replace(/\b(?:walk(?:ing)? normally|normal walking|normal weight[- ]bearing|weight[- ]bearing)\b/g,'walking')
   .replace(/\b(?:twisted|twisting)\b/g,'twist').replace(/\bfell\b/g,'fall')
   .replace(/\botras?\b/g,'other').replace(/\benfermedades\b/g,'medical history').replace(/\bimportantes?\b/g,'important')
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
