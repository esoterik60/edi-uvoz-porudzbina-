-- Stavke uvezene porudzbine ORD-2026-000101.
-- Ocekivano: 3 reda: AL-1001 x10 @850, AL-1002 x4 @1200, AL-1006 x6 @420.
SELECT pp.default_code AS product_code,
       sol.product_uom_qty AS quantity,
       sol.price_unit,
       sol.price_subtotal
FROM sale_order so
JOIN sale_order_line sol ON sol.order_id = so.id
JOIN product_product pp ON pp.id = sol.product_id
WHERE so.client_order_ref = 'ORD-2026-000101'
ORDER BY sol.id;
