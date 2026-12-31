-- Svaka porudzbina ciji log kaze "imported" mora biti u statusu sale (potvrdjena).
-- Ocekivano: 0 redova.
SELECT i.order_number, o.state, i.status
FROM import_log i
LEFT JOIN sales_order o ON o.order_number = i.order_number
WHERE i.status = 'imported'
  AND (o.id IS NULL OR o.state <> 'sale');
