import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { query } from '../db.js';
import { signAuthToken } from '../utils/authToken.js';
import { attachCurrentUser } from '../middleware/auth.js';

const router = Router();

const registerSchema = z.object({
  username: z.string().min(3).max(100),
  full_name: z.string().min(2).max(150),
  email: z.string().email().optional().nullable(),
  password: z.string().min(6).max(120),
});

const loginSchema = z.object({
  username: z.string().min(1).max(100),
  password: z.string().min(1).max(120),
});

function normalizeNullable(value) {
  if (value === undefined || value === null) {
    return null;
  }

  if (typeof value === 'string' && value.trim() === '') {
    return null;
  }

  return value;
}

router.post('/register', async (req, res, next) => {
  try {
    const payload = registerSchema.parse(req.body);

    const username = payload.username.trim().toLowerCase();
    const email = normalizeNullable(payload.email?.trim().toLowerCase());

    const existing = await query(
      `SELECT id
       FROM users
       WHERE username = $1
          OR ($2::text IS NOT NULL AND email = $2)
       LIMIT 1`,
      [username, email]
    );

    if (existing.rowCount > 0) {
      return res.status(409).json({ message: 'Username or email already exists' });
    }

    const passwordHash = await bcrypt.hash(payload.password, 10);

    const result = await query(
      `INSERT INTO users (username, full_name, email, password_hash, role)
       VALUES ($1, $2, $3, $4, 'user')
       RETURNING id, username, full_name, email, role, created_at`,
      [username, payload.full_name.trim(), email, passwordHash]
    );

    const user = result.rows[0];
    const token = signAuthToken({ sub: String(user.id), role: user.role, username: user.username });

    return res.status(201).json({ token, user });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ message: 'Invalid register payload', errors: error.flatten() });
    }

    return next(error);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const payload = loginSchema.parse(req.body);
    const username = payload.username.trim().toLowerCase();

    const result = await query(
      `SELECT id, username, full_name, email, role, password_hash
       FROM users
       WHERE username = $1
       LIMIT 1`,
      [username]
    );

    if (result.rowCount === 0) {
      return res.status(401).json({ message: 'Invalid username or password' });
    }

    const user = result.rows[0];
    const isValid = await bcrypt.compare(payload.password, user.password_hash || '');

    if (!isValid) {
      return res.status(401).json({ message: 'Invalid username or password' });
    }

    const token = signAuthToken({ sub: String(user.id), role: user.role, username: user.username });

    return res.json({
      token,
      user: {
        id: user.id,
        username: user.username,
        full_name: user.full_name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ message: 'Invalid login payload', errors: error.flatten() });
    }

    return next(error);
  }
});

router.get('/me', attachCurrentUser, async (req, res) => {
  res.json({ user: req.user });
});

router.get('/users', attachCurrentUser, async (req, res, next) => {
  try {
    if (req.user.role !== 'master') {
      return res.status(403).json({ message: 'Master role required' });
    }

    const result = await query(
      `SELECT
         u.id,
         u.username,
         u.full_name,
         u.email,
         u.role,
         u.created_at,
         COUNT(t.id)::INT AS owned_tasks
       FROM users u
       LEFT JOIN tasks t ON t.owner_user_id = u.id
       GROUP BY u.id
       ORDER BY u.created_at ASC`
    );

    return res.json(result.rows);
  } catch (error) {
    return next(error);
  }
});

export default router;
