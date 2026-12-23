-- The site's own behaviour events (owner-accounts.md, Events): what the kit's
-- helper posts to /api/_site/events, and the Worker's own purchase rows.
CREATE TABLE IF NOT EXISTS shipsite_events (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  path TEXT NOT NULL,
  props TEXT NOT NULL DEFAULT '{}',
  occurred_at TEXT NOT NULL,
  sid TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS shipsite_events_name_at ON shipsite_events (name, occurred_at);
CREATE INDEX IF NOT EXISTS shipsite_events_at ON shipsite_events (occurred_at);
