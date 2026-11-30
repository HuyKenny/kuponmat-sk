-- 30. 11. 2026: hreflang cluster CZ + SK + PL. `alts` = JSON [{"lang":"pl-PL","href":"https://rabatmat.pl/sklep/x/"}] — ostatní členy
-- clusteru kromě CZ (cz_url) a této stránky. Každá stránka clusteru musí uvádět všechny členy + x-default (české URL).
ALTER TABLE hreflang_pairs ADD COLUMN alts TEXT;
