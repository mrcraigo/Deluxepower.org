CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE counters (key TEXT PRIMARY KEY, n INTEGER NOT NULL);
CREATE TABLE services (
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, blurb TEXT NOT NULL DEFAULT '',
  kind TEXT NOT NULL CHECK (kind IN ('fixed','from','quote')),
  price_cents INTEGER NOT NULL DEFAULT 0, minutes INTEGER NOT NULL DEFAULT 120,
  max_qty INTEGER NOT NULL DEFAULT 1, active INTEGER NOT NULL DEFAULT 1,
  sort INTEGER NOT NULL DEFAULT 0, note TEXT NOT NULL DEFAULT '');
CREATE TABLE zones (
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, areas TEXT NOT NULL DEFAULT '',
  fee_cents INTEGER NOT NULL DEFAULT 0, active INTEGER NOT NULL DEFAULT 1, sort INTEGER NOT NULL DEFAULT 0);
CREATE TABLE customers (
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT, phone TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '', suburb TEXT NOT NULL DEFAULT '', notes TEXT NOT NULL DEFAULT '',
  test INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL);
CREATE INDEX customers_email ON customers(email);
CREATE TABLE jobs (
  id INTEGER PRIMARY KEY, ref TEXT NOT NULL UNIQUE, token TEXT NOT NULL UNIQUE,
  customer_id INTEGER NOT NULL REFERENCES customers(id),
  status TEXT NOT NULL CHECK (status IN ('quoted','held','requested','confirmed','done','paid','cancelled')),
  date TEXT, start_min INTEGER, dur_min INTEGER NOT NULL DEFAULT 120,
  address TEXT NOT NULL DEFAULT '', suburb TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '', private_notes TEXT NOT NULL DEFAULT '',
  total_cents INTEGER NOT NULL, deposit_cents INTEGER NOT NULL DEFAULT 0,
  gst INTEGER NOT NULL DEFAULT 0, hold_until TEXT, clash INTEGER NOT NULL DEFAULT 0,
  done_at TEXT, test INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL);
CREATE INDEX jobs_date ON jobs(date, status);
CREATE INDEX jobs_customer ON jobs(customer_id);
CREATE TABLE job_items (
  id INTEGER PRIMARY KEY, job_id INTEGER NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  name TEXT NOT NULL, qty INTEGER NOT NULL DEFAULT 1, unit_cents INTEGER NOT NULL);
CREATE INDEX job_items_job ON job_items(job_id);
CREATE TABLE payments (
  id INTEGER PRIMARY KEY, job_id INTEGER NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  kind TEXT NOT NULL, method TEXT NOT NULL, amount_cents INTEGER NOT NULL,
  stripe_id TEXT UNIQUE, created_at TEXT NOT NULL);
CREATE INDEX payments_job ON payments(job_id);
CREATE TABLE events (
  id INTEGER PRIMARY KEY, job_id INTEGER NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  what TEXT NOT NULL, created_at TEXT NOT NULL);
CREATE INDEX events_job ON events(job_id);
CREATE TABLE enquiries (
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, phone TEXT NOT NULL, email TEXT NOT NULL DEFAULT '',
  suburb TEXT NOT NULL DEFAULT '', message TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'new',
  test INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL);
CREATE TABLE blocks (date TEXT PRIMARY KEY, reason TEXT NOT NULL DEFAULT '');
CREATE TABLE messages (
  id INTEGER PRIMARY KEY, dedupe TEXT UNIQUE, job_id INTEGER REFERENCES jobs(id) ON DELETE CASCADE,
  to_name TEXT NOT NULL DEFAULT '', to_email TEXT NOT NULL DEFAULT '', to_phone TEXT NOT NULL DEFAULT '',
  subject TEXT NOT NULL, body TEXT NOT NULL, status TEXT NOT NULL, created_at TEXT NOT NULL);
CREATE TABLE sessions (hash TEXT PRIMARY KEY, expires_at TEXT NOT NULL);
CREATE TABLE attempts (key TEXT NOT NULL, at INTEGER NOT NULL);
CREATE INDEX attempts_key ON attempts(key, at);
