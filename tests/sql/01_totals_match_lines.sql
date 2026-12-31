-- Svaka uvezena porudzbina: ukupan iznos = zbir (kolicina * cena) stavki.
-- Ocekivano: 0 redova.
SELECT o.order_number, o.total, ROUND(SUM(l.quantity * l.unit_price), 2) AS line_sum
FROM sales_order o
JOIN sales_order_line l ON l.order_id = o.id
GROUP BY o.id, o.order_number, o.total
HAVING ABS(o.total - ROUND(SUM(l.quantity * l.unit_price), 2)) > 0.005;
