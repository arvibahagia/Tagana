import 'dotenv/config';
import { initSchema, seedIfEmpty } from './db';

initSchema();
seedIfEmpty(true);
console.log('Selesai.');
