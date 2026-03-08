import { Router } from 'express';
import { z } from 'zod';
import { query } from '../db.js';
import { logActivity } from '../services/activityService.js';
import { detectPriorityKeywords, suggestPriorityFromText } from '../services/priorityService.js';
import {
  getActiveTaskTimers,
  getTaskTimerSummary,
  pauseAllTaskTimers,
  pauseOrStopSubtaskTimer,
  pauseOrStopTaskTimer,
  startSubtaskTimer,
  startTaskTimer,
} from '../services/timerService.js';

const router = Router();

const sourceValues = ['Email', 'Jira', 'ALM', 'Internal'];
const priorityValues = ['High', 'Medium', 'Low'];
const statusValues = ['Open', 'In Progress', 'Waiting', 'Blocked', 'Completed'];

const emptyStringToNull = (value) => {
  if (typeof value === 'string' && value.trim() === '') {
    return null;
  }
  return value;
};

const optionalUrlField = z.preprocess(emptyStringToNull, z.string().url().nullable().optional());
const optionalStringField = (maxLength) =>
  z.preprocess(emptyStringToNull, z.string().max(maxLength).nullable().optional());
const optionalTextField = z.preprocess(emptyStringToNull, z.string().nullable().optional());

const taskSchema = z.object({
  external_defect_id: optionalStringField(120),
  title: z.preprocess((value) => {
    if (typeof value !== 'string') {
      return value;
    }
    const trimmed = value.trim();
    return trimmed === '' ? undefined : trimmed;
  }, z.string().min(1).max(255).optional()),
  description: optionalTextField,
  priority: z.enum(priorityValues).optional(),
  status: z.enum(statusValues).optional(),
  assigned_to_user_id: z.coerce.number().int().positive().optional().nullable(),
  assigned_to: optionalStringField(120),
  pending_with: optionalStringField(150),
  source: z.enum(sourceValues).optional(),
  remarks: optionalTextField,
  tags: z.array(z.string().max(50)).optional(),
  jira_ticket_link: optionalUrlField,
  alm_defect_link: optionalUrlField,
  email_reference: optionalStringField(255),
  defect_url: optionalUrlField,
});

const subtaskSchema = z.object({
  name: z.string().min(1).max(255),
  description: z.string().optional().nullable(),
  status: z.enum(statusValues).optional(),
  time_spent_seconds: z.coerce.number().int().min(0).optional(),
});

const quickUpdateSchema = z.object({
  pending_with: z.string().max(150).optional().nullable(),
  status: z.enum(statusValues).optional(),
  remark: z.string().min(1).max(4000).optional(),
});

const quickAddSchema = z.object({
  title: z.string().min(1).max(255),
  priority: z.enum(priorityValues).optional(),
  pending_with: z.string().max(150).optional().nullable(),
  tag: z.string().max(50).optional().nullable(),
});

function toNullable(value) {
  if (value === undefined || value === null) {
    return null;
  }

  if (typeof value === 'string' && value.trim() === '') {
    return null;
  }

  return value;
}

async function getAccessibleTask(taskId, userId) {
  const access =
    userId.role === 'master'
      ? { clause: '1=1', values: [taskId] }
      : {
          clause: '(owner_user_id = $2 OR assigned_to_user_id = $2)',
          values: [taskId, userId.id],
        };

  const result = await query(
    `SELECT *
     FROM tasks
     WHERE id = $1
       AND ${access.clause}
     LIMIT 1`,
    access.values
  );

  return result.rows[0] || null;
}

