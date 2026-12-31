// Generise N ispravnih EDI porudzbina (istek koristi benchmark). Pokreni: npm run make:batch
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PARTNERS, PRODUCTS } from '../src/mock/seed.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const iso = (d) => d.toISOString().slice(0, 10);
const addDays = (s, n) => {
  const d = new Date(`${s}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return iso(d);
};

export function generateOrders(count = 20, { startSeq = 201, today = '2026-12-31' } = {}) {
  const customers = PARTNERS.filter((p) => p.active && p.customer_rank > 0);
  const products = PRODUCTS.filter((p) => p.active && p.saleOk);
  const orders = [];

  for (let i = 0; i < count; i++) {
    const customer = customers[i % customers.length];
    const orderDate = addDays(today, -(i % 3));
    const deliveryDate = addDays(orderDate, 3 + (i % 5));
    const lineCount = 2 + (i % 3);
    const lines = [];
    for (let j = 0; j < lineCount; j++) {
      const product = products[(i * 3 + j * 2) % products.length];
      const quantity = 1 + ((i + j * 4) % 12);
      lines.push({ code: product.code, quantity, price: product.price });
    }
    const orderNumber = `ORD-2026-${String(startSeq + i).padStart(6, '0')}`;
    orders.push({ orderNumber, customer, orderDate, deliveryDate, lines });
  }
  return orders;
}

export function orderToXml(o) {
  const lines = o.lines
    .map(
      (l, i) =>
        `    <Line lineNo="${i + 1}">\n      <ProductCode>${l.code}</ProductCode>\n      <Quantity>${l.quantity}</Quantity>\n      <UnitPrice>${l.price.toFixed(2)}</UnitPrice>\n    </Line>`,
    )
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<Order xmlns="urn:demo:edi:order:v1" version="1.0">
  <OrderNumber>${o.orderNumber}</OrderNumber>
  <CustomerRef>${o.customer.ref}</CustomerRef>
  <OrderDate>${o.orderDate}</OrderDate>
  <RequestedDeliveryDate>${o.deliveryDate}</RequestedDeliveryDate>
  <Currency>RSD</Currency>
  <Lines>
${lines}
  </Lines>
</Order>
`;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const outDir = path.join(ROOT, 'edi/batch');
  fs.mkdirSync(outDir, { recursive: true });
  for (const f of fs.readdirSync(outDir)) if (f.endsWith('.xml')) fs.unlinkSync(path.join(outDir, f));
  const orders = generateOrders(20);
  for (const o of orders) fs.writeFileSync(path.join(outDir, `${o.orderNumber}.xml`), orderToXml(o), 'utf8');
  console.log(`Upisano ${orders.length} fajlova u edi/batch/`);
}
