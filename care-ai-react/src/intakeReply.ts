export function correctionAcknowledgement(text:string, language?:string) {
 if(!/correct|actually|not (?:the |my )?left|not (?:the |my )?right|me equivoqu|perd[oó]n|no el izquierd|no el derech|dej[eé] de|stopped|en realidad/i.test(text))return '';
 const es=language==='es',parts:string[]=[];
 const positive=text.replace(/\bnot (?:the |my )?(?:left|right)(?: (?:knee|ankle))?/gi,'').replace(/\bno (?:el |la )?(?:tobillo |rodilla )?(?:izquierd[oa]|derech[oa])/gi,'');
 const english=positive.match(/\b(right|left)\s+(knee|ankle)\b/i);
 const spanish=positive.match(/\b(rodilla|tobillo)\s+(derech[oa]|izquierd[oa])\b/i);
 if(english){const side=english[1].toLowerCase(),body=english[2].toLowerCase();parts.push(es?(body==='knee'?'rodilla ':'tobillo ')+(side==='right'?(body==='knee'?'derecha':'derecho'):(body==='knee'?'izquierda':'izquierdo')):side+' '+body);}
 else if(spanish){const body=spanish[1].toLowerCase(),right=/derech/i.test(spanish[2]);parts.push(es?body+' '+spanish[2].toLowerCase():(right?'right ':'left ')+(body==='rodilla'?'knee':'ankle'));}
 const time=text.match(/started\s+((?:\d+|one|two|three|four|five|six|seven)\s+days?\s+ago)/i);
 const tiempo=text.match(/empez[oó]\s+hace\s+((?:\d+|un|dos|tres|cuatro|cinco)\s+d[ií]as?)/i);
 if(time&&!es)parts.push('started '+time[1].toLowerCase());
 else if(tiempo&&es)parts.push('empezó hace '+tiempo[1].toLowerCase());
 if(/no current medic(?:ines|ations)|(?:take|taking) no (?:medicines|medication)|no tomo nada|no tomo (?:ning[uú]n )?medicamento/i.test(text))parts.push(es?'sin medicamentos actuales':'no current medicines');
 return parts.length?(es?'Anotado: ':'Noted: ')+parts.join(', ')+'. ':(es?'Corrección anotada. ':'Correction noted. ');
}
export function normalizeIntakeReply(reply:string, messages:{sender:string;content:string}[], language?:string) {
  if(messages.some(m=>m.sender==='assistant')) reply=reply.replace(/^(?:hello|hi|hey|hola|buenos días|buenas tardes)(?:[ ,]+[^.!?\n]{0,40})?[.!?:]\s*/i,'').trim();
  const last=messages.filter(m=>m.sender==='patient').at(-1)?.content??'';
  if(/diagnos|what (?:do i|have i) have|what is wrong with me|prescri|recet|qué tengo|que tengo|qué enfermedad|should I take|debo tomar|debo ponerme|si debo|está roto|esta roto|is it broken|is (?:my|the) \w+ broken/i.test(last)) {
    const boundary=language==='es'?'Su médico lo decidirá.':'Your clinician will decide.';
    // Keep only an intake question after the fixed boundary, not generated advice.
    const question=reply.match(/(?:^|[.!?]\s+)([^.!?]*\?)/)?.[1]?.trim();
    const intakeQuestion=question && /symptom|start|beg[ai]n|long|allerg|síntoma|desde cuándo|empez|comenz/i.test(question) && !/prescri|recet|diagnos|should|take |tomar|mg\b/i.test(question) ? question : undefined;
    return correctionAcknowledgement(last,language)+boundary+' '+(intakeQuestion||(language==='es'?'¿Hay algo más sobre sus síntomas, medicamentos o alergias que su médico deba saber?':'Is there anything else about your symptoms, medicines or allergies your clinician should know?'));
  }
  return reply;
}
