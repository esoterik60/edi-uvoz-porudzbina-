// Odoo klijent za External JSON-2 API (Odoo 19+): POST /json/2/<model>/<method>.
// Napomena: pozivi su pisani prema Odoo 19 JSON-2 API-ju i provereni protiv mock-a.
// Pre prvog rada na pravom Odoo, proveri ih na demo bazi (docs/02-sistem.md).

export class OdooError extends Error {
  constructor(message, { status, model, method, data } = {}) {
    super(message);
    this.name = 'OdooError';
    this.status = status;
    this.model = model;
    this.method = method;
    this.data = data;
  }
}

export class OdooClient {
  constructor({ url, db, apiKey, timeoutMs = 15000 }) {
    if (!url) throw new Error('Odoo URL je obavezan (ODOO_URL)');
    this.url = url.replace(/\/+$/, '');
    this.db = db;
    this.apiKey = apiKey;
    this.timeoutMs = timeoutMs;
  }

  async call(model, method, params = {}) {
    let res;
    try {
      res = await fetch(`${this.url}/json/2/${model}/${method}`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
          ...(this.db ? { 'X-Odoo-Database': this.db } : {}),
        },
        body: JSON.stringify(params),
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (e) {
      throw new OdooError(`Odoo nije dostupan (${model}.${method}): ${e.message}`, { model, method });
    }
    const text = await res.text();
    let data;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = text;
    }
    if (!res.ok) {
      const msg = (data && data.message) || text || res.statusText;
      throw new OdooError(`Odoo greska ${res.status} (${model}.${method}): ${msg}`, {
        status: res.status,
        model,
        method,
        data,
      });
    }
    return data;
  }

  async searchRead(model, domain, fields, kwargs = {}) {
    const rows = await this.call(model, 'search_read', { domain, fields, ...kwargs });
    return Array.isArray(rows) ? rows : [];
  }

  async findCustomer(ref) {
    const rows = await this.searchRead(
      'res.partner',
      [['ref', '=', ref]],
      ['id', 'name', 'ref', 'active', 'email', 'customer_rank'],
      { limit: 1 },
    );
    const r = rows[0];
    if (!r) return null;
    return { id: r.id, ref: r.ref, name: r.name, active: r.active !== false, email: r.email, customerRank: r.customer_rank ?? 0 };
  }

  async findProduct(code) {
    const rows = await this.searchRead(
      'product.product',
      [['default_code', '=', code]],
      ['id', 'name', 'default_code', 'list_price', 'active', 'sale_ok', 'taxes_id'],
      { limit: 1 },
    );
    const r = rows[0];
    if (!r) return null;
    return {
      id: r.id,
      code: r.default_code,
      name: r.name,
      price: Number(r.list_price),
      active: r.active !== false,
      saleOk: r.sale_ok !== false,
      taxIds: Array.isArray(r.taxes_id) ? r.taxes_id : [],
    };
  }

  async findOrderByNumber(orderNumber) {
    const rows = await this.searchRead(
      'sale.order',
      [['client_order_ref', '=', orderNumber]],
      ['id', 'name', 'state', 'client_order_ref', 'partner_id', 'date_order', 'commitment_date', 'amount_untaxed', 'amount_tax', 'amount_total', 'order_line'],
      { limit: 1 },
    );
    return rows[0] ?? null;
  }

  async readOrderLines(ids) {
    if (!ids?.length) return [];
    const rows = await this.call('sale.order.line', 'read', {
      ids,
      fields: ['id', 'product_id', 'product_uom_qty', 'price_unit', 'price_subtotal', 'name'],
    });
    return Array.isArray(rows) ? rows : [];
  }

  async createOrder(order, { partnerId, lines }) {
    const vals = {
      partner_id: partnerId,
      client_order_ref: order.orderNumber,
      date_order: `${order.orderDate} 09:00:00`,
      commitment_date: `${order.deliveryDate} 09:00:00`,
      origin: 'EDI',
      ...(order.note ? { note: order.note } : {}),
      order_line: lines.map((l) => [
        0,
        0,
        {
          product_id: l.productId,
          product_uom_qty: l.quantity,
          price_unit: l.unitPrice,
          ...(l.taxIds?.length ? { tax_id: [[6, 0, l.taxIds]] } : {}),
        },
      ]),
    };
    const res = await this.call('sale.order', 'create', { vals_list: [vals] });
    const id = Array.isArray(res) ? res[0] : res;
    const rows = await this.call('sale.order', 'read', { ids: [id], fields: ['name'] });
    return { id, name: rows?.[0]?.name ?? null };
  }

  async confirmOrder(id) {
    await this.call('sale.order', 'action_confirm', { ids: [id] });
    return 'sale';
  }

  async sendConfirmationEmail(orderId) {
    const rows = await this.searchRead(
      'ir.model.data',
      [['module', '=', 'sale'], ['name', '=', 'email_template_edi_sale']],
      ['res_id'],
      { limit: 1 },
    );
    const templateId = rows[0]?.res_id;
    if (!templateId) throw new OdooError('Email sablon sale.email_template_edi_sale nije pronadjen', {});
    const res = await this.call('mail.template', 'send_mail', { ids: [templateId], res_id: orderId, force_send: true });
    return { sent: true, mailId: Array.isArray(res) ? res[0] : res };
  }
}
