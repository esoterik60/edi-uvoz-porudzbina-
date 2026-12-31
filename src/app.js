// HTTP servis za uvoz porudzbina.
// POST /api/import        (telo: XML fajl)  -> 201 / 400 / 409 / 413 / 422 / 502
// GET  /api/orders/:broj                     -> 200 / 404
// GET  /health                               -> 200
import { importOrder } from './importer.js';
import { OdooError } from './odoo/client.js';

const sendJson = (res, status, data) => {
  const text = JSON.stringify(data);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': Buffer.byteLength(text) });
  res.end(text);
};

function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    let tooLarge = false;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > limit) {
        tooLarge = true;
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve({ text: Buffer.concat(chunks).toString('utf8'), tooLarge, size }));
    req.on('error', reject);
  });
}

export function createApp({ odoo, clock = () => new Date(), mirror = null, maxBodyBytes = 256 * 1024 } = {}) {
  return async function handle(req, res) {
    const url = new URL(req.url, 'http://127.0.0.1');
    const path = url.pathname;

    try {
      if (req.method === 'GET' && path === '/health') {
        return sendJson(res, 200, { status: 'ok' });
      }

      if (req.method === 'POST' && path === '/api/import') {
        const body = await readBody(req, maxBodyBytes);
        req.resume();
        if (body.tooLarge) {
          return sendJson(res, 413, {
            status: 'rejected',
            orderNumber: null,
            errors: [{ code: 'E114', field: 'file', message: `Fajl je veci od ${maxBodyBytes} bajtova` }],
          });
        }
        const result = await importOrder(body.text, {
          odoo,
          clock,
          mirror,
          fileName: req.headers['x-filename'] || 'api-import.xml',
        });
        if (result.status === 'imported') {
          return sendJson(res, 201, {
            status: result.status,
            orderNumber: result.orderNumber,
            odooOrderId: result.odooOrderId,
            odooName: result.odooName,
            state: result.state,
            currency: result.currency,
            total: result.total,
            emailSent: result.emailSent,
            warnings: result.warnings,
            durationMs: result.durationMs,
          });
        }
        const codes = result.errors.map((e) => e.code);
        const status = result.status === 'error' ? 502 : codes.includes('E112') ? 409 : codes.includes('E101') ? 400 : 422;
        return sendJson(res, status, {
          status: result.status,
          orderNumber: result.orderNumber,
          errors: result.errors,
          durationMs: result.durationMs,
        });
      }

      if (req.method === 'GET' && path.startsWith('/api/orders/')) {
        const orderNumber = decodeURIComponent(path.slice('/api/orders/'.length));
        const found = await odoo.findOrderByNumber(orderNumber);
        if (!found) {
          return sendJson(res, 404, { error: 'not_found', message: `Porudzbina ${orderNumber} nije pronadjena` });
        }
        const lines = await odoo.readOrderLines(found.order_line);
        return sendJson(res, 200, {
          orderNumber: found.client_order_ref,
          odooId: found.id,
          odooName: found.name,
          state: found.state,
          customer: Array.isArray(found.partner_id) ? found.partner_id[1] : null,
          dateOrder: found.date_order,
          commitmentDate: found.commitment_date,
          currency: 'RSD',
          amountUntaxed: found.amount_untaxed,
          amountTax: found.amount_tax,
          total: found.amount_total,
          lines: lines.map((l) => ({
            product: Array.isArray(l.product_id) ? l.product_id[1] : null,
            quantity: l.product_uom_qty,
            unitPrice: l.price_unit,
            subtotal: l.price_subtotal,
          })),
        });
      }

      return sendJson(res, 404, { error: 'not_found', message: `${req.method} ${path} ne postoji` });
    } catch (e) {
      if (e instanceof OdooError) {
        return sendJson(res, 502, {
          status: 'error',
          errors: [{ code: 'E200', field: 'odoo', message: e.message }],
        });
      }
      return sendJson(res, 500, { status: 'error', errors: [{ code: 'E500', field: 'server', message: e.message }] });
    }
  };
}
