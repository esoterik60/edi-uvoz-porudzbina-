# 2. Sistem: Odoo Community + PostgreSQL + uvoz

## 2.1 Arhitektura

```
Kupac (XML fajl)            Uvoz (Node.js)                         Odoo Community 19
─────────────────   ────────────────────────────────   ────────────────────────────────
 email / folder  →  src/cli.js (batch iz foldera)   →   JSON-2 API (/json/2/...)
                    src/server.js (POST /api/import)      res.partner      (kupci)
                    src/edi/validator.js (validacija)     product.product  (proizvodi)
                    src/importer.js (tok uvoza)           sale.order       (nalog, potvrda)
                    src/mirror.js (SQL ogledalo)          mail.template    (email kupcu)
                                    │
                                    └──→ logs/import.log (JSON linije) + SQLite ogledalo
```

- Za pravi rad: Odoo 19 Community + PostgreSQL 16 u Docker-u, uvoz zove Odoo preko JSON-2 API-ja sa API ključem.
- Za testove bez Docker-a: `src/mock/` je mock Odoo JSON-2 API-ja sa istim modelima i poljima (kupci, proizvodi, nalog, potvrda, email). Uvoz radi isti kod u oba slučaja.
- API ključ se šalje u zaglavlju `Authorization: Bearer <ključ>`, baza u `X-Odoo-Database`. Ključ se ne loguje.

## 2.2 Podizanje Odoo (Docker)

Potrebno: Docker Desktop (Windows/macOS) ili Docker u Linux-u / GitHub Codespaces.

```bash
docker compose up -d
docker compose logs -f odoo      # sačekaj "HTTP service (werkzeug) running on"
```

- Odoo: http://127.0.0.1:8069 (baza `odoo`, šifra baze `odoo`, admin/`admin` — demo lozinka, koristi je samo lokalno).
- PostgreSQL: `127.0.0.1:5433`, baza `odoo`, korisnik `odoo`, šifra `odoo`.
- Konfiguracija: `config/odoo.conf`. Podaci se čuvaju u Docker volumenima.

Prvo pokretanje traje 1–2 minuta (Odoo kreira bazu i učitava module). Ako baza nije napravljena automatski, otvori http://127.0.0.1:8069, popuni formu (Master Password prazan, Database Name `odoo`, Email `admin`, Password `admin`) i klikni "Create Database".

### Moduli

Dovoljni su `Sales`, `Inventory`, `Invoicing` (dolaze uz Community). Ako u bazi nema modula, uključi ih u Apps.

## 2.3 Master podaci (unesi u Odoo)

Podaci su isti kao u `src/mock/seed.js`.

### Kupci (Sales > Customers, ili Contacts)

| Reference (polje `ref`) | Ime | Email | Napomena |
|---|---|---|---|
| GRADNJA-01 | Gradnja Invest d.o.o. | nabavka@gradnja-invest.rs | kupac |
| MAJSTOR-01 | Majstor Marko SZTR | marko@majstor.rs | kupac |
| URADISAM-01 | Uradi Sam Retail d.o.o. | porudzbine@uradisam.rs | kupac |
| STARI-01 | Stari Kupac d.o.o. | stari@primer.rs | arhiviran (Active = ne) |
| DOBAVLJAC-01 | Dobavljac Alata d.o.o. | racuni@dobavljac.rs | dobavljač, ne kupac |

Važno: polje **Reference** na kontaktu je `res.partner.ref` po kome uvoz traži kupca. Za `DOBAVLJAC-01` ne sme biti `customer_rank > 0` (dovoljno je da nije kupac).

### Proizvodi (Sales > Products)

Unesi 10 proizvoda iz `docs/01-scenario.md` sa šifrom u polju **Internal Reference** (`default_code`), cenom u **Sales Price** (`list_price`, bez PDV), prodajnom jedinicom i PDV-om 20% (porez na prodaju). `AL-1099` unesi kao neaktivan (`Active = ne`).

### Porez i valuta

- Porez: 20% (Sales > Configuration > Taxes), primenjen na sve proizvode.
- Valuta: RSD (ako nije aktivna: Settings > Currencies). Demo cene su u RSD.
- Cenovnik: "Veleprodaja 2026" u RSD, sa istim cenama kao u tabeli (ili samo podrazumevani prodajni cenovnik).

