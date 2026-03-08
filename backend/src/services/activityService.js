import { query } from '../db.js';

export async function logActivity({ taskId, userId, action, details = {} }) {
  await query(
    `INSERT INTO activity_logs (task_id, user_id, action, details)
     VALUES ($1, $2, $3, $4::jsonb)`,
    [taskId, userId, action, JSON.stringify(details)]
  );
}
