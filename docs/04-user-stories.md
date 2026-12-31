# 4. Zahtevi (user stories) i kriterijumi prihvatanja

Format: **Kao** \<uloga\> **želim** \<cilj\> **da bih** \<korist\>. Kriterijumi su dati kao Dato–Kada–Onda.

Prioritet: M = mora za puštanje u rad, S = treba, C = može kasnije.

## Epik A: Uvoz porudžbine (glavni tok)

### US-01 Uvoz ispravne porudžbine (M)

Kao prodajni operator želim da uvezem ispravan XML fajl i dobijem potvrđenu porudžbinu u Odoo bez ručnog unosa.

- Dato da je fajl `ORD-2026-000101.xml` ispravan i da su kupac i proizvodi u Odoo, Kada pokrenem uvoz, Onda se u Odoo kreira jedan `sale.order` sa `client_order_ref = ORD-2026-000101`, svim stavkama iz fajla (količina, cena) i kupcem `GRADNJA-01`.
- Dato da je fajl ispravan, Kada se uvoz završi, Onda je status porudžbine `Sales Order` (potvrđena), a ukupno bez PDV je 15.820,00 RSD.

### US-02 Prenos podataka porudžbine u Odoo (M)

Kao prodavac želim da svi podaci iz fajla budu tačno preneti u Odoo nalog.

- Dato da fajl ima stavke AL-1001 ×10, AL-1002 ×4 i AL-1006 ×6, Kada se uvoz završi, Onda Odoo nalog ima 3 stavke sa tim količinama i cenama, PDV 20% (3.164,00 RSD) i ukupno 18.984,00 RSD.
- Dato da fajl ima `OrderDate` i `RequestedDeliveryDate`, Kada se uvoz završi, Onda je `date_order` = datum porudžbine, a `commitment_date` = traženi rok isporuke.
- Dato da fajl ima `Note`, Kada se uvoz završi, Onda je napomena u polju `Note` naloga.

### US-03 Automatska potvrda porudžbine (M)

Kao prodavac želim da uvezena porudžbina odmah bude potvrđena.

- Dato da je porudžbina uspešno uvezena, Kada otvorim Prodaja > Porudžbine, Onda je njen status `Sales Order`, ne `Quotation`.

### US-04 Automatski email kupcu (M)

Kao kupac želim da odmah dobijem email potvrde porudžbine.

- Dato da je porudžbina potvrđena, Kada se uvoz završi, Onda je kupcu poslat email iz šablona `sale.email_template_edi_sale` sa brojem porudžbine kupca i brojem Odoo naloga.
- Dato da slanje emaila ne uspe, Kada se uvoz završi, Onda porudžbina ostaje potvrđena, a u logu piše `Email nije poslat`.

### US-05 HTTP servis za uvoz i proveru statusa (M)

Kao sistem kupca želim da pošaljem fajl preko HTTP-a i proverim status porudžbine.

- Dato da je servis pokrenut, Kada pošaljem `GET /health`, Onda dobijem 200 `{"status":"ok"}`.
- Dato da je fajl ispravan, Kada pošaljem `POST /api/import` sa XML telom, Onda dobijem 201 sa brojem porudžbine, Odoo ID-jem, statusom `sale`, iznosom i podatkom da li je email poslat.
- Dato da je porudžbina uvezena, Kada pošaljem `GET /api/orders/ORD-2026-000101`, Onda dobijem 200 sa statusom, kupcem, iznosima i stavkama.
- Dato da porudžbina ne postoji, Kada pošaljem `GET /api/orders/ORD-2026-999999`, Onda dobijem 404.

### US-06 Batch uvoz iz foldera (M)

Kao prodajni operator želim da jednom komandom uvezem sve fajlove iz foldera.

