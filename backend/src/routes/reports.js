import { Router } from 'express';
import ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';
import { query } from '../db.js';

const router = Router();

function buildTaskFilter(user, queryParams = {}) {
  const where = [];
  const values = [];

  if (user.role !== 'master') {
    values.push(user.id);
    where.push('(t.owner_user_id = $1 OR t.assigned_to_user_id = $1)');
  }

  const addFilter = (clause, value) => {
    if (value === undefined || value === null || value === '') {
      return;
    }

    values.push(value);
    where.push(clause.replace('?', `$${values.length}`));
  };

  addFilter('t.priority = ?', queryParams.priority);
  addFilter('t.status = ?', queryParams.status);
  addFilter('LOWER(t.assigned_to) = LOWER(?)', queryParams.assigned_to);

  if (queryParams.task_id) {
    if (String(queryParams.task_id).startsWith('D-')) {
      addFilter('t.task_code = ?', queryParams.task_id);
    } else if (!Number.isNaN(Number(queryParams.task_id))) {
      addFilter('t.id = ?', Number(queryParams.task_id));
    }
  }

  if (queryParams.start_date) {
    addFilter('DATE(t.created_at) >= ?', queryParams.start_date);
  }

  if (queryParams.end_date) {
    addFilter('DATE(t.created_at) <= ?', queryParams.end_date);
  }

  return {
    whereClause: where.length ? `WHERE ${where.join(' AND ')}` : '',
    values,
  };
}

async function getExportData(user, queryParams) {
  const filter = buildTaskFilter(user, queryParams);

  const tasksResult = await query(
    `WITH timer_totals AS (
      SELECT
        task_id,
        COALESCE(SUM(duration_seconds), 0)
        + COALESCE(SUM(CASE WHEN ended_at IS NULL THEN GREATEST(0, FLOOR(EXTRACT(EPOCH FROM (NOW() - started_at)))::INT) ELSE 0 END), 0) AS total_seconds
      FROM task_timer_sessions
      GROUP BY task_id
    )
    SELECT
      t.id,
      t.task_code,
      t.title,
      t.priority,
      t.status,
      COALESCE(t.assigned_to, '') AS assigned_to,
      COALESCE(t.pending_with, '') AS pending_with,
      COALESCE(tt.total_seconds, 0)::INT AS total_seconds,
      t.created_at,
      t.updated_at,
      t.description,
      t.remarks,
      t.source,
      t.external_defect_id,
      t.tags
    FROM tasks t
    LEFT JOIN timer_totals tt ON tt.task_id = t.id
    ${filter.whereClause}
    ORDER BY t.created_at DESC`,
    filter.values
  );

  const taskIds = tasksResult.rows.map((task) => task.id);
  if (taskIds.length === 0) {
    return { tasks: [], subtasks: [], timeLogs: [], activityLogs: [] };
  }

  const [subtasksResult, logsResult, activityResult] = await Promise.all([
    query(
      `SELECT
        s.task_id,
        s.subtask_code,
        s.name,
        s.status,
        s.time_spent_seconds
      FROM subtasks s
      WHERE s.task_id = ANY($1::bigint[])
      ORDER BY s.task_id, s.created_at`,
      [taskIds]
    ),
    query(
      `SELECT
        l.task_id,
        l.started_at,
        l.ended_at,
        l.duration_seconds
      FROM task_timer_sessions l
      WHERE l.task_id = ANY($1::bigint[])
      ORDER BY l.task_id, l.started_at`,
      [taskIds]
    ),
    query(
      `SELECT
        a.task_id,
        a.action,
        a.details,
        a.created_at
      FROM activity_logs a
      WHERE a.task_id = ANY($1::bigint[])
      ORDER BY a.task_id, a.created_at DESC`,
      [taskIds]
    ),
  ]);

  return {
    tasks: tasksResult.rows,
    subtasks: subtasksResult.rows,
    timeLogs: logsResult.rows,
    activityLogs: activityResult.rows,
  };
}

