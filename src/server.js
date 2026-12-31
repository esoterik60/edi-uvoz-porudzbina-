// Pokretanje HTTP servisa. Podrazumevano koristi ugradjeni mock Odoo (MOCK_ODOO=1).
// Za pravi Odoo: MOCK_ODOO=0 ODOO_URL=http://127.0.0.1:8069 ODOO_DB=odoo ODOO_API_KEY=... node src/server.js
import http from 'node:http';
import { startMockServer } from './mock/server.js';
import { OdooClient } from './odoo/client.js';
import { createApp } from './app.js';
import { openMirror } from './mirror.js';

const port = Number(process.env.PORT || 3000);
const useMock = process.env.MOCK_ODOO !== '0';
const apiKey = process.env.ODOO_API_KEY || 'demo-api-key';
const db = process.env.ODOO_DB || 'odoo';

const mock = useMock ? await startMockServer({ apiKey, db }) : null;
const odooUrl = process.env.ODOO_URL || mock?.url;
const odoo = new OdooClient({ url: odooUrl, db, apiKey });
const mirror = process.env.MIRROR_DB ? openMirror(process.env.MIRROR_DB) : null;
const app = createApp({ odoo, mirror });

const server = http.createServer(app);
server.listen(port, '127.0.0.1', () => {
  console.log(`Servis radi na http://127.0.0.1:${port}`);
  console.log(`Odoo: ${useMock && !process.env.ODOO_URL ? `mock (${mock.url})` : odooUrl}`);
  if (mirror) console.log(`SQL ogledalo: ${process.env.MIRROR_DB}`);
});

for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, async () => {
    server.close();
    await mock?.close();
    mirror?.close();
    process.exit(0);
  });
}
