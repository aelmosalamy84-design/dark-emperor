-- Shared D1 compatibility: keep Pages customer reports isolated from Worker intake reports.
-- Safe additive migration; existing reports and customer data are not altered.
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS emperor_reports (
  id TEXT PRIMARY KEY,
  customer_id TEXT REFERENCES customers(id),
  report_type TEXT NOT NULL,
  subject_ref TEXT,
  status TEXT NOT NULL DEFAULT 'queued',
  result_json TEXT,
  board_key TEXT NOT NULL DEFAULT 'dark_emperor',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_emperor_reports_board_created
  ON emperor_reports(board_key, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_emperor_reports_customer_created
  ON emperor_reports(customer_id, created_at DESC);

CREATE TABLE IF NOT EXISTS emperor_report_account_links (
  id TEXT PRIMARY KEY,
  report_id TEXT NOT NULL REFERENCES emperor_reports(id) ON DELETE CASCADE,
  account_id TEXT NOT NULL REFERENCES agency_accounts(id) ON DELETE CASCADE,
  authorization_id TEXT NOT NULL REFERENCES account_authorizations(id),
  purpose TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'review_only',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_emperor_report_links_report
  ON emperor_report_account_links(report_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_emperor_report_links_account
  ON emperor_report_account_links(account_id, created_at DESC);

CREATE TABLE IF NOT EXISTS ops_health_checks (
  id TEXT PRIMARY KEY,
  service TEXT NOT NULL,
  status TEXT NOT NULL,
  database_status TEXT NOT NULL,
  details_json TEXT,
  checked_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_ops_health_checked
  ON ops_health_checks(checked_at DESC);
