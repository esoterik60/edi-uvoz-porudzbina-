# 12. Rezultati

## 12.1 Automatizovani uvoz: izmereno

Pokrenuto `npm run benchmark` (Node 26.15, Windows 11, mock Odoo + SQLite ogledalo u istom procesu, 31.12.2026):

| Mera | Vrednost |
|---|---|
| Broj porudžbina | 20 (`edi/batch/ORD-2026-000201.xml` … `000220.xml`) |
| Uvezeno / odbijeno | 20 / 0 |
| Email potvrde poslat | 20 |
| Ukupna vrednost | 1.200.320,00 RSD |
| Ukupno vreme uvoza (20 porudžbina) | 119,8 ms (drugo pokretanje 151,2 ms) |
| Prosek po porudžbini | 6,0 ms (drugo pokretanje 7,6 ms) |
| Medijana | 6,6 ms |
| Min / max | 3,4 ms / 32,9 ms |
| SQL provera posle uvoza | 20 naloga, suma 1.200.320,00 RSD (odgovara) |

Napomena: ovo vreme važi za mock Odoo (mreža na lokalnom računaru, baza u memoriji). Na pravom Odoo 19 svaka porudžbina znači 6–8 mrežnih poziva (kupac, proizvodi, provera duplikata, create, read, confirm, slanje emaila), pa očekuj vreme od nekoliko stotina milisekundi do 2–3 sekunde po porudžbini. To vreme treba izmeriti ponovnim pokretanjem benchmarka protiv pravog Odoo (dole, tačka 12.4).

## 12.2 Ručni unos: kako izmeriti (i zašto još nije izmereno)

Procena je 4 minuta po porudžbini (telefonski dogovor, ne merenje). Za portfolio treba pravo merenje stopericom. Protokol (20 porudžbina iz `edi/batch/`, u Odoo ekranu Prodaja):

1. Uzmi 20 fajlova iz `edi/batch/` i štampaj/spremi listu njihovih sadržaja (stavke, količine, cene, rok) kao reference za proveru tačnosti.
2. Prodavac ručno unosi porudžbine u Odoo: kupac, `Client Reference`, stavke, količine, cene, `Expected Arrival`. Meri stopericom od početka prve do kraja poslednje (ukupno vreme).
3. Zabeleži svaku grešku koju prodavac napravi (pogrešna količina, cena, promašen rok, pogrešan kupac, preskočena stavka). Grešku koja se primeti tek na proveri računaj kao uhvaćenu proverom, ne unosom.
4. Isto ponovi sa uvozom: `node src/cli.js --inbox edi/batch ...` (pravi Odoo) i izmeri ukupno vreme.
5. Uporedi tačnost: koliko je od 20 ručno unetih naloga bez grešaka, a koliko automatski uvezenih.

Očekivani obrazac (za proveru merenjem): ručno 20 × 4 min = 80 min, uvoz ispod 1 min; ručno 2–5 grešaka na 20 porudžbina, uvoz 0 grešaka u podacima za ispravne fajlove, a svi neispravni fajlovi odbijeni sa razlogom (7/7 u testu).

## 12.3 Uhvaćene greške: izmereno na test podacima

| Test | Ručni unos | Automatski uvoz |
|---|---|---|
| 3 ispravna fajla | 3 naloga, greške zavise od prodavca | 3 naloga, 0 grešaka u podacima; iznosi 15.820 / 16.350 / 35.000 RSD |
| 7 neispravnih fajlova | prodavac bi ih uglavnom uvezao "kako piše" (pogrešna cena, nepoznat proizvod, negativna količina, duplikat) | 7/7 odbijeno sa tačnim kodom greške, 0 naloga u Odoo (SQL-06) |
| Duplikat (isti fajl dvaput) | rizik duplog naloga i duplog emaila | drugi put 409 `E112`, jedan nalog, jedan email (TC-027) |
| Ispravan fajl posle odbijenog | — | uvezen normalno (TC-028, TC-115) |

Sažetak za CV/README: automatizovana provera uhvatila je 7 od 7 neispravnih fajlova pre upisa u Odoo; nijedan ispravan fajl nije odbijen; 20 porudžbina uvezeno za oko 0,12–0,15 s na mock okruženju.

## 12.4 Merenje na pravom Odoo (popuni)

| Mera | Vrednost | Datum | Ko je merio |
|---|---|---|---|
| Ručni unos 20 porudžbina (min) | | | |
| Greške u ručnom unosu (broj / 20) | | | |
| Uvoz 20 porudžbina na pravom Odoo (s) | | | |
| Greške u automatski uvezenim podacima (broj / 20) | | | |
| Email primljen za svih 20 | DA / NE | | |

Komanda za merenje na pravom Odoo (postavi `MOCK_ODOO=0`, `ODOO_URL`, `ODOO_DB`, `ODOO_API_KEY` u okruženje):

```bash
node src/cli.js --inbox edi/batch --db data/mirror-pravi.db --log logs/import-pravi.log
```

ili za pojedinačno merenje po porudžbini prilagodi `scripts/benchmark.mjs` (ista petlja, drugi Odoo klijent).
