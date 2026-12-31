// Demo master podaci. Isti podaci se unose u Odoo po uputstvu u docs/02-sistem.md.

export const TAX_RATE = 0.2;

export const PARTNERS = [
  { id: 11, ref: 'GRADNJA-01', name: 'Gradnja Invest d.o.o.', email: 'nabavka@gradnja-invest.rs', active: true, customer_rank: 3 },
  { id: 12, ref: 'MAJSTOR-01', name: 'Majstor Marko SZTR', email: 'marko@majstor.rs', active: true, customer_rank: 1 },
  { id: 13, ref: 'URADISAM-01', name: 'Uradi Sam Retail d.o.o.', email: 'porudzbine@uradisam.rs', active: true, customer_rank: 2 },
  // Ovaj kupac je arhiviran u Odoo (active = false) -> E106
  { id: 14, ref: 'STARI-01', name: 'Stari Kupac d.o.o.', email: 'stari@primer.rs', active: false, customer_rank: 1 },
  // Dobavljac, nije kupac (customer_rank = 0) -> E106
  { id: 15, ref: 'DOBAVLJAC-01', name: 'Dobavljac Alata d.o.o.', email: 'racuni@dobavljac.rs', active: true, customer_rank: 0 },
];

export const PRODUCTS = [
  { id: 101, code: 'AL-1001', name: 'Cekic 500 g', price: 850.0, active: true, saleOk: true },
  { id: 102, code: 'AL-1002', name: 'Odvijac set 6 kom', price: 1200.0, active: true, saleOk: true },
  { id: 103, code: 'AL-1003', name: 'Kljuc francuski 250 mm', price: 1450.0, active: true, saleOk: true },
  { id: 104, code: 'AL-1004', name: 'Busilica 750 W', price: 9800.0, active: true, saleOk: true },
  { id: 105, code: 'AL-1005', name: 'Brusilica 900 W', price: 11200.0, active: true, saleOk: true },
  { id: 106, code: 'AL-1006', name: 'Metar 5 m', price: 420.0, active: true, saleOk: true },
  { id: 107, code: 'AL-1007', name: 'Nivo 60 cm', price: 1100.0, active: true, saleOk: true },
  { id: 108, code: 'AL-1008', name: 'Zastitne rukavice (par)', price: 350.0, active: true, saleOk: true },
  { id: 109, code: 'AL-1009', name: 'Set burgija 10 kom', price: 2400.0, active: true, saleOk: true },
  { id: 110, code: 'AL-1010', name: 'Produzni kabl 5 m', price: 1600.0, active: true, saleOk: true },
  // Neaktivan proizvod -> E107
  { id: 199, code: 'AL-1099', name: 'Stari model (neaktivan)', price: 500.0, active: false, saleOk: true },
];

// XML id sablona potvrde porudzbine u Odoo Community (modul sale)
export const EMAIL_TEMPLATE_XMLID = { module: 'sale', name: 'email_template_edi_sale' };
