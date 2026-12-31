// Validacija EDI porudzbine po specifikaciji iz edi/SPEC.md.
// Cista funkcija: ne poziva Odoo i ne pise u bazu. Master podaci se prosledjuju kao argument.

import { parseXml, XmlError } from './xml.js';

export const LIMITS = {
  version: '1.0',
  currency: 'RSD',
  maxLines: 50,
  maxQty: 10000,
  maxTotal: 5000000,
  maxDeliveryDays: 60,
  maxOrderAgeDays: 30,
  priceTolerance: 0.01,
  maxNoteLength: 500,
};

export const ERROR_CODES = {
  E101: 'XML nije ispravan ili korenovi element nije <Order>',
  E102: 'Nepodrzana verzija formata',
  E103: 'Nedostaje obavezno polje',
  E104: 'Polje nije u ispravnom formatu',
  E105: 'Kupac ne postoji u sistemu',
  E106: 'Kupac nije aktivan kupac',
  E107: 'Proizvod ne postoji ili nije aktivan za prodaju',
  E108: 'Kolicina nije ceo broj u opsegu 1..10000',
  E109: 'Cena nije ispravna ili ne odgovara cenovniku',
  E110: 'Datum porudzbine ili roka isporuke nije dozvoljen',
  E111: 'Broj stavki nije u opsegu 1..50',
  E112: 'Porudzbina sa tim brojem je vec uvezena',
  E113: 'Ukupna vrednost porudzbine prelazi limit',
  E114: 'Fajl je veci od dozvoljenog limita',
};

const ORDER_FIELDS = new Set([
  'OrderNumber',
  'CustomerRef',
  'OrderDate',
  'RequestedDeliveryDate',
  'Currency',
  'Note',
  'Lines',
]);

const textOf = (node) => (node ? node.text.trim() : '');
const child = (node, name) => node.children.find((c) => c.name === name) ?? null;

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

