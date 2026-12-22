-- Authorized agency account metadata and report review associations.
-- No credentials, cookies, or session tokens are stored. No report submission is automated.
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
CREATE INDEX IF NOT EXISTS idx_agency_accounts_status ON agency_accounts(status);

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
CREATE INDEX IF NOT EXISTS idx_authorizations_account_status ON account_authorizations(account_id, status, expires_at);

CREATE TABLE IF NOT EXISTS report_account_links (
  id TEXT PRIMARY KEY,
  report_id TEXT NOT NULL REFERENCES reports(id),
  account_id TEXT NOT NULL REFERENCES agency_accounts(id),
  authorization_id TEXT NOT NULL REFERENCES account_authorizations(id),
  purpose TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'review_only',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(report_id, account_id)
);
CREATE INDEX IF NOT EXISTS idx_report_account_links_report ON report_account_links(report_id);