async function getTaskDetail(taskId, userId) {
  const access =
    userId.role === 'master'
      ? { clause: '1=1', values: [taskId] }
      : {
          clause: '(t.owner_user_id = $2 OR t.assigned_to_user_id = $2)',
          values: [taskId, userId.id],
        };

  const taskResult = await query(
    `WITH timer_totals AS (
      SELECT
        task_id,
        COALESCE(SUM(duration_seconds), 0) AS closed_seconds,
        COALESCE(SUM(CASE WHEN ended_at IS NULL THEN GREATEST(0, FLOOR(EXTRACT(EPOCH FROM (NOW() - started_at)))::INT) ELSE 0 END), 0) AS running_seconds,
        BOOL_OR(ended_at IS NULL) AS is_running,
        MAX(CASE WHEN ended_at IS NULL THEN started_at END) AS running_since
      FROM task_timer_sessions
      GROUP BY task_id
    )
    SELECT
      t.*,
      u.full_name AS owner_name,
      assignee.full_name AS assigned_user_name,
      COALESCE(tt.closed_seconds, 0) + COALESCE(tt.running_seconds, 0) AS total_seconds,
      COALESCE(tt.running_seconds, 0) AS running_seconds,
      COALESCE(tt.is_running, FALSE) AS is_running,
      tt.running_since
    FROM tasks t
    JOIN users u ON u.id = t.owner_user_id
    LEFT JOIN users assignee ON assignee.id = t.assigned_to_user_id
    LEFT JOIN timer_totals tt ON tt.task_id = t.id
    WHERE t.id = $1
      AND ${access.clause}
    LIMIT 1`,
    access.values
  );

  if (taskResult.rowCount === 0) {
    return null;
  }

  const task = taskResult.rows[0];

  const [subtasksResult, logsResult] = await Promise.all([
    query(
      `WITH subtask_running AS (
        SELECT
          subtask_id,
          COALESCE(SUM(CASE WHEN ended_at IS NULL THEN GREATEST(0, FLOOR(EXTRACT(EPOCH FROM (NOW() - started_at)))::INT) ELSE 0 END), 0) AS running_seconds,
          BOOL_OR(ended_at IS NULL) AS is_running
        FROM subtask_timer_sessions
        GROUP BY subtask_id
      )
      SELECT
        s.*,
        COALESCE(sr.running_seconds, 0) AS running_seconds,
        COALESCE(sr.is_running, FALSE) AS is_running
      FROM subtasks s
      LEFT JOIN subtask_running sr ON sr.subtask_id = s.id
      WHERE s.task_id = $1
      ORDER BY s.created_at ASC`,
      [taskId]
    ),
    query(
      `SELECT id, action, details, created_at
       FROM activity_logs
       WHERE task_id = $1
       ORDER BY created_at DESC
       LIMIT 200`,
      [taskId]
    ),
  ]);

  return {
    ...task,
    subtasks: subtasksResult.rows,
    activity_logs: logsResult.rows,
  };
}

function buildTaskFilter(queryParams, userId, forCount = false) {
  const values = [];
  const where = [];

  if (userId.role !== 'master') {
    values.push(userId.id);
    where.push('(t.owner_user_id = $1 OR t.assigned_to_user_id = $1)');
  }

  const addOptionalFilter = (field, value) => {
    if (!value) {
      return;
    }

    values.push(value);
    where.push(`${field} = $${values.length}`);
  };

  addOptionalFilter('t.priority', queryParams.priority);
  addOptionalFilter('t.status', queryParams.status);

  if (queryParams.assigned_to) {
    values.push(queryParams.assigned_to);
    where.push(`LOWER(t.assigned_to) = LOWER($${values.length})`);
  }

  if (queryParams.pending_with) {
    values.push(queryParams.pending_with);
    where.push(`LOWER(t.pending_with) = LOWER($${values.length})`);
  }

  if (queryParams.search) {
    values.push(`%${queryParams.search}%`);
    where.push(`(
      t.task_code ILIKE $${values.length}
      OR t.external_defect_id ILIKE $${values.length}
      OR t.title ILIKE $${values.length}
      OR t.description ILIKE $${values.length}
      OR EXISTS (
        SELECT 1 FROM unnest(t.tags) tag WHERE tag ILIKE $${values.length}
      )
    )`);
  }

  const whereClause = where.length ? `WHERE ${where.join(' AND ')}` : '';

  if (forCount) {
    return { whereClause, values };
  }

  const allowedSort = {
    created_at: 't.created_at',
    updated_at: 't.updated_at',
    priority: `CASE t.priority WHEN 'High' THEN 1 WHEN 'Medium' THEN 2 ELSE 3 END`,
    status: 't.status',
    time_spent: 'total_seconds',
    title: 't.title',
    task_id: 't.task_code',
  };

  const sortBy = allowedSort[queryParams.sort_by] || 't.updated_at';
  const sortOrder = queryParams.sort_order === 'asc' ? 'ASC' : 'DESC';

  return { whereClause, values, sortBy, sortOrder };
}