function parseIsoDate(s) {
  const m = DATE_RE.exec(s);
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  const date = new Date(Date.UTC(y, mo - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== mo - 1 || date.getUTCDate() !== d) return null;
  return date;
}

const iso = (d) => d.toISOString().slice(0, 10);
const addDays = (d, n) => {
  const x = new Date(d.getTime());
  x.setUTCDate(x.getUTCDate() + n);
  return x;
};
const round2 = (n) => Math.round(n * 100) / 100;

// Tolerantno izvlacenje referenci pre pune validacije (da znamo sta da trazimo u Odoo).
export function extractRefs(xmlText) {
  try {
    const root = parseXml(xmlText);
    if (root.name !== 'Order') return null;
    const orderNumber = textOf(child(root, 'OrderNumber')) || null;
    const customerRef = textOf(child(root, 'CustomerRef')) || null;
    const linesNode = child(root, 'Lines');
    const productCodes = linesNode
      ? linesNode.children.filter((c) => c.name === 'Line').map((l) => textOf(child(l, 'ProductCode'))).filter(Boolean)
      : [];
    return { orderNumber, customerRef, productCodes };
  } catch (e) {
    if (e instanceof XmlError) return null;
    throw e;
  }
}

/**
 * @param {string} xmlText
 * @param {{customers?: Array, products?: Array}} masterData
 * @param {{today?: Date, existingOrderNumbers?: Set<string>}} options
 */
export function validateOrder(xmlText, masterData = {}, options = {}) {
  const today = options.today ?? new Date();
  const existingOrderNumbers = options.existingOrderNumbers ?? new Set();
  const customers = masterData.customers ?? [];
  const products = masterData.products ?? [];

  const errors = [];
  const add = (code, field, message) => errors.push({ code, field, message });
  const reject = () => ({
    ok: false,
    order: null,
    orderNumber: currentOrderNumber || null,
    errors,
  });
  let currentOrderNumber = null;

  let root;
  try {
    root = parseXml(xmlText);
  } catch (e) {
    if (e instanceof XmlError) {
      add('E101', 'file', `XML nije ispravan: ${e.message}`);
      return reject();
    }
    throw e;
  }
  if (root.name !== 'Order') {
    add('E101', 'Order', `Korenovi element mora biti <Order>, a ne <${root.name}>`);
    return reject();
  }
  if ((root.attrs.version ?? '') !== LIMITS.version) {
    add('E102', '@version', `Podrzana je samo verzija ${LIMITS.version}, a fajl ima "${root.attrs.version ?? ''}"`);
  }
  for (const c of root.children) {
    if (!ORDER_FIELDS.has(c.name)) add('E104', c.name, `Nepoznato polje <${c.name}>`);
  }

  // OrderNumber
  const orderNumber = textOf(child(root, 'OrderNumber'));
  if (!orderNumber) add('E103', 'OrderNumber', 'Polje OrderNumber je obavezno');
  else if (!/^[A-Z0-9][A-Z0-9-]{3,29}$/.test(orderNumber)) {
    add('E104', 'OrderNumber', 'OrderNumber: 4 do 30 znakova, samo velika slova, cifre i crta');
  } else {
    currentOrderNumber = orderNumber;
    if (existingOrderNumbers.has(orderNumber)) {
      add('E112', 'OrderNumber', `Porudzbina ${orderNumber} je vec uvezena`);
    }
  }

  // CustomerRef
  const customerRef = textOf(child(root, 'CustomerRef'));
  let customer = null;
  if (!customerRef) add('E103', 'CustomerRef', 'Polje CustomerRef je obavezno');
  else {
    customer = customers.find((c) => c.ref === customerRef) ?? null;
    if (!customer) add('E105', 'CustomerRef', `Kupac sa sifrom "${customerRef}" ne postoji`);
    else if (customer.active === false || customer.customerRank === 0) {
      add('E106', 'CustomerRef', `Partner "${customerRef}" nije aktivan kupac`);
    }
  }

  // OrderDate
  const orderDateRaw = textOf(child(root, 'OrderDate'));
  let orderDate = null;
  if (!orderDateRaw) add('E103', 'OrderDate', 'Polje OrderDate je obavezno');
  else {
    orderDate = parseIsoDate(orderDateRaw);
    if (!orderDate) add('E104', 'OrderDate', 'OrderDate mora biti datum u formatu YYYY-MM-DD');
    else {
      const todayIso = iso(today);
      if (iso(orderDate) > todayIso) add('E110', 'OrderDate', 'Datum porudzbine ne sme biti u buducnosti');
      else if (iso(orderDate) < iso(addDays(today, -LIMITS.maxOrderAgeDays))) {
        add('E110', 'OrderDate', `Datum porudzbine je stariji od ${LIMITS.maxOrderAgeDays} dana`);
      }
    }
  }

  // RequestedDeliveryDate
  const deliveryRaw = textOf(child(root, 'RequestedDeliveryDate'));
  let deliveryDate = null;
  if (!deliveryRaw) add('E103', 'RequestedDeliveryDate', 'Polje RequestedDeliveryDate je obavezno');
  else {
    deliveryDate = parseIsoDate(deliveryRaw);
    if (!deliveryDate) add('E104', 'RequestedDeliveryDate', 'RequestedDeliveryDate mora biti datum u formatu YYYY-MM-DD');
    else if (orderDate) {
      if (deliveryDate < orderDate) add('E110', 'RequestedDeliveryDate', 'Rok isporuke ne sme biti pre datuma porudzbine');
      else if (iso(deliveryDate) > iso(addDays(orderDate, LIMITS.maxDeliveryDays))) {
        add('E110', 'RequestedDeliveryDate', `Rok isporuke je vise od ${LIMITS.maxDeliveryDays} dana posle datuma porudzbine`);
      }
    }
  }

  // Currency
  const currency = textOf(child(root, 'Currency'));
  if (!currency) add('E103', 'Currency', 'Polje Currency je obavezno');
  else if (currency !== LIMITS.currency) add('E104', 'Currency', `Jedina dozvoljena valuta je ${LIMITS.currency}`);

  // Note (opciono)
  const noteNode = child(root, 'Note');
  const note = noteNode ? textOf(noteNode) : '';
  if (note.length > LIMITS.maxNoteLength) add('E104', 'Note', `Napomena moze imati najvise ${LIMITS.maxNoteLength} znakova`);

  // Lines
  const lines = [];
  let total = 0;
  const linesNode = child(root, 'Lines');
  if (!linesNode) add('E103', 'Lines', 'Polje Lines je obavezno');
  else {
    const lineEls = linesNode.children;
    if (lineEls.length === 0) add('E111', 'Lines', 'Porudzbina mora imati najmanje jednu stavku');
    if (lineEls.length > LIMITS.maxLines) add('E111', 'Lines', `Najvise ${LIMITS.maxLines} stavki po porudzbini`);

    lineEls.forEach((el, i) => {
      const field = `Lines[${i + 1}]`;
      if (el.name !== 'Line') {
        add('E104', field, 'Dozvoljen je samo element <Line>');
        return;
      }
      if (el.attrs.lineNo !== String(i + 1)) add('E104', `${field}/@lineNo`, `lineNo mora biti ${i + 1}`);
      for (const c of el.children) {
        if (!['ProductCode', 'Quantity', 'UnitPrice'].includes(c.name)) add('E104', `${field}/${c.name}`, `Nepoznato polje <${c.name}>`);
      }

      const productCode = textOf(child(el, 'ProductCode'));
      let product = null;
      if (!productCode) add('E103', `${field}/ProductCode`, 'Polje ProductCode je obavezno');
      else {
        product = products.find((p) => p.code === productCode) ?? null;
        if (!product) add('E107', `${field}/ProductCode`, `Proizvod "${productCode}" ne postoji`);
        else if (product.active === false || product.saleOk === false) {
          add('E107', `${field}/ProductCode`, `Proizvod "${productCode}" nije aktivan za prodaju`);
          product = null;
        }
      }

      const qtyRaw = textOf(child(el, 'Quantity'));
      let qty = null;
      if (!qtyRaw) add('E103', `${field}/Quantity`, 'Polje Quantity je obavezno');
      else if (!/^[0-9]+$/.test(qtyRaw)) add('E108', `${field}/Quantity`, 'Kolicina mora biti ceo broj');
      else {
        qty = Number(qtyRaw);
        if (qty < 1 || qty > LIMITS.maxQty) {
          add('E108', `${field}/Quantity`, `Kolicina mora biti u opsegu 1..${LIMITS.maxQty}`);
          qty = null;
        }
      }

      const priceRaw = textOf(child(el, 'UnitPrice'));
      let price = null;
      if (!priceRaw) add('E103', `${field}/UnitPrice`, 'Polje UnitPrice je obavezno');
      else if (!/^[0-9]+(\.[0-9]{1,2})?$/.test(priceRaw)) {
        add('E104', `${field}/UnitPrice`, 'Cena mora biti broj sa najvise 2 decimale i tackom kao decimalnim znakom');
      } else {
        price = Number(priceRaw);
        if (price <= 0) {
          add('E109', `${field}/UnitPrice`, 'Cena mora biti veca od 0');
          price = null;
        } else if (product && Math.abs(price - product.price) > LIMITS.priceTolerance + 1e-9) {
          add('E109', `${field}/UnitPrice`, `Cena ${priceRaw} ne odgovara cenovniku (${product.price.toFixed(2)}) za ${productCode}`);
          price = null;
        }
      }

      if (qty !== null && price !== null) total = round2(total + qty * price);
      lines.push({
        lineNo: i + 1,
        productCode,
        quantity: qty,
        unitPrice: price,
      });
    });
  }

  if (total > LIMITS.maxTotal + 1e-9) {
    add('E113', 'Lines', `Ukupna vrednost porudzbine ${total.toFixed(2)} prelazi limit ${LIMITS.maxTotal.toFixed(2)}`);
  }

  if (errors.length > 0) return reject();

  return {
    ok: true,
    orderNumber,
    errors: [],
    order: {
      orderNumber,
      customerRef,
      orderDate: orderDateRaw,
      deliveryDate: deliveryRaw,
      currency,
      note,
      lines,
      total,
    },
  };
}
