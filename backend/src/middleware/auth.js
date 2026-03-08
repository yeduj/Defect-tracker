import { query } from '../db.js';
import { verifyAuthToken } from '../utils/authToken.js';

export async function attachCurrentUser(req, res, next) {
  const authHeader = req.header('authorization') || '';
  const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
  const fallbackHeaderId = req.header('x-user-id');
  let userId = null;

  if (bearerToken) {
    try {
      const decoded = verifyAuthToken(bearerToken);
      userId = Number(decoded.sub);
    } catch (error) {
      return res.status(401).json({ message: 'Invalid or expired token' });
    }
  } else if (fallbackHeaderId) {
    userId = Number(fallbackHeaderId);
  } else if (process.env.DEFAULT_USER_ID) {
    userId = Number(process.env.DEFAULT_USER_ID);
  }

  if (!userId || Number.isNaN(userId) || userId <= 0) {
    return res.status(401).json({ message: 'Authentication required' });
  }

  try {
    const result = await query(
      `SELECT id, username, full_name, email, role
       FROM users
       WHERE id = $1`,
      [userId]
    );

    if (result.rowCount === 0) {
      return res.status(401).json({ message: 'User not found' });
    }

    req.user = result.rows[0];
    return next();
  } catch (error) {
    return next(error);
  }
}
