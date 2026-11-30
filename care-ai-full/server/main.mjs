import {openDatabase} from './db.mjs';
import {createApp} from './app.mjs';
const db=await openDatabase();const {app,ready,service}=createApp(db);await ready;await service.purge();
const port=Number(process.env.PORT||4190);const server=app.listen(port,'127.0.0.1',()=>console.log(`Care-AI full demo: http://127.0.0.1:${port}/app/\nDatabase: ${db.mode}. Patient content and secrets are not logged.`));
process.on('SIGINT',()=>server.close(async()=>{await db.close();process.exit(0);}));
