const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

function required(name) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} must be set in the environment or foodie/.env`);
  }
  return value;
}

const jwtSecret = required('JWT_SECRET');
if (jwtSecret.length < 32) {
  throw new Error('JWT_SECRET must be at least 32 characters long.');
}

module.exports = Object.freeze({
  jwtSecret,
  sellerName: required('SELLER_NAME'),
  sellerEmail: required('SELLER_EMAIL'),
  sellerPassword: required('SELLER_PASSWORD')
});
