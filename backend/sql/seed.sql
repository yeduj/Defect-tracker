INSERT INTO users (id, username, full_name, email, password_hash, role)
VALUES
  (1, 'yedu', 'Yedu Developer', 'yedu@example.com', '$2a$10$23rOY6lX9ECs2rJG.wMxLeg2mqdKioKj2TcLFnAoNsIIrjYvDP7nO', 'user'),
  (2, 'backend.team', 'Backend Team', 'backend@example.com', '$2a$10$2AH3cFpyXRozkvDH4o4FDuPHOPS0/Q3CP.Jq1UeaKF0LJyE1PN80.', 'user'),
  (3, 'qa.team', 'QA Team', 'qa@example.com', '$2a$10$RvTNk6bHJisye3s5JGN/1.4FBDKZ1osCox6Ihc9u/ZD90kb2ZRk/C', 'user'),
  (4, 'master', 'Master Admin', 'master@example.com', '$2a$10$S5eg1sY31cfb0D38QLIxU.QMf.1b2H/J19x/uApnYxk/3Ci7lCxGW', 'master')
ON CONFLICT (id) DO UPDATE
SET
  username = EXCLUDED.username,
  full_name = EXCLUDED.full_name,
  email = EXCLUDED.email,
  password_hash = EXCLUDED.password_hash,
  role = EXCLUDED.role;

SELECT setval('users_id_seq', GREATEST((SELECT MAX(id) FROM users), 1));

INSERT INTO tasks (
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
  defect_url,
  last_active_at,
  created_at,
  updated_at
)
VALUES
  (1, 1, 'Yedu Developer', 'JIRA-8841', 'Production API failure on login', 'Critical auth endpoint returning 500 intermittently for OAuth users.', 'High', 'High', 'In Progress', 'Backend Team', 'Jira', 'Investigating stack traces.', ARRAY['api', 'production', 'auth'], 'https://jira.example.com/browse/JIRA-8841', 'https://tracker.example.com/defects/8841', NOW() - INTERVAL '10 minutes', NOW() - INTERVAL '2 days', NOW() - INTERVAL '10 minutes'),
  (1, 2, 'Backend Team', 'ALM-901', 'Background job delay for email digest', 'Digest processing queue lag observed since release.', 'Medium', 'Medium', 'Waiting', 'Infra Team', 'ALM', 'Waiting for queue metrics from infra.', ARRAY['backend', 'queue'], NULL, 'https://alm.example.com/defects/901', NOW() - INTERVAL '3 hours', NOW() - INTERVAL '4 days', NOW() - INTERVAL '3 hours'),
  (1, 1, 'Yedu Developer', NULL, 'UI alignment issue in settings panel', 'Padding and typography mismatch on mobile viewport.', 'Low', 'Low', 'Open', NULL, 'Internal', '', ARRAY['ui', 'css'], NULL, NULL, NULL, NOW() - INTERVAL '1 day', NOW() - INTERVAL '1 day'),
  (1, 3, 'QA Team', 'JIRA-9002', 'Regression in export generation', 'Excel export misses subtasks for completed work items.', 'High', 'High', 'Blocked', 'QA Team', 'Jira', 'Need reproducible dataset from QA.', ARRAY['export', 'reporting'], 'https://jira.example.com/browse/JIRA-9002', NULL, NOW() - INTERVAL '1 hour', NOW() - INTERVAL '6 days', NOW() - INTERVAL '1 hour'),
  (1, 1, 'Yedu Developer', NULL, 'Refactor timer controls', 'Improve pause/resume responsiveness in browser.', 'Medium', 'Medium', 'Completed', NULL, 'Internal', 'Released in v0.2.', ARRAY['timer', 'frontend'], NULL, NULL, NOW() - INTERVAL '1 day', NOW() - INTERVAL '8 days', NOW() - INTERVAL '1 day');

INSERT INTO subtasks (task_id, name, description, status, time_spent_seconds)
SELECT t.id, s.name, s.description, s.status::subtask_status, s.time_spent_seconds
FROM (
  VALUES
    ('Production API failure on login', 'Reproduce issue in staging', 'Collect logs and verify failure path.', 'Completed', 1800),
    ('Production API failure on login', 'Patch token validation path', 'Add guard for missing claims.', 'In Progress', 2600),
    ('Background job delay for email digest', 'Inspect queue latency', 'Measure worker throughput.', 'Waiting', 1200),
    ('Regression in export generation', 'Validate workbook sheet mapping', 'Check relation between task and subtasks.', 'Blocked', 900),
    ('Refactor timer controls', 'Component cleanup', 'Split timer button group for reuse.', 'Completed', 2100)
) AS s(task_title, name, description, status, time_spent_seconds)
JOIN tasks t ON t.title = s.task_title;

INSERT INTO task_timer_sessions (task_id, user_id, started_at, ended_at, duration_seconds)
SELECT t.id, 1, NOW() - INTERVAL '4 hours', NOW() - INTERVAL '3 hours 15 minutes', 2700
FROM tasks t WHERE t.title = 'Production API failure on login'
UNION ALL
SELECT t.id, 1, NOW() - INTERVAL '45 minutes', NULL, 0
FROM tasks t WHERE t.title = 'Production API failure on login'
UNION ALL
SELECT t.id, 1, NOW() - INTERVAL '6 hours', NOW() - INTERVAL '5 hours 30 minutes', 1800
FROM tasks t WHERE t.title = 'Background job delay for email digest'
UNION ALL
SELECT t.id, 1, NOW() - INTERVAL '2 days', NOW() - INTERVAL '2 days 30 minutes', 1800
FROM tasks t WHERE t.title = 'Refactor timer controls';

INSERT INTO subtask_timer_sessions (subtask_id, user_id, started_at, ended_at, duration_seconds)
SELECT s.id, 1, NOW() - INTERVAL '90 minutes', NOW() - INTERVAL '70 minutes', 1200
FROM subtasks s
WHERE s.name = 'Patch token validation path';

INSERT INTO activity_logs (task_id, user_id, action, details, created_at)
SELECT t.id, 1, 'Timer started', jsonb_build_object('source', 'task'), NOW() - INTERVAL '45 minutes'
FROM tasks t WHERE t.title = 'Production API failure on login'
UNION ALL
SELECT t.id, 1, 'Status changed', jsonb_build_object('from', 'Open', 'to', 'In Progress'), NOW() - INTERVAL '40 minutes'
FROM tasks t WHERE t.title = 'Production API failure on login'
UNION ALL
SELECT t.id, 1, 'Remark added', jsonb_build_object('remark', 'Investigating stack traces.'), NOW() - INTERVAL '35 minutes'
FROM tasks t WHERE t.title = 'Production API failure on login'
UNION ALL
SELECT t.id, 1, 'Pending with updated', jsonb_build_object('pending_with', 'Infra Team'), NOW() - INTERVAL '3 hours'
FROM tasks t WHERE t.title = 'Background job delay for email digest'
UNION ALL
SELECT t.id, 1, 'Task created', jsonb_build_object('title', t.title), t.created_at
FROM tasks t;

SELECT setval('task_code_seq', GREATEST((SELECT MAX(SUBSTRING(task_code FROM 3)::INT) FROM tasks), 100));
SELECT setval('subtask_code_seq', GREATEST((SELECT MAX(SUBSTRING(subtask_code FROM 3)::INT) FROM subtasks), 1));
