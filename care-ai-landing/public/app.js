const topics={
  medication:{type:'Original answer',number:'Source 02',quote:'“I take a painkiller sometimes, but I can’t remember its name.”',title:'The uncertainty stays in the summary.',detail:'The example preserves the patient’s uncertainty about the medication name. It adds no name or dose.'},
  allergies:{type:'Unanswered question',number:'Question 03',quote:'“Do you have any allergies?”',title:'An unanswered question remains unanswered.',detail:'No response is recorded in this synthetic example. The summary marks a gap for review; it does not infer that the patient has no allergies.'},
  priority:{type:'Original answer',number:'Source 04',quote:'“I’d like to discuss how the headaches affect my work.”',title:'The patient’s priority remains visible.',detail:'The example keeps the effect on work as a patient-reported concern. It draws no conclusion about diagnosis, severity or fitness for work.'}
};
function selectTopic(topic){
  const data=topics[topic];if(!data)return;
  document.querySelectorAll('[data-topic]').forEach(button=>{const selected=button.dataset.topic===topic;button.classList.toggle('selected',selected);button.setAttribute('aria-pressed',String(selected));});
  for(const [id,key] of [['source-type','type'],['source-number','number'],['source-quote','quote'],['source-title','title'],['source-detail','detail']])document.getElementById(id).textContent=data[key];
}
document.querySelectorAll('[data-topic]').forEach(button=>button.addEventListener('click',()=>selectTopic(button.dataset.topic)));
document.querySelectorAll('[data-topic-link]').forEach(link=>link.addEventListener('click',()=>selectTopic(link.dataset.topicLink)));
