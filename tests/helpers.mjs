// Zajednicki pomoci za testove.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startMockServer } from '../src/mock/server.js';
import { OdooClient } from '../src/odoo/client.js';
import { openMirror } from '../src/mirror.js';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// Fiksni "danas" da testovi ne zavise od datuma kad se pokrenu.
export const FIXED_TODAY = new Date('2026-12-31T10:00:00Z');
export const clock = () => FIXED_TODAY;

export async function startEnv() {
  const mock = await startMockServer();
  const odoo = new OdooClient({ url: mock.url, db: 'odoo', apiKey: 'demo-api-key' });
  const mirror = openMirror(':memory:');
  return { mock, odoo, mirror, reset: () => mock.reset() };
}

export function readEdi(rel) {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8');
}

// Gradi XML porudzbinu za test slucajeve. Opcija `omit` izbacuje polja, `undefined` u stavci izbacuje polje stavke.
export function orderXml(opts = {}) {
  const {
    orderNumber = 'ORD-2026-000701',
    customerRef = 'GRADNJA-01',
    orderDate = '2026-12-30',
    deliveryDate = '2027-01-05',
    currency = 'RSD',
    version = '1.0',
    note,
    lines = [{ code: 'AL-1001', qty: '1', price: '850.00' }],
    omit = [],
    omitLines = false,
    rawLines = null,
    root = 'Order',
    extra = '',
  } = opts;

  const field = (name, value) => (omit.includes(name) || value === undefined ? '' : `  <${name}>${value}</${name}>`);
  const linesXml =
    rawLines ??
    lines
      .map((l, i) => {
        const lineNo = l.lineNo ?? i + 1;
        const qty = l.qty === undefined ? '' : `<Quantity>${l.qty}</Quantity>`;
        const price = l.price === undefined ? '' : `<UnitPrice>${l.price}</UnitPrice>`;
        return `    <Line lineNo="${lineNo}"><ProductCode>${l.code ?? ''}</ProductCode>${qty}${price}</Line>`;
      })
      .join('\n');

  const attrs = root === 'Order' ? ` xmlns="urn:demo:edi:order:v1" version="${version}"` : ' version="1.0"';
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<${root}${attrs}>`,
    field('OrderNumber', orderNumber),
    field('CustomerRef', customerRef),
    field('OrderDate', orderDate),
    field('RequestedDeliveryDate', deliveryDate),
    field('Currency', currency),
    note !== undefined ? `  <Note>${note}</Note>` : '',
    extra,
    omitLines ? '' : `  <Lines>\n${linesXml}\n  </Lines>`,
    `</${root}>`,
    '',
  ]
    .filter((l) => l !== '')
    .join('\n');
}
