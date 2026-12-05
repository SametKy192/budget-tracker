import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { openDb } from './db.js';
import { createApp } from './app.js';

const file = process.env.DB_FILE || './data/budget.db';
mkdirSync(dirname(file), { recursive: true });

const port = Number(process.env.PORT) || 3001;
createApp(openDb(file)).listen(port, () => console.log(`API listening on :${port}`));
