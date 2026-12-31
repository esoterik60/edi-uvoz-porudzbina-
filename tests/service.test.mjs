// Testovi HTTP servisa (POST /api/import, GET /api/orders/:broj).
// Pokretanje: node --test tests/service.test.mjs
import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createApp } from '../src/app.js';
import { startMockServer } from '../src/mock/server.js';
import { OdooClient } from '../src/odoo/client.js';
import { openMirror } from '../src/mirror.js';
import { clock, readEdi, orderXml } from './helpers.mjs';

const MAX_BODY = 64 * 1024;
let mock, server, baseUrl, mirror;

before(async () => {
  mock = await startMockServer();
  const odoo = new OdooClient({ url: mock.url, db: 'odoo', apiKey: 'demo-api-key' });
  mirror = openMirror(':memory:');
  server = http.createServer(createApp({ odoo, clock, mirror, maxBodyBytes: MAX_BODY }));
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});
after(async () => {
  await new Promise((r) => {
    server.close(r);
    server.closeAllConnections?.();
  });
  await mock.close();
  mirror.close();
});
beforeEach(() => mock.reset());

const post = (xml, headers = {}) =>
  fetch(`${baseUrl}/api/import`, { method: 'POST', headers: { 'Content-Type': 'application/xml', ...headers }, body: xml });

test('TC-101 GET /health vraca 200 i status ok', async () => {
  const res = await fetch(`${baseUrl}/health`);
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { status: 'ok' });
});

test('TC-102 POST /api/import ispravan fajl -> 201 sa podacima porudzbine', async () => {
  const res = await post(readEdi('edi/valid/ORD-2026-000101.xml'), { 'X-Filename': 'ORD-2026-000101.xml' });
  assert.equal(res.status, 201);
  const body = await res.json();
  assert.equal(body.status, 'imported');
  assert.equal(body.orderNumber, 'ORD-2026-000101');
  assert.equal(body.state, 'sale');
  assert.equal(body.total, 15820);
  assert.equal(body.emailSent, true);
  assert.equal(typeof body.odooOrderId, 'number');
  assert.match(body.odooName, /^S\d{5}$/);
});

test('TC-103 GET /api/orders/ORD-2026-000101 vraca potvrdjenu porudzbinu sa stavkama', async () => {
  await post(readEdi('edi/valid/ORD-2026-000101.xml'));
  const res = await fetch(`${baseUrl}/api/orders/ORD-2026-000101`);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.state, 'sale');
  assert.equal(body.customer, 'Gradnja Invest d.o.o.');
  assert.equal(body.amountUntaxed, 15820);
  assert.equal(body.amountTax, 3164);
  assert.equal(body.total, 18984);
  assert.equal(body.lines.length, 3);
  assert.equal(body.lines[0].quantity, 10);
  assert.equal(body.lines[0].unitPrice, 850);
  assert.equal(body.lines[0].subtotal, 8500);
});

test('TC-104 Duplikat -> 409 sa kodom E112', async () => {
  await post(readEdi('edi/valid/ORD-2026-000101.xml'));
  const res = await post(readEdi('edi/valid/ORD-2026-000101.xml'));
  assert.equal(res.status, 409);
  const body = await res.json();
  assert.equal(body.status, 'rejected');
  assert.deepEqual(body.errors.map((e) => e.code), ['E112']);
  assert.equal(mock.state.orders.length, 1);
});

test('TC-105 Nepoznat kupac -> 422 sa kodom E105', async () => {
  const res = await post(readEdi('edi/invalid/ORD_BAD_01_unknown_customer.xml'));
  assert.equal(res.status, 422);
  const body = await res.json();
  assert.deepEqual(body.errors.map((e) => e.code), ['E105']);
});

test('TC-106 Negativna kolicina -> 422 sa kodom E108', async () => {
  const res = await post(readEdi('edi/invalid/ORD_BAD_02_negative_qty.xml'));
  assert.equal(res.status, 422);
  assert.deepEqual((await res.json()).errors.map((e) => e.code), ['E108']);
});

