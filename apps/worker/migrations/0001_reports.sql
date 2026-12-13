-- SPDX-License-Identifier: GPL-2.0-only
-- Operational data (WP-API-01, §7 "Operational data", App. B): reports and
-- an audit log. No IP addresses, user agents or identifiers of people.
-- Times are ISO 8601 UTC strings.
CREATE TABLE reports (
  id TEXT PRIMARY KEY,
  time TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('word', 'line', 'metre', 'islah', 'other')),
  -- The input text, the word and the note: only with consent (FR-REP-02, QR-10).
  text TEXT,
  word TEXT,
  expected TEXT,
  note TEXT,
  engine_version TEXT NOT NULL,
  lexicon_version TEXT NOT NULL,
  catalogue_version TEXT NOT NULL,
  g2p_version TEXT,
  config_hash TEXT NOT NULL,
  -- The engine's result without any text: levels, metre IDs, weights (JSON).
  output TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'new'
    CHECK (status IN ('new', 'triaged', 'fixed', 'wont_fix', 'duplicate')),
  resolution TEXT,
  issue INTEGER,
  updated TEXT NOT NULL,
  consent INTEGER NOT NULL CHECK (consent IN (0, 1)),
  CHECK ((text IS NULL AND word IS NULL AND note IS NULL) OR consent = 1)
);
CREATE INDEX reports_untriaged ON reports (issue, time);

CREATE TABLE audit_log (
  id TEXT PRIMARY KEY,
  time TEXT NOT NULL,
  actor TEXT NOT NULL,
  action TEXT NOT NULL,
  target TEXT,
  detail TEXT
);
