-- Porudzbina ne sme imati vise od 50 stavki ni kolicinu vecu od 10000 po stavci.
-- Ocekivano: 0 redova.
SELECT o.order_number, COUNT(l.id) AS line_count, MAX(l.quantity) AS max_qty
FROM sales_order o
JOIN sales_order_line l ON l.order_id = o.id
GROUP BY o.id, o.order_number
HAVING COUNT(l.id) > 50 OR MAX(l.quantity) > 10000;
