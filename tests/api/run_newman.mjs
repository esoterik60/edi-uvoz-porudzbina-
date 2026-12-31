// Pokrece mock Odoo + HTTP servis na slobodnom portu i nad njima vrti Postman kolekciju preko Newman-a.
// Pokretanje: npm run test:api  (potrebno: npm install)
import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { startMockServer } from '../../src/mock/server.js';
import { OdooClient } from '../../src/odoo/client.js';
import { createApp } from '../../src/app.js';
import { openMirror } from '../../src/mirror.js';
import { clock } from '../helpers.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const newmanBin = path.join(ROOT, 'node_modules', 'newman', 'bin', 'newman.js');
if (!fs.existsSync(newmanBin)) {
  console.error('Newman nije instaliran. Pokreni: npm install');
  process.exit(2);
}

const mock = await startMockServer();
const odoo = new OdooClient({ url: mock.url, db: 'odoo', apiKey: 'demo-api-key' });
const mirror = openMirror(':memory:');
const server = http.createServer(createApp({ odoo, clock, mirror }));
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const baseUrl = `http://127.0.0.1:${server.address().port}`;

const args = [
  newmanBin,
  'run',
  path.join(ROOT, 'tests/postman/edi_import.postman_collection.json'),
  '-e',
  path.join(ROOT, 'tests/postman/local.postman_environment.json'),
  '--env-var',
  `baseUrl=${baseUrl}`,
  '--color',
  'off',
];

const child = spawn(process.execPath, args, { stdio: 'inherit' });
const code = await new Promise((resolve) => child.on('exit', resolve));

await new Promise((r) => server.close(r));
await mock.close();
mirror.close();
process.exit(code ?? 1);
