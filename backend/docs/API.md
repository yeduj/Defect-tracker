# API Documentation

Base URL: `http://localhost:4000/api`

Authentication model for local use:
- Login to get JWT token, then send `Authorization: Bearer <token>`
- Standard users: can access only tasks they own or are assigned to
- Master users: can access all users and all tasks

## Auth
- `POST /auth/register`
- `POST /auth/login`
- `GET /auth/me`
- `GET /auth/users` (master only)

## Health
- `GET /health`

## Tasks
- `GET /tasks`
  - Query params: `search`, `priority`, `status`, `assigned_to`, `pending_with`, `sort_by`, `sort_order`, `page`, `limit`
- `POST /tasks`
- `POST /tasks/quick-add`
  - Minimal fast-entry payload: `title`, optional `priority`, `pending_with`, `tag`
- `GET /tasks/priority/suggest?title=...&description=...`
  - Returns `suggested_priority`, `matched_keywords`, `confidence`
- `GET /tasks/:id`
- `PATCH /tasks/:id`
- `PATCH /tasks/:id/quick`
  - Quick status update fields: `pending_with`, `status`, `remark`
- `DELETE /tasks/:id`

## Task Timers
- `POST /tasks/:id/timer/start`
- `POST /tasks/:id/timer/pause`
- `POST /tasks/:id/timer/resume`
- `POST /tasks/:id/timer/stop`
- `GET /tasks/timers/active`
- `POST /tasks/timers/pause-all`

## Subtasks
- `POST /tasks/:id/subtasks`
- `PATCH /tasks/:id/subtasks/:subtaskId`
- `DELETE /tasks/:id/subtasks/:subtaskId`

## Subtask Timers
- `POST /tasks/:id/subtasks/:subtaskId/timer/start`
- `POST /tasks/:id/subtasks/:subtaskId/timer/pause`
- `POST /tasks/:id/subtasks/:subtaskId/timer/stop`

## Dashboard
- `GET /dashboard`

Response includes:
- `todays_work`
- `active_timers`
- `high_priority_tasks`
- `pending_tasks`
- `charts`: time by task/day/week
- `insights`

## Reports
- `GET /reports/summary?period=daily|weekly|monthly`
- `GET /reports/export?format=xlsx|pdf&start_date=YYYY-MM-DD&end_date=YYYY-MM-DD&priority=High&status=In%20Progress&assigned_to=...&task_id=D-101`

Export naming:
- Excel: `task_report_YYYY_MM_DD.xlsx`
- PDF: `task_report_YYYY_MM_DD.pdf`

## Task Create Example

```json
{
  "external_defect_id": "JIRA-1234",
  "title": "Production login failure",
  "description": "Users receive 500 on login.",
  "priority": "High",
  "status": "In Progress",
  "assigned_to": "Yedu Developer",
  "pending_with": "Backend Team",
  "source": "Jira",
  "remarks": "Investigating with logs",
  "tags": ["api", "production"],
  "jira_ticket_link": "https://jira.example.com/browse/JIRA-1234",
  "defect_url": "https://tracker.example.com/defect/1234"
}
```
