-- Isti broj porudzbine se ne sme pojaviti dvaput.
-- Ocekivano: 0 redova.
SELECT order_number, COUNT(*) AS copies
FROM sales_order
GROUP BY order_number
HAVING COUNT(*) > 1;
