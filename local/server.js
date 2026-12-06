const express = require('express');
const Database = require('better-sqlite3');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const cors = require('cors');
const path = require('path');
const crypto = require('crypto');
const config = require('../config');

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = config.jwtSecret;

// Middleware
const ROOT = path.join(__dirname, '..');

app.use(cors());
app.use(express.json());
app.use(express.static(ROOT));

// ===== DATABASE SETUP =====
const db = new Database(path.join(ROOT, 'foodieland.db'));
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    phone TEXT,
    password TEXT NOT NULL,
    role TEXT NOT NULL CHECK(role IN ('customer','seller')),
    reset_token TEXT,
    reset_expires DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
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
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (customer_id) REFERENCES users(id),
    FOREIGN KEY (seller_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS menu_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    dish_name TEXT UNIQUE NOT NULL,
    in_stock INTEGER NOT NULL DEFAULT 1,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
`);

// Add columns if they don't exist (for existing databases)
try { db.exec('ALTER TABLE users ADD COLUMN reset_token TEXT'); } catch {}
try { db.exec('ALTER TABLE users ADD COLUMN reset_expires DATETIME'); } catch {}

// ===== SELLER CREDENTIALS =====
// Your private seller account — only you know these
const seller = db.prepare('SELECT id, name, email FROM users WHERE role = ? ORDER BY id LIMIT 1').get('seller');
if (!seller) {
  const hash = bcrypt.hashSync(config.sellerPassword, 12);
  db.prepare('INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)')
    .run(config.sellerName, config.sellerEmail, hash, 'seller');
  console.log('Seller account created.');
} else if (seller.email !== config.sellerEmail) {
  const emailConflict = db.prepare('SELECT id FROM users WHERE email = ?').get(config.sellerEmail);
  if (emailConflict && emailConflict.id !== seller.id) {
    throw new Error('SELLER_EMAIL is already used by another account.');
  }
  const hash = bcrypt.hashSync(config.sellerPassword, 12);
  db.prepare('UPDATE users SET name = ?, email = ?, password = ? WHERE id = ?')
    .run(config.sellerName, config.sellerEmail, hash, seller.id);
  console.log('Seller account updated from environment configuration.');
} else if (seller.name !== config.sellerName) {
  db.prepare('UPDATE users SET name = ? WHERE id = ?').run(config.sellerName, seller.id);
}

// ===== PASSWORD VALIDATION =====
function validatePassword(password) {
  if (password.length < 8) return 'Password must be at least 8 characters';
  if (!/[a-zA-Z]/.test(password)) return 'Password must contain at least one letter';
  if (!/[0-9]/.test(password)) return 'Password must contain at least one number';
  if (!/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password)) return 'Password must contain at least one symbol (!@#$%^&*)';
  return null;
}

// ===== AUTH MIDDLEWARE =====
function authenticate(req, res, next) {
  const header = req.headers.authorization;
  if (!header) return res.status(401).json({ error: 'No token provided' });
  const token = header.split(' ')[1];
  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ error: 'Invalid token' });
  }
}

function requireRole(role) {
  return (req, res, next) => {
    if (req.user.role !== role) return res.status(403).json({ error: 'Access denied' });
    next();
  };
}

// ===== AUTH ROUTES =====

// Register (customers only — no one can register as seller)
app.post('/api/auth/register', (req, res) => {
  const { name, email, phone, password } = req.body;
  if (!name || !email || !password) {
    return res.status(400).json({ error: 'Name, email, and password are required' });
  }

  // Password strength check
  const pwError = validatePassword(password);
  if (pwError) return res.status(400).json({ error: pwError });

  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (existing) return res.status(409).json({ error: 'Email already registered' });

  const hash = bcrypt.hashSync(password, 10);
  const result = db.prepare('INSERT INTO users (name, email, phone, password, role) VALUES (?, ?, ?, ?, ?)')
    .run(name, email, phone || null, hash, 'customer');

  const token = jwt.sign({ id: result.lastInsertRowid, name, email, role: 'customer' }, JWT_SECRET, { expiresIn: '7d' });
  res.json({ token, user: { id: result.lastInsertRowid, name, email, role: 'customer' } });
});

// Login (both customer and seller)
app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ error: 'Email and password required' });

  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  if (!user) return res.status(401).json({ error: 'Invalid email or password' });

  if (!bcrypt.compareSync(password, user.password)) {
    return res.status(401).json({ error: 'Invalid email or password' });
  }

  const token = jwt.sign({ id: user.id, name: user.name, email: user.email, role: user.role }, JWT_SECRET, { expiresIn: '7d' });
  res.json({ token, user: { id: user.id, name: user.name, email: user.email, role: user.role } });
});

// Get current user
app.get('/api/auth/me', authenticate, (req, res) => {
  const user = db.prepare('SELECT id, name, email, phone, role FROM users WHERE id = ?').get(req.user.id);
  res.json(user);
});

// ===== PASSWORD RESET =====

// Step 1: Request reset — generates a token
app.post('/api/auth/reset-request', (req, res) => {
  const { email } = req.body;
  if (!email) return res.status(400).json({ error: 'Email is required' });

  const user = db.prepare('SELECT id, role FROM users WHERE email = ?').get(email);
  if (!user) return res.status(404).json({ error: 'No account found with this email' });
  if (user.role === 'seller') return res.status(403).json({ error: 'Admin accounts cannot use password reset.' });

  const resetToken = crypto.randomBytes(32).toString('hex');
  const expires = new Date(Date.now() + 30 * 60 * 1000).toISOString();

  db.prepare('UPDATE users SET reset_token = ?, reset_expires = ? WHERE id = ?')
    .run(resetToken, expires, user.id);

  res.json({
    message: 'Reset code generated. Use it below to set a new password.',
    resetToken,
    expiresIn: '30 minutes'
  });
});

// Step 2: Reset password using token
app.post('/api/auth/reset-password', (req, res) => {
  const { email, resetToken, newPassword } = req.body;
  if (!email || !resetToken || !newPassword) {
    return res.status(400).json({ error: 'Email, reset token, and new password are required' });
  }

  const pwError = validatePassword(newPassword);
  if (pwError) return res.status(400).json({ error: pwError });

  const user = db.prepare('SELECT * FROM users WHERE email = ? AND reset_token = ?').get(email, resetToken);
  if (!user) return res.status(400).json({ error: 'Invalid reset token' });

  if (new Date(user.reset_expires) < new Date()) {
    return res.status(400).json({ error: 'Reset token has expired. Please request a new one.' });
  }

  const hash = bcrypt.hashSync(newPassword, 10);
  db.prepare('UPDATE users SET password = ?, reset_token = NULL, reset_expires = NULL WHERE id = ?')
    .run(hash, user.id);

  res.json({ message: 'Password reset successful! You can now login.' });
});

// Change password (while logged in)
app.post('/api/auth/change-password', authenticate, (req, res) => {
  const { currentPassword, newPassword } = req.body;
  if (!currentPassword || !newPassword) {
    return res.status(400).json({ error: 'Current and new password are required' });
  }

  const pwError = validatePassword(newPassword);
  if (pwError) return res.status(400).json({ error: pwError });

  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  if (!bcrypt.compareSync(currentPassword, user.password)) {
    return res.status(401).json({ error: 'Current password is incorrect' });
  }

  const hash = bcrypt.hashSync(newPassword, 10);
  db.prepare('UPDATE users SET password = ? WHERE id = ?').run(hash, user.id);
  res.json({ message: 'Password changed successfully!' });
});

// ===== ORDER ROUTES =====

// Customer: Create order
app.post('/api/orders', authenticate, (req, res) => {
  const { dishName, dishImage, quantity, totalPrice, deliveryLocation, latitude, longitude } = req.body;
  if (!dishName || !totalPrice) return res.status(400).json({ error: 'Dish name and price required' });

  // Check if dish is in stock
  const menuItem = db.prepare('SELECT in_stock FROM menu_items WHERE dish_name = ?').get(dishName);
  if (menuItem && !menuItem.in_stock) {
    return res.status(400).json({ error: `${dishName} is currently out of stock` });
  }

  const seller = db.prepare('SELECT id FROM users WHERE role = ?').get('seller');

  const result = db.prepare(`
    INSERT INTO orders (customer_id, dish_name, dish_image, quantity, total_price, delivery_location, latitude, longitude, seller_id, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')
  `).run(req.user.id, dishName, dishImage || null, quantity || 1, totalPrice, deliveryLocation || null, latitude || null, longitude || null, seller ? seller.id : null);

  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(result.lastInsertRowid);
  res.json(order);
});

// Customer: Get my orders
app.get('/api/orders/my', authenticate, (req, res) => {
  const orders = db.prepare(`
    SELECT o.*, u.name as seller_name
    FROM orders o
    LEFT JOIN users u ON o.seller_id = u.id
    WHERE o.customer_id = ?
    ORDER BY o.created_at DESC
  `).all(req.user.id);
  res.json(orders);
});

// Seller: Get all orders assigned to them
app.get('/api/orders/seller', authenticate, requireRole('seller'), (req, res) => {
  const orders = db.prepare(`
    SELECT o.*, u.name as customer_name, u.phone as customer_phone, u.email as customer_email
    FROM orders o
    JOIN users u ON o.customer_id = u.id
    WHERE o.seller_id = ?
    ORDER BY o.created_at DESC
  `).all(req.user.id);
  res.json(orders);
});

// Seller: Update order status
app.patch('/api/orders/:id/status', authenticate, requireRole('seller'), (req, res) => {
  const { status } = req.body;
  const allowed = ['confirmed', 'dispatched', 'delivered'];
  if (!allowed.includes(status)) return res.status(400).json({ error: 'Invalid status' });

  const order = db.prepare('SELECT * FROM orders WHERE id = ? AND seller_id = ?').get(req.params.id, req.user.id);
  if (!order) return res.status(404).json({ error: 'Order not found' });

  db.prepare('UPDATE orders SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(status, req.params.id);
  const updated = db.prepare('SELECT * FROM orders WHERE id = ?').get(req.params.id);
  res.json(updated);
});

// Customer: Confirm receipt
app.patch('/api/orders/:id/confirm', authenticate, (req, res) => {
  const order = db.prepare('SELECT * FROM orders WHERE id = ? AND customer_id = ?').get(req.params.id, req.user.id);
  if (!order) return res.status(404).json({ error: 'Order not found' });
  if (order.status !== 'delivered') return res.status(400).json({ error: 'Order has not been delivered yet' });

  db.prepare('UPDATE orders SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run('received', req.params.id);
  const updated = db.prepare('SELECT * FROM orders WHERE id = ?').get(req.params.id);
  res.json(updated);
});

// ===== MENU / STOCK ROUTES =====

// Get all stock statuses (public)
app.get('/api/menu/stock', (req, res) => {
  const items = db.prepare('SELECT dish_name, in_stock FROM menu_items').all();
  res.json(items);
});

// Seller: Update stock status
app.patch('/api/menu/stock', authenticate, requireRole('seller'), (req, res) => {
  const { dishName, inStock } = req.body;
  if (!dishName || inStock === undefined) {
    return res.status(400).json({ error: 'Dish name and stock status required' });
  }

  const existing = db.prepare('SELECT id FROM menu_items WHERE dish_name = ?').get(dishName);
  if (existing) {
    db.prepare('UPDATE menu_items SET in_stock = ?, updated_at = CURRENT_TIMESTAMP WHERE dish_name = ?')
      .run(inStock ? 1 : 0, dishName);
  } else {
    db.prepare('INSERT INTO menu_items (dish_name, in_stock) VALUES (?, ?)')
      .run(dishName, inStock ? 1 : 0);
  }
  res.json({ dishName, inStock: !!inStock });
});

// Seller: Get all menu items with stock
app.get('/api/menu/all', authenticate, requireRole('seller'), (req, res) => {
  const items = db.prepare('SELECT * FROM menu_items ORDER BY dish_name').all();
  res.json(items);
});

// ===== LOCATION ROUTE =====
app.post('/api/location/reverse', async (req, res) => {
  const { lat, lon } = req.body;
  if (!lat || !lon) return res.status(400).json({ error: 'Latitude and longitude required' });
  try {
    const response = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}`, {
      headers: { 'User-Agent': 'Edziban-App/1.0' }
    });
    const data = await response.json();
    res.json({
      address: data.display_name || 'Unknown location',
      city: data.address?.city || data.address?.town || data.address?.village || '',
      region: data.address?.state || '',
      country: data.address?.country || ''
    });
  } catch {
    res.status(500).json({ error: 'Could not resolve location' });
  }
});

// Serve pages
app.get('/login', (req, res) => res.sendFile(path.join(ROOT, 'login.html')));
app.get('/seller', (req, res) => res.sendFile(path.join(ROOT, 'seller.html')));
app.get('/kitchen', (req, res) => res.sendFile(path.join(ROOT, 'kitchen.html')));
app.get('/', (req, res) => res.sendFile(path.join(ROOT, 'index.html')));

app.listen(PORT, () => {
  console.log(`Edziban server running at http://localhost:${PORT}`);
});
