-- 1) Email potvrde je nastao za porudzbinu ORD-2026-000101.
-- Ocekivano: bar 1 red (subject i primaoci zavise od jezika i sablona u bazi).
SELECT m.id, m.subject, m.email_to, m.state, m.create_date
FROM mail_mail m
JOIN mail_message msg ON msg.id = m.mail_message_id
JOIN sale_order so ON so.id = msg.res_id AND msg.model = 'sale.order'
WHERE so.client_order_ref = 'ORD-2026-000101'
ORDER BY m.id DESC;

-- 2) Broj porudzbina po statusu (izvestaj za dnevni pregled).
SELECT state, COUNT(*) AS orders
FROM sale_order
WHERE origin = 'EDI'
GROUP BY state;
