# 7. Test slučajevi

Ukupno 103 provere: 49 testova uvoza (TC-001 … TC-049, `tests/importer.test.mjs`), 17 testova HTTP servisa (TC-101 … TC-117, `tests/service.test.mjs`), 14 API zahteva (TC-API-01 … TC-API-14, `tests/postman/`), 9 SQL provera (SQL-01 … SQL-09, `tests/sql/`), 2 Selenium testa (`tests/selenium/`), 12 UAT skripti (`docs/08-uat.md`).

Svi osim Selenium testova i UAT skripti su izvršeni na mock Odoo okruženju i prolaze. Selenium i UAT se izvršavaju na pravom Odoo (uputstvo u `docs/06-test-plan.md`).

Tip: F = funkcionalni, N = negativni, G = granični, S = sigurnosni.

## 7.1 Uvoz (TC-001 … TC-049)

| ID | Šta se proverava | Ulaz / korak | Očekivani rezultat | Tip | Zahtev |
|---|---|---|---|---|---|
| TC-001 | Ispravan fajl 101 | `edi/valid/ORD-2026-000101.xml` | uvezeno, `sale`, 15.820,00 RSD, email poslat, 1 nalog u Odoo | F | US-01 |
| TC-002 | Ispravan fajl 102 | `ORD-2026-000102.xml` | uvezeno, 16.350,00; Odoo ukupno sa PDV 19.620,00 | F | US-01 |
| TC-003 | Ispravan fajl 103 | `ORD-2026-000103.xml` | uvezeno, 35.000,00, 4 stavke | F | US-01 |
| TC-004 | Nalog u Odoo | fajl 101 | `state = sale`, `client_order_ref`, PDV 3.164,00, ukupno 18.984,00, `origin = EDI` | F | US-02, US-03 |
| TC-005 | Email kupcu | fajl 101 | 1 email, prima `nabavka@gradnja-invest.rs`, naslov sadrži broj porudžbine, šablon 1 | F | US-04 |
| TC-006 | SQL ogledalo – upis | fajl 102 | 1 red u `sales_order` (16.350,00, `sale`), 3 reda u `sales_order_line`, 1 red u `import_log` (`imported`) | F | US-22, US-25 |
| TC-007 | SQL ogledalo – odbijanje | `ORD_BAD_01` | `import_log` `rejected`, `error_codes = E105`, 0 naloga | F | US-22, US-25 |
| TC-008 | Neispravan XML | `ORD_BAD_05` (nezatvoren `Lines`) | `E101`, 0 naloga | N | US-07 |
| TC-009 | Nepoznat kupac | `ORD_BAD_01` | `E105`, 0 naloga | N | US-11 |
| TC-010 | Nepoznat proizvod | `ORD_BAD_03` | `E107`, 0 naloga | N | US-12 |
| TC-011 | Negativna količina | `ORD_BAD_02` (-3) | `E108`, 0 naloga | N | US-13 |
| TC-012 | Cena van cenovnika | `ORD_BAD_04` (799,00) | `E109`, poruka sadrži 850,00 | N | US-14 |
| TC-013 | Rok pre porudžbine | `ORD_BAD_06` | `E110` | N | US-15 |
| TC-014 | Nema `CustomerRef` | `ORD_BAD_07` | `E103` | N | US-09 |
| TC-015 | Arhiviran kupac | `STARI-01` | `E106` | N | US-11 |
| TC-016 | Partner nije kupac | `DOBAVLJAC-01` (`customer_rank = 0`) | `E106` | N | US-11 |
| TC-017 | Neaktivan proizvod | `AL-1099` | `E107` | N | US-12 |
| TC-018 | Količina 0 | AL-1001 ×0 | `E108` | G | US-13 |
| TC-019 | Decimalna količina | 2.5 | `E108` | N | US-13 |
| TC-020 | Tekstualna količina | `abc` | `E108` | N | US-13 |
| TC-021 | Količina 10.000 | AL-1008 ×10.000 | prihvaćeno, 3.500.000,00 | G | US-13 |
| TC-022 | Količina 10.001 | AL-1008 ×10.001 | `E108` | G | US-13 |
| TC-023 | Cena 0 | 0 | `E109` | G | US-14 |
| TC-024 | Odstupanje cene +0,01 | 850,01 | prihvaćeno, 1.700,02 | G | US-14 |
| TC-025 | Odstupanje cene +0,02 | 850,02 | `E109` | G | US-14 |
| TC-026 | Cena sa 3 decimale | 850,005 | `E104` | N | US-10 |
| TC-027 | Duplikat | fajl 101 dva puta | drugi `E112`, 1 nalog, 1 email | N | US-17 |
| TC-028 | Odbijen pa ispravan isti broj | prvo -1, pa ispravan | prvi `rejected`, drugi uvezen | F | US-17 |
| TC-029 | Datum u budućnosti | 2027-01-01 | `E110` | N | US-15 |
| TC-030 | Datum stariji od 30 dana | 2026-11-30 | `E110` | G | US-15 |
| TC-031 | Datum tačno 30 dana, rok tačno 60 dana | 2026-12-01 → 2027-01-30 | prihvaćeno | G | US-15 |
| TC-032 | Nepostojeći datum | 2026-02-30 | `E104` | N | US-10 |
| TC-033 | Rok 61 dan posle porudžbine | 2026-12-30 → 2027-03-01 | `E110` | G | US-15 |
| TC-034 | Rok tačno 60 dana | 2026-12-30 → 2027-02-28 | prihvaćeno | G | US-15 |
| TC-035 | Rok isti dan | 2026-12-30 → 2026-12-30 | prihvaćeno | G | US-15 |
| TC-036 | Valuta EUR | `EUR` | `E104` | N | US-10 |
| TC-037 | Verzija 2.0 | `version="2.0"` | `E102` | N | US-08 |
| TC-038 | Pogrešan korenovi element | `<PurchaseOrder>` | `E101` | N | US-08 |
| TC-039 | Nema `OrderNumber` | polje izbačeno | `E103` | N | US-09 |
| TC-040 | 51 stavka / 50 stavki | 51 × AL-1008; pa 50 × AL-1008 | `E111`; 50 prihvaćeno (17.500,00) | G | US-16 |
| TC-041 | Nema `Lines` / prazan `Lines` | bez elementa / prazan | `E103` / `E111` | N | US-16 |
| TC-042 | `lineNo` nije 1..N | 1 pa 3 | `E104` | N | US-10 |
| TC-043 | `OrderNumber` mala slova | `ord-2026-0001` | `E104` | N | US-10 |
| TC-044 | Nepoznato polje | `<Priority>HIGH</Priority>` | `E104` | N | US-10 |
| TC-045 | Limit vrednosti | 2 × AL-1004 ×10.000 | `E113` | G | US-18 |
| TC-046 | DOCTYPE / XXE | `<!DOCTYPE ... <!ENTITY xxe ...>>` | `E101`, poruka sadrži DOCTYPE | S | US-20 |
| TC-047 | Više grešaka u fajlu | nepoznat kupac + `AL-9999` + količina -1 | `E105`, `E107`, `E108`, 0 naloga | N | US-21 |
| TC-048 | Pad emaila | mock `failEmail = true`, fajl 101 | uvezeno, `sale`, `emailSent = false`, upozorenje u logu | N | US-24 |
| TC-049 | Odoo nedostupan | nedostupna adresa | baca `OdooError` | N | NFR-01 |

