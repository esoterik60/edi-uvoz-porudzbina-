-- 1) Sve EDI porudzbine moraju biti potvrdjene (state = 'sale').
-- Ocekivano: 0 redova.
SELECT so.name, so.client_order_ref, so.state
FROM sale_order so
WHERE so.origin = 'EDI' AND so.state <> 'sale';

-- 2) Isti client_order_ref ne sme postojati dvaput.
-- Ocekivano: 0 redova.
SELECT client_order_ref, COUNT(*) AS copies
FROM sale_order
WHERE client_order_ref IS NOT NULL
GROUP BY client_order_ref
HAVING COUNT(*) > 1;

-- 3) Zbirna kolicina po proizvodu (izvestaj, nije prekrsaj) - za UAT-10 proveru.
SELECT pp.default_code AS product_code, SUM(sol.product_uom_qty) AS total_qty
FROM sale_order so
JOIN sale_order_line sol ON sol.order_id = so.id
JOIN product_product pp ON pp.id = sol.product_id
WHERE so.origin = 'EDI'
GROUP BY pp.default_code
ORDER BY pp.default_code;
