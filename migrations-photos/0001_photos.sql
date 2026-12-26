-- Small reference photos (shrunk in the browser), kept apart so they never crowd out the records.
CREATE TABLE photos (
  id TEXT PRIMARY KEY,
  parent_id TEXT NOT NULL,
  name TEXT NOT NULL,
  data TEXT NOT NULL,
  added_by TEXT NOT NULL,
  added_at TEXT NOT NULL
);
CREATE INDEX photos_parent ON photos (parent_id, added_at);
