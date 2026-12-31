# 9. Defekti (Jira format)

Defekti prijavljeni tokom razvoja i prvog pokretanja testova (31.12.2026). Svi su stvarno nađeni u ovom projektu, ispravljeni i pokriveni testom.

Format polja odgovara Jira ekranu: Key, Summary, Issue Type, Priority, Severity, Environment, Preconditions, Steps to Reproduce, Expected Result, Actual Result, Attachments, Status, Resolution, Linked tests.

---

## EDI-101 Proizvodi se ne pronalaze po šifri — svi ispravni fajlovi odbijeni sa E107

- **Issue Type:** Bug
- **Priority:** Highest
- **Severity:** Critical
- **Environment:** Windows 11, Node 26.15, mock Odoo, grana `main`
- **Preconditions:** Mock Odoo podignut, fajl `edi/valid/ORD-2026-000101.xml` spreman.
- **Steps to Reproduce:**
  1. Pokreni `node --test tests/importer.test.mjs`.
  2. Otvori rezultat za TC-001.
- **Expected Result:** Fajl 101 se uvozi, `status = imported`, 15.820,00 RSD.
- **Actual Result:** `status = rejected`, greške `E107` za AL-1001, AL-1002, AL-1006 ("Proizvod ne postoji").
- **Attachments:** `test-run.log`
- **Status:** Done
- **Resolution:** Mock je čuvao proizvode sa poljima `code`/`price`, a Odoo JSON-2 vraća `default_code`/`list_price`, pa je `findProduct` tražio nepostojeće polje. Mock mapira polja kao Odoo (`default_code`, `list_price`, `sale_ok`, `taxes_id`). Ispravljeno u `src/mock/odoo_mock.js`.
- **Linked tests:** TC-001, TC-002, TC-003, TC-010, TC-017, TC-021

---

## EDI-102 API test "verzija 2.0" je prolazio sa 201 umesto da vrati E102

- **Issue Type:** Bug (u test podacima)
- **Priority:** High
- **Severity:** Major
- **Environment:** Newman 6.2, kolekcija `edi_import.postman_collection.json`
- **Preconditions:** Kolekcija generisana sa `node tests/postman/build_collection.mjs`.
- **Steps to Reproduce:**
  1. Pokreni `npm run test:api`.
  2. Pogledaj rezultat za TC-API-12 "Nepodrzana verzija formata 2.0".
- **Expected Result:** 422 sa kodom `E102`.
- **Actual Result:** 201 `imported` — porudžbina je uvezena.
- **Attachments:** `newman.log` (3 pala testa u TC-API-12)
- **Status:** Done
- **Resolution:** Generator kolekcije je menjao `version="1.0"` u XML deklaraciji (`<?xml version="2.0"?>`) umesto u korenovom elementu `<Order version="1.0">`. Zamenjen ceo atribut korena. Ponovljeno pokretanje: 14/14 zahteva, 50/50 tvrdnji.
- **Linked tests:** TC-API-12, TC-037

---

## EDI-103 Test proces ne završava posle izvršenih testova (visi do prekida)

- **Issue Type:** Bug (u test okruženju)
- **Priority:** Medium
- **Severity:** Minor
- **Environment:** Windows 11, Node 26.15
- **Preconditions:** Mock Odoo i HTTP servis rade u istom procesu kao testovi.
- **Steps to Reproduce:**
  1. Pokreni `node --test tests/importer.test.mjs`.
  2. Sačekaj da se svi testovi izvrše.
- **Expected Result:** Proces se završava odmah posle poslednjeg testa i ispisuje zbir.
- **Actual Result:** Svih 49 testova se izvrši, ali proces visi (prekinut posle 40 s); u zbiru `duration_ms` 40114.
- **Attachments:** `test-run.log`, `test-svc.log`
- **Status:** Done
- **Resolution:** `server.close()` je čekao keep-alive veze koje je ostavio `fetch`. Dodato `server.closeAllConnections()` u `src/mock/server.js` i u `tests/service.test.mjs`. Posle ispravke: 49 testova za 0,3 s, 17 testova za 0,3 s.
- **Linked tests:** svi u `tests/importer.test.mjs`, `tests/service.test.mjs`

---

## EDI-104 SQL provera "zbirna količina po proizvodu" je padala iako su podaci tačni

- **Issue Type:** Bug (u testu)
- **Priority:** Medium
- **Severity:** Minor
- **Environment:** Node 26.15, SQLite ogledalo
- **Preconditions:** Uvezena 3 ispravna fajla.
- **Steps to Reproduce:**
  1. Pokreni `node tests/sql/run_sql_checks.mjs`.
  2. Pogledaj rezultat za `09_quantity_per_product.sql`.
- **Expected Result:** Svi upiti u folderu `tests/sql/` vraćaju 0 redova za ispravne podatke.
- **Actual Result:** `09_quantity_per_product.sql` vraća 10 redova (zbirne količine) i runner to broji kao pad.
- **Attachments:** izlaz SQL runnera
- **Status:** Done
- **Resolution:** Pravilo runnera je "upit vraća prekršaje, 0 redova = PASS". Zbirni upit nije prekršaj. Zamenjen upitom koji traži prekršaje (više od 50 stavki ili količina > 10.000) i preimenovan u `09_max_lines_per_order.sql`. Primeri izveštajnih upita su u `tests/sql/odoo_pg/`.
- **Linked tests:** SQL-09

---

## EDI-105 Neuspelo slanje emaila vraćalo je porudžbinu kao odbijenu

- **Issue Type:** Bug
- **Priority:** High
- **Severity:** Major
- **Environment:** mock Odoo sa `failEmail = true`
- **Preconditions:** Porudžbina je ispravna i potvrđena, SMTP nije dostupan.
- **Steps to Reproduce:**
  1. Postavi `failEmail = true` na mock Odoo.
  2. Uvezi `edi/valid/ORD-2026-000101.xml`.
- **Expected Result:** Porudžbina ostaje u statusu `Sales Order`, `emailSent = false`, u logu upozorenje "Email nije poslat".
- **Actual Result:** (nađeno u prvom nacrtu toka) izuzetak iz slanja emaila prekidao je uvoz i fajl je završavao kao `rejected`, iako je nalog već bio potvrđen u Odoo.
- **Status:** Done
- **Resolution:** Slanje emaila je u `try/catch`; greška se upisuje u `warnings`, a rezultat ostaje `imported`. Pokriveno testom TC-048 i UAT-05.
- **Linked tests:** TC-048

---

## Šablon za nove defekte (kopiraj)

```
Key: EDI-___
Summary: <šta ne radi, u jednoj rečenici>
Issue Type: Bug
Priority: Highest / High / Medium / Low
Severity: Critical / Major / Minor / Trivial
Environment: <verzija, OS, okruženje, build>
Preconditions: <podaci i stanje>
Steps to Reproduce:
  1.
  2.
Expected Result:
Actual Result:
Attachments: <log, snimak ekrana, fajl>
Status: Open / In Progress / Done / Rejected
Resolution:
Linked tests:
```
