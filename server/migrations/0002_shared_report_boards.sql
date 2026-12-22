-- Shared reporting layer for both DARK EMPEROR report boards.
-- Both boards use the existing DARK EMPEROR CORE D1 database and reports table.
ALTER TABLE reports ADD COLUMN board_key TEXT NOT NULL DEFAULT 'dark_emperor';
CREATE INDEX IF NOT EXISTS idx_reports_board_created ON reports(board_key, created_at DESC);

-- Register the two internal boards. These are registry entries, not external TikTok integrations.
INSERT OR IGNORE INTO data_sources (id, name, category, endpoint, enabled, access_type)
VALUES
  ('source-dark-emperor-reports', 'DARK EMPEROR Reports Board', 'internal', NULL, 1, 'internal'),
  ('source-dark-reports-pro', 'DARK REPORTS PRO Board', 'internal', NULL, 1, 'internal');
