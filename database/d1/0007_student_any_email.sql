-- Students may register with ANY e-mail address (not only @sdu.edu.kz): relax users_student_rules_chk.
-- SQLite cannot alter a CHECK constraint, so the users table is rebuilt. Dropping users would fire ON DELETE CASCADE / SET NULL
-- in every dependent table (D1 cannot switch foreign keys off, and defer_foreign_keys does NOT stop cascades), so every dependent
-- table is first copied to a _bak_ table and restored after the rebuild. The column lists were generated from the schema after 0006.
PRAGMA defer_foreign_keys = on;

-- 1) back up every table that the DROP of users would touch
CREATE TABLE _bak_student_profiles AS SELECT user_id, name, surname, city_key, city_other, major_key, year_of_study, gpa, graduation_date, interest_area, relocation, interests, created_at, updated_at, interest_other FROM student_profiles;
CREATE TABLE _bak_employer_profiles AS SELECT user_id, company_name, company_lc, bin, industry_key, size_key, city_key, city_other, contact_name, contact_surname, position, website, description, created_at, updated_at, review_status, rejection_reason, reviewed_by, reviewed_at, industry_other FROM employer_profiles;
CREATE TABLE _bak_student_skills AS SELECT user_id, skill_id FROM student_skills;
CREATE TABLE _bak_email_verifications AS SELECT id, user_id, purpose, code_hash, expires_at, attempts, consumed_at, created_at FROM email_verifications;
CREATE TABLE _bak_sessions AS SELECT id, user_id, token_hash, remember, user_agent, created_at, expires_at FROM sessions;
CREATE TABLE _bak_cvs AS SELECT user_id, filename, mime, size_bytes, content, storage_key, text_content, extracted_skills, experience_years, experience_items, uploaded_at FROM cvs;
CREATE TABLE _bak_vacancies AS SELECT id, employer_id, title, title_lc, description, description_lc, kind, industry_key, city_key, city_other, work_format, min_gpa, deadline, salary_min, salary_max, status, published_at, created_at, updated_at, industry_other, publish_requested_at FROM vacancies;
CREATE TABLE _bak_vacancy_skills AS SELECT vacancy_id, skill_id FROM vacancy_skills;
CREATE TABLE _bak_matches AS SELECT vacancy_id, student_id, percent, created_at FROM matches;
CREATE TABLE _bak_applications AS SELECT id, vacancy_id, student_id, status, match_percent, cover_note, created_at, updated_at FROM applications;
CREATE TABLE _bak_application_events AS SELECT id, application_id, status, created_at FROM application_events;
CREATE TABLE _bak_favorites AS SELECT user_id, vacancy_id, created_at FROM favorites;
CREATE TABLE _bak_resumes AS SELECT user_id, source, about, courses, inferred_skills, updated_at FROM resumes;
CREATE TABLE _bak_invitations AS SELECT vacancy_id, student_id, created_at FROM invitations;
CREATE TABLE _bak_saved_searches AS SELECT id, user_id, name, filters, created_at FROM saved_searches;
CREATE TABLE _bak_saved_search_hits AS SELECT search_id, vacancy_id, created_at FROM saved_search_hits;
CREATE TABLE _bak_vacancy_views AS SELECT vacancy_id, student_id, day FROM vacancy_views;
CREATE TABLE _bak_audit_log AS SELECT id, actor_id, actor_role, action, target_type, target_id, meta, created_at FROM audit_log;
CREATE TABLE _bak_notification_prefs AS SELECT user_id, email_digest, email_instant, updated_at FROM notification_prefs;
CREATE TABLE _bak_telegram_links AS SELECT user_id, chat_id, enabled, linked_at FROM telegram_links;
CREATE TABLE _bak_telegram_link_tokens AS SELECT token_hash, user_id, expires_at FROM telegram_link_tokens;
CREATE TABLE _bak_resume_docs AS SELECT id, user_id, title, template, language, data, version, public_slug, public_contact, created_at, updated_at FROM resume_docs;
CREATE TABLE _bak_resume_versions AS SELECT doc_id, version, template, data, created_at FROM resume_versions;
CREATE TABLE _bak_student_embeddings AS SELECT user_id, model, dim, vec, content_hash, updated_at FROM student_embeddings;
CREATE TABLE _bak_vacancy_embeddings AS SELECT vacancy_id, model, dim, vec, content_hash, updated_at FROM vacancy_embeddings;
CREATE TABLE _bak_application_messages AS SELECT id, application_id, sender_id, body, created_at, read_at FROM application_messages;
CREATE TABLE _bak_interviews AS SELECT id, application_id, proposed_by, starts_at, duration_min, format, location, note, status, created_at, updated_at FROM interviews;
CREATE TABLE _bak_avatars AS SELECT user_id, mime, content, updated_at FROM avatars;
CREATE TABLE _bak_notifications AS SELECT id, user_id, kind, params, link, read_at, created_at, emailed_at, email_attempts, email_claimed_at, tg_sent_at, tg_attempts, tg_claimed_at FROM notifications;
CREATE TABLE _bak_cv_chunks AS SELECT user_id, seq, data FROM cv_chunks;

