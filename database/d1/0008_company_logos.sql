-- Company logos uploaded by employers. Kept in a separate table so the employer profile rebuild in 0007
-- and the profile update path do not have to carry binary data.
CREATE TABLE company_logos (
  company_id TEXT PRIMARY KEY REFERENCES employer_profiles(user_id) ON DELETE CASCADE,
  mime       TEXT NOT NULL,
  content    BLOB NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  CONSTRAINT company_logos_mime_chk CHECK (mime IN ('image/png', 'image/jpeg', 'image/webp')),
  CONSTRAINT company_logos_size_chk CHECK (length(content) BETWEEN 1 AND 307200)
);
CREATE INDEX company_logos_updated_idx ON company_logos (updated_at);
