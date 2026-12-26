-- One column per form field, in the order of public/fields.js.
CREATE TABLE accessions (
  accession_no TEXT PRIMARY KEY,
  collection_code TEXT NOT NULL DEFAULT '',
  date_received TEXT NOT NULL DEFAULT '',
  received_by TEXT NOT NULL DEFAULT '',
  source_name TEXT NOT NULL DEFAULT '',
  method TEXT NOT NULL DEFAULT '',
  immediate_source TEXT NOT NULL DEFAULT '',
  custodial_history TEXT NOT NULL DEFAULT '',
  prior_location TEXT NOT NULL DEFAULT '',
  order_received TEXT NOT NULL DEFAULT '',
  extent_received TEXT NOT NULL DEFAULT '',
  formats_included TEXT NOT NULL DEFAULT '',
  av_extent TEXT NOT NULL DEFAULT '',
  digital_carriers TEXT NOT NULL DEFAULT '',
  temp_location TEXT NOT NULL DEFAULT '',
  condition_on_arrival TEXT NOT NULL DEFAULT '',
  condition_notes TEXT NOT NULL DEFAULT '',
  stabilization TEXT NOT NULL DEFAULT '',
  deed_of_gift TEXT NOT NULL DEFAULT '',
  initial_access TEXT NOT NULL DEFAULT '',
  donor_restrictions TEXT NOT NULL DEFAULT '',
  use_restrictions TEXT NOT NULL DEFAULT '',
  appraisal_notes TEXT NOT NULL DEFAULT '',
  packing_decisions TEXT NOT NULL DEFAULT '',
  survey_notes TEXT NOT NULL DEFAULT '',
  privacy_concerns TEXT NOT NULL DEFAULT '',
  rating_condition TEXT NOT NULL DEFAULT '',
  rating_housing TEXT NOT NULL DEFAULT '',
  rating_physical_access TEXT NOT NULL DEFAULT '',
  rating_intellectual_access TEXT NOT NULL DEFAULT '',
  rating_research_value TEXT NOT NULL DEFAULT '',
  open_after_accession TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL,
  stage_path TEXT NOT NULL DEFAULT '',
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_by TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE bulk_inventories (
  accession_no TEXT PRIMARY KEY REFERENCES accessions (accession_no),
  box_count TEXT NOT NULL DEFAULT '',
  rough_extent TEXT NOT NULL DEFAULT '',
  overall_condition TEXT NOT NULL DEFAULT '',
  priority TEXT NOT NULL DEFAULT '',
  formats_seen TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  counted_by TEXT NOT NULL DEFAULT '',
  date_counted TEXT NOT NULL DEFAULT '',
  updated_by TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE boxes (
  container_id TEXT PRIMARY KEY,
  accession_no TEXT NOT NULL REFERENCES accessions (accession_no),
  collection_code TEXT NOT NULL,
  box_no TEXT NOT NULL DEFAULT '',
  sub_collection TEXT NOT NULL DEFAULT '',
  site TEXT NOT NULL DEFAULT '',
  shelf_location TEXT NOT NULL DEFAULT '',
  container_type TEXT NOT NULL DEFAULT '',
  main_format TEXT NOT NULL DEFAULT '',
  date_earliest TEXT NOT NULL DEFAULT '',
  date_latest TEXT NOT NULL DEFAULT '',
  quantity TEXT NOT NULL DEFAULT '',
  counted_as TEXT NOT NULL DEFAULT '',
  contents_summary TEXT NOT NULL DEFAULT '',
  arrangement_found TEXT NOT NULL DEFAULT '',
  condition TEXT NOT NULL DEFAULT '',
  hazards TEXT NOT NULL DEFAULT '',
  access_limit TEXT NOT NULL DEFAULT '',
  staff_flag TEXT NOT NULL DEFAULT '',
  listing_method TEXT NOT NULL DEFAULT '',
  inventoried_by TEXT NOT NULL DEFAULT '',
  date_inventoried TEXT NOT NULL DEFAULT '',
  box_stage TEXT NOT NULL DEFAULT '',
  updated_by TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX boxes_accession ON boxes (accession_no);
CREATE INDEX boxes_collection ON boxes (collection_code);

CREATE TABLE accession_log (
  id TEXT PRIMARY KEY,
  accession_no TEXT NOT NULL REFERENCES accessions (accession_no),
  at TEXT NOT NULL,
  action TEXT NOT NULL,
  notes TEXT NOT NULL,
  "by" TEXT NOT NULL
);
CREATE INDEX log_accession ON accession_log (accession_no, at);