-- 2) rebuild users with the relaxed CHECK
CREATE TABLE users_new (
  id                 TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(4))||'-'||hex(randomblob(2))||'-4'||substr(hex(randomblob(2)),2)||'-'||substr('89ab',abs(random())%4+1,1)||substr(hex(randomblob(2)),2)||'-'||hex(randomblob(6)))),
  role               TEXT NOT NULL,
  student_id         TEXT,
  email              TEXT NOT NULL,
  phone              TEXT,
  password_hash      TEXT NOT NULL,
  status             TEXT NOT NULL DEFAULT 'unverified',
  preferred_language TEXT NOT NULL DEFAULT 'en',
  failed_login_count INTEGER NOT NULL DEFAULT 0,
  locked_until       TEXT,
  ai_consent_at      TEXT,
  last_digest_at     TEXT,
  created_at         TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at         TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  CONSTRAINT users_student_id_uq UNIQUE (student_id),
  CONSTRAINT users_email_uq      UNIQUE (email),
  CONSTRAINT users_phone_uq      UNIQUE (phone),
  CONSTRAINT users_role_chk      CHECK (role IN ('student', 'employer', 'admin')),
  CONSTRAINT users_status_chk    CHECK (status IN ('unverified', 'active', 'pending', 'blocked')),
  CONSTRAINT users_language_chk  CHECK (preferred_language IN ('en', 'ru', 'kk')),
  CONSTRAINT users_failed_chk    CHECK (failed_login_count >= 0),
  CONSTRAINT users_email_lower_chk CHECK (email = lower(email) AND length(email) <= 254 AND email NOT LIKE '% %'),
  CONSTRAINT users_student_id_format_chk CHECK (student_id IS NULL OR (length(student_id) = 9 AND student_id NOT GLOB '*[^0-9]*')),
  CONSTRAINT users_phone_format_chk CHECK (phone IS NULL OR (length(phone) = 12 AND phone GLOB '+77[0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9]')),
  CONSTRAINT users_student_rules_chk CHECK (
    (role = 'student' AND student_id IS NOT NULL AND email LIKE '%_@_%._%' AND email NOT LIKE '%..%' AND status <> 'pending')
    OR (role <> 'student' AND student_id IS NULL))
);
INSERT INTO users_new (id, role, student_id, email, phone, password_hash, status, preferred_language, failed_login_count, locked_until, ai_consent_at, last_digest_at, created_at, updated_at) SELECT id, role, student_id, email, phone, password_hash, status, preferred_language, failed_login_count, locked_until, ai_consent_at, last_digest_at, created_at, updated_at FROM users;
DROP TABLE users;
ALTER TABLE users_new RENAME TO users;
CREATE TRIGGER users_updated_at AFTER UPDATE ON users FOR EACH ROW WHEN NEW.updated_at = OLD.updated_at BEGIN UPDATE users SET updated_at = (strftime('%Y-%m-%dT%H:%M:%fZ','now')) WHERE id = NEW.id; END;