- Dato da folder sadrži 3 ispravna i 7 neispravnih fajlova, Kada pokrenem uvoz, Onda se uvezu 3 porudžbine, 7 se odbije (svaki sa razlogom), a komanda se završi sa izlaznim kodom 1.
- Dato da folder sadrži 20 ispravnih fajlova, Kada pokrenem uvoz, Onda se svih 20 uveze i izlazni kod je 0.

## Epik B: Validacija i odbijanje neispravnih fajlova

### US-07 Neispravan XML se odbija (M)

- Dato da fajl nije ispravan XML (npr. nezaglavljen element), Kada ga uvezem, Onda se odbija sa kodom `E101`, u Odoo se ne kreira ništa, a servis vraća 400.

### US-08 Verzija i korenovi element (M)

- Dato da je `version="2.0"`, Kada ga uvezem, Onda se odbija sa `E102`.
- Dato da korenovi element nije `<Order>`, Kada ga uvezem, Onda se odbija sa `E101`.

### US-09 Obavezna polja (M)

- Dato da fajlu nedostaje `CustomerRef`, `OrderNumber`, `OrderDate`, `RequestedDeliveryDate`, `Currency`, `Lines` ili neko polje stavke, Kada ga uvezem, Onda se odbija sa `E103` za svako nedostajuće polje.

### US-10 Format polja (M)

- Dato da je `OrderNumber` sa malim slovima ili nedozvoljenim znakom, Kada ga uvezem, Onda se odbija sa `E104`.
- Dato da je datum `2026-02-30` (nepostojeći), Kada ga uvezem, Onda se odbija sa `E104`.
- Dato da je valuta `EUR`, Kada ga uvezem, Onda se odbija sa `E104`.
- Dato da cena ima 3 decimale, Kada ga uvezem, Onda se odbija sa `E104`.
- Dato da fajl ima nepoznato polje (npr. `<Priority>`), Kada ga uvezem, Onda se odbija sa `E104`.

### US-11 Provera kupca (M)

- Dato da `CustomerRef` ne postoji u Odoo, Kada ga uvezem, Onda se odbija sa `E105`.
- Dato da je kupac arhiviran ili nije kupac (`customer_rank = 0`), Kada ga uvezem, Onda se odbija sa `E106`.

### US-12 Provera proizvoda (M)

- Dato da `ProductCode` ne postoji, Kada ga uvezem, Onda se odbija sa `E107`.
- Dato da je proizvod neaktivan ili `sale_ok = false`, Kada ga uvezem, Onda se odbija sa `E107`.

### US-13 Provera količine (M)

- Dato da je količina 0, negativna, decimalna, tekst ili veća od 10.000, Kada ga uvezem, Onda se odbija sa `E108`.
- Dato da je količina 10.000, Kada ga uvezem, Onda se prihvata (gornja granica).

### US-14 Provera cene (M)

- Dato da je cena 0, Kada ga uvezem, Onda se odbija sa `E109`.
- Dato da cena odstupa od cenovnika više od 0,01, Kada ga uvezem, Onda se odbija sa `E109` i poruka sadrži cenu iz cenovnika.
- Dato da cena odstupa 0,01, Kada ga uvezem, Onda se prihvata.

### US-15 Provera datuma (M)

- Dato da je `OrderDate` u budućnosti ili stariji od 30 dana, Kada ga uvezem, Onda se odbija sa `E110`.
- Dato da je `RequestedDeliveryDate` pre `OrderDate` ili više od 60 dana posle nje, Kada ga uvezem, Onda se odbija sa `E110`.
- Dato da je rok tačno 60 dana posle porudžbine ili isti dan, Kada ga uvezem, Onda se prihvata.

### US-16 Broj stavki (M)

- Dato da porudžbina nema nijednu stavku ili ima više od 50, Kada ga uvezem, Onda se odbija sa `E111`.
- Dato da ima 50 stavki, Kada ga uvezem, Onda se prihvata.

### US-17 Zaštita od duplikata (M)

