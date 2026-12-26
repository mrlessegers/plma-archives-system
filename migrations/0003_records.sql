-- Everything below and around the box: folder and item lists, plans, preservation, digitization, job orders, volunteers,
-- guides, locations, researchers and requests. "kind" says which; "parent" is what it hangs on; "data" holds the answers.
CREATE TABLE records (
  kind TEXT NOT NULL,
  id TEXT NOT NULL,
  parent TEXT NOT NULL DEFAULT '',
  data TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  PRIMARY KEY (kind, id)
);
CREATE INDEX records_parent ON records (kind, parent);

ALTER TABLE catalog ADD COLUMN people TEXT NOT NULL DEFAULT '';
ALTER TABLE catalog ADD COLUMN source_id TEXT NOT NULL DEFAULT '';
