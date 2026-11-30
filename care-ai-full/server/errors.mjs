export class AppError extends Error{constructor(code,message,status=400){super(message);Object.assign(this,{code,status});}}
export function check(condition,code,message,status=400){if(condition)throw new AppError(code,message,status);}
export const text=(value,max=2000)=>{check(typeof value!=='string'||!value.trim()||value.length>max,'input',`Enter 1–${max.toLocaleString()} characters.`);return value.trim();};
