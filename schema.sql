PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS users (
 id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL,
 role TEXT NOT NULL DEFAULT 'customer' CHECK(role IN ('customer','admin')),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS accounts (
 id TEXT PRIMARY KEY, owner_id TEXT NOT NULL REFERENCES users(id),
 label TEXT NOT NULL, profile_url TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS reports (
 id TEXT PRIMARY KEY, owner_id TEXT NOT NULL REFERENCES users(id),
 source_url TEXT NOT NULL, evidence TEXT NOT NULL, category TEXT,
 analysis_json TEXT, complaint_draft TEXT, status TEXT NOT NULL DEFAULT 'under_review',
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_reports_owner_created ON reports(owner_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_accounts_owner ON accounts(owner_id);
