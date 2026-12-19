import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import fs from 'node:fs';

export function openDatabase(file = process.env.SQLITE_FILE || path.resolve('data/expense-tracker.sqlite')) {
  if (file !== ':memory:') fs.mkdirSync(path.dirname(path.resolve(file)), {recursive:true});
  const db = new DatabaseSync(file);
  db.exec(`
    PRAGMA foreign_keys = ON;
    PRAGMA journal_mode = WAL;
    PRAGMA busy_timeout = 5000;
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL, email TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL,
      demo INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL,
      type TEXT NOT NULL CHECK(type IN ('income','expense')),
      description TEXT NOT NULL, category TEXT NOT NULL,
      amount_paise INTEGER NOT NULL CHECK(amount_paise > 0), date TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS transactions_user_date ON transactions(user_id,date);
    CREATE TABLE IF NOT EXISTS budgets (
      user_id INTEGER NOT NULL, month TEXT NOT NULL, amount_paise INTEGER NOT NULL CHECK(amount_paise > 0),
      PRIMARY KEY(user_id,month), FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    );
  `);
  return db;
}
