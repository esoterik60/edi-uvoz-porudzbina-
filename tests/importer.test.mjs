// Automatizovani testovi uvoza (funkcionalni, negativni, granicni).
// Pokretanje: node --test tests/importer.test.mjs
import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { startEnv, clock, readEdi, orderXml } from './helpers.mjs';
import { importOrder } from '../src/importer.js';
import { OdooClient, OdooError } from '../src/odoo/client.js';

let env;
before(async () => {
  env = await startEnv();
});
after(async () => {
  await env.mock.close();
  env.mirror.close();
});
beforeEach(() => env.reset());

const run = (xml, fileName = 'test.xml') => importOrder(xml, { odoo: env.odoo, clock, mirror: env.mirror, fileName });
const codesOf = (res) => res.errors.map((e) => e.code);
const odooState = () => env.mock.state;

// ---------- Ispravni fajlovi ----------

test('TC-001 Ispravan fajl ORD-2026-000101 se uvozi i potvrdjuje', async () => {
  const res = await run(readEdi('edi/valid/ORD-2026-000101.xml'), 'ORD-2026-000101.xml');
  assert.equal(res.status, 'imported');
  assert.equal(res.orderNumber, 'ORD-2026-000101');
  assert.equal(res.state, 'sale');
  assert.equal(res.total, 15820);
  assert.equal(res.currency, 'RSD');
  assert.equal(res.emailSent, true);
  assert.equal(res.warnings.length, 0);
  assert.equal(odooState().orders.length, 1);
});

test('TC-002 Ispravan fajl ORD-2026-000102 se uvozi (kupac MAJSTOR-01)', async () => {
  const res = await run(readEdi('edi/valid/ORD-2026-000102.xml'));
  assert.equal(res.status, 'imported');
  assert.equal(res.total, 16350);
  assert.equal(odooState().orders[0].amount_total, 19620);
});

test('TC-003 Ispravan fajl ORD-2026-000103 se uvozi (kupac URADISAM-01, 4 stavke)', async () => {
  const res = await run(readEdi('edi/valid/ORD-2026-000103.xml'));
  assert.equal(res.status, 'imported');
  assert.equal(res.total, 35000);
  assert.equal(odooState().lines.length, 4);
});

test('TC-004 Odoo porudzbina ima status sale i tacan PDV i ukupan iznos', async () => {
  await run(readEdi('edi/valid/ORD-2026-000101.xml'));
  const o = odooState().orders[0];
  assert.equal(o.state, 'sale');
  assert.equal(o.amount_untaxed, 15820);
  assert.equal(o.amount_tax, 3164);
  assert.equal(o.amount_total, 18984);
  assert.equal(o.client_order_ref, 'ORD-2026-000101');
  assert.equal(o.origin, 'EDI');
});

test('TC-005 Kupac dobija email potvrde sa brojem Odoo naloga', async () => {
  const res = await run(readEdi('edi/valid/ORD-2026-000101.xml'));
  const outbox = odooState().outbox;
  assert.equal(outbox.length, 1);
  assert.equal(outbox[0].to, 'nabavka@gradnja-invest.rs');
  assert.equal(outbox[0].order_id, res.odooOrderId);
  assert.match(outbox[0].subject, /ORD-2026-000101/);
  assert.equal(outbox[0].template_id, 1);
});

test('TC-006 SQL ogledalo upisuje porudzbinu, stavke i log', async () => {
  const local = await startEnv();
  const res = await importOrder(readEdi('edi/valid/ORD-2026-000102.xml'), { odoo: local.odoo, clock, mirror: local.mirror, fileName: 'ORD-2026-000102.xml' });
  assert.equal(res.status, 'imported');
  const orders = local.mirror.db.prepare('SELECT * FROM sales_order').all();
  assert.equal(orders.length, 1);
  assert.equal(orders[0].order_number, 'ORD-2026-000102');
  assert.equal(orders[0].customer_ref, 'MAJSTOR-01');
  assert.equal(orders[0].total, 16350);
  assert.equal(orders[0].state, 'sale');
  const lines = local.mirror.db.prepare('SELECT * FROM sales_order_line ORDER BY line_no').all();
  assert.equal(lines.length, 3);
  assert.deepEqual(lines.map((l) => [l.product_code, l.quantity, l.unit_price]), [
    ['AL-1004', 1, 9800],
    ['AL-1009', 2, 2400],
    ['AL-1008', 5, 350],
  ]);
  const log = local.mirror.db.prepare('SELECT * FROM import_log').all();
  assert.equal(log.length, 1);
  assert.equal(log[0].status, 'imported');
  assert.equal(log[0].error_codes, null);
  await local.mock.close();
  local.mirror.close();
});

