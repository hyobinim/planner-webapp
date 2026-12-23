-- One row per cryptographically verified account. CAS revision prevents lost updates.
CREATE TABLE IF NOT EXISTS planner_snapshots (
  owner TEXT PRIMARY KEY,
  revision INTEGER NOT NULL CHECK(revision >= 1),
  payload TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
