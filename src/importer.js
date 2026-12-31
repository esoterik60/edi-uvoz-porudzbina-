// Uvoz jedne EDI porudzbine: validacija -> Odoo Sales Order -> potvrda -> email -> log.
import { validateOrder, extractRefs } from './edi/validator.js';

/**
 * @param {string} xmlText sadrzaj EDI fajla
 * @param {{odoo: import('./odoo/client.js').OdooClient, clock?: () => Date, mirror?: object|null, fileName?: string}} ctx
 * @returns {Promise<object>} rezultat uvoza; ne baca izuzetak za poslovne greske, samo za pad Odoo/veze
 */
export async function importOrder(xmlText, { odoo, clock = () => new Date(), mirror = null, fileName = 'inline.xml' } = {}) {
  const startedAt = Date.now();
  const now = clock();

  const finish = (result) => {
    const done = { ...result, fileName, durationMs: Date.now() - startedAt };
    if (mirror) {
      if (done.status === 'imported') mirror.recordImported(done.order, done, now.toISOString());
      mirror.recordLog({
        fileName,
        orderNumber: done.orderNumber ?? null,
        status: done.status,
        errorCodes: (done.errors ?? []).map((e) => e.code).join(','),
        durationMs: done.durationMs,
        createdAt: now.toISOString(),
      });
    }
    return done;
  };

  // 1. Izvuci reference iz fajla (tolerantno) i dohvati master podatke iz Odoo.
  const refs = extractRefs(xmlText);
  const masterData = { customers: [], products: [] };
  const existingOrderNumbers = new Set();

  if (refs) {
    if (refs.customerRef) {
      const customer = await odoo.findCustomer(refs.customerRef);
      if (customer) masterData.customers.push(customer);
    }
    for (const code of [...new Set(refs.productCodes)]) {
      const product = await odoo.findProduct(code);
      if (product) masterData.products.push(product);
    }
    if (refs.orderNumber) {
      const existing = await odoo.findOrderByNumber(refs.orderNumber);
      if (existing) existingOrderNumbers.add(refs.orderNumber);
    }
  }

  // 2. Validacija po specifikaciji.
  const validation = validateOrder(xmlText, masterData, { today: now, existingOrderNumbers });
  if (!validation.ok) {
    return finish({
      status: 'rejected',
      orderNumber: validation.orderNumber,
      errors: validation.errors,
    });
  }
  const order = validation.order;

  // 3. Kreiraj Sales Order u Odoo.
  const partner = masterData.customers.find((c) => c.ref === order.customerRef);
  const productByCode = new Map(masterData.products.map((p) => [p.code, p]));
  const lines = order.lines.map((l) => {
    const p = productByCode.get(l.productCode);
    return { productId: p.id, productCode: p.code, quantity: l.quantity, unitPrice: l.unitPrice, taxIds: p.taxIds ?? [] };
  });

  const created = await odoo.createOrder(order, { partnerId: partner.id, lines });

  // 4. Potvrda porudzbine.
  let state = 'draft';
  try {
    state = await odoo.confirmOrder(created.id);
  } catch (e) {
    return finish({
      status: 'error',
      orderNumber: order.orderNumber,
      odooOrderId: created.id,
      odooName: created.name,
      errors: [{ code: 'E201', field: 'confirm', message: `Porudzbina je kreirana ali nije potvrdjena: ${e.message}` }],
    });
  }

  // 5. Email kupcu. Greska emaila ne ponistava porudzbinu, ostaje upozorenje u logu.
  const warnings = [];
  let emailSent = false;
  try {
    const email = await odoo.sendConfirmationEmail(created.id);
    emailSent = email.sent === true;
  } catch (e) {
    warnings.push(`Email nije poslat: ${e.message}`);
  }

  return finish({
    status: 'imported',
    orderNumber: order.orderNumber,
    odooOrderId: created.id,
    odooName: created.name,
    state,
    currency: order.currency,
    total: order.total,
    emailSent,
    warnings,
    errors: [],
    order: { ...order, odooOrderId: created.id, odooName: created.name, state },
  });
}