router.get('/', async (req, res, next) => {
  try {
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.min(100, Math.max(1, Number(req.query.limit || 25)));
    const offset = (page - 1) * limit;

    const filter = buildTaskFilter(req.query, req.user);
    const countFilter = buildTaskFilter(req.query, req.user, true);

    const [countResult, tasksResult] = await Promise.all([
      query(`SELECT COUNT(*)::INT AS total FROM tasks t ${countFilter.whereClause}`, countFilter.values),
      query(
        `WITH timer_totals AS (
          SELECT
            task_id,
            COALESCE(SUM(duration_seconds), 0) AS closed_seconds,
            COALESCE(SUM(CASE WHEN ended_at IS NULL THEN GREATEST(0, FLOOR(EXTRACT(EPOCH FROM (NOW() - started_at)))::INT) ELSE 0 END), 0) AS running_seconds,
            BOOL_OR(ended_at IS NULL) AS is_running,
            MAX(CASE WHEN ended_at IS NULL THEN started_at END) AS running_since
          FROM task_timer_sessions
          GROUP BY task_id
        )
        SELECT
          t.id,
          t.task_code,
          t.external_defect_id,
          t.title,
          t.priority,
          t.status,
          t.assigned_to,
          t.pending_with,
          t.source,
          t.tags,
          t.created_at,
          t.updated_at,
          t.last_active_at,
          COALESCE(tt.closed_seconds, 0) + COALESCE(tt.running_seconds, 0) AS total_seconds,
          COALESCE(tt.running_seconds, 0) AS running_seconds,
          COALESCE(tt.is_running, FALSE) AS is_running,
          tt.running_since
        FROM tasks t
        LEFT JOIN timer_totals tt ON tt.task_id = t.id
        ${filter.whereClause}
        ORDER BY ${filter.sortBy} ${filter.sortOrder}
        LIMIT $${filter.values.length + 1} OFFSET $${filter.values.length + 2}`,
        [...filter.values, limit, offset]
      ),
    ]);

    return res.json({
      page,
      limit,
      total: countResult.rows[0].total,
      items: tasksResult.rows,
    });
  } catch (error) {
    return next(error);
  }
});

router.get('/timers/active', async (req, res, next) => {
  try {
    const items = await getActiveTaskTimers(req.user.id, req.user.role === "master");
    return res.json(items);
  } catch (error) {
    return next(error);
  }
});

router.post('/timers/pause-all', async (req, res, next) => {
  try {
    const paused = await pauseAllTaskTimers(req.user.id);

    await Promise.all(
      paused.map((session) =>
        logActivity({
          taskId: session.task_id,
          userId: req.user.id,
          action: 'Timer paused (idle detection)',
          details: { duration_seconds: session.duration_seconds },
        })
      )
    );

    return res.json({ paused_count: paused.length });
  } catch (error) {
    return next(error);
  }
});

router.get('/priority/suggest', async (req, res, next) => {
  try {
    const title = String(req.query.title || '');
    const description = String(req.query.description || '');
    const matchedKeywords = detectPriorityKeywords(title, description);
    const suggestedPriority = suggestPriorityFromText(title, description);

    return res.json({
      suggested_priority: suggestedPriority,
      matched_keywords: matchedKeywords,
      confidence: matchedKeywords.length > 0 ? 0.9 : 0.55,
    });
  } catch (error) {
    return next(error);
  }
});

