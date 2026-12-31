# 10. Go-live: kontrolna lista za puštanje u rad

Projekat: uvoz EDI porudžbina (XML) u Odoo Community. Popunjava se pre puštanja; svaka stavka mora imati dokaz (link, izlaz komande, snimak ekrana).

## A. Priprema sistema

- [ ] Odoo 19 Community + PostgreSQL rade na produkcijskoj adresi (ne lokalno), sa HTTPS-om (`docker-compose.yml` prilagođen za produkciju ili Odoo.sh/oblak).
- [ ] U Odoo su uneti svi kupci sa tačnim poljem Reference (`GRADNJA-01`, `MAJSTOR-01`, `URADISAM-01`, …), aktivni kupci aktivni, arhivirani neaktivni.
- [ ] Svi proizvodi imaju šifru (`default_code`), prodajnu cenu, PDV 20% i `sale_ok`; stari proizvodi su neaktivni.
- [ ] Cenovnik "Veleprodaja 2026" odgovara dogovorenim cenama; probni uvoz sa cenom iz cenovnika prolazi.
- [ ] Valuta RSD je aktivna; PDV 20% je tačan za sve proizvode.
- [ ] Kreiran poseban Odoo korisnik `edi-uvoz` (nije admin) sa pravima Sales > User i API ključem; ključ je u tajnama okruženja, ne u repozitorijumu.
- [ ] SMTP je podešen i testni email stiže na pravu adresu; šablon `sale.email_template_edi_sale` je na srpskom (ili dogovorenom jeziku) i sadrži broj naloga i stavke.
- [ ] Servis za uvoz je pokrenut kao servis (systemd, Windows servis ili kontejner) sa automatskim restartom i logom `logs/import.log`.
- [ ] Folder za pristigle fajlove (`inbox`) je na dogovorenoj lokaciji, sa backup-om i ograničenim pristupom.

## B. Kvalitet i prihvatanje

- [ ] `npm test` prolazi (49 + 17 testova, 9 SQL provera).
- [ ] `npm run test:api` prolazi (14 zahteva, 50 tvrdnji).
- [ ] Na pravom Odoo uvezen `edi/valid/ORD-2026-000101.xml`: nalog potvrđen, iznosi 15.820 / 3.164 / 18.984, email primljen.
- [ ] Selenium testovi prolaze na pravom Odoo (`mvn test`), ili je UAT-01/02/03 ručno prošao.
- [ ] UAT skripte UAT-01 … UAT-12 izvršene i potpisane od strane prodavca (ime, datum).
- [ ] Nema otvorenih defekata prioriteta High; otvoreni srednji/niski su dokumentovani i prihvaćeni.
- [ ] Proba sa 20 porudžbina (`edi/batch/`) izvršena na pravom Odoo; vreme zabeleženo u `docs/12-rezultati.md`.
- [ ] Proba sa svih 7 neispravnih fajlova: svaki odbijen sa tačnim kodom, nijedan nije ostavio nalog u Odoo.

## C. Podaci i bezbednost

- [ ] Probne porudžbine i probni kupci iz demo okruženja NISU u produkciji (ili su jasno označeni).
- [ ] Napravljena rezervna kopija baze pre puštanja i probno vraćanje kopije provereno.
- [ ] API ključ nije u git istoriji (`git log -p | grep -i apikey` prazno), nema tajni u logu.
- [ ] Servis je dostupan samo sa dogovorene mreže (127.0.0.1 ili VPN/firewall), ne otvoren ka internetu bez zaštite.
- [ ] Uvoz ne loguje lične podatke kupaca van dogovorenog (samo šifre, brojevi porudžbina, kodovi grešaka).

## D. Ljudi i dokumentacija

- [ ] Prodavci obučeni: prošli uputstvo `docs/11-uputstvo-prodajni-tim.md` (30 min), svako ima probni uvoz.
- [ ] Dogovoreno ko čita listu odbijenih fajlova i u kom roku (predlog: svaki radni dan u 9 i 14).
- [ ] Dogovoreno ko kontaktira kupca kad fajl padne (prodavac zadužen za kupca) i ko održava skriptu (IT/održavanje).
- [ ] Postupak za problem: kome se javlja, gde je log, kako se zaustavlja uvoz (stop servisa) i kako se vraća na ručni unos.
- [ ] Dokumentacija je u repozitorijumu i ažurna: `README.md`, `edi/SPEC.md`, uputstvo, ova lista.
- [ ] Dogovoren datum puštanja i period praćenja (predlog: 2 nedelje paralelno sa ručnom kontrolom prvih 10 porudžbina).

## E. Posle puštanja (prvih 7 dana)

- [ ] Svaki dan proveriti `logs/import.log`: broj uvezenih, broj odbijenih, poruka o greškama.
- [ ] Uporediti uvezene porudžbine sa poslatim fajlovima (nijedan fajl nije ostao neobrađen).
- [ ] Proveriti da je svaki uvezeni nalog dobio email i da kupci nisu prijavili pogrešnu robu.
- [ ] Zabeležiti vreme ručnog rada koje je ostalo (obrada odbijenih, fakture) i uporediti sa procenom iz `docs/12-rezultati.md`.

## Odluka o puštanju

| | Ime | Datum | Odluka |
|---|---|---|---|
| Prodaja (vlasnik procesa) | | | DA / NE |
| IT / održavanje | | | DA / NE |
| QA | | | DA / NE (sa rizicima: ________) |

## Plan vraćanja (rollback)

1. Zaustavi servis za uvoz (nema novih automatskih naloga).
2. Prodavci rade ručni unos po starom postupku; fajlovi ostaju sačuvani u folderu.
3. Ako je potrebno, u Odoo otkaži porudžbine kreirane posle vremena T (filter po `Origin = EDI`, `Client Reference` iz loga).
4. Baza se vraća iz rezervne kopije samo ako je oštećenje podataka (odluka vlasnika procesa).
