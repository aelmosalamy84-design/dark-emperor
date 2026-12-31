-- DARK EMPEROR API compatibility migration.
-- board_key is already added by 0002_shared_report_boards.sql in the deployed D1.
-- Keep this migration safe for databases where agency tables may already exist.
PRAGMA foreign_keys = ON;

CREATE INDEX IF NOT EXISTS idx_reports_board_created
  ON reports(board_key, created_at DESC);

CREATE TABLE IF NOT EXISTS agency_accounts (
  id TEXT PRIMARY KEY,
  platform TEXT NOT NULL DEFAULT 'tiktok',
  username TEXT NOT NULL,
  platform_account_id TEXT,
  owner_label TEXT NOT NULL,
  agency_label TEXT,
  status TEXT NOT NULL DEFAULT 'pending_authorization',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_agency_accounts_created
  ON agency_accounts(created_at DESC);

CREATE TABLE IF NOT EXISTS account_authorizations (
  id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL REFERENCES agency_accounts(id) ON DELETE CASCADE,
  scope_text TEXT NOT NULL,
  starts_at TEXT,
  expires_at TEXT,
  status TEXT NOT NULL DEFAULT 'active',
  consent_reference TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_account_authorizations_active
  ON account_authorizations(account_id, status, expires_at);

CREATE TABLE IF NOT EXISTS report_account_links (
  id TEXT PRIMARY KEY,
  report_id TEXT NOT NULL REFERENCES reports(id) ON DELETE CASCADE,
  account_id TEXT NOT NULL REFERENCES agency_accounts(id) ON DELETE CASCADE,
  authorization_id TEXT NOT NULL REFERENCES account_authorizations(id),
  purpose TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'review_only',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_report_account_links_report
  ON report_account_links(report_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_report_account_links_account
  ON report_account_links(account_id, created_at DESC);
