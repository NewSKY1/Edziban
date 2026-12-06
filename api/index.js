const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const { initDb } = require('./_db');
const { validatePassword, signToken, verifyAuth, handleOptions } = require('./_auth');

module.exports = async (req, res) => {
  if (handleOptions(req, res)) return;

  // Parse the path from req.url, stripping /api/ prefix and query string
  const url = req.url || '';
  const pathOnly = url.split('?')[0].replace(/^\/api\/?/, '').replace(/\/$/, '');
  const segments = pathOnly ? pathOnly.split('/') : [];
  const route = segments.join('/');
  const method = req.method;

  try {
    const db = await initDb();

    // ===== AUTH =====
    if (route === 'auth/register' && method === 'POST') {
      const { name, email, phone, password } = req.body;
      if (!name || !email || !password) return res.status(400).json({ error: 'Name, email, and password are required' });
      const pwError = validatePassword(password);
      if (pwError) return res.status(400).json({ error: pwError });

      const existing = await db.execute({ sql: 'SELECT id FROM users WHERE email = ?', args: [email] });
      if (existing.rows.length > 0) return res.status(409).json({ error: 'Email already registered' });

      const hash = bcrypt.hashSync(password, 10);
      const result = await db.execute({
        sql: 'INSERT INTO users (name, email, phone, password, role) VALUES (?, ?, ?, ?, ?)',
        args: [name, email, phone || null, hash, 'customer']
      });
      const id = Number(result.lastInsertRowid);
      const token = signToken({ id, name, email, role: 'customer' });
      return res.json({ token, user: { id, name, email, role: 'customer' } });
    }

    if (route === 'auth/login' && method === 'POST') {
      const { email, password } = req.body;
      if (!email || !password) return res.status(400).json({ error: 'Email and password required' });
      const result = await db.execute({ sql: 'SELECT * FROM users WHERE email = ?', args: [email] });
      const user = result.rows[0];
      if (!user || !bcrypt.compareSync(password, user.password)) {
        return res.status(401).json({ error: 'Invalid email or password' });
      }
      const token = signToken({ id: Number(user.id), name: user.name, email: user.email, role: user.role });
      return res.json({ token, user: { id: Number(user.id), name: user.name, email: user.email, role: user.role } });
    }

    if (route === 'auth/me' && method === 'GET') {
      const auth = verifyAuth(req);
      if (auth.error) return res.status(auth.status).json({ error: auth.error });
      const result = await db.execute({
        sql: 'SELECT id, name, email, phone, role FROM users WHERE id = ?',
        args: [auth.user.id]
      });
      const user = result.rows[0];
      if (!user) return res.status(404).json({ error: 'User not found' });
      return res.json({ ...user, id: Number(user.id) });
    }

    if (route === 'auth/reset-request' && method === 'POST') {
      const { email } = req.body;
      if (!email) return res.status(400).json({ error: 'Email is required' });
      const result = await db.execute({ sql: 'SELECT id FROM users WHERE email = ?', args: [email] });
      const user = result.rows[0];
      if (!user) return res.status(404).json({ error: 'No account found with this email' });
      if (user.role === 'seller') return res.status(403).json({ error: 'Admin accounts cannot use password reset.' });
      const resetToken = crypto.randomBytes(32).toString('hex');
      const expires = new Date(Date.now() + 30 * 60 * 1000).toISOString();
      await db.execute({
        sql: 'UPDATE users SET reset_token = ?, reset_expires = ? WHERE id = ?',
        args: [resetToken, expires, user.id]
      });
      return res.json({ message: 'Reset code generated. Use it below to set a new password.', resetToken, expiresIn: '30 minutes' });
    }

    if (route === 'auth/reset-password' && method === 'POST') {
      const { email, resetToken, newPassword } = req.body;
      if (!email || !resetToken || !newPassword) return res.status(400).json({ error: 'Email, reset token, and new password are required' });
      const pwError = validatePassword(newPassword);
      if (pwError) return res.status(400).json({ error: pwError });
      const result = await db.execute({
        sql: 'SELECT * FROM users WHERE email = ? AND reset_token = ?',
        args: [email, resetToken]
      });
      const user = result.rows[0];
      if (!user) return res.status(400).json({ error: 'Invalid reset token' });
      if (new Date(user.reset_expires) < new Date()) return res.status(400).json({ error: 'Reset token has expired. Please request a new one.' });
      const hash = bcrypt.hashSync(newPassword, 10);
      await db.execute({
        sql: 'UPDATE users SET password = ?, reset_token = NULL, reset_expires = NULL WHERE id = ?',
        args: [hash, user.id]
      });
      return res.json({ message: 'Password reset successful! You can now login.' });
    }

    if (route === 'auth/change-password' && method === 'POST') {
      const auth = verifyAuth(req);
      if (auth.error) return res.status(auth.status).json({ error: auth.error });
      const { currentPassword, newPassword } = req.body;
      if (!currentPassword || !newPassword) return res.status(400).json({ error: 'Current and new password are required' });
      const pwError = validatePassword(newPassword);
      if (pwError) return res.status(400).json({ error: pwError });
      const result = await db.execute({ sql: 'SELECT * FROM users WHERE id = ?', args: [auth.user.id] });
      const user = result.rows[0];
      if (!bcrypt.compareSync(currentPassword, user.password)) return res.status(401).json({ error: 'Current password is incorrect' });
      const hash = bcrypt.hashSync(newPassword, 10);
      await db.execute({ sql: 'UPDATE users SET password = ? WHERE id = ?', args: [hash, user.id] });
      return res.json({ message: 'Password changed successfully!' });
    }

    // ===== ORDERS =====
    if (route === 'orders' && method === 'POST') {
      const auth = verifyAuth(req);
      if (auth.error) return res.status(auth.status).json({ error: auth.error });
      const { dishName, dishImage, quantity, totalPrice, deliveryLocation, latitude, longitude } = req.body;
      if (!dishName || !totalPrice) return res.status(400).json({ error: 'Dish name and price required' });

      const stockRes = await db.execute({ sql: 'SELECT in_stock FROM menu_items WHERE dish_name = ?', args: [dishName] });
      if (stockRes.rows.length > 0 && !stockRes.rows[0].in_stock) {
        return res.status(400).json({ error: `${dishName} is currently out of stock` });
      }

      const sellerRes = await db.execute({ sql: 'SELECT id FROM users WHERE role = ?', args: ['seller'] });
      const sellerId = sellerRes.rows[0]?.id || null;

      const result = await db.execute({
        sql: `INSERT INTO orders (customer_id, dish_name, dish_image, quantity, total_price, delivery_location, latitude, longitude, seller_id, status)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
        args: [auth.user.id, dishName, dishImage || null, quantity || 1, totalPrice, deliveryLocation || null, latitude || null, longitude || null, sellerId]
      });
      const orderRes = await db.execute({ sql: 'SELECT * FROM orders WHERE id = ?', args: [Number(result.lastInsertRowid)] });
      return res.json(orderRes.rows[0]);
    }

    if (route === 'orders/my' && method === 'GET') {
      const auth = verifyAuth(req);
      if (auth.error) return res.status(auth.status).json({ error: auth.error });
      const result = await db.execute({
        sql: `SELECT o.*, u.name as seller_name FROM orders o
              LEFT JOIN users u ON o.seller_id = u.id
              WHERE o.customer_id = ? ORDER BY o.created_at DESC`,
        args: [auth.user.id]
      });
      return res.json(result.rows);
    }

    if (route === 'orders/seller' && method === 'GET') {
      const auth = verifyAuth(req);
      if (auth.error) return res.status(auth.status).json({ error: auth.error });
      if (auth.user.role !== 'seller') return res.status(403).json({ error: 'Access denied' });
      const result = await db.execute({
        sql: `SELECT o.*, u.name as customer_name, u.phone as customer_phone, u.email as customer_email
              FROM orders o JOIN users u ON o.customer_id = u.id
              WHERE o.seller_id = ? ORDER BY o.created_at DESC`,
        args: [auth.user.id]
      });
      return res.json(result.rows);
    }

    // /api/orders/:id/status  or  /api/orders/:id/confirm
    if (segments[0] === 'orders' && segments.length === 3 && method === 'PATCH') {
      const auth = verifyAuth(req);
      if (auth.error) return res.status(auth.status).json({ error: auth.error });
      const id = segments[1];
      const action = segments[2];

      if (action === 'status') {
        if (auth.user.role !== 'seller') return res.status(403).json({ error: 'Access denied' });
        const { status } = req.body;
        const allowed = ['confirmed', 'dispatched', 'delivered'];
        if (!allowed.includes(status)) return res.status(400).json({ error: 'Invalid status' });
        const orderRes = await db.execute({ sql: 'SELECT * FROM orders WHERE id = ? AND seller_id = ?', args: [id, auth.user.id] });
        if (orderRes.rows.length === 0) return res.status(404).json({ error: 'Order not found' });
        await db.execute({ sql: "UPDATE orders SET status = ?, updated_at = datetime('now') WHERE id = ?", args: [status, id] });
        const updated = await db.execute({ sql: 'SELECT * FROM orders WHERE id = ?', args: [id] });
        return res.json(updated.rows[0]);
      }

      if (action === 'confirm') {
        const orderRes = await db.execute({ sql: 'SELECT * FROM orders WHERE id = ? AND customer_id = ?', args: [id, auth.user.id] });
        const order = orderRes.rows[0];
        if (!order) return res.status(404).json({ error: 'Order not found' });
        if (order.status !== 'delivered') return res.status(400).json({ error: 'Order has not been delivered yet' });
        await db.execute({ sql: "UPDATE orders SET status = 'received', updated_at = datetime('now') WHERE id = ?", args: [id] });
        const updated = await db.execute({ sql: 'SELECT * FROM orders WHERE id = ?', args: [id] });
        return res.json(updated.rows[0]);
      }
    }

    // ===== MENU =====
    if (route === 'menu/stock' && method === 'GET') {
      const result = await db.execute('SELECT dish_name, in_stock FROM menu_items');
      return res.json(result.rows);
    }

    if (route === 'menu/stock' && method === 'PATCH') {
      const auth = verifyAuth(req);
      if (auth.error) return res.status(auth.status).json({ error: auth.error });
      if (auth.user.role !== 'seller') return res.status(403).json({ error: 'Access denied' });
      const { dishName, inStock } = req.body;
      if (!dishName || inStock === undefined) return res.status(400).json({ error: 'Dish name and stock status required' });
      const existing = await db.execute({ sql: 'SELECT id FROM menu_items WHERE dish_name = ?', args: [dishName] });
      if (existing.rows.length > 0) {
        await db.execute({
          sql: "UPDATE menu_items SET in_stock = ?, updated_at = datetime('now') WHERE dish_name = ?",
          args: [inStock ? 1 : 0, dishName]
        });
      } else {
        await db.execute({
          sql: 'INSERT INTO menu_items (dish_name, in_stock) VALUES (?, ?)',
          args: [dishName, inStock ? 1 : 0]
        });
      }
      return res.json({ dishName, inStock: !!inStock });
    }

    if (route === 'menu/all' && method === 'GET') {
      const auth = verifyAuth(req);
      if (auth.error) return res.status(auth.status).json({ error: auth.error });
      if (auth.user.role !== 'seller') return res.status(403).json({ error: 'Access denied' });
      const result = await db.execute('SELECT * FROM menu_items ORDER BY dish_name');
      return res.json(result.rows);
    }

    // ===== LOCATION =====
    if (route === 'location/reverse' && method === 'POST') {
      const { lat, lon } = req.body;
      if (!lat || !lon) return res.status(400).json({ error: 'Latitude and longitude required' });
      const response = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}`, {
        headers: { 'User-Agent': 'Edziban-App/1.0' }
      });
      const data = await response.json();
      return res.json({
        address: data.display_name || 'Unknown location',
        city: data.address?.city || data.address?.town || data.address?.village || '',
        region: data.address?.state || '',
        country: data.address?.country || ''
      });
    }

    res.status(404).json({ error: `Route not found: ${method} /api/${route}` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
