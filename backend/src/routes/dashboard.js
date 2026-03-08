import { Router } from 'express';
import { query } from '../db.js';
import { getActiveTaskTimers } from '../services/timerService.js';

const router = Router();

router.get('/', async (req, res, next) => {
  try {
    const userId = req.user.id;
    const isMaster = req.user.role === 'master';
    const scopedTaskWhere = isMaster ? '1=1' : '(t.owner_user_id = $1 OR t.assigned_to_user_id = $1)';
    const scopedTaskWhereNoAlias = isMaster ? '1=1' : '(owner_user_id = $1 OR assigned_to_user_id = $1)';
    const userScopeParams = isMaster ? [] : [userId];
    const sessionScope = isMaster ? '1=1' : 'user_id = $1';
    const sessionScopeParams = isMaster ? [] : [userId];

    const [todayResult, highPriorityResult, pendingResult, taskChartResult, dailyChartResult, weeklyResult, activeTimers] =
      await Promise.all([
        query(
          `WITH today_sessions AS (
            SELECT
              task_id,
              SUM(
                CASE
                  WHEN ended_at IS NULL THEN
                    GREATEST(
                      0,
                      FLOOR(EXTRACT(EPOCH FROM (NOW() - GREATEST(started_at, CURRENT_DATE::timestamptz))))::INT
                    )
                  ELSE
                    GREATEST(
                      0,
                      FLOOR(
                        EXTRACT(
                          EPOCH FROM (
                            LEAST(ended_at, (CURRENT_DATE + INTERVAL '1 day')::timestamptz)
                            - GREATEST(started_at, CURRENT_DATE::timestamptz)
                          )
                        )
                      )::INT
                    )
                END
              )::INT AS seconds
            FROM task_timer_sessions
            WHERE ${sessionScope}
              AND started_at < (CURRENT_DATE + INTERVAL '1 day')
              AND COALESCE(ended_at, NOW()) >= CURRENT_DATE
            GROUP BY task_id
          )
          SELECT
            COALESCE(SUM(seconds), 0)::INT AS total_seconds,
            COUNT(DISTINCT task_id)::INT AS tasks_worked
          FROM today_sessions`,
          sessionScopeParams
        ),
        query(
          `WITH timer_totals AS (
             SELECT task_id, COALESCE(SUM(duration_seconds), 0) AS duration_seconds
             FROM task_timer_sessions
             ${isMaster ? '' : 'WHERE user_id = $1'}
             GROUP BY task_id
           )
           SELECT
             t.id,
             t.task_code,
             t.title,
             t.status,
             t.pending_with,
             COALESCE(tt.duration_seconds, 0)::INT AS total_seconds
           FROM tasks t
           LEFT JOIN timer_totals tt ON tt.task_id = t.id
           WHERE ${scopedTaskWhere}
             AND t.priority = 'High'
             AND t.status <> 'Completed'
           ORDER BY t.updated_at DESC
           LIMIT 10`,
          userScopeParams
        ),
        query(
          `SELECT
             id,
             task_code,
             title,
             status,
             pending_with,
             updated_at
           FROM tasks
           WHERE ${scopedTaskWhereNoAlias}
             AND status = 'Waiting'
           ORDER BY updated_at DESC
           LIMIT 10`,
          userScopeParams
        ),
        query(
          `WITH timer_totals AS (
             SELECT
               task_id,
               COALESCE(SUM(duration_seconds), 0)
               + COALESCE(SUM(CASE WHEN ended_at IS NULL THEN GREATEST(0, FLOOR(EXTRACT(EPOCH FROM (NOW() - started_at)))::INT) ELSE 0 END), 0) AS total_seconds
             FROM task_timer_sessions
             ${isMaster ? '' : 'WHERE user_id = $1'}
             GROUP BY task_id
           )
           SELECT
             t.task_code,
             t.title,
             COALESCE(tt.total_seconds, 0)::INT AS total_seconds
           FROM tasks t
           LEFT JOIN timer_totals tt ON tt.task_id = t.id
           WHERE ${scopedTaskWhere}
           ORDER BY total_seconds DESC
           LIMIT 12`,
          userScopeParams
        ),
        query(
          `WITH days AS (
             SELECT (CURRENT_DATE - offs)::date AS day
             FROM generate_series(0, 13) offs
           ),
           sessions AS (
             SELECT
               DATE(COALESCE(ended_at, started_at)) AS day,
               SUM(
                 CASE
                   WHEN ended_at IS NULL THEN GREATEST(0, FLOOR(EXTRACT(EPOCH FROM (NOW() - started_at)))::INT)
                   ELSE duration_seconds
                 END
               )::INT AS total_seconds
             FROM task_timer_sessions
             ${isMaster ? '' : 'WHERE user_id = $1'}
             GROUP BY DATE(COALESCE(ended_at, started_at))
           )
           SELECT
             d.day,
             COALESCE(s.total_seconds, 0)::INT AS total_seconds
           FROM days d
           LEFT JOIN sessions s ON s.day = d.day
           ORDER BY d.day ASC`,
          sessionScopeParams
        ),
        query(
          `SELECT
             TO_CHAR(DATE_TRUNC('week', COALESCE(ended_at, started_at)), 'IYYY-"W"IW') AS week,
             SUM(
               CASE
                 WHEN ended_at IS NULL THEN GREATEST(0, FLOOR(EXTRACT(EPOCH FROM (NOW() - started_at)))::INT)
                 ELSE duration_seconds
                 END
               )::INT AS total_seconds
           FROM task_timer_sessions
           ${isMaster ? '' : 'WHERE user_id = $1'}
           GROUP BY DATE_TRUNC('week', COALESCE(ended_at, started_at))
           ORDER BY DATE_TRUNC('week', COALESCE(ended_at, started_at)) DESC
           LIMIT 8`,
          sessionScopeParams
        ),
        getActiveTaskTimers(userId, isMaster),
      ]);

    const today = todayResult.rows[0] || { total_seconds: 0, tasks_worked: 0 };

    const topTask = taskChartResult.rows[0];
    const avgTaskTimeSeconds =
      taskChartResult.rows.length > 0
        ? Math.round(
            taskChartResult.rows.reduce((sum, task) => sum + Number(task.total_seconds || 0), 0) / taskChartResult.rows.length
          )
        : 0;

    const insights = [
      `You spent ${(Number(today.total_seconds) / 3600).toFixed(2)} hours on tracked work today.`,
      topTask ? `Most time spent on: ${topTask.title}.` : 'Most time spent on: no tracked task yet.',
      `Average task time: ${Math.round(avgTaskTimeSeconds / 60)} minutes.`,
    ];

    return res.json({
      todays_work: {
        tasks_worked: Number(today.tasks_worked || 0),
        total_seconds: Number(today.total_seconds || 0),
      },
      active_timers: activeTimers,
      high_priority_tasks: highPriorityResult.rows,
      pending_tasks: pendingResult.rows,
      charts: {
        time_spent_per_task: taskChartResult.rows,
        time_spent_per_day: dailyChartResult.rows,
        weekly_productivity: weeklyResult.rows,
      },
      insights,
    });
  } catch (error) {
    return next(error);
  }
});

export default router;