router.post('/quick-add', async (req, res, next) => {
  try {
    const payload = quickAddSchema.parse(req.body);
    const suggestedPriority = suggestPriorityFromText(payload.title, '');
    const tags = payload.tag ? [payload.tag.trim()].filter(Boolean) : [];

    const result = await query(
      `INSERT INTO tasks (
        owner_user_id,
        title,
        priority,
        suggested_priority,
        status,
        pending_with,
        source,
        tags,
        last_active_at
      ) VALUES (
        $1, $2, COALESCE($3, 'Medium'::priority_level), $4, 'Open'::task_status,
        $5, 'Internal'::task_source, COALESCE($6, '{}'::text[]), NOW()
      )
      RETURNING id`,
      [req.user.id, payload.title, payload.priority, suggestedPriority, toNullable(payload.pending_with), tags]
    );

    const taskId = result.rows[0].id;

    await logActivity({
      taskId,
      userId: req.user.id,
      action: 'Task quick-created',
      details: { title: payload.title, priority: payload.priority || 'Medium' },
    });

    const detail = await getTaskDetail(taskId, req.user);
    return res.status(201).json(detail);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ message: 'Invalid quick-add payload', errors: error.flatten() });
    }
    return next(error);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const payload = taskSchema.parse(req.body);
    const normalizedTitle = payload.title || 'Untitled Task';
    const suggestedPriority = suggestPriorityFromText(normalizedTitle, payload.description || '');

    const result = await query(
      `INSERT INTO tasks (
        owner_user_id,
        assigned_to_user_id,
        assigned_to,
        external_defect_id,
        title,
        description,
        priority,
        suggested_priority,
        status,
        pending_with,
        source,
        remarks,
        tags,
        jira_ticket_link,
        alm_defect_link,
        email_reference,
        defect_url,
        last_active_at
      ) VALUES (
        $1, $2, $3, $4, $5, $6, COALESCE($7, 'Medium'::priority_level), $8,
        COALESCE($9, 'Open'::task_status), COALESCE($10, NULL), COALESCE($11, 'Internal'::task_source),
        $12, COALESCE($13, '{}'::text[]), $14, $15, $16, $17, NOW()
      )
      RETURNING id`,
      [
        req.user.id,
        toNullable(payload.assigned_to_user_id),
        toNullable(payload.assigned_to),
        toNullable(payload.external_defect_id),
        normalizedTitle,
        toNullable(payload.description),
        payload.priority,
        suggestedPriority,
        payload.status,
        toNullable(payload.pending_with),
        payload.source,
        toNullable(payload.remarks),
        payload.tags,
        toNullable(payload.jira_ticket_link),
        toNullable(payload.alm_defect_link),
        toNullable(payload.email_reference),
        toNullable(payload.defect_url),
      ]
    );

    const taskId = result.rows[0].id;

    await logActivity({
      taskId,
      userId: req.user.id,
      action: 'Task created',
      details: {
        title: normalizedTitle,
        priority: payload.priority || 'Medium',
        suggested_priority: suggestedPriority,
      },
    });

    const detail = await getTaskDetail(taskId, req.user);
    return res.status(201).json(detail);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ message: 'Invalid task payload', errors: error.flatten() });
    }

    return next(error);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const taskId = Number(req.params.id);
    if (Number.isNaN(taskId)) {
      return res.status(400).json({ message: 'Invalid task id' });
    }

    const detail = await getTaskDetail(taskId, req.user);

    if (!detail) {
      return res.status(404).json({ message: 'Task not found' });
    }

    return res.json(detail);
  } catch (error) {
    return next(error);
  }
});