function formatReportDate(dateValue) {
  const date = new Date(dateValue || Date.now());
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}_${month}_${day}`;
}

router.get('/summary', async (req, res, next) => {
  try {
    const userId = req.user.id;
    const isMaster = req.user.role === 'master';
    const period = (req.query.period || 'daily').toLowerCase();

    const periodSqlMap = {
      daily: `DATE(COALESCE(ended_at, started_at)) = CURRENT_DATE`,
      weekly: `DATE_TRUNC('week', COALESCE(ended_at, started_at)) = DATE_TRUNC('week', NOW())`,
      monthly: `DATE_TRUNC('month', COALESCE(ended_at, started_at)) = DATE_TRUNC('month', NOW())`,
    };

    const periodSql = periodSqlMap[period] || periodSqlMap.daily;

    const totalsWhere = isMaster ? periodSql : `user_id = $1 AND ${periodSql}`;
    const totalsParams = isMaster ? [] : [userId];

    const topWhere = isMaster
      ? periodSql.replace(/COALESCE\(ended_at, started_at\)/g, 'COALESCE(s.ended_at, s.started_at)')
      : `s.user_id = $1
          AND (t.owner_user_id = $1 OR t.assigned_to_user_id = $1)
          AND ${periodSql.replace(/COALESCE\(ended_at, started_at\)/g, 'COALESCE(s.ended_at, s.started_at)')}`;
    const topParams = isMaster ? [] : [userId];

    const [totalsResult, topTasksResult] = await Promise.all([
      query(
        `SELECT
          COALESCE(SUM(
            CASE
              WHEN ended_at IS NULL THEN GREATEST(0, FLOOR(EXTRACT(EPOCH FROM (NOW() - started_at)))::INT)
              ELSE duration_seconds
            END
          ), 0)::INT AS total_seconds,
          COUNT(DISTINCT task_id)::INT AS task_count
        FROM task_timer_sessions
        WHERE ${totalsWhere}`,
        totalsParams
      ),
      query(
        `SELECT
          t.task_code,
          t.title,
          SUM(
            CASE
              WHEN s.ended_at IS NULL THEN GREATEST(0, FLOOR(EXTRACT(EPOCH FROM (NOW() - s.started_at)))::INT)
              ELSE s.duration_seconds
            END
          )::INT AS total_seconds
        FROM task_timer_sessions s
        JOIN tasks t ON t.id = s.task_id
        WHERE ${topWhere}
        GROUP BY t.task_code, t.title
        ORDER BY total_seconds DESC
        LIMIT 10`,
        topParams
      ),
    ]);

    return res.json({
      period,
      totals: totalsResult.rows[0],
      top_tasks: topTasksResult.rows,
    });
  } catch (error) {
    return next(error);
  }
});

router.get('/export', async (req, res, next) => {
  try {
    const format = (req.query.format || 'xlsx').toLowerCase();

    if (!['xlsx', 'pdf'].includes(format)) {
      return res.status(400).json({ message: 'Format must be xlsx or pdf' });
    }

    const data = await getExportData(req.user, req.query);
    const datePart = formatReportDate(new Date());

    if (format === 'xlsx') {
      const workbook = new ExcelJS.Workbook();
      workbook.creator = 'Developer Defect & Task Time Tracker';
      workbook.created = new Date();

      const taskSheet = workbook.addWorksheet('Tasks');
      taskSheet.columns = [
        { header: 'Task ID', key: 'task_code', width: 14 },
        { header: 'Title', key: 'title', width: 40 },
        { header: 'Priority', key: 'priority', width: 12 },
        { header: 'Status', key: 'status', width: 14 },
        { header: 'Assigned', key: 'assigned_to', width: 18 },
        { header: 'Pending With', key: 'pending_with', width: 18 },
        { header: 'Time Spent (sec)', key: 'total_seconds', width: 18 },
        { header: 'Created Date', key: 'created_at', width: 20 },
      ];

      data.tasks.forEach((task) => {
        taskSheet.addRow({
          ...task,
          created_at: new Date(task.created_at).toISOString(),
        });
      });

      const subtaskSheet = workbook.addWorksheet('Subtasks');
      subtaskSheet.columns = [
        { header: 'Task ID', key: 'task_id', width: 12 },
        { header: 'Subtask', key: 'name', width: 35 },
        { header: 'Status', key: 'status', width: 14 },
        { header: 'Time (sec)', key: 'time_spent_seconds', width: 14 },
      ];
      data.subtasks.forEach((item) => subtaskSheet.addRow(item));

      const logsSheet = workbook.addWorksheet('Time Logs');
      logsSheet.columns = [
        { header: 'Task ID', key: 'task_id', width: 12 },
        { header: 'Start', key: 'started_at', width: 24 },
        { header: 'End', key: 'ended_at', width: 24 },
        { header: 'Duration (sec)', key: 'duration_seconds', width: 16 },
      ];
      data.timeLogs.forEach((item) => {
        logsSheet.addRow({
          ...item,
          started_at: new Date(item.started_at).toISOString(),
          ended_at: item.ended_at ? new Date(item.ended_at).toISOString() : '',
        });
      });

      const buffer = await workbook.xlsx.writeBuffer();

      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', `attachment; filename=task_report_${datePart}.xlsx`);
      return res.send(Buffer.from(buffer));
    }

    const doc = new PDFDocument({ margin: 40, size: 'A4' });
    const fileName = `task_report_${datePart}.pdf`;

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename=${fileName}`);
    doc.pipe(res);

    doc.fontSize(18).text('Task Tracker Report', { underline: true });
    doc.moveDown(0.5);
    doc.fontSize(10).text(`Generated on: ${new Date().toISOString()}`);
    doc.moveDown();

    if (data.tasks.length === 0) {
      doc.fontSize(12).text('No tasks found for selected filters.');
      doc.end();
      return undefined;
    }

    for (const task of data.tasks) {
      doc.fontSize(13).text(`${task.task_code} - ${task.title}`, { continued: false });
      doc.fontSize(10).text(`Priority: ${task.priority} | Status: ${task.status} | Pending With: ${task.pending_with || '-'}`);
      doc.fontSize(10).text(`Time Spent: ${task.total_seconds} seconds`);
      doc.fontSize(10).text(`Source: ${task.source} | Assigned: ${task.assigned_to || '-'}`);
      if (task.description) {
        doc.fontSize(10).text(`Description: ${task.description}`);
      }

      const taskSubtasks = data.subtasks.filter((subtask) => subtask.task_id === task.id);
      if (taskSubtasks.length > 0) {
        doc.fontSize(10).text('Subtasks:');
        taskSubtasks.forEach((subtask) => {
          doc.fontSize(9).text(`- ${subtask.name} (${subtask.status}) - ${subtask.time_spent_seconds}s`);
        });
      }

      const taskActivities = data.activityLogs.filter((log) => log.task_id === task.id).slice(0, 8);
      if (taskActivities.length > 0) {
        doc.fontSize(10).text('Activity Log:');
        taskActivities.forEach((log) => {
          const time = new Date(log.created_at).toLocaleString();
          doc.fontSize(9).text(`- [${time}] ${log.action}`);
        });
      }

      doc.moveDown();
      if (doc.y > 730) {
        doc.addPage();
      }
    }

    doc.end();
    return undefined;
  } catch (error) {
    return next(error);
  }
});

export default router;
