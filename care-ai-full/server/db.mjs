import {readFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {root,settings} from './config.mjs';
export async function openDatabase({url=settings().databaseURL,directory=path.join(root,'.data-local')}={}){
 let db;
 if(url){const {openPostgres}=await import('./postgres.mjs');return openPostgres(url);}
 else {if(settings().hosted)throw new Error('DATABASE_URL is required on the hosted app.');const {PGlite}=await import('@electric-sql/pglite');if(directory)await mkdir(directory,{recursive:true});const pg=new PGlite(directory||undefined);await pg.waitReady;db={query:(...args)=>pg.query(...args),transaction:fn=>pg.transaction(fn),close:()=>pg.close(),mode:'embedded-postgres'};}
 // Versioned idempotent baseline migration. Future changes get separate migration files.
 const migration=await readFile(new URL('./migration.sql',import.meta.url),'utf8');
 if(db.mode==='embedded-postgres'){
   // PGlite query accepts one prepared statement; migration statements contain no procedural blocks.
   for(const statement of migration.split(';').map(x=>x.trim()).filter(Boolean))await db.query(statement);
 }else await db.query(migration);return db;
}
