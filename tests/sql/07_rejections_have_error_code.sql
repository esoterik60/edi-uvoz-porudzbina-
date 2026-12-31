-- Svaki odbijen ili neuspesan uvoz mora imati bar jedan kod greske.
-- Ocekivano: 0 redova.
SELECT id, file_name, status, error_codes
FROM import_log
WHERE status IN ('rejected', 'error')
  AND (error_codes IS NULL OR error_codes = '');