test('TC-007 SQL ogledalo belezi odbijen fajl sa kodom greske', async () => {
  const local = await startEnv();
  const res = await importOrder(readEdi('edi/invalid/ORD_BAD_01_unknown_customer.xml'), { odoo: local.odoo, clock, mirror: local.mirror, fileName: 'ORD_BAD_01_unknown_customer.xml' });
  assert.equal(res.status, 'rejected');
  const log = local.mirror.db.prepare('SELECT * FROM import_log').all();
  assert.equal(log.length, 1);
  assert.equal(log[0].status, 'rejected');
  assert.equal(log[0].error_codes, 'E105');
  assert.equal(log[0].order_number, 'ORD-2026-000901');
  assert.equal(local.mirror.db.prepare('SELECT COUNT(*) AS c FROM sales_order').get().c, 0);
  await local.mock.close();
  local.mirror.close();
});

// ---------- Neispravni fajlovi (svih 7 iz edi/invalid) ----------

test('TC-008 Neispravan XML (nezatvoren element) -> E101, nista se ne kreira', async () => {
  const res = await run(readEdi('edi/invalid/ORD_BAD_05_bad_format.xml'));
  assert.equal(res.status, 'rejected');
  assert.deepEqual(codesOf(res), ['E101']);
  assert.equal(odooState().orders.length, 0);
});

test('TC-009 Nepoznat kupac -> E105', async () => {
  const res = await run(readEdi('edi/invalid/ORD_BAD_01_unknown_customer.xml'));
  assert.equal(res.status, 'rejected');
  assert.deepEqual(codesOf(res), ['E105']);
  assert.equal(odooState().orders.length, 0);
});

test('TC-010 Nepoznat proizvod -> E107', async () => {
  const res = await run(readEdi('edi/invalid/ORD_BAD_03_unknown_product.xml'));
  assert.deepEqual(codesOf(res), ['E107']);
  assert.equal(odooState().orders.length, 0);
});

test('TC-011 Negativna kolicina -> E108', async () => {
  const res = await run(readEdi('edi/invalid/ORD_BAD_02_negative_qty.xml'));
  assert.deepEqual(codesOf(res), ['E108']);
  assert.equal(odooState().orders.length, 0);
});

test('TC-012 Cena ne odgovara cenovniku -> E109', async () => {
  const res = await run(readEdi('edi/invalid/ORD_BAD_04_price_mismatch.xml'));
  assert.deepEqual(codesOf(res), ['E109']);
  assert.match(res.errors[0].message, /850\.00/);
});

test('TC-013 Rok isporuke pre datuma porudzbine -> E110', async () => {
  const res = await run(readEdi('edi/invalid/ORD_BAD_06_delivery_before_order.xml'));
  assert.deepEqual(codesOf(res), ['E110']);
});

test('TC-014 Nedostaje CustomerRef -> E103', async () => {
  const res = await run(readEdi('edi/invalid/ORD_BAD_07_missing_field.xml'));
  assert.deepEqual(codesOf(res), ['E103']);
});

test('TC-015 Arhiviran kupac (STARI-01) -> E106', async () => {
  const res = await run(orderXml({ customerRef: 'STARI-01' }));
  assert.deepEqual(codesOf(res), ['E106']);
});

test('TC-016 Partner koji nije kupac (DOBAVLJAC-01) -> E106', async () => {
  const res = await run(orderXml({ customerRef: 'DOBAVLJAC-01' }));
  assert.deepEqual(codesOf(res), ['E106']);
});

test('TC-017 Neaktivan proizvod (AL-1099) -> E107', async () => {
  const res = await run(orderXml({ lines: [{ code: 'AL-1099', qty: '1', price: '500.00' }] }));
  assert.deepEqual(codesOf(res), ['E107']);
});

// ---------- Granicne vrednosti kolicine i cene ----------

test('TC-018 Kolicina 0 -> E108', async () => {
  const res = await run(orderXml({ lines: [{ code: 'AL-1001', qty: '0', price: '850.00' }] }));
  assert.deepEqual(codesOf(res), ['E108']);
});

test('TC-019 Decimalna kolicina 2.5 -> E108', async () => {
  const res = await run(orderXml({ lines: [{ code: 'AL-1001', qty: '2.5', price: '850.00' }] }));
  assert.deepEqual(codesOf(res), ['E108']);
});

test('TC-020 Tekstualna kolicina "abc" -> E108', async () => {
  const res = await run(orderXml({ lines: [{ code: 'AL-1001', qty: 'abc', price: '850.00' }] }));
  assert.deepEqual(codesOf(res), ['E108']);
});

