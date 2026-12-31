-- Odbijena porudzbina ne sme postojati u sales_order.
-- Ocekivano: 0 redova.
SELECT i.order_number, i.error_codes, o.id AS order_id
FROM import_log i
JOIN sales_order o ON o.order_number = i.order_number
WHERE i.status = 'rejected';
