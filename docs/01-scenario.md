# 1. Scenario

## Firma

**Alati Plus d.o.o.** (izmišljena firma za demo), Novi Sad, veleprodaja ručnog i električnog alata. 12 zaposlenih, 3 prodavca, magacin u Novom Sadu. Dnevno primi 10–30 porudžbina, najviše od stalnih kupaca koji imaju dogovoren godišnji cenovnik.

## Proizvodi i cene (bez PDV, RSD, cenovnik "Veleprodaja 2026")

| Šifra | Naziv | Cena |
|---|---|---:|
| AL-1001 | Čekić 500 g | 850,00 |
| AL-1002 | Odvijač set 6 kom | 1.200,00 |
| AL-1003 | Ključ francuski 250 mm | 1.450,00 |
| AL-1004 | Bušilica 750 W | 9.800,00 |
| AL-1005 | Brusilica 900 W | 11.200,00 |
| AL-1006 | Metar 5 m | 420,00 |
| AL-1007 | Nivo 60 cm | 1.100,00 |
| AL-1008 | Zaštitne rukavice (par) | 350,00 |
| AL-1009 | Set burgija 10 kom | 2.400,00 |
| AL-1010 | Produžni kabl 5 m | 1.600,00 |
| AL-1099 | Stari model (neaktivan, ne prodaje se) | 500,00 |

PDV je 20% za svu robu. Valuta je RSD.

## Kupci

| Šifra kupca | Naziv | Napomena |
|---|---|---|
| GRADNJA-01 | Gradnja Invest d.o.o. | građevinska firma, 20–30 porudžbina mesečno |
| MAJSTOR-01 | Majstor Marko SZTR | obrtnik, manje porudžbine, često |
| URADISAM-01 | Uradi Sam Retail d.o.o. | prodavnica, veće količine |
| STARI-01 | Stari Kupac d.o.o. | arhiviran kupac (ne sme više da poručuje preko EDI) |
| DOBAVLJAC-01 | Dobavljač Alata d.o.o. | dobavljač, nije kupac |

## Tok od upita do fakture

1. Kupac pošalje upit (telefon ili mejl).
2. Prodavac pošalje ponudu sa cenama iz cenovnika.
3. Kupac prihvati ponudu i pošalje porudžbinu kao XML fajl (sistem koji kupac koristi izvozi ga po dogovorenoj specifikaciji).
4. Prodavac ručno prepisuje porudžbinu u Odoo: broj porudžbine kupca, kupca, stavke, količine, cene, traženi rok.
5. Prodavac potvrđuje prodajni nalog u Odoo.
6. Magacin pravi isporuku (Delivery Order), kupac dobija robu.
7. Prodavac izdaje fakturu u Odoo (Invoice) i šalje je kupcu.

## Problem

Porudžbine stižu kao XML fajl, a prodavci ih ručno prepisuju u Odoo. Ručni unos traje oko 4 minuta po porudžbini i pravi greške:

- pogrešna količina ili preskočena stavka,
- cena koja ne odgovara cenovniku,
- dupla porudžbina (isti fajl uvezen dvaput),
- promašen traženi rok isporuke,
- porudžbina uvezena na pogrešnog kupca.

Posledice: magacin šalje pogrešnu robu, kupac čeka duže, faktura se ispravlja, prodavac gubi vreme.

## Cilj projekta

Napraviti automatizovan uvoz XML porudžbina u Odoo Community:

- ispravan fajl → prodajni nalog se kreira, potvrđuje i kupac dobija email potvrde, bez ručnog rada;
- neispravan fajl → uvoz se odbija sa jasnom porukom (kod greške + opis), a podaci se ne upisuju u Odoo;
- svaki fajl ostavlja trag u logu.

## Ograničenja demo projekta

- Firma, kupci, cene i porudžbine su izmišljeni.
- Format fajla je pojednostavljen XML (nije pravi EDIFACT/UCI standard) i opisan je u `edi/SPEC.md`.
- Deo testova i merenje rade na mock Odoo API-ju (isti ugovor, podaci u memoriji) da bi sve moglo da se pokrene bez Docker-a. Pravi Odoo 19 se podiže kroz `docker-compose.yml`.
