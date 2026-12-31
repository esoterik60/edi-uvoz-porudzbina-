// Mock Odoo JSON-2 API: dovoljan deo modela i metoda za demo i testove bez Docker-a.
// Ugovor je isti kao kod pravog Odoo 19 (vidi src/odoo/client.js). Nije zamena za pravi Odoo.

import { PARTNERS, PRODUCTS, TAX_RATE, EMAIL_TEMPLATE_XMLID } from './seed.js';

export class MockOdooError extends Error {
  constructor(kind, message) {
    super(message);
    this.name = 'MockOdooError';
    this.kind = kind;
  }
}

const round2 = (n) => Math.round(n * 100) / 100;

function matches(row, domain = []) {
  return domain.every(([field, op, value]) => {
    const v = row[field];
    if (op === '=') return Array.isArray(v) ? v[0] === value : v === value;
    if (op === '!=') return Array.isArray(v) ? v[0] !== value : v !== value;
    if (op === 'in') return Array.isArray(value) && value.includes(Array.isArray(v) ? v[0] : v);
    throw new MockOdooError('UserError', `Nepodrzan operator domene: ${op}`);
  });
}

const pick = (row, fields) => {
  if (!fields) return { ...row };
  const out = {};
  for (const f of fields) out[f] = row[f] ?? null;
  return out;
};

