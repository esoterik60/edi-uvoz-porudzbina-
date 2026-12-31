# EDI order import into Odoo Community

A portfolio demo that follows one job from start to finish: business problem, requirements, automation, testing, UAT and go-live.

## The problem

A demo company sells tools and hardware. Customers send their orders as XML files, and the sales team types each order into Odoo by hand. That is slow (about 4 minutes per order, my estimate) and easy to get wrong: wrong quantities, prices that do not match the pricelist, duplicate orders, missed delivery dates.

## What I built

A Node.js script reads the XML and checks it against a spec (`edi/SPEC.md`). If the file is valid, the script creates a Sales Order through the Odoo API, confirms it and sends the customer a confirmation email. If the file is not valid, it is rejected with an error code (E101 to E114) and nothing is written to Odoo. Every import leaves a line in the log and in a SQL mirror database.

There are tests at each level: Node tests, Postman/Newman API tests, SQL checks, Selenium tests in Java, and manual UAT scripts.

## Layout

```
docs/        plan, scenario, system setup, process map (draw.io), user stories, traceability
             matrix, test plan, test cases, UAT, defects (Jira format), go-live, sales guide, results
edi/         SPEC.md (file spec), valid/ (3 files), invalid/ (7 files), batch/ (20 files)
src/         edi/ (XML parser, validation), odoo/ (JSON-2 client), mock/ (mock Odoo),
             importer.js, app.js (HTTP service), server.js, cli.js, mirror.js (SQLite)
tests/       importer.test.mjs (49), service.test.mjs (17), postman/ (Newman), sql/ (SQL checks), selenium/ (Java)
scripts/     make_batch.mjs, benchmark.mjs
config/      odoo.conf      docker-compose.yml (Odoo 19 + PostgreSQL 16)
```

## Running it without Docker (mock Odoo)

You need Node.js 22.5 or newer. The project uses the built-in `node:sqlite` and `fetch`.

```bash
npm install                    # only pulls newman, for the API tests
npm test                       # 49 + 17 Node tests and 9 SQL checks
npm run test:api               # mock Odoo + service + Newman (14 requests, 50 assertions)
npm run import                 # batch import of 3 valid files -> logs/import.log, data/mirror.db
npm run mock                   # HTTP service on http://127.0.0.1:3000 (POST /api/import, GET /api/orders/:number)
npm run benchmark              # 20 orders, timed
```

Calling the service by hand:

```bash
curl -s http://127.0.0.1:3000/health
curl -s -X POST http://127.0.0.1:3000/api/import -H "Content-Type: application/xml" \
  --data-binary @edi/valid/ORD-2026-000101.xml
curl -s http://127.0.0.1:3000/api/orders/ORD-2026-000101
```

## Running it against a real Odoo 19

```bash
docker compose up -d           # Odoo on http://127.0.0.1:8069 (odoo/odoo/odoo), PostgreSQL 16
# load the master data (docs/02-sistem.md), create an API key, then:
MOCK_ODOO=0 ODOO_URL=http://127.0.0.1:8069 ODOO_DB=odoo ODOO_API_KEY=<key> node src/server.js
```

More detail is in `docs/02-sistem.md`. For the first run on a live database, go through `docs/06-test-plan.md`, section 6.10.

## Results

All of this was run on 31 December 2026 (Node 26.15, Windows 11) against the mock Odoo:

| Check | Result |
|---|---|
| `npm test` | 49/49 and 17/17 Node tests, 9/9 SQL checks: pass |
| `npm run test:api` | 14/14 requests, 50/50 assertions: pass |
| `npm run benchmark` (20 orders) | 20/20 imported, 20 emails, 119.8 to 151.2 ms in total (6.0 to 7.6 ms on average), 1,200,320.00 RSD |
| Invalid files | 7/7 rejected with the right code, 0 orders left in Odoo (SQL-06) |
| Duplicate | second import returns 409 `E112`, still one order and one email |

Numbers, and what still needs to be measured on a real Odoo, are in `docs/12-rezultati.md`.

## What I ran and what I did not

- **Ran:** Node tests, SQL checks, Newman, the CLI batch import and the benchmark, all against the mock Odoo API. The mock uses the same models and fields as Odoo 19: `res.partner`, `product.product`, `sale.order`, `mail.template`.
- **Did not run here:** a real Odoo 19 in Docker (Docker was not available on this machine), the Java Selenium tests (no Java/Maven, and no real Odoo), the screen parts of the UAT, and the stopwatch measurement of manual entry. All of it is written down step by step, ready to run.
- The calls in `src/odoo/client.js` follow the Odoo 19 JSON-2 API and were tested against the mock. They still have to be confirmed on a live database, using the checklist in `docs/06-test-plan.md`.

## Documentation (reading order)

The docs are in Serbian.

1. `docs/01-scenario.md`: the company, products, customers, order flow, the problem
2. `docs/02-sistem.md`: Odoo + PostgreSQL, master data, API key, manual flow
3. `docs/03-proces.drawio`: process map, as-is and to-be (open in draw.io)
4. `docs/04-user-stories.md`: 27 user stories and 3 non-functional requirements, with Given-When-Then criteria
5. `docs/05-matrix-sledljivosti.md`: requirement to test to status
6. `edi/SPEC.md`: XML file spec and error codes
7. `docs/06-test-plan.md`, `docs/07-test-cases.md`: test plan and 103 checks
8. `docs/08-uat.md`, `docs/09-defekti.md`: UAT scripts and defect reports in Jira format
9. `docs/10-go-live.md`, `docs/11-uputstvo-prodajni-tim.md`: go-live checklist and the sales team guide
10. `docs/12-rezultati.md`: measurements and the protocol for measuring on a real Odoo

## Limits and next steps

- The file format is simplified XML, not real EDIFACT or UCI.
- Duplicate detection is not enforced in the database. For production, add a unique index on `client_order_ref` or a lock on the order number.
- The HTTP service does not authenticate callers. For production, add a token or network-level protection.
- Next: run `docker compose up -d`, walk through checklist 6.10, time manual entry and the import on a real Odoo, and fill in `docs/12-rezultati.md`.
