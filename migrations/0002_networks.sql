-- Reference data: affiliate networks and the (shared CZ) publisher accounts as of 2026-10-15.
-- Statuses reflect what was verified against the live APIs on that day (docs/AFFILIATE-INTEGRATIONS.md).
-- Secrets are NOT here — only the names of Worker secrets the import Worker reads.

INSERT INTO networks (id, name, status, link_hosts, subid_param, docs_url, notes) VALUES
  ('ehub', 'eHUB', 'active', '["ehub.cz"]', NULL, 'https://ehub.cz/', 'API v3 vouchers + campaigns; deeplink click.php?…&desturl='),
  ('cj', 'CJ Affiliate', 'active', '["dpbolvw.net","anrdoezrs.net","kqzyfj.com","jdoqocy.com","tkqlhce.com","emjcd.com","ftjcfx.com","afcyhf.com"]', 'sid', 'https://developers.cj.com/', 'link-search v2 (XML); deeplink ?url='),
  ('affiliateport', 'AffiliatePort / AffiliateClub', 'active', '["affiliateport.eu","affiliateport.com","scaletrk.com"]', NULL, NULL, 'public coupon feed board.affiliateclub.cz; tracking link ignores url='),
  ('affial', 'Affial (PAP)', 'unverified', '["affial.com"]', NULL, NULL, 'XML feed kupony_feed.xml; tracking params a_aid/a_bid'),
  ('dognet', 'Dognet', 'unverified', '["go.dognet.com","dognet.com","dognet.sk","dognet.cz"]', NULL, 'https://api.app.dognet.com/', 'channel KupónMat is registered for kuponmat.cz only (7 SK campaigns joined)');

INSERT INTO network_accounts (network_id, label, publisher_ref, secret_names, site_registered_sk, status, notes) VALUES
  ('ehub', 'shared-cz-publisher', NULL, '["EHUB_PUBLISHER_ID","EHUB_API_KEY"]', 0, 'active', 'shared with kuponmat.cz and other portfolio sites; no SK sub-ID'),
  ('cj', 'shared-cz-website', NULL, '["CJ_API_KEY","CJ_WEBSITE_ID"]', 0, 'active', 'CID shared with kakapo/uverko; links carry the kuponmat.cz website PID'),
  ('affiliateport', 'public-feed', '5453', '[]', 0, 'active', 'partner id 5453 (kuponmat.cz)'),
  ('affial', 'public-feed', NULL, '["AFFIAL_AID"]', 0, 'unverified', 'feed has no tracking links; a_aid appended by adapter'),
  ('dognet', 'channel-kuponmat-cz', NULL, '["DOGNET_EMAIL","DOGNET_PASSWORD","DOGNET_CHANNEL_CODE"]', 0, 'unverified', 'needs an own SK ad channel for kuponmat.sk');

INSERT INTO import_sources (id, network_id, account_id, market, enabled, interval_min, notes)
SELECT 'ehub-sk', 'ehub', id, 'sk', 1, 360, 'valid vouchers of SK campaigns' FROM network_accounts WHERE network_id = 'ehub';
INSERT INTO import_sources (id, network_id, account_id, market, enabled, interval_min, notes)
SELECT 'cj-sk', 'cj', id, 'sk', 1, 360, 'coupon/free-shipping links targeted at SK' FROM network_accounts WHERE network_id = 'cj';
INSERT INTO import_sources (id, network_id, account_id, market, enabled, interval_min, notes)
SELECT 'affiliateport-sk', 'affiliateport', id, 'sk', 1, 360, 'public feed, locale=sk' FROM network_accounts WHERE network_id = 'affiliateport';
INSERT INTO import_sources (id, network_id, account_id, market, enabled, interval_min, notes)
SELECT 'affial-sk', 'affial', id, 'sk', 1, 720, 'XML feed, locale=sk' FROM network_accounts WHERE network_id = 'affial';
INSERT INTO import_sources (id, network_id, account_id, market, enabled, interval_min, notes)
SELECT 'dognet-sk', 'dognet', id, 'sk', 0, 720, 'disabled until kuponmat.sk has its own Dognet channel' FROM network_accounts WHERE network_id = 'dognet';
