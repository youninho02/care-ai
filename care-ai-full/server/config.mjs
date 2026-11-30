import dotenv from 'dotenv';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
export const root=fileURLToPath(new URL('../',import.meta.url));
if(process.env.NETLIFY!=='true')dotenv.config({path:path.join(root,'.env.local'),quiet:true});
export const settings=()=>({databaseURL:process.env.DATABASE_URL||'',key:process.env.GEMINI_API_KEY||'',model:process.env.GEMINI_MODEL||'gemini-3.5-flash-lite',free:process.env.GEMINI_FREE_TIER_CONFIRMED==='true',hosted:(process.env.NETLIFY==='true'||process.env.CARE_AI_HOSTED==='true')});
