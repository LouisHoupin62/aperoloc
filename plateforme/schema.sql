-- Apéro'Loc — base D1 (aperoloc-db)

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin','client')) DEFAULT 'client',
  first_name TEXT, last_name TEXT,
  phone TEXT, phone2 TEXT, email2 TEXT,
  client_id INTEGER,                -- compte rattaché le cas échéant
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS clients (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  first1 TEXT, last1 TEXT,          -- organisateur principal
  first2 TEXT, last2 TEXT,          -- 2e contact
  address TEXT, cp TEXT, city TEXT,
  phone TEXT, email TEXT,
  notes TEXT,
  loyalty_count INTEGER NOT NULL DEFAULT 0,   -- locations payées + rendues
  wallet_token TEXT UNIQUE,                   -- lien court /fidelite/TOKEN (carte wallet)
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS settings (
  k TEXT PRIMARY KEY,
  v TEXT
);
-- k attendus : acompte_pct, rib, licence_alcool, ideo (compteur refs), fidelite_seuil (5), fidelite_remise (10)

CREATE TABLE IF NOT EXISTS quotes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ref TEXT UNIQUE,                          -- DEV-2026-001
  client_id INTEGER REFERENCES clients(id),
  items_json TEXT NOT NULL,                 -- [{label,qty,prix,total}]
  total REAL NOT NULL,
  remise_pct REAL DEFAULT 0,
  acompte_pct REAL,                         -- vide = settings.acompte_pct
  status TEXT NOT NULL DEFAULT 'brouillon', -- brouillon|envoye|signe|acompte|paye|rendu|annule
  token TEXT UNIQUE,                        -- lien client (signature/paiement)
  signed_name TEXT, signed_at TEXT,
  paid_amount REAL DEFAULT 0, paid_at TEXT,
  event_date TEXT, event_address TEXT,
  loyalty_credited INTEGER DEFAULT 0,       -- fidélité déjà créditée sur ce devis
  notes TEXT,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS contracts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  quote_id INTEGER REFERENCES quotes(id),
  token TEXT UNIQUE,
  signed_name TEXT, signed_at TEXT,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS payments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  quote_id INTEGER REFERENCES quotes(id),
  amount REAL NOT NULL,
  method TEXT,                              -- cheque|especes|virement
  kind TEXT NOT NULL DEFAULT 'acompte',     -- acompte|solde
  at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_quotes_status ON quotes(status);
CREATE INDEX IF NOT EXISTS idx_quotes_client ON quotes(client_id);
