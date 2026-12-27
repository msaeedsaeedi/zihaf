-- SPDX-License-Identifier: GPL-2.0-only
-- Set while a report's text is cleared here but its triage issue's body may
-- still hold it (ADR-050, App. B): the time the report was sent, or the time
-- GitHub last refused the edit, so a refused one goes behind the others.
-- NULL: no edit is owed.
ALTER TABLE reports ADD COLUMN uncleared TEXT;