test('TC-107 Neispravan XML -> 400 sa kodom E101', async () => {
  const res = await post('<?xml version="1.0"?><Order><OrderNumber>ORD-1');
  assert.equal(res.status, 400);
  assert.deepEqual((await res.json()).errors.map((e) => e.code), ['E101']);
});

test('TC-108 Nedostaje obavezno polje -> 422 sa kodom E103', async () => {
  const res = await post(readEdi('edi/invalid/ORD_BAD_07_missing_field.xml'));
  assert.equal(res.status, 422);
  assert.deepEqual((await res.json()).errors.map((e) => e.code), ['E103']);
});

test('TC-109 Cena ne odgovara cenovniku -> 422 sa kodom E109', async () => {
  const res = await post(readEdi('edi/invalid/ORD_BAD_04_price_mismatch.xml'));
  assert.equal(res.status, 422);
  assert.deepEqual((await res.json()).errors.map((e) => e.code), ['E109']);
});

test('TC-110 Nepoznat proizvod -> 422 sa kodom E107', async () => {
  const res = await post(readEdi('edi/invalid/ORD_BAD_03_unknown_product.xml'));
  assert.equal(res.status, 422);
  assert.deepEqual((await res.json()).errors.map((e) => e.code), ['E107']);
});

test('TC-111 Rok isporuke pre porudzbine -> 422 sa kodom E110', async () => {
  const res = await post(readEdi('edi/invalid/ORD_BAD_06_delivery_before_order.xml'));
  assert.equal(res.status, 422);
  assert.deepEqual((await res.json()).errors.map((e) => e.code), ['E110']);
});

test('TC-112 Neispravan XML bez zaglavlja deklaracije i sa pogresnim korenom -> 400 E101', async () => {
  const res = await post(orderXml({ root: 'NotAnOrder' }));
  assert.equal(res.status, 400);
  assert.deepEqual((await res.json()).errors.map((e) => e.code), ['E101']);
});

test('TC-113 GET za nepostojecu porudzbinu -> 404', async () => {
  const res = await fetch(`${baseUrl}/api/orders/ORD-2026-999999`);
  assert.equal(res.status, 404);
  assert.equal((await res.json()).error, 'not_found');
});

test('TC-114 Telo vece od limita -> 413 sa kodom E114', async () => {
  const big = orderXml({ note: 'x'.repeat(MAX_BODY) });
  const res = await post(big);
  assert.equal(res.status, 413);
  assert.deepEqual((await res.json()).errors.map((e) => e.code), ['E114']);
  assert.equal(mock.state.orders.length, 0);
});

test('TC-115 Porudzbina posle odbijenih fajlova se normalno uvozi', async () => {
  assert.equal((await post(readEdi('edi/invalid/ORD_BAD_01_unknown_customer.xml'))).status, 422);
  assert.equal((await post(readEdi('edi/invalid/ORD_BAD_05_bad_format.xml'))).status, 400);
  const res = await post(readEdi('edi/valid/ORD-2026-000102.xml'));
  assert.equal(res.status, 201);
  const body = await res.json();
  assert.equal(body.orderNumber, 'ORD-2026-000102');
  assert.equal(body.total, 16350);
  assert.equal(mock.state.orders.length, 1);
});

test('TC-116 Odoo nije dostupan -> 502 sa kodom E200', async () => {
  const dead = new OdooClient({ url: 'http://127.0.0.1:9', db: 'odoo', apiKey: 'x', timeoutMs: 1000 });
  const deadServer = http.createServer(createApp({ odoo: dead, clock }));
  await new Promise((r) => deadServer.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${deadServer.address().port}/api/import`;
  try {
    const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/xml' }, body: readEdi('edi/valid/ORD-2026-000101.xml') });
    assert.equal(res.status, 502);
    const body = await res.json();
    assert.equal(body.status, 'error');
    assert.equal(body.errors[0].code, 'E200');
  } finally {
    await new Promise((r) => deadServer.close(r));
  }
});

test('TC-117 Nepostojeca ruta -> 404', async () => {
  const res = await fetch(`${baseUrl}/api/nepostoji`);
  assert.equal(res.status, 404);
});
