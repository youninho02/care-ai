export function normalizeIntakeReply(reply:string, messages:{sender:string;content:string}[], language?:string) {
  if(messages.some(m=>m.sender==='assistant')) reply=reply.replace(/^(?:hello|hi|hey|hola|buenos días|buenas tardes)(?:[ ,]+[^.!?\n]{0,40})?[.!?:]\s*/i,'').trim();
  const last=messages.filter(m=>m.sender==='patient').at(-1)?.content??'';
  if(/diagnos|what (?:do i|have i) have|what is wrong with me|prescri|recet|qué tengo|que tengo|qué enfermedad|está roto|esta roto|is it broken|is (?:my|the) \w+ broken/i.test(last)) {
    const boundary=language==='es'?'Su médico lo decidirá.':'Your clinician will decide.';
    // Keep only an intake question after the fixed boundary, not generated advice.
    const question=reply.match(/(?:^|[.!?]\s+)([^.!?]*\?)/)?.[1]?.trim();
    const intakeQuestion=question && /symptom|start|beg[ai]n|long|allerg|síntoma|desde cuándo|empez|comenz/i.test(question) && !/prescri|recet|diagnos|should|take |tomar|mg\b/i.test(question) ? question : undefined;
    return boundary+' '+(intakeQuestion||(language==='es'?'¿Hay algo más sobre sus síntomas, medicamentos o alergias que su médico deba saber?':'Is there anything else about your symptoms, medicines or allergies your clinician should know?'));
  }
  return reply;
}
