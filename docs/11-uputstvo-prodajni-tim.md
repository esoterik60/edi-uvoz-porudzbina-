# 11. Uputstvo za prodajni tim: uvoz EDI porudžbina

Verzija 1.0 · za prodavce · vreme čitanja 10 minuta

## 1. Šta je ovo

Kupci nam šalju porudžbine kao XML fajl. Ranije ste ih prepisivali u Odoo. Sada fajl Ubacimo u folder i pokrenemo uvoz — Odoo sam napravi i potvrdi prodajni nalog i pošalje kupcu email potvrde.

Vaš posao se menja: umesto prepisivanja, **proveravate listu odbijenih fajlova** i zovete kupca kada fajl ne može da se uveze.

## 2. Šta vam treba

- Pristup folderu sa fajlovima (kod vas na računaru ili na serveru — kako je dogovoreno).
- Odoo nalog (kao i do sada) za pregled porudžbina.
- Ništa drugo. Ne morate da pokrećete skriptu ako je podešeno da se pokreće sama; ako je pokrećete vi, treba vam samo komanda iz tačke 3.

## 3. Kako se uvoze fajlovi (jedna od dve varijante)

**A. Automatski (preporučeno):** fajl koji kupac pošalje stavlja se u folder `inbox`. Uvoz se pokreće po rasporedu (npr. svakih 15 minuta) ili kada stigne novi fajl. Vi samo gledate log.

**B. Ručno:** stavite fajlove u folder `inbox`, pa u folderu gde je instaliran uvoz pokrenite:

```
npm run import
```

Na ekranu ćete videti po jedan red za svaki fajl:

```
OK    ORD-2026-000101.xml -> ORD-2026-000101 | Odoo S00101 (id 1000) | 15820.00 RSD | email: poslat | 12 ms
ODBIJ ORD_BAD_04_price_mismatch.xml -> ORD-2026-000904 | E109: Cena 799.00 ne odgovara cenovniku (850.00) za AL-1001
```

- **OK** = porudžbina je u Odoo, potvrđena, kupac je dobio email. Ne morate ništa.
- **ODBIJ** = fajl nije uvezen. U redu piše kod greške i objašnjenje na srpskom. U Odoo nije upisano ništa.
- Na kraju piše ukupno: koliko je fajlova uvezeno, koliko odbijeno.

Isti zapisi se čuvaju u fajlu `logs/import.log` (jedan red = jedan fajl). Taj fajl možete otvoriti u Notepad-u.

## 4. Gde vidim uvezene porudžbine

Odoo → **Sales → Orders**. U pretragu ukucajte broj porudžbine kupca (npr. `ORD-2026-000101`) ili potražite po kupcu. Uvezena porudžbina ima:

- status **Sales Order** (već potvrđena),
- kupca i stavke iz fajla,
- polje **Client Reference** = broj porudžbine kupca,
- polje **Source Document** = `EDI`,
- traženi rok u polju **Expected Arrival**,
- napomenu kupca u kartici **Other Info**.

Dalje radite kao i ranije: **Create Delivery** za magacin i **Create Invoice** za fakturu.

## 5. Šta znače greške i šta da radite