### Email

Email se šalje postojećim Odoo mehanizmom (`mail.template` `sale.email_template_edi_sale`). Za demo bez SMTP-a koristi Odoo "fake email" podešavanje ili MailHog; za pravi rad podesi SMTP u Settings > Technical > Outgoing Mail Servers.

## 2.4 API ključ za uvoz

1. Uloguj se kao admin, otvori profil (gore desno) > **Preferences** > kartica **Account Security**.
2. **New API Key**, naziv `edi-uvoz`, kopiraj ključ (vidi se samo jednom).
3. Sačuvaj ga u okruženje, ne u repo:

```bash
export ODOO_URL=http://127.0.0.1:8069
export ODOO_DB=odoo
export ODOO_API_KEY=...   # ključ iz koraka 2
```

## 2.5 Ručni prolazak kroz porudžbinu (da vidiš ceo tok pre automatizacije)

U Odoo: Sales > Orders > New → kupac Gradnja Invest → dodaj 3 stavke (AL-1001 ×10, AL-1002 ×4, AL-1006 ×6) → Confirm → Create Delivery → Validate → Create Invoice → pošalji fakturu. Ovo je tok koji automatizacija skraćuje na korake 3–4 (unos i potvrda) i email.

## 2.6 Povezivanje uvoza sa pravim Odoo (i provera)

```bash
MOCK_ODOO=0 ODOO_URL=http://127.0.0.1:8069 ODOO_DB=odoo ODOO_API_KEY=... \
  node src/server.js
# drugi terminal:
curl -s http://127.0.0.1:3000/health
curl -s -X POST http://127.0.0.1:3000/api/import \
  -H "Content-Type: application/xml" --data-binary @edi/valid/ORD-2026-000101.xml
```

ili batch:

```bash
MOCK_ODOO=0 ODOO_URL=http://127.0.0.1:8069 ODOO_DB=odoo ODOO_API_KEY=... \
  node src/cli.js --inbox edi/valid --db data/mirror.db --log logs/import.log
```

**Napomena o proveri:** pozivi u `src/odoo/client.js` su napisani prema Odoo 19 External JSON-2 API-ju (metode `search_read`, `create`, `read`, `action_confirm`, `mail.template.send_mail`) i provereni su protiv mock-a sa istim ugovorom. Ponašanje na pravom Odoo 19 nije izmereno u ovom okruženju (Docker nije bio dostupan). Prvi korak na pravoj bazi je test iz `docs/06-test-plan.md`, odeljak "Prvi rad na pravom Odoo": uvezi `edi/valid/ORD-2026-000101.xml` i proveri nalog, potvrdu i email. Ako neki poziv vrati 400/404, ispravi samo `src/odoo/client.js`; validacija i tok su odvojeni i pokriveni testovima.

Primer provere API-ja bez uvoza (ručno u Postman-u):

```
POST http://127.0.0.1:8069/json/2/res.partner/search_read
Authorization: Bearer <kljuc>
X-Odoo-Database: odoo
Content-Type: application/json

{"domain": [["ref", "=", "GRADNJA-01"]], "fields": ["id", "name", "ref", "active", "email", "customer_rank"]}
```

## 2.7 Okruženja

| Podešavanje | Podrazumevano | Značenje |
|---|---|---|
| `MOCK_ODOO` | `1` | `1` = ugrađeni mock Odoo; `0` = pravi Odoo |
| `ODOO_URL` | mock URL | adresa Odoo servera |
| `ODOO_DB` | `odoo` | ime baze |
| `ODOO_API_KEY` | `demo-api-key` | API ključ (za mock je fiksan) |
| `PORT` | `3000` | port HTTP servisa |
| `MIRROR_DB` | nije podešeno | putanja do SQLite ogledala za servis |

## 2.8 Ograničenja mock-a

Mock pokriva samo ono što uvoz koristi: pretraga kupaca i proizvoda, kreiranje i potvrda naloga, čitanje stavki, slanje emaila (upis u "outbox"). Ne pokriva isporuku, fakturu, prava pristupa, poreze van 20% ni stvarne email poruke. Za to služi pravi Odoo.
