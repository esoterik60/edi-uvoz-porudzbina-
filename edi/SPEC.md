# Specifikacija EDI fajla porudžbine (format ORD v1.0)

Ovaj dokument definiše format XML fajla koji kupac šalje prodavcu. Prodavac (naš uvoz) odbija svaki fajl koji ne zadovoljava pravila ispod. Odbijen fajl ne menja podatke u Odoo.

## 1. Opšta pravila

- Kodiranje: UTF-8. Fajl može da ima XML deklaraciju (`<?xml version="1.0" encoding="UTF-8"?>`).
- Maksimalna veličina: 256 KB (262.144 bajta). Veći fajl → `E114`.
- Korenovi element: `<Order>` sa atributom `version="1.0"` i opcionim `xmlns`. Namespace se ignoriše.
- Dozvoljeni su komentari i CDATA. `DOCTYPE`, `ENTITY` i drugi `<!...>` nisu dozvoljeni (`E101`).
- Redosled polja nije obavezan, ali imena i velika/mala slova moraju biti tačna.
- Nepoznato polje u zaglavlju ili stavci → `E104`.
- Brojevi: decimalni znak je tačka. Količina je ceo broj. Cena ima najviše 2 decimale, bez znaka valute i bez razdvajača hiljada.
- Datumi: `YYYY-MM-DD`.

## 2. Struktura

```xml
<?xml version="1.0" encoding="UTF-8"?>
<Order xmlns="urn:demo:edi:order:v1" version="1.0">
  <OrderNumber>ORD-2026-000101</OrderNumber>
  <CustomerRef>GRADNJA-01</CustomerRef>
  <OrderDate>2026-12-28</OrderDate>
  <RequestedDeliveryDate>2027-01-05</RequestedDeliveryDate>
  <Currency>RSD</Currency>
  <Note>Isporuka na gradilište, ulaz sa severne strane.</Note>
  <Lines>
    <Line lineNo="1">
      <ProductCode>AL-1001</ProductCode>
      <Quantity>10</Quantity>
      <UnitPrice>850.00</UnitPrice>
    </Line>
    <Line lineNo="2">
      <ProductCode>AL-1002</ProductCode>
      <Quantity>4</Quantity>
      <UnitPrice>1200.00</UnitPrice>
    </Line>
  </Lines>
</Order>
```

## 3. Polja

### Zaglavlje (`<Order>`)

| Polje | Obavezno | Pravilo | Kod greške |
|---|---|---|---|
| `@version` | da | tačno `1.0` | `E102` |
| `OrderNumber` | da | 4–30 znakova: velika slova A–Z, cifre, crta; prvi znak nije crta. Jedinstven u Odoo. | `E103` / `E104` / `E112` |
| `CustomerRef` | da | šifra kupca (`res.partner.ref`) koji postoji u Odoo, aktivan je i ima `customer_rank > 0` | `E103` / `E105` / `E106` |
| `OrderDate` | da | datum porudžbine; ne sme biti u budućnosti i ne sme biti stariji od 30 dana | `E103` / `E104` / `E110` |
| `RequestedDeliveryDate` | da | traženi rok; od `OrderDate` do `OrderDate` + 60 dana (uključujući isti dan) | `E103` / `E104` / `E110` |
| `Currency` | da | tačno `RSD` | `E103` / `E104` |
| `Note` | ne | tekst do 500 znakova; prenosi se u Odoo polje `Note` | `E104` |
| `Lines` | da | element sa 1–50 `<Line>` | `E103` / `E111` |

### Stavka (`<Line lineNo="N">`)

| Polje | Obavezno | Pravilo | Kod greške |
|---|---|---|---|
| `@lineNo` | da | redni broj od 1 do N, bez preskakanja i ponavljanja | `E104` |
| `ProductCode` | da | šifra proizvoda (`product.product.default_code`) koji postoji, aktivan je i `sale_ok = true` | `E103` / `E107` |
| `Quantity` | da | ceo broj od 1 do 10.000 | `E103` / `E108` |
| `UnitPrice` | da | broj > 0, najviše 2 decimale; mora biti jednak cenovniku (`list_price`) sa tolerancijom ±0,01 | `E103` / `E104` / `E109` |