export function createMockOdoo({ apiKey = 'demo-api-key', db = 'odoo', now = () => new Date() } = {}) {
  let state;
  let failEmail = false;

  const reset = () => {
    state = {
      partners: structuredClone(PARTNERS),
      products: structuredClone(PRODUCTS).map((p) => ({
        id: p.id,
        name: p.name,
        default_code: p.code,
        list_price: p.price,
        active: p.active,
        sale_ok: p.saleOk,
        taxes_id: [1],
      })),
      orders: [],
      lines: [],
      outbox: [],
      nextOrderId: 1000,
      nextLineId: 5000,
      nextMailId: 1,
      seq: 100,
    };
  };
  reset();

  const findOrder = (id) => {
    const o = state.orders.find((x) => x.id === id);
    if (!o) throw new MockOdooError('MissingError', `sale.order(${id}) ne postoji`);
    return o;
  };

  const orderView = (o) => {
    const partner = state.partners.find((p) => p.id === o.partner_id);
    return {
      id: o.id,
      name: o.name,
      state: o.state,
      client_order_ref: o.client_order_ref,
      partner_id: [o.partner_id, partner?.name ?? ''],
      date_order: o.date_order,
      commitment_date: o.commitment_date,
      origin: o.origin,
      note: o.note,
      currency: 'RSD',
      amount_untaxed: o.amount_untaxed,
      amount_tax: o.amount_tax,
      amount_total: o.amount_total,
      order_line: o.order_line,
    };
  };

  const lineView = (l) => {
    const product = state.products.find((p) => p.id === l.product_id);
    return {
      id: l.id,
      order_id: l.order_id,
      product_id: [l.product_id, product?.name ?? ''],
      product_uom_qty: l.product_uom_qty,
      price_unit: l.price_unit,
      price_subtotal: l.price_subtotal,
      name: product?.name ?? '',
    };
  };

  const createOrder = (vals) => {
    const partner = state.partners.find((p) => p.id === vals.partner_id);
    if (!partner) throw new MockOdooError('ValidationError', `Kupac sa id ${vals.partner_id} ne postoji`);
    if (!Array.isArray(vals.order_line) || vals.order_line.length === 0) {
      throw new MockOdooError('ValidationError', 'Porudzbina mora imati stavke');
    }
    const id = state.nextOrderId++;
    const lineIds = [];
    let untaxed = 0;
    for (const cmd of vals.order_line) {
      if (cmd[0] !== 0) throw new MockOdooError('UserError', 'Mock podrzava samo komandu (0, 0, vals)');
      const lv = cmd[2];
      const product = state.products.find((p) => p.id === lv.product_id);
      if (!product) throw new MockOdooError('ValidationError', `Proizvod sa id ${lv.product_id} ne postoji`);
      const lineId = state.nextLineId++;
      const subtotal = round2(lv.product_uom_qty * lv.price_unit);
      untaxed = round2(untaxed + subtotal);
      state.lines.push({
        id: lineId,
        order_id: id,
        product_id: lv.product_id,
        product_uom_qty: lv.product_uom_qty,
        price_unit: lv.price_unit,
        price_subtotal: subtotal,
      });
      lineIds.push(lineId);
    }
    const order = {
      id,
      name: `S${String(++state.seq).padStart(5, '0')}`,
      state: 'draft',
      client_order_ref: vals.client_order_ref ?? null,
      partner_id: vals.partner_id,
      date_order: vals.date_order ?? now().toISOString().slice(0, 19).replace('T', ' '),
      commitment_date: vals.commitment_date ?? null,
      origin: vals.origin ?? null,
      note: vals.note ?? null,
      amount_untaxed: untaxed,
      amount_tax: round2(untaxed * TAX_RATE),
      amount_total: round2(untaxed * (1 + TAX_RATE)),
      order_line: lineIds,
    };
    state.orders.push(order);
    return id;
  };

  const handlers = {
    'res.partner/search_read': ({ domain, fields }) => state.partners.filter((p) => matches(p, domain)).map((p) => pick(p, fields)),
    'product.product/search_read': ({ domain, fields }) =>
      state.products.filter((p) => matches(p, domain)).map((p) => pick(p, fields)),
    'ir.model.data/search_read': ({ domain, fields }) => {
      const rows = [{ id: 1, module: EMAIL_TEMPLATE_XMLID.module, name: EMAIL_TEMPLATE_XMLID.name, res_id: 1 }];
      return rows.filter((r) => matches(r, domain)).map((r) => pick(r, fields));
    },
    'sale.order/create': ({ vals_list }) => {
      if (!Array.isArray(vals_list)) throw new MockOdooError('UserError', 'vals_list mora biti lista');
      return vals_list.map((v) => createOrder(v));
    },
    'sale.order/read': ({ ids, fields }) => ids.map((id) => pick(orderView(findOrder(id)), fields)),
    'sale.order/search_read': ({ domain, fields }) =>
      state.orders.map(orderView).filter((o) => matches(o, domain)).map((o) => pick(o, fields)),
    'sale.order/action_confirm': ({ ids }) => {
      for (const id of ids) {
        const o = findOrder(id);
        if (o.state !== 'draft') throw new MockOdooError('UserError', `Porudzbina ${o.name} nije u statusu nacrta`);
        o.state = 'sale';
        o.confirmation_date = now().toISOString();
      }
      return true;
    },
    'sale.order.line/read': ({ ids, fields }) => {
      const rows = ids.map((id) => {
        const l = state.lines.find((x) => x.id === id);
        if (!l) throw new MockOdooError('MissingError', `sale.order.line(${id}) ne postoji`);
        return lineView(l);
      });
      return rows.map((r) => pick(r, fields));
    },
    'mail.template/send_mail': ({ ids, res_id }) => {
      if (failEmail) throw new MockOdooError('MailError', 'SMTP server nije dostupan');
      const order = findOrder(res_id);
      const partner = state.partners.find((p) => p.id === order.partner_id);
      const mail = {
        id: state.nextMailId++,
        template_id: ids?.[0] ?? null,
        order_id: order.id,
        order_number: order.client_order_ref,
        to: partner?.email ?? null,
        subject: `Potvrda porudzbine ${order.name} (${order.client_order_ref})`,
        sent_at: now().toISOString(),
      };
      state.outbox.push(mail);
      return [mail.id];
    },
  };

  return {
    get state() {
      return state;
    },
    reset,
    configure({ failEmail: value }) {
      failEmail = Boolean(value);
    },
    handleJson2(model, method, body) {
      const fn = handlers[`${model}/${method}`];
      if (!fn) throw new MockOdooError('UserError', `Metod ${model}.${method} ne postoji u mock-u`);
      return fn(body ?? {});
    },
  };
}