test('TC-021 Kolicina 10000 (gornja granica) se prihvata', async () => {
  const res = await run(orderXml({ lines: [{ code: 'AL-1008', qty: '10000', price: '350.00' }] }));
  assert.equal(res.status, 'imported');
  assert.equal(res.total, 3500000);
});

test('TC-022 Kolicina 10001 (granica + 1) -> E108', async () => {
  const res = await run(orderXml({ lines: [{ code: 'AL-1008', qty: '10001', price: '350.00' }] }));
  assert.deepEqual(codesOf(res), ['E108']);
});

test('TC-023 Cena 0 -> E109', async () => {
  const res = await run(orderXml({ lines: [{ code: 'AL-1001', qty: '1', price: '0' }] }));
  assert.deepEqual(codesOf(res), ['E109']);
});

test('TC-024 Odstupanje cene +0.01 (tolerancija) se prihvata', async () => {
  const res = await run(orderXml({ lines: [{ code: 'AL-1001', qty: '2', price: '850.01' }] }));
  assert.equal(res.status, 'imported');
  assert.equal(res.total, 1700.02);
});

test('TC-025 Odstupanje cene +0.02 -> E109', async () => {
  const res = await run(orderXml({ lines: [{ code: 'AL-1001', qty: '2', price: '850.02' }] }));
  assert.deepEqual(codesOf(res), ['E109']);
});

test('TC-026 Cena sa 3 decimale -> E104', async () => {
  const res = await run(orderXml({ lines: [{ code: 'AL-1001', qty: '1', price: '850.005' }] }));
  assert.deepEqual(codesOf(res), ['E104']);
});

// ---------- Duplikati ----------

test('TC-027 Duplikat porudzbine -> E112 i u Odoo ostaje samo jedna porudzbina', async () => {
  const xml = readEdi('edi/valid/ORD-2026-000101.xml');
  const first = await run(xml);
  assert.equal(first.status, 'imported');
  const second = await run(xml);
  assert.equal(second.status, 'rejected');
  assert.deepEqual(codesOf(second), ['E112']);
  assert.equal(odooState().orders.length, 1);
  assert.equal(odooState().outbox.length, 1);
});

test('TC-028 Odbijen fajl ne blokira kasniji ispravan fajl sa istim brojem', async () => {
  const bad = await run(orderXml({ orderNumber: 'ORD-2026-000710', lines: [{ code: 'AL-1001', qty: '-1', price: '850.00' }] }));
  assert.equal(bad.status, 'rejected');
  const good = await run(orderXml({ orderNumber: 'ORD-2026-000710' }));
  assert.equal(good.status, 'imported');
  assert.equal(odooState().orders.length, 1);
});

// ---------- Datumi ----------

test('TC-029 Datum porudzbine u buducnosti -> E110', async () => {
  const res = await run(orderXml({ orderDate: '2027-01-01', deliveryDate: '2027-01-10' }));
  assert.deepEqual(codesOf(res), ['E110']);
});

test('TC-030 Datum porudzbine stariji od 30 dana -> E110', async () => {
  const res = await run(orderXml({ orderDate: '2026-11-30', deliveryDate: '2026-12-10' }));
  assert.deepEqual(codesOf(res), ['E110']);
});

test('TC-031 Datum porudzbine tacno 30 dana star i rok tacno 60 dana se prihvataju', async () => {
  const res = await run(orderXml({ orderDate: '2026-12-01', deliveryDate: '2027-01-30' }));
  assert.equal(res.status, 'imported');
});

test('TC-032 Nepostojeci datum 2026-02-30 -> E104', async () => {
  const res = await run(orderXml({ orderDate: '2026-02-30', deliveryDate: '2026-03-05' }));
  assert.deepEqual(codesOf(res), ['E104']);
});

test('TC-033 Rok isporuke 61 dan posle porudzbine -> E110', async () => {
  const res = await run(orderXml({ orderDate: '2026-12-30', deliveryDate: '2027-03-01' }));
  assert.deepEqual(codesOf(res), ['E110']);
});

test('TC-034 Rok isporuke tacno 60 dana posle porudzbine se prihvata', async () => {
  const res = await run(orderXml({ orderDate: '2026-12-30', deliveryDate: '2027-02-28' }));
  assert.equal(res.status, 'imported');
});

test('TC-035 Rok isporuke isti dan kao porudzbina se prihvata', async () => {
  const res = await run(orderXml({ orderDate: '2026-12-30', deliveryDate: '2026-12-30' }));
  assert.equal(res.status, 'imported');
});

// ---------- Zaglavlje, format, struktura ----------

test('TC-036 Valuta EUR -> E104', async () => {
  const res = await run(orderXml({ currency: 'EUR' }));
  assert.deepEqual(codesOf(res), ['E104']);
});

