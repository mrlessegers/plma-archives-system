-- Photo indexing: organizations apart from people, the presidential administration, and notes.
ALTER TABLE catalog ADD COLUMN organizations TEXT NOT NULL DEFAULT '';
ALTER TABLE catalog ADD COLUMN administration TEXT NOT NULL DEFAULT '';
ALTER TABLE catalog ADD COLUMN notes TEXT NOT NULL DEFAULT '';
