-- Nijedna stavka ne sme imati cenu <= 0.
-- Ocekivano: 0 redova.
SELECT l.id, o.order_number, l.product_code, l.unit_price
FROM sales_order_line l
JOIN sales_order o ON o.id = l.order_id
WHERE l.unit_price <= 0;