test('TC-037 Verzija formata 2.0 -> E102', async () => {
  const res = await run(orderXml({ version: '2.0' }));
  assert.deepEqual(codesOf(res), ['E102']);
});

test('TC-038 Pogresan korenovi element -> E101', async () => {
  const res = await run(orderXml({ root: 'PurchaseOrder' }));
  assert.deepEqual(codesOf(res), ['E101']);
});

test('TC-039 Nedostaje OrderNumber -> E103', async () => {
  const res = await run(orderXml({ omit: ['OrderNumber'] }));
  assert.deepEqual(codesOf(res), ['E103']);
});

test('TC-040 51 stavka -> E111, 50 stavki se prihvata', async () => {
  const lots = (n) => Array.from({ length: n }, () => ({ code: 'AL-1008', qty: '1', price: '350.00' }));
  const tooMany = await run(orderXml({ orderNumber: 'ORD-2026-000720', lines: lots(51) }));
  assert.deepEqual(codesOf(tooMany), ['E111']);
  const exactly = await run(orderXml({ orderNumber: 'ORD-2026-000721', lines: lots(50) }));
  assert.equal(exactly.status, 'imported');
  assert.equal(exactly.total, 17500);
});

test('TC-041 Nedostaje Lines -> E103; prazan Lines -> E111', async () => {
  const missing = await run(orderXml({ omitLines: true }));
  assert.deepEqual(codesOf(missing), ['E103']);
  const empty = await run(orderXml({ rawLines: '' }));
  assert.deepEqual(codesOf(empty), ['E111']);
});

test('TC-042 lineNo nije redan 1..N -> E104', async () => {
  const res = await run(orderXml({ lines: [{ code: 'AL-1001', qty: '1', price: '850.00', lineNo: 1 }, { code: 'AL-1002', qty: '1', price: '1200.00', lineNo: 3 }] }));
  assert.deepEqual(codesOf(res), ['E104']);
});

test('TC-043 OrderNumber sa malim slovima -> E104', async () => {
  const res = await run(orderXml({ orderNumber: 'ord-2026-0001' }));
  assert.deepEqual(codesOf(res), ['E104']);
});

test('TC-044 Nepoznato polje u zaglavlju -> E104', async () => {
  const res = await run(orderXml({ extra: '  <Priority>HIGH</Priority>' }));
  assert.deepEqual(codesOf(res), ['E104']);
});

test('TC-045 Ukupna vrednost preko limita 5.000.000 -> E113', async () => {
  const res = await run(orderXml({ lines: [{ code: 'AL-1004', qty: '10000', price: '9800.00' }, { code: 'AL-1004', qty: '10000', price: '9800.00' }] }));
  assert.deepEqual(codesOf(res), ['E113']);
});

test('TC-046 DOCTYPE / XXE napad se odbija -> E101', async () => {
  const xml = `<?xml version="1.0"?>\n<!DOCTYPE Order [<!ENTITY xxe SYSTEM "file:///etc/passwd">]>\n<Order version="1.0"><OrderNumber>ORD-2026-000730</OrderNumber></Order>`;
  const res = await run(xml);
  assert.deepEqual(codesOf(res), ['E101']);
  assert.match(res.errors[0].message, /DOCTYPE/);
});

test('TC-047 Vise gresaka u istom fajlu se prijavljuje zajedno', async () => {
  const res = await run(orderXml({ customerRef: 'NEPOSTOJI-99', lines: [{ code: 'AL-9999', qty: '-1', price: '100.00' }] }));
  assert.equal(res.status, 'rejected');
  assert.deepEqual(codesOf(res).sort(), ['E105', 'E107', 'E108']);
  assert.equal(odooState().orders.length, 0);
});

// ---------- Email i veza sa Odoo ----------

test('TC-048 Pad emaila ne ponistava porudzbinu, ostaje upozorenje u logu', async () => {
  env.mock.configure({ failEmail: true });
  const res = await run(readEdi('edi/valid/ORD-2026-000101.xml'));
  assert.equal(res.status, 'imported');
  assert.equal(res.state, 'sale');
  assert.equal(res.emailSent, false);
  assert.equal(res.warnings.length, 1);
  assert.match(res.warnings[0], /Email nije poslat/);
  assert.equal(odooState().orders[0].state, 'sale');
});

test('TC-049 Odoo nije dostupan -> OdooError (servis vraca 502)', async () => {
  const dead = new OdooClient({ url: 'http://127.0.0.1:9', db: 'odoo', apiKey: 'x', timeoutMs: 1500 });
  await assert.rejects(
    () => importOrder(readEdi('edi/valid/ORD-2026-000101.xml'), { odoo: dead, clock }),
    (e) => e instanceof OdooError && /Odoo nije dostupan/.test(e.message),
  );
});