router.patch('/:id', async (req, res, next) => {
  try {
    const taskId = Number(req.params.id);
    if (Number.isNaN(taskId)) {
      return res.status(400).json({ message: 'Invalid task id' });
    }

    const existing = await getAccessibleTask(taskId, req.user);
    if (!existing) {
      return res.status(404).json({ message: 'Task not found' });
    }

    const payload = taskSchema.partial().parse(req.body);

    if (Object.keys(payload).length === 0) {
      return res.status(400).json({ message: 'No fields to update' });
    }

    const mergedDescription = payload.description === undefined ? existing.description : payload.description;
    const mergedTitle = payload.title === undefined ? existing.title : payload.title;
    const suggestedPriority = suggestPriorityFromText(mergedTitle, mergedDescription || '');

    const fields = [];
    const values = [];

    const setField = (column, value, nullable = true) => {
      fields.push(`${column} = $${values.length + 1}`);
      values.push(nullable ? toNullable(value) : value);
    };

    if (payload.external_defect_id !== undefined) setField('external_defect_id', payload.external_defect_id);
    if (payload.title !== undefined) setField('title', payload.title, false);
    if (payload.description !== undefined) setField('description', payload.description);
    if (payload.priority !== undefined) setField('priority', payload.priority, false);
    if (payload.status !== undefined) setField('status', payload.status, false);
    if (payload.assigned_to_user_id !== undefined) setField('assigned_to_user_id', payload.assigned_to_user_id);
    if (payload.assigned_to !== undefined) setField('assigned_to', payload.assigned_to);
    if (payload.pending_with !== undefined) setField('pending_with', payload.pending_with);
    if (payload.source !== undefined) setField('source', payload.source, false);
    if (payload.remarks !== undefined) setField('remarks', payload.remarks);
    if (payload.tags !== undefined) {
      fields.push(`tags = $${values.length + 1}`);
      values.push(payload.tags || []);
    }
    if (payload.jira_ticket_link !== undefined) setField('jira_ticket_link', payload.jira_ticket_link);
    if (payload.alm_defect_link !== undefined) setField('alm_defect_link', payload.alm_defect_link);
    if (payload.email_reference !== undefined) setField('email_reference', payload.email_reference);
    if (payload.defect_url !== undefined) setField('defect_url', payload.defect_url);

    fields.push(`suggested_priority = $${values.length + 1}`);
    values.push(suggestedPriority);

    fields.push(`last_active_at = NOW()`);

    values.push(taskId);

    await query(`UPDATE tasks SET ${fields.join(', ')} WHERE id = $${values.length}`, values);

    await logActivity({
      taskId,
      userId: req.user.id,
      action: 'Task updated',
      details: payload,
    });

    const detail = await getTaskDetail(taskId, req.user);
    return res.json(detail);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ message: 'Invalid task payload', errors: error.flatten() });
    }

    return next(error);
  }
});

router.patch('/:id/quick', async (req, res, next) => {
  try {
    const taskId = Number(req.params.id);
    if (Number.isNaN(taskId)) {
      return res.status(400).json({ message: 'Invalid task id' });
    }

    const existing = await getAccessibleTask(taskId, req.user);
    if (!existing) {
      return res.status(404).json({ message: 'Task not found' });
    }

    const payload = quickUpdateSchema.parse(req.body);

    if (payload.pending_with === undefined && payload.status === undefined && payload.remark === undefined) {
      return res.status(400).json({ message: 'No quick update values provided' });
    }

    const updates = [];
    const values = [];

    if (payload.pending_with !== undefined) {
      updates.push(`pending_with = $${values.length + 1}`);
      values.push(toNullable(payload.pending_with));
    }

    if (payload.status !== undefined) {
      updates.push(`status = $${values.length + 1}`);
      values.push(payload.status);
    }

    if (payload.remark) {
      updates.push(`remarks = CONCAT(COALESCE(remarks, ''), CASE WHEN remarks IS NULL OR remarks = '' THEN '' ELSE E'\\n' END, $${values.length + 1})`);
      values.push(`[${new Date().toISOString()}] ${payload.remark}`);
    }

    updates.push('last_active_at = NOW()');

    values.push(taskId);

    await query(`UPDATE tasks SET ${updates.join(', ')} WHERE id = $${values.length}`, values);

    if (payload.pending_with !== undefined) {
      await logActivity({
        taskId,
        userId: req.user.id,
        action: 'Pending with updated',
        details: { pending_with: payload.pending_with },
      });
    }

    if (payload.status !== undefined) {
      await logActivity({
        taskId,
        userId: req.user.id,
        action: 'Status changed',
        details: { from: existing.status, to: payload.status },
      });
    }

    if (payload.remark) {
      await logActivity({
        taskId,
        userId: req.user.id,
        action: 'Remark added',
        details: { remark: payload.remark },
      });
    }

    const detail = await getTaskDetail(taskId, req.user);
    return res.json(detail);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ message: 'Invalid quick update payload', errors: error.flatten() });
    }

    return next(error);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const taskId = Number(req.params.id);
    if (Number.isNaN(taskId)) {
      return res.status(400).json({ message: 'Invalid task id' });
    }

    const existing = await getAccessibleTask(taskId, req.user);
    if (!existing) {
      return res.status(404).json({ message: 'Task not found' });
    }

    await query('DELETE FROM tasks WHERE id = $1', [taskId]);
    return res.status(204).send();
  } catch (error) {
    return next(error);
  }
});

