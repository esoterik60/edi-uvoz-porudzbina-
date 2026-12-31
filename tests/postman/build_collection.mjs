// Gradi Postman kolekciju (v2.1) iz EDI fajlova. Pokreni: node tests/postman/build_collection.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const readEdi = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8').trim();

const expectStatus = (code) => `pm.test('Status ${code}', () => pm.response.to.have.status(${code}));`;
const expectCode = (code) => [
  "const body = pm.response.json();",
  `pm.test('Kod greske ${code}', () => pm.expect(body.errors.map((e) => e.code)).to.include('${code}'));`,
  "pm.test('Nema kreirane porudzbine', () => pm.expect(body.status).to.not.eql('imported'));",
];

const importItem = (name, xml, scriptLines, headers = []) => ({
  name,
  request: {
    method: 'POST',
    header: [{ key: 'Content-Type', value: 'application/xml', type: 'text' }, ...headers],
    body: { mode: 'raw', raw: xml, options: { raw: { language: 'xml' } } },
    url: '{{baseUrl}}/api/import',
  },
  event: [{ listen: 'test', script: { type: 'text/javascript', exec: scriptLines } }],
});

const version2Xml = readEdi('edi/valid/ORD-2026-000102.xml')
  .replace('urn:demo:edi:order:v1" version="1.0"', 'urn:demo:edi:order:v1" version="2.0"')
  .replace('ORD-2026-000102', 'ORD-2026-000801');

const items = [
  {
    name: 'TC-API-01 Health',
    request: { method: 'GET', header: [], url: '{{baseUrl}}/health' },
    event: [
      {
        listen: 'test',
        script: {
          type: 'text/javascript',
          exec: [expectStatus(200), "pm.test('status je ok', () => pm.expect(pm.response.json().status).to.eql('ok'));"],
        },
      },
    ],
  },
  importItem('TC-API-02 Uvoz ispravne porudzbine ORD-2026-000101', readEdi('edi/valid/ORD-2026-000101.xml'), [
    expectStatus(201),
    'const body = pm.response.json();',
    "pm.test('Porudzbina je uvezena', () => pm.expect(body.status).to.eql('imported'));",
    "pm.test('Broj porudzbine', () => pm.expect(body.orderNumber).to.eql('ORD-2026-000101'));",
    "pm.test('Status u Odoo je sale', () => pm.expect(body.state).to.eql('sale'));",
    "pm.test('Ukupno bez PDV je 15820', () => pm.expect(body.total).to.eql(15820));",
    "pm.test('Email je poslat', () => pm.expect(body.emailSent).to.eql(true));",
    "pm.test('Odoo ID je broj', () => pm.expect(body.odooOrderId).to.be.a('number'));",
  ]),
  {
    name: 'TC-API-03 Dohvat uvezene porudzbine sa stavkama',
    request: { method: 'GET', header: [], url: '{{baseUrl}}/api/orders/ORD-2026-000101' },
    event: [
      {
        listen: 'test',
        script: {
          type: 'text/javascript',
          exec: [
            expectStatus(200),
            'const body = pm.response.json();',
            "pm.test('Status je sale', () => pm.expect(body.state).to.eql('sale'));",
            "pm.test('Kupac je Gradnja Invest', () => pm.expect(body.customer).to.eql('Gradnja Invest d.o.o.'));",
            "pm.test('Ukupno bez PDV je 15820', () => pm.expect(body.amountUntaxed).to.eql(15820));",
            "pm.test('PDV 20% je 3164', () => pm.expect(body.amountTax).to.eql(3164));",
            "pm.test('Ukupno sa PDV je 18984', () => pm.expect(body.total).to.eql(18984));",
            "pm.test('Porudzbina ima 3 stavke', () => pm.expect(body.lines).to.have.lengthOf(3));",
            "pm.test('Prva stavka: 10 x 850 = 8500', () => { pm.expect(body.lines[0].quantity).to.eql(10); pm.expect(body.lines[0].unitPrice).to.eql(850); pm.expect(body.lines[0].subtotal).to.eql(8500); });",
          ],
        },
      },
    ],
  },
  importItem('TC-API-04 Duplikat iste porudzbine', readEdi('edi/valid/ORD-2026-000101.xml'), [
    expectStatus(409),
    ...expectCode('E112'),
  ]),
  importItem('TC-API-05 Nepoznat kupac', readEdi('edi/invalid/ORD_BAD_01_unknown_customer.xml'), [expectStatus(422), ...expectCode('E105')]),
  importItem('TC-API-06 Negativna kolicina', readEdi('edi/invalid/ORD_BAD_02_negative_qty.xml'), [expectStatus(422), ...expectCode('E108')]),
  importItem('TC-API-07 Neispravan XML', readEdi('edi/invalid/ORD_BAD_05_bad_format.xml'), [expectStatus(400), ...expectCode('E101')]),
  importItem('TC-API-08 Nedostaje CustomerRef', readEdi('edi/invalid/ORD_BAD_07_missing_field.xml'), [expectStatus(422), ...expectCode('E103')]),
  importItem('TC-API-09 Cena ne odgovara cenovniku', readEdi('edi/invalid/ORD_BAD_04_price_mismatch.xml'), [expectStatus(422), ...expectCode('E109')]),
  importItem('TC-API-10 Nepoznat proizvod', readEdi('edi/invalid/ORD_BAD_03_unknown_product.xml'), [expectStatus(422), ...expectCode('E107')]),
  importItem('TC-API-11 Rok isporuke pre porudzbine', readEdi('edi/invalid/ORD_BAD_06_delivery_before_order.xml'), [expectStatus(422), ...expectCode('E110')]),
  importItem('TC-API-12 Nepodrzana verzija formata 2.0', version2Xml, [expectStatus(422), ...expectCode('E102')]),
  {
    name: 'TC-API-13 Dohvat nepostojece porudzbine',
    request: { method: 'GET', header: [], url: '{{baseUrl}}/api/orders/ORD-2026-999999' },
    event: [
      {
        listen: 'test',
        script: {
          type: 'text/javascript',
          exec: [expectStatus(404), "pm.test('Greska not_found', () => pm.expect(pm.response.json().error).to.eql('not_found'));"],
        },
      },
    ],
  },
  importItem('TC-API-14 Ispravna porudzbina posle odbijenih fajlova', readEdi('edi/valid/ORD-2026-000102.xml'), [
    expectStatus(201),
    'const body = pm.response.json();',
    "pm.test('Broj porudzbine', () => pm.expect(body.orderNumber).to.eql('ORD-2026-000102'));",
    "pm.test('Ukupno bez PDV je 16350', () => pm.expect(body.total).to.eql(16350));",
    "pm.test('Status u Odoo je sale', () => pm.expect(body.state).to.eql('sale'));",
  ]),
];

const collection = {
  info: {
    name: 'EDI uvoz porudzbina - API testovi',
    description:
      'Kolekcija testira HTTP servis za uvoz (POST /api/import, GET /api/orders/:broj). Pokrece se protiv mock Odoo okruzenja preko npm run test:api (tests/api/run_newman.mjs).',
    schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json',
  },
  item: items,
};

fs.writeFileSync(path.join(HERE, 'edi_import.postman_collection.json'), JSON.stringify(collection, null, 2) + '\n');
console.log(`Upisano ${items.length} zahteva u edi_import.postman_collection.json`);