-- 3) restore dependent tables (children first for the wipe, parents first for the reload)
DELETE FROM cv_chunks;
DELETE FROM notifications;
DELETE FROM avatars;
DELETE FROM interviews;
DELETE FROM application_messages;
DELETE FROM vacancy_embeddings;
DELETE FROM student_embeddings;
DELETE FROM resume_versions;
DELETE FROM resume_docs;
DELETE FROM telegram_link_tokens;
DELETE FROM telegram_links;
DELETE FROM notification_prefs;
DELETE FROM audit_log;
DELETE FROM vacancy_views;
DELETE FROM saved_search_hits;
DELETE FROM saved_searches;
DELETE FROM invitations;
DELETE FROM resumes;
DELETE FROM favorites;
DELETE FROM application_events;
DELETE FROM applications;
DELETE FROM matches;
DELETE FROM vacancy_skills;
DELETE FROM vacancies;
DELETE FROM cvs;
DELETE FROM sessions;
DELETE FROM email_verifications;
DELETE FROM student_skills;
DELETE FROM employer_profiles;
DELETE FROM student_profiles;
INSERT INTO student_profiles (user_id, name, surname, city_key, city_other, major_key, year_of_study, gpa, graduation_date, interest_area, relocation, interests, created_at, updated_at, interest_other) SELECT user_id, name, surname, city_key, city_other, major_key, year_of_study, gpa, graduation_date, interest_area, relocation, interests, created_at, updated_at, interest_other FROM _bak_student_profiles;
INSERT INTO employer_profiles (user_id, company_name, company_lc, bin, industry_key, size_key, city_key, city_other, contact_name, contact_surname, position, website, description, created_at, updated_at, review_status, rejection_reason, reviewed_by, reviewed_at, industry_other) SELECT user_id, company_name, company_lc, bin, industry_key, size_key, city_key, city_other, contact_name, contact_surname, position, website, description, created_at, updated_at, review_status, rejection_reason, reviewed_by, reviewed_at, industry_other FROM _bak_employer_profiles;
INSERT INTO student_skills (user_id, skill_id) SELECT user_id, skill_id FROM _bak_student_skills;
INSERT INTO email_verifications (id, user_id, purpose, code_hash, expires_at, attempts, consumed_at, created_at) SELECT id, user_id, purpose, code_hash, expires_at, attempts, consumed_at, created_at FROM _bak_email_verifications;
INSERT INTO sessions (id, user_id, token_hash, remember, user_agent, created_at, expires_at) SELECT id, user_id, token_hash, remember, user_agent, created_at, expires_at FROM _bak_sessions;
INSERT INTO cvs (user_id, filename, mime, size_bytes, content, storage_key, text_content, extracted_skills, experience_years, experience_items, uploaded_at) SELECT user_id, filename, mime, size_bytes, content, storage_key, text_content, extracted_skills, experience_years, experience_items, uploaded_at FROM _bak_cvs;
INSERT INTO vacancies (id, employer_id, title, title_lc, description, description_lc, kind, industry_key, city_key, city_other, work_format, min_gpa, deadline, salary_min, salary_max, status, published_at, created_at, updated_at, industry_other, publish_requested_at) SELECT id, employer_id, title, title_lc, description, description_lc, kind, industry_key, city_key, city_other, work_format, min_gpa, deadline, salary_min, salary_max, status, published_at, created_at, updated_at, industry_other, publish_requested_at FROM _bak_vacancies;
INSERT INTO vacancy_skills (vacancy_id, skill_id) SELECT vacancy_id, skill_id FROM _bak_vacancy_skills;
INSERT INTO matches (vacancy_id, student_id, percent, created_at) SELECT vacancy_id, student_id, percent, created_at FROM _bak_matches;
INSERT INTO applications (id, vacancy_id, student_id, status, match_percent, cover_note, created_at, updated_at) SELECT id, vacancy_id, student_id, status, match_percent, cover_note, created_at, updated_at FROM _bak_applications;
INSERT INTO application_events (id, application_id, status, created_at) SELECT id, application_id, status, created_at FROM _bak_application_events;
INSERT INTO favorites (user_id, vacancy_id, created_at) SELECT user_id, vacancy_id, created_at FROM _bak_favorites;
INSERT INTO resumes (user_id, source, about, courses, inferred_skills, updated_at) SELECT user_id, source, about, courses, inferred_skills, updated_at FROM _bak_resumes;
INSERT INTO invitations (vacancy_id, student_id, created_at) SELECT vacancy_id, student_id, created_at FROM _bak_invitations;
INSERT INTO saved_searches (id, user_id, name, filters, created_at) SELECT id, user_id, name, filters, created_at FROM _bak_saved_searches;
INSERT INTO saved_search_hits (search_id, vacancy_id, created_at) SELECT search_id, vacancy_id, created_at FROM _bak_saved_search_hits;
INSERT INTO vacancy_views (vacancy_id, student_id, day) SELECT vacancy_id, student_id, day FROM _bak_vacancy_views;
INSERT INTO audit_log (id, actor_id, actor_role, action, target_type, target_id, meta, created_at) SELECT id, actor_id, actor_role, action, target_type, target_id, meta, created_at FROM _bak_audit_log;
INSERT INTO notification_prefs (user_id, email_digest, email_instant, updated_at) SELECT user_id, email_digest, email_instant, updated_at FROM _bak_notification_prefs;
INSERT INTO telegram_links (user_id, chat_id, enabled, linked_at) SELECT user_id, chat_id, enabled, linked_at FROM _bak_telegram_links;
INSERT INTO telegram_link_tokens (token_hash, user_id, expires_at) SELECT token_hash, user_id, expires_at FROM _bak_telegram_link_tokens;
INSERT INTO resume_docs (id, user_id, title, template, language, data, version, public_slug, public_contact, created_at, updated_at) SELECT id, user_id, title, template, language, data, version, public_slug, public_contact, created_at, updated_at FROM _bak_resume_docs;
INSERT INTO resume_versions (doc_id, version, template, data, created_at) SELECT doc_id, version, template, data, created_at FROM _bak_resume_versions;
INSERT INTO student_embeddings (user_id, model, dim, vec, content_hash, updated_at) SELECT user_id, model, dim, vec, content_hash, updated_at FROM _bak_student_embeddings;
INSERT INTO vacancy_embeddings (vacancy_id, model, dim, vec, content_hash, updated_at) SELECT vacancy_id, model, dim, vec, content_hash, updated_at FROM _bak_vacancy_embeddings;
INSERT INTO application_messages (id, application_id, sender_id, body, created_at, read_at) SELECT id, application_id, sender_id, body, created_at, read_at FROM _bak_application_messages;
INSERT INTO interviews (id, application_id, proposed_by, starts_at, duration_min, format, location, note, status, created_at, updated_at) SELECT id, application_id, proposed_by, starts_at, duration_min, format, location, note, status, created_at, updated_at FROM _bak_interviews;
INSERT INTO avatars (user_id, mime, content, updated_at) SELECT user_id, mime, content, updated_at FROM _bak_avatars;
INSERT INTO notifications (id, user_id, kind, params, link, read_at, created_at, emailed_at, email_attempts, email_claimed_at, tg_sent_at, tg_attempts, tg_claimed_at) SELECT id, user_id, kind, params, link, read_at, created_at, emailed_at, email_attempts, email_claimed_at, tg_sent_at, tg_attempts, tg_claimed_at FROM _bak_notifications;
INSERT INTO cv_chunks (user_id, seq, data) SELECT user_id, seq, data FROM _bak_cv_chunks;

