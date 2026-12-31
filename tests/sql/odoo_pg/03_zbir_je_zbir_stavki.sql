-- Svaka EDI porudzbina: amount_untaxed = zbir (kolicina * cena) stavki.
-- Ocekivano: 0 redova.
SELECT so.name, so.client_order_ref, so.amount_untaxed, SUM(sol.product_uom_qty * sol.price_unit) AS line_sum
FROM sale_order so
JOIN sale_order_line sol ON sol.order_id = so.id
WHERE so.origin = 'EDI'
GROUP BY so.id, so.name, so.client_order_ref, so.amount_untaxed
HAVING ABS(so.amount_untaxed - SUM(sol.product_uom_qty * sol.price_unit)) > 0.01;
