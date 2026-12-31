// Meri vreme uvoza 20 porudzbina (mock Odoo + SQLite ogledalo) i poredi sa procenom rucnog unosa.
// Pokretanje: npm run benchmark
// Rucni unos se meri stopericom u Odoo ekranu Prodaja (uputstvo u docs/rezultati.md) i unosi kroz MANUAL_MIN_PER_ORDER.
import { performance } from 'node:perf_hooks';
import { startMockServer } from '../src/mock/server.js';
import { OdooClient } from '../src/odoo/client.js';
import { openMirror } from '../src/mirror.js';
import { importOrder } from '../src/importer.js';
import { generateOrders, orderToXml } from './make_batch.mjs';

const COUNT = 20;
const MANUAL_MIN_PER_ORDER = Number(process.env.MANUAL_MIN_PER_ORDER || 4);
const clock = () => new Date('2026-12-31T10:00:00Z');

const mock = await startMockServer();
const odoo = new OdooClient({ url: mock.url, db: 'odoo', apiKey: 'demo-api-key' });
const mirror = openMirror(':memory:');
const orders = generateOrders(COUNT);

const times = [];
let imported = 0;
let emailSent = 0;
let totalValue = 0;
const started = performance.now();
for (const o of orders) {
  const t0 = performance.now();
  const res = await importOrder(orderToXml(o), { odoo, clock, mirror, fileName: `${o.orderNumber}.xml` });
  times.push(performance.now() - t0);
  if (res.status === 'imported') {
    imported++;
    totalValue += res.total;
    if (res.emailSent) emailSent++;
  }
}
const wallMs = performance.now() - started;

const sorted = [...times].sort((a, b) => a - b);
const sum = times.reduce((a, b) => a + b, 0);
const avg = sum / times.length;
const median = sorted[Math.floor(sorted.length / 2)];
const fmt = (ms) => `${ms.toFixed(1)} ms`;

console.log('=== Merenje uvoza EDI porudzbina ===');
console.log(`Broj porudzbina:        ${COUNT}`);
console.log(`Uvezeno / odbijeno:     ${imported} / ${COUNT - imported}`);
console.log(`Email potvrde poslat:   ${emailSent}`);
console.log(`Ukupna vrednost (RSD):  ${totalValue.toFixed(2)}`);
console.log(`Ukupno vreme (zid):     ${fmt(wallMs)}`);
console.log(`Prosek po porudzbini:   ${fmt(avg)}`);
console.log(`Medijana:               ${fmt(median)}`);
console.log(`Min / max:              ${fmt(sorted[0])} / ${fmt(sorted[sorted.length - 1])}`);
console.log('');

const manualMin = MANUAL_MIN_PER_ORDER * COUNT;
const importMin = wallMs / 60000;
console.log(`Rucni unos (pretpostavka ${MANUAL_MIN_PER_ORDER} min/porudzbina): ${manualMin} min`);
console.log(`Uvoz (izmereno):        ${importMin.toFixed(2)} min`);
console.log(`Ubrzanje:               ${(manualMin / importMin).toFixed(0)}x`);

const sqlOrders = mirror.db.prepare('SELECT COUNT(*) AS c FROM sales_order').get().c;
const sqlSum = mirror.db.prepare('SELECT ROUND(SUM(total), 2) AS s FROM sales_order').get().s;
console.log(`SQL provera:            ${sqlOrders} porudzbina u ogledalu, suma ${sqlSum.toFixed(2)} RSD`);

mirror.close();
await mock.close();
process.exit(imported === COUNT && sqlOrders === COUNT ? 0 : 1);