- Dato da je porudžbina `ORD-2026-000101` već uvezena, Kada isti fajl uvezem ponovo, Onda se odbija sa `E112` (HTTP 409), u Odoo ostaje jedna porudžbina i jedan email.
- Dato da je prethodni fajl sa istim brojem odbijen, Kada uvezem ispravan fajl, Onda se prihvata.

### US-18 Limit vrednosti porudžbine (S)

- Dato da ukupna vrednost bez PDV prelazi 5.000.000 RSD, Kada ga uvezem, Onda se odbija sa `E113`.

### US-19 Limit veličine fajla (S)

- Dato da je fajl veći od 256 KB, Kada ga pošaljem, Onda dobijem 413 sa `E114` i ništa se ne kreira.

### US-20 Zaštita od XXE napada (M)

- Dato da fajl sadrži `DOCTYPE` ili `ENTITY`, Kada ga uvezem, Onda se odbija sa `E101`.

### US-21 Više grešaka u jednom fajlu (S)

- Dato da fajl ima nepoznatog kupca, nepoznat proizvod i negativnu količinu, Kada ga uvezem, Onda se prijavljuju sva tri koda (`E105`, `E107`, `E108`) i ništa se ne kreira.

## Epik C: Trag, otpornost i provere

### US-22 Log svakog uvoza (M)

Kao prodavac želim da za svaki fajl vidim šta se desilo.

- Dato da je pokrenut uvoz 10 fajlova, Kada otvorim log, Onda postoji 10 zapisa sa vremenom, imenom fajla, brojem porudžbine, statusom, kodovima grešaka, trajanjem i podatkom da li je email poslat.

### US-23 Jedan loš fajl ne blokira ostale (M)

- Dato da su u folderu 3 ispravna i 7 neispravnih fajlova, Kada pokrenem uvoz, Onda se sva 3 ispravna uvezu bez obzira na redosled.

### US-24 Pad emaila ne poništava porudžbinu (M)

- Dato da slanje emaila ne uspe, Kada se uvoz završi, Onda je porudžbina u statusu `Sales Order`, a log sadrži upozorenje.

### US-25 SQL provere podataka (S)

Kao QA želim da proverim podatke u bazi posle uvoza.

- Dato da je uvezeno 3 porudžbine, Kada pokrenem SQL provere, Onda ukupan iznos odgovara zbiru stavki (67.170,00 RSD), nema duplikata, sve stavke imaju količinu i cenu > 0, sve uvezene porudžbine su u statusu `sale`, a odbijene ne postoje u tabeli naloga.

### US-26 Uvozene porudžbine vidljive u Odoo ekranu Prodaja (M)

Kao prodavac želim da uvezenu porudžbinu vidim i otvorim u Odoo kao i svaku drugu.

- Dato da je porudžbina uvezena, Kada otvorim Prodaja > Porudžbine, Onda je vidim u listi sa statusom `Sales Order`, a otvaranjem vidim kupca, stavke i iznose.

### US-27 Mere kvaliteta (S)

- Dato da je spremno 20 ispravnih fajlova, Kada pokrenem `npm run benchmark`, Onda dobijem ukupno vreme, prosek, medijanu i broj uvezenih porudžbina, i to uporedim sa vremenom ručnog unosa iz `docs/12-rezultati.md`.

### NFR-01 Dostupnost Odoo (M)

- Dato da Odoo nije dostupan, Kada pošaljem fajl na `POST /api/import`, Onda dobijem 502 sa kodom `E200` i porukom, servis nastavlja da radi.

### NFR-02 Tajne u logu (M)

- Dato da je podešen API ključ, Kada se piše log, Onda se API ključ ne pojavljuje ni u logu ni u odgovoru servisa.

### NFR-03 Ograničenje tela zahteva (S)

- Dato da telo zahteva prelazi limit, Kada stigne zahtev, Onda se ne učitava celo u memoriju i vraća se 413.
