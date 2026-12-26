-- Descriptions (stage 6). One column per form field, in the order of public/fields.js.
-- "published" keeps the last approved wording; only that reaches the collection pages.
CREATE TABLE catalog (
  objectid TEXT PRIMARY KEY,
  part_of TEXT NOT NULL DEFAULT '',
  collection_code TEXT NOT NULL,
  identifier TEXT NOT NULL,
  level TEXT NOT NULL DEFAULT '',
  record_code TEXT NOT NULL DEFAULT '',
  record_type TEXT NOT NULL DEFAULT '',
  title TEXT NOT NULL DEFAULT '',
  date TEXT NOT NULL DEFAULT '',
  date_estimated TEXT NOT NULL DEFAULT '',
  bulk_dates TEXT NOT NULL DEFAULT '',
  extent TEXT NOT NULL DEFAULT '',
  creator TEXT NOT NULL DEFAULT '',
  archival_history TEXT NOT NULL DEFAULT '',
  bio_history TEXT NOT NULL DEFAULT '',
  abstract TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  arrangement TEXT NOT NULL DEFAULT '',
  subject TEXT NOT NULL DEFAULT '',
  location TEXT NOT NULL DEFAULT '',
  access_level TEXT NOT NULL DEFAULT '',
  restriction_end TEXT NOT NULL DEFAULT '',
  restriction_reason TEXT NOT NULL DEFAULT '',
  rightsstatement TEXT NOT NULL DEFAULT '',
  rights TEXT NOT NULL DEFAULT '',
  language TEXT NOT NULL DEFAULT '',
  condition TEXT NOT NULL DEFAULT '',
  sheet_id TEXT NOT NULL DEFAULT '',
  frame_no TEXT NOT NULL DEFAULT '',
  legacy_id TEXT NOT NULL DEFAULT '',
  current_location TEXT NOT NULL DEFAULT '',
  digitization_status TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL,
  published TEXT NOT NULL DEFAULT '',
  updated_by TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX catalog_part_of ON catalog (part_of);

CREATE TABLE catalog_log (
  id TEXT PRIMARY KEY,
  objectid TEXT NOT NULL REFERENCES catalog (objectid),
  at TEXT NOT NULL,
  action TEXT NOT NULL,
  notes TEXT NOT NULL,
  "by" TEXT NOT NULL
);
CREATE INDEX catalog_log_objectid ON catalog_log (objectid, at);
