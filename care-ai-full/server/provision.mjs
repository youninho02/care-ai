import {randomUUID,randomBytes} from 'node:crypto';
import {mkdir,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import bcrypt from 'bcryptjs';
import {root} from './config.mjs';
import {openDatabase} from './db.mjs';
export async function provision(db,{count=6,passwords=null,clinic='care-ai-group'}={}){
 const existing=await db.query('SELECT id FROM care_full.users WHERE clinic=$1',[clinic]);if(existing.rows.length)return null;
 const accounts=[];const doctorId=randomUUID();
 await db.transaction(async tx=>{for(let i=0;i<=count;i++){const username=i?`patient${i}`:'clinician';const password=passwords?.[username]||randomBytes(15).toString('base64url');const id=i?randomUUID():doctorId;await tx.query('INSERT INTO care_full.users(id,username,name,password_hash,role,clinic) VALUES($1,$2,$3,$4,$5,$6)',[id,username,i?`Patient ${i}`:'Group clinician',await bcrypt.hash(password,12),i?'patient':'doctor',clinic]);if(i)await tx.query('INSERT INTO care_full.assignments(doctor_id,patient_id) VALUES($1,$2)',[doctorId,id]);accounts.push({username,password,role:i?'patient':'doctor'});}});return accounts;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){const db=await openDatabase();try{const count=Number(process.argv.find(x=>x.startsWith('--patients='))?.split('=')[1]||6);if(!Number.isInteger(count)||count<1||count>30)throw new Error('Choose between 1 and 30 patient accounts.');const accounts=await provision(db,{count});if(accounts){await mkdir(path.join(root,'private'),{recursive:true});await writeFile(path.join(root,db.mode==='postgres'?'private/demo-accounts-postgres.txt':'private/demo-accounts.txt'),accounts.map(a=>`${a.username}\t${a.password}\t${a.role}`).join('\n'),{mode:0o600});console.log('Accounts created. Credentials are in the environment-specific file in private/ only. Do not commit or publish that file.');}else console.log('Existing accounts preserved; no passwords changed.');}finally{await db.close();}}
