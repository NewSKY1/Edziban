const { createClient } = require('@libsql/client');
const config = require('../config');

let db;
let initialized = false;

function getDb() {
  if (!db) {
    db = createClient({
      url: process.env.TURSO_DATABASE_URL,
      authToken: process.env.TURSO_AUTH_TOKEN,
    });
  }
  return db;
}

async function initDb() {
  if (initialized) return getDb();
  const d = getDb();

  await d.executeMultiple(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      phone TEXT,
      password TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('customer','seller')),
      reset_token TEXT,
      reset_expires TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_id INTEGER NOT NULL,
      dish_name TEXT NOT NULL,
      dish_image TEXT,
      quantity INTEGER NOT NULL DEFAULT 1,
      total_price REAL NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending'
        CHECK(status IN ('pending','confirmed','dispatched','delivered','received')),
      delivery_location TEXT,
      latitude REAL,
      longitude REAL,
      seller_id INTEGER,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (customer_id) REFERENCES users(id),
      FOREIGN KEY (seller_id) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS menu_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      dish_name TEXT UNIQUE NOT NULL,
      in_stock INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT DEFAULT (datetime('now'))
    );
  `);

  // Seed seller account if not exists
  const bcrypt = require('bcryptjs');
  const existing = await d.execute({ sql: 'SELECT id, name, email FROM users WHERE role = ? ORDER BY id LIMIT 1', args: ['seller'] });
  if (existing.rows.length === 0) {
    const hash = bcrypt.hashSync(config.sellerPassword, 12);
    await d.execute({
      sql: 'INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)',
      args: [config.sellerName, config.sellerEmail, hash, 'seller']
    });
  } else if (existing.rows[0].email !== config.sellerEmail) {
    const conflict = await d.execute({ sql: 'SELECT id FROM users WHERE email = ?', args: [config.sellerEmail] });
    if (conflict.rows.length && conflict.rows[0].id !== existing.rows[0].id) {
      throw new Error('SELLER_EMAIL is already used by another account.');
    }
    const hash = bcrypt.hashSync(config.sellerPassword, 12);
    await d.execute({
      sql: 'UPDATE users SET name = ?, email = ?, password = ? WHERE id = ?',
      args: [config.sellerName, config.sellerEmail, hash, existing.rows[0].id]
    });
  } else if (existing.rows[0].name !== config.sellerName) {
    await d.execute({
      sql: 'UPDATE users SET name = ? WHERE id = ?',
      args: [config.sellerName, existing.rows[0].id]
    });
  }

  initialized = true;
  return d;
}

module.exports = { initDb };
