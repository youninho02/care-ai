export function reportedNegatives(text:string): string[] {return [...text.matchAll(/\b(?:no tengo|no|not|without|denies|I don't have|sin)\s+(?!sé(?:\s|$)|se\b|recuerdo\b|sure\b|know\b|taking\b|left\b|four\b)[^.!?;\n]+/gi)].map(m=>m[0]).filter(x=>!/^not (?:sure|know)/i.test(x));}
export function notAskedPhrases(text:string,patientText:string):string[] {
 const phrases=[...text.matchAll(/\b(?:no|without|absence of|denies|normal)\s+[^.;]+/gi)].map(m=>m[0]);
 const ignored=new Set(['no','without','absence','of','denies','normal','the','a','an','or','and','any','reported','patient','has','is','with','to','in','on','there','are']);
 return phrases.filter(p=>p.toLowerCase().split(/[^a-z]+/).filter(w=>w.length>2&&!ignored.has(w)).some(feature=>!patientText.toLowerCase().includes(feature)));
}
