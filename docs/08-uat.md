# 8. UAT: prihvatanje od strane prodajnog korisnika

Uloga: **prodavac** (nema tehničko znanje). Okruženje: Odoo sa master podacima iz `docs/02-sistem.md` i pokrenut uvoz. Podaci: fajlovi iz `edi/valid/` i `edi/invalid/`.

Status u ovoj verziji projekta: skripte su napisane i proverene na mock Odoo okruženju za deo koji ide kroz CLI/API (označeno "prošlo (mock)"). Deo koji se gleda u Odoo ekranu čeka pravi Odoo (označeno "čeka Odoo"). Kolona "Rezultat" se popunjava pri stvarnom UAT-u.

| ID | Scenario | Koraci | Očekivano | Rezultat |
|---|---|---|---|---|
| UAT-01 | Uvoz jedne ispravne porudžbine | 1. Sačuvaj `ORD-2026-000101.xml` u folder `edi/valid`. 2. Pokreni `npm run import`. 3. Otvori Odoo > Sales > Orders i u pretragu ukucaj `ORD-2026-000101`. | U logu piše `OK ... ORD-2026-000101`. U Odoo postoji nalog sa kupcem Gradnja Invest d.o.o., status `Sales Order`. | CLI: prošlo (mock). Odoo ekran: čeka Odoo. |
| UAT-02 | Sadržaj naloga | Otvori nalog iz UAT-01, kartica Order Lines. | 3 stavke: AL-1001 ×10 po 850, AL-1002 ×4 po 1.200, AL-1006 ×6 po 420. Nema više ni manje stavki. | čeka Odoo |
| UAT-03 | Iznosi | Pogledaj polja iznad tabele stavki. | Untaxed 15.820,00; Tax 3.164,00; Total 18.984,00 RSD. | čeka Odoo |
| UAT-04 | Rok isporuke i napomena | Pogledaj polje Expected Arrival (Commitment Date) i karticu Other Info. | Rok 05.01.2027. Napomena: "Isporuka na gradiliste, ulaz sa severne strane." | čeka Odoo |
| UAT-05 | Email kupcu | Otvori sanduče `nabavka@gradnja-invest.rs` (ili Odoo > Settings > Technical > Emails). | Stigao email potvrde sa brojem naloga i stavkama. | čeka Odoo / SMTP |
| UAT-06 | Duplikat | Ponovo pokreni `npm run import` (isti folder). | U logu `ODBIJ ... E112: Porudzbina ORD-2026-000101 je vec uvezena`. U Odoo i dalje jedan nalog. | prošlo (mock) |
| UAT-07 | Nepoznat kupac | Uvoz `edi/invalid/ORD_BAD_01_unknown_customer.xml`. | U logu `ODBIJ ... E105: Kupac sa sifrom "NEPOSTOJI-99" ne postoji`. Nema novog naloga. Prodavac zna šta da javi kupcu. | prošlo (mock) |
| UAT-08 | Negativna količina | Uvoz `edi/invalid/ORD_BAD_02_negative_qty.xml`. | `ODBIJ ... E108: Kolicina mora biti u opsegu 1..10000`. Nema naloga. | prošlo (mock) |
| UAT-09 | Pogrešna cena | Uvoz `edi/invalid/ORD_BAD_04_price_mismatch.xml`. | `ODBIJ ... E109: Cena 799.00 ne odgovara cenovniku (850.00) za AL-1001`. Poruka pokazuje ispravnu cenu. | prošlo (mock) |
| UAT-10 | Mešan paket | U folder `edi/inbox` stavi 3 ispravna (101–103) i 4 neispravna fajla (01, 02, 04, 06). Pokreni CLI. | Uvezena 3 naloga, odbijena 4, svaki sa razlogom. Komanda se završila sa kodom 1 (jer ima odbijenih). U logu 7 zapisa. Provera u bazi: ukupno 67.170,00 RSD. | prošlo (mock) |
| UAT-11 | Nastavak toka (isporuka i faktura) | Na uvezenom nalogu: Create Delivery → Validate; Create Invoice → potvrdi. | Isporuka i faktura rade kao na ručno kreiranom nalogu. | čeka Odoo |
| UAT-12 | Čitanje loga bez IT-a | Otvori `logs/import.log` u Notepad-u. | Za svaki fajl jedan red: vreme, fajl, broj porudžbine, status, kod greške i poruka čitljivi prodavcu. | prošlo (mock) |

## Kriterijum prihvatanja

UAT je prošao kada su sve skripte označene "prošlo" ili "prošlo (mock)" potvrđene na pravom Odoo, a nijedan defekat sa prioritetom High nije otvoren. Defekti se prijavljuju u formatu iz `docs/09-defekti.md`.

## Napomena o iskrenosti rezultata

U ovom trenutku UAT nije izvršen na pravom Odoo jer Docker/Odoo nije bio dostupan u okruženju gde je projekat pravljen. Ono što je stvarno izvršeno jesu CLI i API pokretanja nad mock Odoo okruženjem (rezultati su u `docs/12-rezultati.md`).