| Kod | Značenje (lokalno) | Šta radi prodavac |
|---|---|---|
| E101 | Fajl nije ispravan XML (oštećen ili pogrešan dokument) | Zamolite kupca da pošalje fajl ponovo. |
| E102 | Fajl je po novijoj/staroj verziji formata | Javite kupcu da šalje po dogovorenoj specifikaciji (verzija 1.0). |
| E103 | U fajlu nedostaje obavezno polje (npr. šifra kupca) | Zamolite kupca da dopuni fajl. |
| E104 | Polje nije u ispravnom formatu (datum, valuta, cena sa 3 decimale, nepoznato polje) | Javite kupcu koje polje i šta piše u poruci. |
| E105 | Šifra kupca ne postoji u Odoo | Proverite da li je kupac nov. Novog kupca prvo unese administracija u Odoo sa šifrom, pa uvezite fajl ponovo. |
| E106 | Kupac je arhiviran ili nije označen kao kupac | Javite administraciji da proveri karticu kupca u Odoo. |
| E107 | Proizvod ne postoji ili se više ne prodaje | Javite kupcu koji proizvod nije dostupan; ako je novi proizvod, administracija ga unosi u Odoo. |
| E108 | Količina nije ceo broj od 1 do 10.000 | Zamolite kupca da ispravi količinu. |
| E109 | Cena se ne poklapa sa cenovnikom | U poruci piše naša cena. Javite kupcu ispravnu cenu ili ga uputite na dogovor o ceni. |
| E110 | Datum porudžbine ili rok nisu dozvoljeni (rok pre porudžbine, više od 60 dana, porudžbina starija od 30 dana) | Proverite rok sa kupcem i zamolite ispravan fajl. |
| E111 | Nema stavki ili ih je više od 50 | Porudžbinu sa više od 50 stavki unesite ručno ili zamolite kupca da je podeli. |
| E112 | Isti fajl je već uvezen | Ne radite ništa — porudžbina već postoji u Odoo. Proverite pretragom. |
| E113 | Ukupna vrednost je preko 5.000.000 RSD | Proverite porudžbinu sa šefom i unesite ručno ako je dogovorena. |
| E114 | Fajl je veći od 256 KB | Zamolite kupca da pošalje manji fajl ili ga podeli. |

Ako u redu piše **GRESKA ... E200: Odoo nije dostupan** — problem je na našoj strani (Odoo ili mreža). Ne dirajte fajl; javite IT-u i ostavite fajl u folderu. Kada se Odoo vrati, pokrenite uvoz ponovo.

Ako u logu piše **UPOZORENJE: Email nije poslat** — porudžbina je u Odoo i potvrđena je, ali kupac nije dobio email. Javite IT-u; kupcu možete poslati potvrdu ručno iz Odoo.

## 6. Vaša dnevna rutina (5 minuta)

1. **Ujutru i posle podne** otvorite `logs/import.log` (ili pogledajte ekran zadnjeg uvoza).
2. Pogledajte redove sa **ODBIJ** i **GRESKA** od poslednjeg pregleda.
3. Za svaki odbijen fajl: pročitajte kod, uradite šta piše u tabeli (najčešće: pozovite kupca).
4. Za E200 (Odoo nedostupan): javite IT-u.
5. Ako je sve OK, ne radite ništa — porudžbine su u Odoo i kupci imaju email.

## 7. Šta NE radite

- Ne otvarajte isti fajl dva puta „za svaki slučaj" — drugi uvoz se odbija sa E112, ali bolje je da ne stvarate gužvu.
- Ne prepisujte porudžbinu ručno ako je već dobila OK u logu — u Odoo će biti duplo.
- Ne brišite i ne premeštajte fajlove iz foldera pre nego što prođu uvoz.
- Ne menjajte fajl kupca (npr. u Notepad-u) bez dogovora sa kupcem — bolje neka kupac pošalje ispravan fajl.

## 8. Kome se javlja

| Problem | Kome | Kako |
|---|---|---|
| Fajl odbijen, kupac treba da ispravi | Prodavac zadužen za kupca | Telefon/mejl kupcu, sa kodom i porukom iz loga |
| Novi kupac ili proizvod | Administracija | Pošaljite podatke, oni unose u Odoo |
| E200, servis ne radi, sumnjate na duplikat | IT / održavanje | Pošaljite vreme, ime fajla i red iz loga |
| Kupac kaže da nije dobio email | IT | Pošaljite broj porudžbine i vreme uvoza |

## 9. Male stvari koje treba znati

- Broker porudžbine (broj koji počinje sa `ORD-…`) je broj kupca. Odoo broj naloga (npr. `S00101`) je naš broj. U emailu kupac dobija oba.
- Rok isporuke iz fajla je **željeni** rok kupca i prenosi se u Odoo. Magacin i dalje planira isporuku.
- Jedan fajl = jedna porudžbina. Ako kupac pošalje jedan fajl sa više porudžbina, takav fajl ne prolazi; zamolite ga za jedan fajl po porudžbini.
- Sve što uvoz odbije ostaje nepromenjeno u Odoo — nema „pola upisane" porudžbine.
