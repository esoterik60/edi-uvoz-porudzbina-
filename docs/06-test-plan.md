# 6. Plan testiranja

## 6.1 Predmet i cilj

Proveriti da uvoz EDI porudžbina radi po zahtevima iz `docs/04-user-stories.md` i specifikaciji `edi/SPEC.md`: ispravan fajl daje tačnu, potvrđenu porudžbinu i email; neispravan fajl se odbija sa tačnim kodom greške i ne ostavlja podatke u Odoo; sistem ostaje stabilan kad Odoo ili email otkažu.

## 6.2 Obim

U obimu: parsiranje i validacija XML-a, uvoz kroz HTTP servis i CLI, kreiranje i potvrda naloga, email, log, SQL ogledalo, prikaz u Odoo ekranu Prodaja.
Van obima: isporuka i faktura (rade se ručno kao i ranije), prava pristupa u Odoo, SMTP konfiguracija, performanse pod velikim opterećenjem.

## 6.3 Nivoi testiranja i alati

| Nivo | Šta proverava | Alat / fajl |
|---|---|---|
| Unit / komponentni | XML parser, validacija po poljima, granice | Node test runner, `tests/importer.test.mjs` (49 testa) |
| Integracioni (servis) | HTTP statusi, JSON odgovori, tok uvoz → Odoo (mock) | Node test runner, `tests/service.test.mjs` (17 testova) |
| API | Postman kolekcija nad servisom | Newman, `tests/postman/` (14 zahteva, 50 tvrdnji) |
| Baza (sivi okvir) | Suma = stavke, status, količine, duplikati, odbijeni fajlovi | SQL nad SQLite ogledalom (`tests/sql/run_sql_checks.mjs`) i SQL nad Odoo PostgreSQL (`tests/sql/odoo_pg/`) |
| UI | Uvezena porudžbina u Odoo ekranu Prodaja | Java + Selenium (`tests/selenium/`), 2 testa |
| Prihvatni (UAT) | 12 scenarija iz ugla prodavca | `docs/08-uat.md` |

## 6.4 Okruženja i podaci

- Automatizovani testovi: Node ≥ 22.5 (koristi ugrađeni `node:sqlite`), bez mreže. Mock Odoo se podiže u istom procesu na slobodnom portu. Fiksni datum "danas" = 2026-12-31 da testovi datuma ne zavise od dana pokretanja.
- Test podaci: `edi/valid/` (3 fajla), `edi/invalid/` (7 fajlova), `edi/batch/` (20 fajlova). Master podaci: `src/mock/seed.js`.
- Pravi Odoo: `docker compose up -d`, podaci iz `docs/02-sistem.md`.

## 6.5 Kako se pokreće

```bash
npm install          # samo za Newman (API testovi)
npm test             # 49 + 17 Node testova + 9 SQL provera
npm run test:api     # mock Odoo + servis + Newman kolekcija
npm run benchmark    # 20 porudžbina, merenje vremena
```

Selenium (na mašini sa Javom 17+, Maven-om i Chrome-om, uz pokrenut Odoo sa master podacima):

```bash
cd tests/selenium
ODOO_URL=http://127.0.0.1:8069 ODOO_USER=admin ODOO_PASSWORD=admin mvn test
```

## 6.6 Kriterijumi ulaza i izlaza

Ulaz: kod je na grani, `edi/` primeri postoje, mock radi.
Izlaz (definicija završenog posla): svi automatizovani testovi prolaze; svaki kod greške E101–E114 i E200 ima test; UAT skripte 1–12 izvršene na pravom Odoo; nema otvorenih defekata koji blokiraju puštanje; checklist u `docs/10-go-live.md` popunjena.

## 6.7 Tehnike

- Particionisanje ekvivalencije: za svako polje ispravna vrednost, prazna, pogrešan tip, van opsega.
- Granične vrednosti: količina 0/1/10000/10001, stavke 0/1/50/51, cena ±0,01 i ±0,02 od cenovnika, datum 30/31 dana, rok 59/60/61 dan.
- Tabela odluka za datume (porudžbina u budućnosti, danas, u prošlosti; rok pre/isti/posle).
- Negativno testiranje: neispravan XML, XXE, nepoznat kupac/proizvod, duplikat, prevelik fajl.
- Istraživačko testiranje: ručno slanje raznih fajlova kroz servis i gledanje odgovora i loga.

## 6.8 Rizici

| Rizik | Uticaj | Kako se smanjuje |
|---|---|---|
| JSON-2 pozivi nisu provereni na pravom Odoo 19 | uvoz ne radi na pravoj bazi | prvi korak na pravoj bazi je test sa `ORD-2026-000101.xml`; svi pozivi su u `src/odoo/client.js` |
| Kupac pošalje fajl po staroj specifikaciji | odbijanje | kod greške i poruka u logu; uputstvo za kupce |
| SMTP nije podešen | nema emaila | nalog ostaje potvrđen, log pokazuje upozorenje (TC-048) |
| Duplo pokretanje batch uvoza | duplikat | provera duplikata po `OrderNumber` (TC-027) |
| Neaktivan kupac/proizvod i dalje u šifarniku | pogrešna porudžbina | provere E106, E107 |

## 6.9 Matrica rizika (šta prvo testirati)

1. Ispravan uvoz i potvrda (US-01, US-02, US-03) — najčešći tok, najveća šteta ako pukne.
2. Duplikat i cena (US-17, US-14) — direktna finansijska šteta.
3. Kupac i proizvod (US-11, US-12) — pogrešna isporuka.
4. Datumi (US-15) — promašen rok.
5. Ostalo.

## 6.10 Prvi rad na pravom Odoo (kontrolna lista)

1. `docker compose up -d`, unesi master podatke, napravi API ključ.
2. `curl /health` → 200.
3. Pošalji `edi/valid/ORD-2026-000101.xml` na `POST /api/import` → 201, `state: "sale"`.
4. U Odoo: Sales > Orders → nalog `S000xx` sa kupcem Gradnja Invest, 3 stavke, iznosi 15.820 / 3.164 / 18.984, status Sales Order, `Client Reference` = `ORD-2026-000101`.
5. Ponovi isti fajl → 409 `E112`.
6. Pošalji `edi/invalid/ORD_BAD_04_price_mismatch.xml` → 422 `E109`, poruka sa 850,00.
7. Proveri `mail.mail` / outbox da je email nastao.
8. Pokreni `mvn test` u `tests/selenium/`.
9. Pokreni UAT skripte iz `docs/08-uat.md`.
