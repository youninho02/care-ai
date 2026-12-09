export function originalQuote(m: {content:string;originalContent?:string}) {return (m.originalContent ?? m.content).split('[Patient corrections during review')[0].trim();}
export function changedWords(before:string,after:string) {const a=before.split(/\s+/),b=after.split(/\s+/);let start=0,end=0;while(start<a.length&&start<b.length&&a[start]===b[start])start++;while(end<a.length-start&&end<b.length-start&&a[a.length-1-end]===b[b.length-1-end])end++;return {before:a.slice(start,a.length-end).join(' '),after:b.slice(start,b.length-end).join(' ')};}
export function wordChanges(before:string,after:string) {
 const a=before.split(/\s+/),b=after.split(/\s+/);const table=Array.from({length:a.length+1},()=>new Uint16Array(b.length+1));
 for(let i=a.length-1;i>=0;i--)for(let j=b.length-1;j>=0;j--)table[i][j]=a[i]===b[j]?1+table[i+1][j+1]:Math.max(table[i+1][j],table[i][j+1]);
 const result:{before:string;after:string}[]=[];let i=0,j=0,removed:string[]=[],added:string[]=[];const flush=()=>{if(removed.length||added.length)result.push({before:removed.join(' '),after:added.join(' ')});removed=[];added=[];};
 while(i<a.length||j<b.length){if(i<a.length&&j<b.length&&a[i]===b[j]){flush();i++;j++;}else if(j<b.length&&(i===a.length||table[i][j+1]>=table[i+1][j]))added.push(b[j++]);else removed.push(a[i++]);}flush();return result;
}
export function reviewAmendments(items:{originalAnswerText?:string;answerText:string;amendedAt?:string;sourceMessageId:string;sourceTurnNumber:number}[]) {return items.filter(i=>i.amendedAt&&i.originalAnswerText!==undefined).flatMap(i=>wordChanges(i.originalAnswerText!,i.answerText).map(change=>({...change,at:i.amendedAt!,messageId:i.sourceMessageId,turn:i.sourceTurnNumber})));}