router.post('/:id/timer/start', async (req, res, next) => {
  try {
    const taskId = Number(req.params.id);
    if (Number.isNaN(taskId)) {
      return res.status(400).json({ message: 'Invalid task id' });
    }

    const task = await getAccessibleTask(taskId, req.user);
    if (!task) {
      return res.status(404).json({ message: 'Task not found' });
    }

    const result = await startTaskTimer(taskId, req.user.id);

    if (!result.alreadyRunning) {
      await logActivity({
        taskId,
        userId: req.user.id,
        action: 'Timer started',
        details: { started_at: result.session.started_at },
      });
    }

    const summary = await getTaskTimerSummary(taskId);
    return res.json({ ...summary, already_running: result.alreadyRunning });
  } catch (error) {
    return next(error);
  }
});

router.post('/:id/timer/resume', async (req, res, next) => {
  try {
    const taskId = Number(req.params.id);
    if (Number.isNaN(taskId)) {
      return res.status(400).json({ message: 'Invalid task id' });
    }

    const task = await getAccessibleTask(taskId, req.user);
    if (!task) {
      return res.status(404).json({ message: 'Task not found' });
    }

    const result = await startTaskTimer(taskId, req.user.id);

    if (!result.alreadyRunning) {
      await logActivity({
        taskId,
        userId: req.user.id,
        action: 'Timer resumed',
        details: { started_at: result.session.started_at },
      });
    }

    const summary = await getTaskTimerSummary(taskId);
    return res.json({ ...summary, already_running: result.alreadyRunning });
  } catch (error) {
    return next(error);
  }
});

router.post('/:id/timer/pause', async (req, res, next) => {
  try {
    const taskId = Number(req.params.id);
    if (Number.isNaN(taskId)) {
      return res.status(400).json({ message: 'Invalid task id' });
    }

    const task = await getAccessibleTask(taskId, req.user);
    if (!task) {
      return res.status(404).json({ message: 'Task not found' });
    }

    const paused = await pauseOrStopTaskTimer(taskId, req.user.id);
    if (!paused) {
      const summary = await getTaskTimerSummary(taskId);
      return res.json({ ...summary, already_running: false });
    }

    await logActivity({
      taskId,
      userId: req.user.id,
      action: 'Timer paused',
      details: {
        started_at: paused.started_at,
        ended_at: paused.ended_at,
        duration_seconds: paused.duration_seconds,
      },
    });

    const summary = await getTaskTimerSummary(taskId);
    return res.json(summary);
  } catch (error) {
    return next(error);
  }
});

router.post('/:id/timer/stop', async (req, res, next) => {
  try {
    const taskId = Number(req.params.id);
    if (Number.isNaN(taskId)) {
      return res.status(400).json({ message: 'Invalid task id' });
    }

    const task = await getAccessibleTask(taskId, req.user);
    if (!task) {
      return res.status(404).json({ message: 'Task not found' });
    }

    const stopped = await pauseOrStopTaskTimer(taskId, req.user.id);
    if (!stopped) {
      const summary = await getTaskTimerSummary(taskId);
      return res.json({ ...summary, already_running: false });
    }

    await logActivity({
      taskId,
      userId: req.user.id,
      action: 'Timer stopped',
      details: {
        started_at: stopped.started_at,
        ended_at: stopped.ended_at,
        duration_seconds: stopped.duration_seconds,
      },
    });

    const summary = await getTaskTimerSummary(taskId);
    return res.json(summary);
  } catch (error) {
    return next(error);
  }
});

