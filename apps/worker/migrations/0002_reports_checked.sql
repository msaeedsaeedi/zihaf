-- SPDX-License-Identifier: GPL-2.0-only
-- When the triage job last asked GitHub about a report's issue (#151, App. B).
-- The job asks about the least recently checked first, so issues that stay
-- open go to the back and newer ones are reached. NULL: never asked.
ALTER TABLE reports ADD COLUMN checked TEXT;
