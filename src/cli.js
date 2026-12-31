#!/usr/bin/env node
// Batch uvoz svih .xml fajlova iz foldera.
// Primer: node src/cli.js --mock --inbox edi/inbox --db data/mirror.db --log logs/import.log
import fs from 'node:fs';
import path from 'node:path';
import { startMockServer } from './mock/server.js';
import { OdooClient } from './odoo/client.js';
import { importOrder } from './importer.js';
import { openMirror } from './mirror.js';

function arg(name, fallback) {
  const i = process.argv.indexOf(name);
  return i !== -1 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}

const inbox = arg('--inbox', 'edi/inbox');
const dbPath = arg('--db', null);
const logPath = arg('--log', null);
const useMock = process.argv.includes('--mock');
const apiKey = arg('--api-key', process.env.ODOO_API_KEY || 'demo-api-key');
const dbName = arg('--odoo-db', process.env.ODOO_DB || 'odoo');
const odooUrl = arg('--odoo-url', process.env.ODOO_URL || null);

let mock = null;
let url = odooUrl;
if (useMock && !odooUrl) {
  mock = await startMockServer({ apiKey, db: dbName });
  url = mock.url;
}
if (!url) {
  console.error('Nema Odoo URL-a: dodaj --mock ili --odoo-url (ili ODOO_URL).');
  process.exit(2);
}

const odoo = new OdooClient({ url, db: dbName, apiKey });
if (dbPath) fs.mkdirSync(path.dirname(dbPath), { recursive: true });
const mirror = dbPath ? openMirror(dbPath) : null;
if (logPath) fs.mkdirSync(path.dirname(logPath), { recursive: true });

if (!fs.existsSync(inbox)) {
  console.error(`Folder ne postoji: ${inbox}`);
  process.exit(2);
}
const files = fs.readdirSync(inbox).filter((f) => f.toLowerCase().endsWith('.xml')).sort();
if (files.length === 0) {
  console.log(`Nema .xml fajlova u folderu ${inbox}`);
}

let imported = 0;
let rejected = 0;
let errors = 0;

for (const file of files) {
  const full = path.join(inbox, file);
  const xmlText = fs.readFileSync(full, 'utf8');
  let result;
  try {
    result = await importOrder(xmlText, { odoo, clock: () => new Date(), mirror, fileName: file });
  } catch (e) {
    result = {
      status: 'error',
      orderNumber: null,
      fileName: file,
      errors: [{ code: 'E200', field: 'odoo', message: e.message }],
      durationMs: 0,
    };
    if (mirror) {
      mirror.recordLog({
        fileName: file,
        orderNumber: null,
        status: 'error',
        errorCodes: 'E200',
        durationMs: 0,
        createdAt: new Date().toISOString(),
      });
    }
  }

  if (result.status === 'imported') {
    imported++;
    const warn = result.warnings.length ? ` | UPOZORENJE: ${result.warnings.join('; ')}` : '';
    console.log(`OK    ${file} -> ${result.orderNumber} | Odoo ${result.odooName} (id ${result.odooOrderId}) | ${result.total.toFixed(2)} ${result.currency} | email: ${result.emailSent ? 'poslat' : 'NIJE'} | ${result.durationMs} ms${warn}`);
  } else if (result.status === 'rejected') {
    rejected++;
    console.log(`ODBIJ ${file} -> ${result.orderNumber ?? '-'} | ${result.errors.map((e) => `${e.code}: ${e.message}`).join(' | ')}`);
  } else {
    errors++;
    console.log(`GRESKA ${file} -> ${result.errors.map((e) => `${e.code}: ${e.message}`).join(' | ')}`);
  }

  if (logPath) {
    const entry = {
      ts: new Date().toISOString(),
      file,
      orderNumber: result.orderNumber ?? null,
      status: result.status,
      odooOrderId: result.odooOrderId ?? null,
      odooName: result.odooName ?? null,
      total: result.total ?? null,
      emailSent: result.emailSent ?? null,
      errors: result.errors ?? [],
      warnings: result.warnings ?? [],
      durationMs: result.durationMs ?? 0,
    };
    fs.appendFileSync(logPath, JSON.stringify(entry) + '\n');
  }
}

console.log(`\nUkupno: ${files.length} fajlova | uvezeno ${imported} | odbijeno ${rejected} | greska ${errors}`);

mirror?.close();
await mock?.close();
process.exit(rejected + errors > 0 ? 1 : 0);
