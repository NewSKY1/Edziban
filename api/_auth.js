const jwt = require('jsonwebtoken');
const { jwtSecret: JWT_SECRET } = require('../config');

function validatePassword(password) {
  if (password.length < 8) return 'Password must be at least 8 characters';
  if (!/[a-zA-Z]/.test(password)) return 'Password must contain at least one letter';
  if (!/[0-9]/.test(password)) return 'Password must contain at least one number';
  if (!/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password)) return 'Password must contain at least one symbol (!@#$%^&*)';
  return null;
}

function signToken(payload) {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: '7d' });
}

function verifyAuth(req) {
  const header = req.headers.authorization || req.headers.Authorization;
  if (!header) return { error: 'No token provided', status: 401 };
  const token = header.split(' ')[1];
  try {
    return { user: jwt.verify(token, JWT_SECRET) };
  } catch {
    return { error: 'Invalid token', status: 401 };
  }
}

function setCors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
}

function handleOptions(req, res) {
  if (req.method === 'OPTIONS') {
    setCors(res);
    res.status(200).end();
    return true;
  }
  setCors(res);
  return false;
}

module.exports = { validatePassword, signToken, verifyAuth, setCors, handleOptions, JWT_SECRET };
