-- Porudzbina mora imati najmanje jednu stavku.
-- Ocekivano: 0 redova.
SELECT o.order_number
FROM sales_order o
LEFT JOIN sales_order_line l ON l.order_id = o.id
GROUP BY o.id, o.order_number
HAVING COUNT(l.id) = 0;