## 7.2 HTTP servis (TC-101 … TC-117)

| ID | Šta se proverava | Zahtev | Očekivano | Tip |
|---|---|---|---|---|
| TC-101 | Health | `GET /health` | 200 `{"status":"ok"}` | F |
| TC-102 | Uvoz ispravnog fajla | `POST /api/import` (101) | 201: `imported`, `sale`, 15.820,00, `emailSent: true`, `odooOrderId` broj, `odooName` `Sxxxxx` | F |
| TC-103 | Dohvat porudžbine | `GET /api/orders/ORD-2026-000101` | 200: `sale`, kupac, 15.820 / 3.164 / 18.984, 3 stavke, prva 10 × 850 = 8.500 | F |
| TC-104 | Duplikat | isti fajl drugi put | 409, `E112`, 1 nalog | N |
| TC-105 | Nepoznat kupac | `ORD_BAD_01` | 422, `E105` | N |
| TC-106 | Negativna količina | `ORD_BAD_02` | 422, `E108` | N |
| TC-107 | Neispravan XML | `<Order><OrderNumber>ORD-1` | 400, `E101` | N |
| TC-108 | Nema obaveznog polja | `ORD_BAD_07` | 422, `E103` | N |
| TC-109 | Cena van cenovnika | `ORD_BAD_04` | 422, `E109` | N |
| TC-110 | Nepoznat proizvod | `ORD_BAD_03` | 422, `E107` | N |
| TC-111 | Rok pre porudžbine | `ORD_BAD_06` | 422, `E110` | N |
| TC-112 | Pogrešan korenovi element | `<NotAnOrder>` | 400, `E101` | N |
| TC-113 | Nepostojeća porudžbina | `GET /api/orders/ORD-2026-999999` | 404, `not_found` | N |
| TC-114 | Telo preko limita | fajl > 64 KB (test limit) / 256 KB (produkcija) | 413, `E114`, 0 naloga | G |
| TC-115 | Uvoz posle odbijanja | 2 loša pa 102 | 422, 400, pa 201 (16.350,00), 1 nalog | F |
| TC-116 | Odoo nedostupan | nedostupna adresa Odoo | 502, `E200`, servis radi dalje | N |
| TC-117 | Nepostojeća ruta | `GET /api/nepostoji` | 404 | N |

