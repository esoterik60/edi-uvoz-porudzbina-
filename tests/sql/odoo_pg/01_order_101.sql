-- Provera uvezene porudzbine ORD-2026-000101 u pravoj Odoo PostgreSQL bazi.
-- Ocekivano: state = 'sale', amount_untaxed = 15820.00, amount_tax = 3164.00, amount_total = 18984.00,
-- date_order = 2026-12-28, commitment_date = 2027-01-05, partner = Gradnja Invest d.o.o.
SELECT so.name,
       so.client_order_ref,
       so.state,
       so.date_order,
       so.commitment_date,
       rp.name AS customer,
       so.amount_untaxed,
       so.amount_tax,
       so.amount_total
FROM sale_order so
JOIN res_partner rp ON rp.id = so.partner_id
WHERE so.client_order_ref = 'ORD-2026-000101';