### Ograničenja cele porudžbine

| Pravilo | Kod |
|---|---|
| Ukupna vrednost bez PDV (zbir `Quantity × UnitPrice`) ne sme da pređe 5.000.000,00 RSD | `E113` |
| Fajl ne sme da pređe 256 KB | `E114` |
| Porudžbina sa istim `OrderNumber` sme da se uveze samo jednom | `E112` |

## 4. Kodovi grešaka

| Kod | Značenje | HTTP status (`POST /api/import`) |
|---|---|---|
| `E101` | XML nije ispravan ili korenovi element nije `<Order>` | 400 |
| `E102` | Nepodržana verzija formata | 422 |
| `E103` | Nedostaje obavezno polje | 422 |
| `E104` | Polje nije u ispravnom formatu (ili nepoznato polje) | 422 |
| `E105` | Kupac ne postoji | 422 |
| `E106` | Partner nije aktivan kupac | 422 |
| `E107` | Proizvod ne postoji ili nije aktivan za prodaju | 422 |
| `E108` | Količina nije ceo broj 1–10.000 | 422 |
| `E109` | Cena ≤ 0 ili ne odgovara cenovniku | 422 |
| `E110` | Datum porudžbine ili roka nije dozvoljen | 422 |
| `E111` | Broj stavki nije 1–50 | 422 |
| `E112` | Duplikat: porudžbina je već uvezena | 409 |
| `E113` | Ukupna vrednost prelazi limit | 422 |
| `E114` | Fajl je prevelik | 413 |
| `E200` | Odoo nije dostupan ili je vratio grešku | 502 |
| `E201` | Porudžbina je kreirana ali potvrda nije uspela | 502 |

Sve greške u jednom fajlu se skupljaju i vraćaju zajedno. Fajl se odbija ako ima bar jednu grešku.

## 5. Šta uvoz radi sa ispravnim fajlom

1. Pronađe kupca po `CustomerRef` i proizvode po `ProductCode` u Odoo.
2. Validira fajl po pravilima iznad.
3. Proveri da `OrderNumber` nije već uvezen (`sale.order.client_order_ref`).
4. Kreira `sale.order` (kupac, `client_order_ref` = `OrderNumber`, `date_order`, `commitment_date` = traženi rok, `origin` = `EDI`, stavke sa količinom, cenom i PDV-om proizvoda, `note`).
5. Potvrđuje porudžbinu (`action_confirm` → status `Sales Order`).
6. Šalje kupcu email potvrde iz Odoo šablona `sale.email_template_edi_sale`.
7. Upisuje zapis u log (fajl, broj porudžbine, status, kodovi grešaka, trajanje).

Ako email ne uspe, porudžbina ostaje potvrđena, a u logu ostaje upozorenje `Email nije poslat: ...`.

## 6. Primeri fajlova

- Ispravni: `edi/valid/ORD-2026-000101.xml`, `ORD-2026-000102.xml`, `ORD-2026-000103.xml`
- Neispravni (svaki ima komentar u fajlu i očekivani kod):

| Fajl | Greška | Kod |
|---|---|---|
| `edi/invalid/ORD_BAD_01_unknown_customer.xml` | nepoznat kupac | `E105` |
| `edi/invalid/ORD_BAD_02_negative_qty.xml` | negativna količina | `E108` |
| `edi/invalid/ORD_BAD_03_unknown_product.xml` | nepoznat proizvod | `E107` |
| `edi/invalid/ORD_BAD_04_price_mismatch.xml` | cena van cenovnika | `E109` |
| `edi/invalid/ORD_BAD_05_bad_format.xml` | neispravan XML | `E101` |
| `edi/invalid/ORD_BAD_06_delivery_before_order.xml` | rok pre datuma porudžbine | `E110` |
| `edi/invalid/ORD_BAD_07_missing_field.xml` | nema `CustomerRef` | `E103` |

Serija od 20 ispravnih fajlova za merenje: `edi/batch/`.