router.post('/:id/subtasks', async (req, res, next) => {
  try {
    const taskId = Number(req.params.id);
    if (Number.isNaN(taskId)) {
      return res.status(400).json({ message: 'Invalid task id' });
    }

    const task = await getAccessibleTask(taskId, req.user);
    if (!task) {
      return res.status(404).json({ message: 'Task not found' });
    }

    const payload = subtaskSchema.parse(req.body);

    const result = await query(
      `INSERT INTO subtasks (task_id, name, description, status, time_spent_seconds)
       VALUES ($1, $2, $3, COALESCE($4, 'Open'::subtask_status), COALESCE($5, 0))
       RETURNING *`,
      [taskId, payload.name, toNullable(payload.description), payload.status, payload.time_spent_seconds]
    );

    await logActivity({
      taskId,
      userId: req.user.id,
      action: 'Subtask added',
      details: { name: payload.name },
    });

    return res.status(201).json(result.rows[0]);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ message: 'Invalid subtask payload', errors: error.flatten() });
    }

    return next(error);
  }
});

router.patch('/:id/subtasks/:subtaskId', async (req, res, next) => {
  try {
    const taskId = Number(req.params.id);
    const subtaskId = Number(req.params.subtaskId);

    if (Number.isNaN(taskId) || Number.isNaN(subtaskId)) {
      return res.status(400).json({ message: 'Invalid id' });
    }

    const task = await getAccessibleTask(taskId, req.user);
    if (!task) {
      return res.status(404).json({ message: 'Task not found' });
    }

    const payload = subtaskSchema.partial().parse(req.body);

    if (Object.keys(payload).length === 0) {
      return res.status(400).json({ message: 'No fields to update' });
    }

    const existingResult = await query(
      `SELECT * FROM subtasks WHERE id = $1 AND task_id = $2`,
      [subtaskId, taskId]
    );

    if (existingResult.rowCount === 0) {
      return res.status(404).json({ message: 'Subtask not found' });
    }

    const sets = [];
    const values = [];

    if (payload.name !== undefined) {
      sets.push(`name = $${values.length + 1}`);
      values.push(payload.name);
    }

    if (payload.description !== undefined) {
      sets.push(`description = $${values.length + 1}`);
      values.push(toNullable(payload.description));
    }

    if (payload.status !== undefined) {
      sets.push(`status = $${values.length + 1}`);
      values.push(payload.status);
    }

    if (payload.time_spent_seconds !== undefined) {
      sets.push(`time_spent_seconds = $${values.length + 1}`);
      values.push(payload.time_spent_seconds);
    }

    values.push(subtaskId, taskId);

    const updatedResult = await query(
      `UPDATE subtasks
       SET ${sets.join(', ')}
       WHERE id = $${values.length - 1} AND task_id = $${values.length}
       RETURNING *`,
      values
    );

    await logActivity({
      taskId,
      userId: req.user.id,
      action: 'Subtask updated',
      details: { subtask_id: subtaskId, ...payload },
    });

    return res.json(updatedResult.rows[0]);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ message: 'Invalid subtask payload', errors: error.flatten() });
    }

    return next(error);
  }
});

