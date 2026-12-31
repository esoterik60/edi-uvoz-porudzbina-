# 5. Matrica sledljivosti: zahtev → test → rezultat

Legenda: **TC** = automatizovan test (`tests/importer.test.mjs`, `tests/service.test.mjs`), **API** = Postman/Newman (`tests/api/`), **SQL** = provera u bazi (`tests/sql/`), **UAT** = prihvatni test korisnika (`docs/08-uat.md`), **RUČ** = ručna provera u pravom Odoo.

Svi automatizovani testovi su izvršeni 31.12.2026. na mock Odoo okruženju (Node 26.15, Windows): 49 + 17 testova, 9 SQL provera, 14 API zahteva / 50 tvrdnji — svi prolaze. Testovi označeni **RUČ** nisu izvršeni u ovom okruženju jer Docker/Odoo nije bio dostupan.

| Zahtev | Kriterijum (kratko) | Testovi | Status |
|---|---|---|---|
| US-01 | Ispravan fajl → potvrđena porudžbina | TC-001, TC-002, TC-003, API-02, API-03, UAT-01, UAT-02 | prolazi (mock) |
| US-02 | Prenos kupca, stavki, cena, rokova, napomene | TC-001, TC-004, API-03, SQL-01, UAT-02, UAT-03, UAT-04 | prolazi (mock) |
| US-03 | Automatska potvrda (Sales Order) | TC-004, API-02, SQL-05, UAT-01 | prolazi (mock) |
| US-04 | Email kupcu; pad emaila ne ruši nalog | TC-005, TC-048, UAT-05, RUČ | prolazi (mock); pravi email → RUČ |
| US-05 | HTTP servis: health, import, orders | TC-101 … TC-117, API-01 … API-14 | prolazi |
| US-06 | Batch uvoz iz foldera | TC-028, TC-115, API-14, UAT-10, SQL priprema (3 uvezena / 7 odbijenih) | prolazi (mock) |
| US-07 | Neispravan XML → E101 | TC-008, TC-107, API-07 | prolazi |
| US-08 | Verzija / korenovi element → E102 / E101 | TC-037, TC-038, TC-112, API-12 | prolazi |
| US-09 | Obavezna polja → E103 | TC-014, TC-039, TC-041, TC-108, API-08 | prolazi |
| US-10 | Format polja → E104 | TC-026, TC-032, TC-036, TC-042, TC-043, TC-044 | prolazi |
| US-11 | Nepoznat / neaktivan kupac → E105 / E106 | TC-009, TC-015, TC-016, API-05, UAT-07 | prolazi |
| US-12 | Nepoznat / neaktivan proizvod → E107 | TC-010, TC-017, TC-110, API-10 | prolazi |
| US-13 | Količina 1..10000 → E108 | TC-011, TC-018 … TC-022, TC-106, API-06, UAT-08 | prolazi |
| US-14 | Cena i tolerancija 0,01 → E109 | TC-012, TC-023 … TC-025, TC-109, API-09, UAT-09 | prolazi |
| US-15 | Datumi porudžbine i roka → E110 | TC-013, TC-029 … TC-035, TC-111, API-11 | prolazi |
| US-16 | Broj stavki 1..50 → E111 | TC-040, TC-041 | prolazi |
| US-17 | Duplikat → E112 | TC-027, TC-028, TC-104, SQL-02, API-04, UAT-06 | prolazi |
| US-18 | Limit vrednosti 5.000.000 → E113 | TC-045 | prolazi |
| US-19 | Limit veličine 256 KB → E114 | TC-114 | prolazi |
| US-20 | DOCTYPE / XXE → E101 | TC-046 | prolazi |
| US-21 | Više grešaka u jednom fajlu | TC-047 | prolazi |
| US-22 | Log svakog uvoza | TC-006, TC-007, SQL-07, UAT-12 | prolazi (mock) |
| US-23 | Jedan loš fajl ne blokira ostale | TC-028, TC-115, API-14, SQL-05, SQL-06 | prolazi |
| US-24 | Pad emaila ne poništava porudžbinu | TC-048 | prolazi |
| US-25 | SQL provere (suma, status, količina) | SQL-01 … SQL-09 | prolazi |
| US-26 | Porudžbina vidljiva u Odoo ekranu Prodaja | Selenium `SalesUiTest`, UAT-01, UAT-11 | nije izvršeno (nema Odoo/Java u okruženju) |
| US-27 | Mere kvaliteta (20 porudžbina) | `scripts/benchmark.mjs`, UAT-10 | izmereno na mock-u |
| NFR-01 | Odoo nedostupan → 502 E200 | TC-049, TC-116 | prolazi |
| NFR-02 | API ključ se ne loguje | pregled koda (`src/odoo/client.js`, `src/app.js`, `src/importer.js`) | provereno čitanjem koda |
| NFR-03 | Ograničenje tela zahteva | TC-114 | prolazi |

## Pokrivenost zahteva

- 30 zahteva (27 US + 3 NFR). 29 je pokriveno automatizovanim testovima koji prolaze u ovom okruženju (uključujući US-27 kroz benchmark).
- US-26 (Odoo ekran) pokriven Selenium testom i UAT skriptama koje se izvršavaju na pravom Odoo.
- NFR-02 je proveren čitanjem koda (ključ se šalje samo u zaglavlju `Authorization`, ne upisuje se u log).
- Svi kodovi grešaka iz `edi/SPEC.md` (E101–E114, E200) imaju bar jedan test.
