-- Subject headings on descriptions. The lists themselves are kept only in the Google Sheet so far.
ALTER TABLE catalog ADD COLUMN theme TEXT NOT NULL DEFAULT '';
ALTER TABLE catalog ADD COLUMN sub_theme TEXT NOT NULL DEFAULT '';
ALTER TABLE catalog ADD COLUMN lcsh TEXT NOT NULL DEFAULT '';
ALTER TABLE catalog ADD COLUMN wanted TEXT NOT NULL DEFAULT '';