router.delete('/:id/subtasks/:subtaskId', async (req, res, next) => {
  try {
    const taskId = Number(req.params.id);
    const subtaskId = Number(req.params.subtaskId);

    if (Number.isNaN(taskId) || Number.isNaN(subtaskId)) {
      return res.status(400).json({ message: 'Invalid id' });
    }

    const task = await getAccessibleTask(taskId, req.user);
    if (!task) {
      return res.status(404).json({ message: 'Task not found' });
    }

    const deleteResult = await query(
      `DELETE FROM subtasks WHERE id = $1 AND task_id = $2 RETURNING id`,
      [subtaskId, taskId]
    );

    if (deleteResult.rowCount === 0) {
      return res.status(404).json({ message: 'Subtask not found' });
    }

    await logActivity({
      taskId,
      userId: req.user.id,
      action: 'Subtask deleted',
      details: { subtask_id: subtaskId },
    });

    return res.status(204).send();
  } catch (error) {
    return next(error);
  }
});

router.post('/:id/subtasks/:subtaskId/timer/start', async (req, res, next) => {
  try {
    const taskId = Number(req.params.id);
    const subtaskId = Number(req.params.subtaskId);

    if (Number.isNaN(taskId) || Number.isNaN(subtaskId)) {
      return res.status(400).json({ message: 'Invalid id' });
    }

    const task = await getAccessibleTask(taskId, req.user);
    if (!task) {
      return res.status(404).json({ message: 'Task not found' });
    }

    const subtaskResult = await query(`SELECT id, task_id FROM subtasks WHERE id = $1 AND task_id = $2`, [subtaskId, taskId]);
    if (subtaskResult.rowCount === 0) {
      return res.status(404).json({ message: 'Subtask not found' });
    }

    const started = await startSubtaskTimer(subtaskId, req.user.id);

    await logActivity({
      taskId,
      userId: req.user.id,
      action: 'Subtask timer started',
      details: { subtask_id: subtaskId, already_running: started.alreadyRunning },
    });

    return res.json(started);
  } catch (error) {
    return next(error);
  }
});

router.post('/:id/subtasks/:subtaskId/timer/pause', async (req, res, next) => {
  try {
    const taskId = Number(req.params.id);
    const subtaskId = Number(req.params.subtaskId);

    if (Number.isNaN(taskId) || Number.isNaN(subtaskId)) {
      return res.status(400).json({ message: 'Invalid id' });
    }

    const task = await getAccessibleTask(taskId, req.user);
    if (!task) {
      return res.status(404).json({ message: 'Task not found' });
    }

    const subtaskResult = await query(`SELECT id, task_id FROM subtasks WHERE id = $1 AND task_id = $2`, [subtaskId, taskId]);
    if (subtaskResult.rowCount === 0) {
      return res.status(404).json({ message: 'Subtask not found' });
    }

    const paused = await pauseOrStopSubtaskTimer(subtaskId, req.user.id);

    await logActivity({
      taskId,
      userId: req.user.id,
      action: 'Subtask timer paused',
      details: { subtask_id: subtaskId, duration_seconds: paused?.duration_seconds || 0 },
    });

    return res.json(paused || { subtask_id: subtaskId, duration_seconds: 0 });
  } catch (error) {
    return next(error);
  }
});

router.post('/:id/subtasks/:subtaskId/timer/stop', async (req, res, next) => {
  try {
    const taskId = Number(req.params.id);
    const subtaskId = Number(req.params.subtaskId);

    if (Number.isNaN(taskId) || Number.isNaN(subtaskId)) {
      return res.status(400).json({ message: 'Invalid id' });
    }

    const task = await getAccessibleTask(taskId, req.user);
    if (!task) {
      return res.status(404).json({ message: 'Task not found' });
    }

    const subtaskResult = await query(`SELECT id, task_id FROM subtasks WHERE id = $1 AND task_id = $2`, [subtaskId, taskId]);
    if (subtaskResult.rowCount === 0) {
      return res.status(404).json({ message: 'Subtask not found' });
    }

    const stopped = await pauseOrStopSubtaskTimer(subtaskId, req.user.id);

    await logActivity({
      taskId,
      userId: req.user.id,
      action: 'Subtask timer stopped',
      details: { subtask_id: subtaskId, duration_seconds: stopped?.duration_seconds || 0 },
    });

    return res.json(stopped || { subtask_id: subtaskId, duration_seconds: 0 });
  } catch (error) {
    return next(error);
  }
});

export default router;
