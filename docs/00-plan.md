# 0. Plan rada (2 nedelje, 2–3 sata dnevno)

| Dan | Tema | Šta je urađeno u ovom repou | Dokaz |
|---|---|---|---|
| 1 | Scenario | Firma, proizvodi, kupci, tok od upita do fakture, problem | `docs/01-scenario.md` |
| 2 | Sistem | Odoo 19 + PostgreSQL u Docker-u, master podaci, ručni tok, API ključ | `docker-compose.yml`, `config/odoo.conf`, `docs/02-sistem.md` |
| 3 | Analiza procesa | Mapa "sada" i "posle" | `docs/03-proces.drawio` |
| 4 | Zahtevi | 27 user story-ja + 3 NFR sa kriterijumima Dato–Kada–Onda | `docs/04-user-stories.md` |
| 5 | Matrica i specifikacija | Matrica zahtev → test, specifikacija XML fajla, kodovi grešaka | `docs/05-matrix-sledljivosti.md`, `edi/SPEC.md` |
| 6 | Test podaci | 3 ispravna, 7 neispravnih fajlova, 20 fajlova za merenje | `edi/valid/`, `edi/invalid/`, `edi/batch/` |
| 7–8 | Automatizacija | Parser, validacija, Odoo klijent, uvoz, CLI, HTTP servis, log, SQL ogledalo, mock Odoo | `src/` |
| 9 | Testiranje – kod | 49 + 17 testova, granice, negativni, sigurnosni | `tests/importer.test.mjs`, `tests/service.test.mjs` |
| 10 | Testiranje – API i baza | Postman kolekcija + Newman, SQL provere (SQLite i Odoo PostgreSQL) | `tests/postman/`, `tests/sql/` |
| 11 | UI testovi | Selenium + Java + Page Object za Odoo ekran Prodaja | `tests/selenium/` |
| 12 | UAT | 12 UAT skripti, defekti u Jira formatu, ispravke | `docs/08-uat.md`, `docs/09-defekti.md` |
| 13 | Go-live | Checklist za puštanje, uputstvo za prodajni tim | `docs/10-go-live.md`, `docs/11-uputstvo-prodajni-tim.md` |
| 14 | Rezultati i objava | Merenje 20 porudžbina, README, GitHub | `docs/12-rezultati.md`, `README.md` |

## Šta je u ovom repou stvarno izvršeno, a šta ne

| Deo | Status |
|---|---|
| Node testovi (49 + 17), SQL provere (9), Newman (14 zahteva / 50 tvrdnji), CLI, benchmark | izvršeno i prolazi (mock Odoo, Node 26.15, Windows) |
| Pravi Odoo 19 u Docker-u | nije izvršeno — Docker nije bio u okruženju; uputstvo je u `docs/02-sistem.md` |
| Selenium (Java) | napisano, nije izvršeno — nema Jave/Maven-a ni pravog Odoo |
| UAT skripte | CLI/API deo provera na mock-u; ekranski deo čeka pravi Odoo |
| Ručno vreme unosa (4 min/porudžbina) | pretpostavka; protokol za merenje je u `docs/12-rezultati.md` |
| GitHub repo | lokalni git repo je napravljen; push na GitHub radi vlasnik naloga |
