const express = require('express');
let bcryptLib;
try {
  bcryptLib = require('bcrypt');
} catch (e) {
  console.warn('bcrypt native module failed to load, falling back to bcryptjs');
  bcryptLib = require('bcryptjs');
}
const jwt = require('jsonwebtoken');
const { Pool } = require('pg');
const crypto = require('crypto');

// promisified wrappers to support both bcrypt (promise-based) and bcryptjs (callback-based)
function hashPassword(password, saltRounds=10) {
  return new Promise((resolve, reject) => {
    try {
      bcryptLib.hash(password, saltRounds, (err, hashed) => {
        if (err) return reject(err);
        resolve(hashed);
      });
    } catch (e) {
      reject(e);
    }
  });
}

function comparePassword(password, hash) {
  return new Promise((resolve, reject) => {
    try {
      bcryptLib.compare(password, hash, (err, ok) => {
        if (err) return reject(err);
        resolve(ok);
      });
    } catch (e) {
      reject(e);
    }
  });
}

const router = express.Router();

const pool = new Pool({ connectionString: process.env.DATABASE_URL || 'postgresql://financeuser:financepass@localhost:5432/finance_os' });
const JWT_SECRET = process.env.JWT_SECRET || 'changeme_in_production';
const ACCESS_EXPIRES = '15m';
const REFRESH_DAYS = 30;

function signAccessToken(user) {
  return jwt.sign({ sub: user.id, email: user.email }, JWT_SECRET, { expiresIn: ACCESS_EXPIRES });
}

router.post('/signup', async (req, res) => {
  try {
    const { email, password, display_name } = req.body;
    if (!email || !password) return res.status(400).json({ error: 'email and password required' });
    const hashed = await hashPassword(password, 10);
    const q = `INSERT INTO users (email, password_hash, display_name) VALUES ($1,$2,$3) RETURNING id, email, display_name`;
    const r = await pool.query(q, [email.toLowerCase(), hashed, display_name || null]);
    const user = r.rows[0];
    res.status(201).json({ user });
  } catch (err) {
    if (err && err.code === '23505') return res.status(409).json({ error: 'email already exists' });
    console.error(err);
    res.status(500).json({ error: 'internal error' });
  }
});

router.post('/login', async (req, res) => {
  try {
    const { email, password, device_name } = req.body;
    if (!email || !password) return res.status(400).json({ error: 'email and password required' });
    const q = `SELECT id, email, password_hash, display_name FROM users WHERE email = $1 AND deleted_at IS NULL`;
    const r = await pool.query(q, [email.toLowerCase()]);
    const user = r.rows[0];
    if (!user) return res.status(401).json({ error: 'invalid credentials' });
    const ok = await comparePassword(password, user.password_hash);
    if (!ok) return res.status(401).json({ error: 'invalid credentials' });

    const accessToken = signAccessToken(user);
    const refreshToken = crypto.randomBytes(64).toString('hex');
    const refreshHash = crypto.createHash('sha256').update(refreshToken).digest('hex');
    const expiresAt = new Date(Date.now() + REFRESH_DAYS * 24 * 60 * 60 * 1000);

    await pool.query(`INSERT INTO user_sessions (user_id, refresh_token_hash, device_name, user_agent, ip_address, expires_at) VALUES ($1,$2,$3,$4,$5,$6)`,
      [user.id, refreshHash, device_name || null, req.headers['user-agent'] || null, req.ip || null, expiresAt]);

    res.json({ accessToken, refreshToken });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'internal error' });
  }
});

router.post('/refresh', async (req, res) => {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) return res.status(400).json({ error: 'refreshToken required' });
    const h = crypto.createHash('sha256').update(refreshToken).digest('hex');
    const q = `SELECT us.id as session_id, us.user_id, u.email FROM user_sessions us JOIN users u ON u.id = us.user_id WHERE us.refresh_token_hash = $1 AND us.revoked_at IS NULL AND us.expires_at > now()`;
    const r = await pool.query(q, [h]);
    const row = r.rows[0];
    if (!row) return res.status(401).json({ error: 'invalid refresh token' });

    // revoke old session
    await pool.query(`UPDATE user_sessions SET revoked_at = now() WHERE id = $1`, [row.session_id]);

    // issue new tokens
    const user = { id: row.user_id, email: row.email };
    const accessToken = signAccessToken(user);
    const newRefreshToken = crypto.randomBytes(64).toString('hex');
    const newHash = crypto.createHash('sha256').update(newRefreshToken).digest('hex');
    const expiresAt = new Date(Date.now() + REFRESH_DAYS * 24 * 60 * 60 * 1000);

    await pool.query(`INSERT INTO user_sessions (user_id, refresh_token_hash, device_name, user_agent, ip_address, expires_at) VALUES ($1,$2,$3,$4,$5,$6)`,
      [user.id, newHash, null, req.headers['user-agent'] || null, req.ip || null, expiresAt]);

    res.json({ accessToken, refreshToken: newRefreshToken });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'internal error' });
  }
});

router.get('/me', async (req, res) => {
  try {
    const auth = req.headers.authorization || '';
    const m = auth.match(/^Bearer\s+(.+)$/i);
    if (!m) return res.status(401).json({ error: 'missing token' });
    const token = m[1];
    let payload;
    try { payload = jwt.verify(token, JWT_SECRET); } catch (e) { return res.status(401).json({ error: 'invalid token' }); }
    const q = `SELECT id, email, display_name, base_currency, locale, timezone FROM users WHERE id = $1 AND deleted_at IS NULL`;
    const r = await pool.query(q, [payload.sub]);
    const user = r.rows[0];
    if (!user) return res.status(404).json({ error: 'user not found' });
    res.json({ user });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'internal error' });
  }
});

module.exports = router;
