export const SQLITE_PRAGMAS: readonly string[] = [
  'PRAGMA foreign_keys = ON;',
  'PRAGMA journal_mode = WAL;',
];

export const SQLITE_CREATE_SCHEMA_SQL: readonly string[] = [
  `CREATE TABLE IF NOT EXISTS daily_records (
    record_date TEXT PRIMARY KEY NOT NULL,
    is_trip_day INTEGER NOT NULL DEFAULT 0 CHECK (is_trip_day IN (0, 1)),
    trip_location TEXT NOT NULL DEFAULT '',
    text_note TEXT NOT NULL DEFAULT '',
    updated_at TEXT NOT NULL
  );`,
  `CREATE TABLE IF NOT EXISTS handwriting_notes (
    record_date TEXT PRIMARY KEY NOT NULL,
    strokes_json TEXT NOT NULL DEFAULT '[]',
    stroke_count INTEGER NOT NULL DEFAULT 0 CHECK (stroke_count >= 0),
    canvas_height INTEGER NOT NULL DEFAULT 800 CHECK (canvas_height >= 400),
    updated_at TEXT NOT NULL
  );`,
  `CREATE TABLE IF NOT EXISTS expenses (
    id TEXT PRIMARY KEY NOT NULL,
    expense_date TEXT NOT NULL,
    amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
    category_code TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    invoice_status TEXT NOT NULL DEFAULT 'pending' CHECK (invoice_status IN ('pending', 'issued', 'not_required')),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );`,
  `CREATE TABLE IF NOT EXISTS expense_attachments (
    id TEXT PRIMARY KEY NOT NULL,
    expense_id TEXT NOT NULL,
    file_name TEXT NOT NULL,
    relative_path TEXT NOT NULL UNIQUE,
    file_type TEXT NOT NULL CHECK (file_type IN ('image', 'pdf')),
    mime_type TEXT NOT NULL,
    file_size_bytes INTEGER NOT NULL CHECK (file_size_bytes >= 0),
    created_at TEXT NOT NULL,
    FOREIGN KEY (expense_id) REFERENCES expenses(id) ON DELETE CASCADE ON UPDATE CASCADE
  );`,
  'CREATE INDEX IF NOT EXISTS idx_expenses_date ON expenses(expense_date, created_at);',
  'CREATE INDEX IF NOT EXISTS idx_expenses_pending_invoice ON expenses(invoice_status, expense_date DESC);',
  'CREATE INDEX IF NOT EXISTS idx_attachments_expense_id ON expense_attachments(expense_id);',
];
