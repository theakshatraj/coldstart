import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import express from 'express';

const dataPath = new URL('../data/service-usage.json', import.meta.url);
const records: unknown = JSON.parse(readFileSync(dataPath, 'utf8'));
if (!Array.isArray(records)) throw new Error('The usage dataset must be a JSON array.');

export const app = express();

app.get('/api/health', (_request, response) => {
  response.json({ status: 'ok', records: records.length });
});

const distPath = fileURLToPath(new URL('../dist/', import.meta.url));
if (existsSync(distPath)) app.use(express.static(distPath));
