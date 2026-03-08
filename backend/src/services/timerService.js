import { pool, query } from '../db.js';

async function getOpenTaskSession(taskId, userId, client = null) {
  const runner = client || { query };
  const result = await runner.query(
    `SELECT id, started_at
     FROM task_timer_sessions
     WHERE task_id = $1 AND user_id = $2 AND ended_at IS NULL
     ORDER BY started_at DESC
     LIMIT 1`,
    [taskId, userId]
  );

  return result.rows[0] || null;
}

export async function startTaskTimer(taskId, userId) {
  const existing = await getOpenTaskSession(taskId, userId);
  if (existing) {
    return { alreadyRunning: true, session: existing };
  }

  const result = await query(
    `INSERT INTO task_timer_sessions (task_id, user_id, started_at)
     VALUES ($1, $2, NOW())
     RETURNING id, task_id, started_at`,
    [taskId, userId]
  );

  await query('UPDATE tasks SET last_active_at = NOW() WHERE id = $1', [taskId]);

  return { alreadyRunning: false, session: result.rows[0] };
}

export async function pauseOrStopTaskTimer(taskId, userId) {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');
    const openSession = await getOpenTaskSession(taskId, userId, client);

    if (!openSession) {
      await client.query('ROLLBACK');
      return null;
    }

    const updateResult = await client.query(
      `UPDATE task_timer_sessions
       SET ended_at = NOW(),
           duration_seconds = GREATEST(0, FLOOR(EXTRACT(EPOCH FROM (NOW() - started_at)))::INT)
       WHERE id = $1
       RETURNING id, task_id, started_at, ended_at, duration_seconds`,
      [openSession.id]
    );

    await client.query('UPDATE tasks SET last_active_at = NOW() WHERE id = $1', [taskId]);
    await client.query('COMMIT');

    return updateResult.rows[0];
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export async function getTaskTimerSummary(taskId) {
  const result = await query(
    `SELECT
      COALESCE(SUM(duration_seconds), 0) +
      COALESCE(SUM(
        CASE WHEN ended_at IS NULL
          THEN GREATEST(0, FLOOR(EXTRACT(EPOCH FROM (NOW() - started_at)))::INT)
          ELSE 0
        END
      ), 0) AS total_seconds,
      BOOL_OR(ended_at IS NULL) AS is_running,
      MAX(CASE WHEN ended_at IS NULL THEN started_at END) AS running_since
     FROM task_timer_sessions
     WHERE task_id = $1`,
    [taskId]
  );

  return result.rows[0] || { total_seconds: 0, is_running: false, running_since: null };
}

export async function getActiveTaskTimers(userId, isMaster = false) {
  const whereClauses = ['s.ended_at IS NULL'];
  const values = [];

  if (!isMaster) {
    values.push(userId);
    whereClauses.push(`s.user_id = $${values.length}`);
    whereClauses.push(`(t.owner_user_id = $${values.length} OR t.assigned_to_user_id = $${values.length})`);
  }

  const result = await query(
    `SELECT
      t.id,
      t.id AS task_id,
      t.task_code,
      t.title,
      t.priority,
      t.status,
      t.pending_with,
      s.user_id,
      u.username AS timer_user,
      s.started_at,
      GREATEST(0, FLOOR(EXTRACT(EPOCH FROM (NOW() - s.started_at)))::INT) AS current_running_seconds
     FROM task_timer_sessions s
     JOIN tasks t ON t.id = s.task_id
     JOIN users u ON u.id = s.user_id
     WHERE ${whereClauses.join(' AND ')}
     ORDER BY s.started_at ASC`,
    values
  );

  return result.rows;
}

export async function pauseAllTaskTimers(userId) {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const activeResult = await client.query(
      `SELECT id, task_id, started_at
       FROM task_timer_sessions
       WHERE user_id = $1 AND ended_at IS NULL
       FOR UPDATE`,
      [userId]
    );

    if (activeResult.rowCount === 0) {
      await client.query('COMMIT');
      return [];
    }

    const sessionIds = activeResult.rows.map((r) => r.id);

    const updated = await client.query(
      `UPDATE task_timer_sessions
       SET ended_at = NOW(),
           duration_seconds = GREATEST(0, FLOOR(EXTRACT(EPOCH FROM (NOW() - started_at)))::INT)
       WHERE id = ANY($1::bigint[])
       RETURNING id, task_id, duration_seconds`,
      [sessionIds]
    );

    await client.query(
      `UPDATE tasks
       SET last_active_at = NOW()
       WHERE id = ANY($1::bigint[])`,
      [activeResult.rows.map((r) => r.task_id)]
    );

    await client.query('COMMIT');
    return updated.rows;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

async function getOpenSubtaskSession(subtaskId, userId, client = null) {
  const runner = client || { query };
  const result = await runner.query(
    `SELECT id, started_at
     FROM subtask_timer_sessions
     WHERE subtask_id = $1 AND user_id = $2 AND ended_at IS NULL
     ORDER BY started_at DESC
     LIMIT 1`,
    [subtaskId, userId]
  );

  return result.rows[0] || null;
}

export async function startSubtaskTimer(subtaskId, userId) {
  const existing = await getOpenSubtaskSession(subtaskId, userId);
  if (existing) {
    return { alreadyRunning: true, session: existing };
  }

  const result = await query(
    `INSERT INTO subtask_timer_sessions (subtask_id, user_id, started_at)
     VALUES ($1, $2, NOW())
     RETURNING id, subtask_id, started_at`,
    [subtaskId, userId]
  );

  return { alreadyRunning: false, session: result.rows[0] };
}

export async function pauseOrStopSubtaskTimer(subtaskId, userId) {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');
    const openSession = await getOpenSubtaskSession(subtaskId, userId, client);

    if (!openSession) {
      await client.query('ROLLBACK');
      return null;
    }

    const updateResult = await client.query(
      `UPDATE subtask_timer_sessions
       SET ended_at = NOW(),
           duration_seconds = GREATEST(0, FLOOR(EXTRACT(EPOCH FROM (NOW() - started_at)))::INT)
       WHERE id = $1
       RETURNING id, subtask_id, started_at, ended_at, duration_seconds`,
      [openSession.id]
    );

    await client.query(
      `UPDATE subtasks
       SET time_spent_seconds = time_spent_seconds + $1
       WHERE id = $2`,
      [updateResult.rows[0].duration_seconds, subtaskId]
    );

    await client.query('COMMIT');
    return updateResult.rows[0];
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}