-- 4) clean up
DROP TABLE _bak_student_profiles;
DROP TABLE _bak_employer_profiles;
DROP TABLE _bak_student_skills;
DROP TABLE _bak_email_verifications;
DROP TABLE _bak_sessions;
DROP TABLE _bak_cvs;
DROP TABLE _bak_vacancies;
DROP TABLE _bak_vacancy_skills;
DROP TABLE _bak_matches;
DROP TABLE _bak_applications;
DROP TABLE _bak_application_events;
DROP TABLE _bak_favorites;
DROP TABLE _bak_resumes;
DROP TABLE _bak_invitations;
DROP TABLE _bak_saved_searches;
DROP TABLE _bak_saved_search_hits;
DROP TABLE _bak_vacancy_views;
DROP TABLE _bak_audit_log;
DROP TABLE _bak_notification_prefs;
DROP TABLE _bak_telegram_links;
DROP TABLE _bak_telegram_link_tokens;
DROP TABLE _bak_resume_docs;
DROP TABLE _bak_resume_versions;
DROP TABLE _bak_student_embeddings;
DROP TABLE _bak_vacancy_embeddings;
DROP TABLE _bak_application_messages;
DROP TABLE _bak_interviews;
DROP TABLE _bak_avatars;
DROP TABLE _bak_notifications;
DROP TABLE _bak_cv_chunks;
PRAGMA defer_foreign_keys = off;
