import {mkdir,copyFile,readFile,writeFile,readdir,rm} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const root=fileURLToPath(new URL('./',import.meta.url)),stage=path.resolve(root,'deploy');
if(stage!==path.join(path.resolve(root),'deploy')||!stage.startsWith(path.resolve(root)+path.sep))throw new Error('Unsafe staging path');
await rm(stage,{recursive:true,force:true});
for(const dir of ['public/app','netlify/server','server','references'])await mkdir(path.join(stage,dir),{recursive:true});
for(const name of ['pnpm-lock.yaml','pnpm-workspace.yaml','.npmrc','netlify.toml','LICENSE.upstream.txt'])await copyFile(path.join(root,name),path.join(stage,name));
const pkg=JSON.parse(await readFile(path.join(root,'package.json'),'utf8'));pkg.scripts={build:'node --version'};await writeFile(path.join(stage,'package.json'),JSON.stringify(pkg,null,2));
for(const name of ['index.html','style.css','app.js','icon.svg'])await copyFile(path.join(root,'../care-ai-landing/public',name),path.join(stage,'public',name));
async function copyTree(from,to){await mkdir(to,{recursive:true});for(const item of await readdir(from,{withFileTypes:true})){if(item.isDirectory())await copyTree(path.join(from,item.name),path.join(to,item.name));else await copyFile(path.join(from,item.name),path.join(to,item.name));}}
await copyTree(path.join(root,'client/dist'),path.join(stage,'public/app'));
for(const name of ['clinical-review.mjs','config.mjs','postgres.mjs','migration.mjs','app.mjs','service.mjs','ai.mjs','errors.mjs'])await copyFile(path.join(root,'server',name),path.join(stage,'server',name));
for(const name of ['netlify/server/index.mjs','references/library.json'])await copyFile(path.join(root,name),path.join(stage,name));
await writeFile(path.join(stage,'.gitignore'),'node_modules/\n.netlify/\n.env*\n');
await writeFile(path.join(stage,'public/_redirects'),'/app/* /app/index.html 200\n');
const secrets=await readFile(path.join(root,'.env.local'),'utf8');const secretValues=secrets.split(/\r?\n/).filter(line=>/^(DATABASE_URL|GEMINI_API_KEY)=.+/.test(line)).map(line=>line.slice(line.indexOf('=')+1));
let files=0;async function scan(dir){for(const item of await readdir(dir,{withFileTypes:true})){const file=path.join(dir,item.name);if(item.isDirectory())await scan(file);else {files++;const content=await readFile(file,'utf8');if(item.name.startsWith('.env')||/AIza[0-9A-Za-z_-]{30,}/.test(content)||secretValues.some(value=>content.includes(value)))throw new Error('Possible secret in deploy package; upload stopped.');}}}
await scan(stage);console.log('Allowlisted deployment package prepared; '+files+' files, secret scan passed. No accounts, database files, tests or settings included.');