## 7.3 API testovi (Postman / Newman)

Kolekcija `tests/postman/edi_import.postman_collection.json` (generisana sa `node tests/postman/build_collection.mjs`), okruženje `local.postman_environment.json`. Pokretanje: `npm run test:api`. 14 zahteva, 50 tvrdnji: TC-API-01 health; TC-API-02 uvoz 101; TC-API-03 dohvat 101; TC-API-04 duplikat (409); TC-API-05 nepoznat kupac (422); TC-API-06 negativna količina (422); TC-API-07 neispravan XML (400); TC-API-08 nema `CustomerRef` (422); TC-API-09 cena van cenovnika (422); TC-API-10 nepoznat proizvod (422); TC-API-11 rok pre porudžbine (422); TC-API-12 verzija 2.0 (422); TC-API-13 nepostojeća porudžbina (404); TC-API-14 ispravan fajl 102 posle odbijenih (201).

Rezultat poslednjeg pokretanja: 14/14 zahteva, 50/50 tvrdnji, 0 padova.

## 7.4 SQL provere (SQL-01 … SQL-09)

Nad SQLite ogledalom (`node tests/sql/run_sql_checks.mjs`). Svaki upit vraća redove koji krše pravilo; 0 redova = PASS. Priprema: 3 uvezene porudžbine (10 stavki, ukupno 67.170,00), 7 odbijenih.

| ID | Fajl | Pravilo |
|---|---|---|
| SQL-01 | `01_totals_match_lines.sql` | ukupan iznos porudžbine = zbir stavki |
| SQL-02 | `02_no_duplicate_orders.sql` | nema duplikata broja porudžbine |
| SQL-03 | `03_line_quantity_positive.sql` | količina stavke > 0 |
| SQL-04 | `04_line_price_positive.sql` | cena stavke > 0 |
| SQL-05 | `05_imported_orders_confirmed.sql` | sve uvezene porudžbine u statusu `sale` |
| SQL-06 | `06_rejected_orders_not_created.sql` | odbijene porudžbine ne postoje kao nalozi |
| SQL-07 | `07_rejections_have_error_code.sql` | svako odbijanje ima kod greške |
| SQL-08 | `08_rejected_has_no_lines.sql` | svaki nalog ima bar jednu stavku |
| SQL-09 | `09_max_lines_per_order.sql` | najviše 50 stavki, količina ≤ 10.000 |

Za pravi Odoo: `tests/sql/odoo_pg/` (isti tip provera nad tabelama `sale_order`, `sale_order_line`, `mail_mail`), pokretanje u `docs/02-sistem.md`.

## 7.5 UI testovi (Selenium, Java)

`tests/selenium/` — Maven projekat, Selenium 4, TestNG, Page Object (`LoginPage`, `SalesOrdersPage`).

| ID | Šta se proverava | Koraci | Očekivano |
|---|---|---|---|
| UI-01 | Uvezena porudžbina je u listi Prodaja > Porudžbine | uloguj se, otvori Sales > Orders, u pretragu ukucaj `ORD-2026-000101` | red sa kupcem `Gradnja Invest d.o.o.` i statusom `Sales Order` |
| UI-02 | Detalj porudžbine | otvori nalog iz UI-01 | kupac, 3 stavke (AL-1001 ×10, AL-1002 ×4, AL-1006 ×6), ukupno 18.984,00 RSD, `Client Reference` = `ORD-2026-000101` |

Status: **nije izvršeno** — u okruženju gde je projekat pravljen nema Jave, Maven-a ni Docker-a. Testovi su pisani prema Odoo 19 ekranu Prodaja (polja `client_order_ref`, `partner_id`, `state`, `amount_total`, `order_line`); ako se lokator u Odoo promeni, menja se samo klasa `SalesOrdersPage`.

## 7.6 Šta nije pokriveno automatizacijom

- Pravi Odoo 19 (Docker): prvo pokretanje i provera JSON-2 poziva (kontrolna lista u `docs/06-test-plan.md`).
- Stvarno slanje emaila preko SMTP-a i izgled poruke.
- Istovremeni uvoz dva ista fajla u isto vreme (provera duplikata nije zaključana u bazi; za demo sa jednim batch procesom je dovoljna). Preporuka za produkciju: jedinstveni indeks na `client_order_ref` ili zaključavanje po broju porudžbine.
- Opterećenje (100+ porudžbina u minuti) i sigurnost pristupa servisu (autentifikacija pozivaoca).
