-- Complete schema required by the current DARK EMPEROR API.
-- Safe to apply to an existing D1 database; all additions are idempotent.

ALTER TABLE reports ADD COLUMN board_key TEXT NOT NULL DEFAULT 'dark_emperor';
CREATE INDEX IF NOT EXISTS idx_reports_board_created ON reports(board_key, created_at);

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
CREATE INDEX IF NOT EXISTS idx_agency_accounts_created ON agency_accounts(created_at);

CREATE TABLE IF NOT EXISTS account_authorizations (
  id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL REFERENCES agency_accounts(id),
  scope_text TEXT NOT NULL,
  starts_at TEXT,
  expires_at TEXT,
  status TEXT NOT NULL DEFAULT 'active',
  consent_reference TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_account_authorizations_account ON account_authorizations(account_id, status, created_at);

CREATE TABLE IF NOT EXISTS report_account_links (
  id TEXT PRIMARY KEY,
  report_id TEXT NOT NULL REFERENCES reports(id),
  account_id TEXT NOT NULL REFERENCES agency_accounts(id),
  authorization_id TEXT NOT NULL REFERENCES account_authorizations(id),
  purpose TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'review_only',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_report_account_links_report ON report_account_links(report_id, created_at);
