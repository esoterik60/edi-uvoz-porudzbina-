# EDI uvoz porudžbina u Odoo Community

Demo projekat za portfolio: ceo put od poslovnog problema do puštanja u rad — scenario → zahtevi → automatizacija → testiranje → UAT → go-live.

**Problem:** demo firma prodaje robu. Kupci šalju porudžbine kao XML fajl, a prodavci ih ručno prepisuju u Odoo. Ručni unos je spor (procena 4 min po porudžbini) i pravi greške: pogrešna količina, cena van cenovnika, duplikati, promašen rok.

**Pristup:** Node.js skripta parsira i validira XML po specifikaciji (`edi/SPEC.md`), pa preko Odoo API-ja napravi Sales Order, potvrdi ga i pošalje kupcu email. Neispravni fajlovi se odbijaju sa kodom greške (E101–E114) i ne ostavljaju podatke u Odoo. Sve ostavlja trag u logu i SQL ogledalu. Sve je pokriveno testovima: Node testovi, Postman/Newman, SQL, Selenium (Java) i UAT skripte.

## Struktura

```
docs/        plan, scenario, sistem, proces (draw.io), user stories, matrica,
             test plan, test slučajevi, UAT, defekti (Jira format), go-live, uputstvo, rezultati
edi/         SPEC.md (specifikacija fajla), valid/ (3), invalid/ (7), batch/ (20 fajlova)
src/         edi/ (XML parser, validacija), odoo/ (JSON-2 klijent), mock/ (mock Odoo),
             importer.js, app.js (HTTP servis), server.js, cli.js, mirror.js (SQLite)
tests/       importer.test.mjs (49), service.test.mjs (17), postman/ (Newman), sql/ (SQL provere), selenium/ (Java)
scripts/     make_batch.mjs, benchmark.mjs
config/      odoo.conf      docker-compose.yml (Odoo 19 + PostgreSQL 16)
```

## Pokretanje (bez Docker-a, sa mock Odoo)

Potrebno: Node.js ≥ 22.5 (koristi ugrađeni `node:sqlite` i `fetch`).

```bash
npm install                    # samo newman za API testove
npm test                       # 49 + 17 Node testova + 9 SQL provera
npm run test:api               # mock Odoo + servis + Newman (14 zahteva, 50 tvrdnji)
npm run import                 # batch uvoz 3 ispravna fajla -> logs/import.log, data/mirror.db
npm run mock                   # HTTP servis na http://127.0.0.1:3000 (POST /api/import, GET /api/orders/:broj)
npm run benchmark              # 20 porudžbina, merenje vremena
```

Ručno preko HTTP-a:

```bash
curl -s http://127.0.0.1:3000/health
curl -s -X POST http://127.0.0.1:3000/api/import -H "Content-Type: application/xml" \
  --data-binary @edi/valid/ORD-2026-000101.xml
curl -s http://127.0.0.1:3000/api/orders/ORD-2026-000101
```

## Pokretanje sa pravim Odoo 19

```bash
docker compose up -d           # Odoo http://127.0.0.1:8069 (odoo/odoo/odoo), PostgreSQL 16
# unesi master podatke (docs/02-sistem.md), napravi API ključ, pa:
MOCK_ODOO=0 ODOO_URL=http://127.0.0.1:8069 ODOO_DB=odoo ODOO_API_KEY=<kljuc> node src/server.js
```

Detalji: `docs/02-sistem.md`. Prvi koraci na pravoj bazi: `docs/06-test-plan.md`, odeljak 6.10.

## Rezultati

Izvršeno 31.12.2026. (Node 26.15, Windows 11) na mock Odoo okruženju:

| Provera | Rezultat |
|---|---|
| `npm test` | 49/49 + 17/17 testova, 9/9 SQL provera — prolazi |
| `npm run test:api` | 14/14 zahteva, 50/50 tvrdnji — prolazi |
| `npm run benchmark` (20 porudžbina) | 20/20 uvezeno, 20 emaila, ukupno 119,8–151,2 ms (prosek 6,0–7,6 ms), 1.200.320,00 RSD |
| Neispravni fajlovi | 7/7 odbijeno sa tačnim kodom, 0 naloga u Odoo (SQL-06) |
| Duplikat | drugi uvoz 409 `E112`, jedan nalog, jedan email |

Detalji i ono što tek treba izmeriti na pravom Odoo: `docs/12-rezultati.md`.

## Šta je izvršeno, a šta nije

- **Izvršeno:** Node testovi, SQL provere, Newman, CLI batch, benchmark — svi na mock Odoo API-ju (isti modeli i polja kao Odoo 19: `res.partner`, `product.product`, `sale.order`, `mail.template`).
- **Nije izvršeno u ovom okruženju:** pravi Odoo 19 u Docker-u (Docker nije bio dostupan), Selenium testovi u Javi (nema Jave/Maven-a ni pravog Odoo), ekranski deo UAT-a, merenje ručnog unosa stopericom. Sve je pripremljeno i opisano korak po korak.
- Pozivi u `src/odoo/client.js` su pisani prema Odoo 19 JSON-2 API-ju i provereni protiv mock-a; na pravoj bazi ih treba potvrditi kroz kontrolnu listu u `docs/06-test-plan.md`.

## Dokumentacija (redom čitanja)

1. `docs/01-scenario.md` — firma, proizvodi, kupci, tok, problem
2. `docs/02-sistem.md` — Odoo + PostgreSQL, master podaci, API ključ, ručni tok
3. `docs/03-proces.drawio` — mapa procesa "sada" i "posle" (otvori u draw.io)
4. `docs/04-user-stories.md` — 27 user story-ja + 3 NFR sa kriterijumima Dato–Kada–Onda
5. `docs/05-matrix-sledljivosti.md` — zahtev → test → status
6. `edi/SPEC.md` — specifikacija XML fajla i kodovi grešaka
7. `docs/06-test-plan.md`, `docs/07-test-cases.md` — plan i 103 provere
8. `docs/08-uat.md`, `docs/09-defekti.md` — UAT skripte i defekti u Jira formatu
9. `docs/10-go-live.md`, `docs/11-uputstvo-prodajni-tim.md` — puštanje u rad i uputstvo za prodavce
10. `docs/12-rezultati.md` — merenja i protokol za merenje na pravom Odoo

## Ograničenja i sledeći koraci

- Format fajla je pojednostavljen XML, ne pravi EDIFACT/UCI.
- Provera duplikata nije zaključana na nivou baze; za produkciju dodati jedinstveni indeks na `client_order_ref` ili zaključavanje po broju porudžbine.
- HTTP servis nema autentifikaciju pozivaoca; za produkciju dodati token/mrežnu zaštitu.
- Sledeće: pokrenuti `docker compose up -d`, proći kontrolnu listu 6.10, izmeriti ručni unos i uvoz na pravom Odoo i popuniti `docs/12-rezultati.md`.
