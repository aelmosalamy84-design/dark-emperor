-- Index for report intake and status dashboards.
CREATE INDEX IF NOT EXISTS idx_reports_status_created ON reports(status, created_at DESC);
