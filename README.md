# Developer Defect & Task Time Tracker

A full-stack productivity tool for developers to manage defects/tasks/subtasks and track time with persistent multi-task timers.

## Stack
- Frontend: React + TailwindCSS + Vite
- Backend: Node.js + Express
- Database: PostgreSQL
- Exports: Excel (`exceljs`) and PDF (`pdfkit`)

## Features Implemented
- JWT login/register setup with role-based access (`user`, `master`)
- Task / defect CRUD with search, filter, sort, pagination
- Subtask CRUD + subtask timer tracking
- Smart task timer controls: start/pause/resume/stop
- Multiple timers running in parallel
- Timer persistence in PostgreSQL across refresh/restart
- Activity logs per task (status updates, remarks, timer actions)
- Dashboard with:
  - today's work
  - active timers
  - high priority and pending tasks
  - task/day/week charts
  - productivity insights
- Task detail view with:
  - task info
  - subtask section
  - timer controls
  - quick status update
  - activity logs
- Quick Add popup (`Ctrl + Shift + T`)
- Dedicated quick add API (`/tasks/quick-add`) for fast-entry flow
- External ticket/link references (Jira/ALM/email/defect URL)
- Smart priority assistant (live keyword-based suggestion while typing)
- Focus mode (single-task large timer overlay)
- Idle detection prompt after 5 minutes of inactivity
- Reports page:
  - daily/weekly/monthly summary
  - filtered Excel/PDF export

## Project Structure

```text
tracker/
  backend/
    docs/API.md
    sql/schema.sql
    sql/seed.sql
    src/
      app.js
      server.js
      db.js
      middleware/auth.js
      routes/
        tasks.js
        dashboard.js
        reports.js
      services/
        activityService.js
        priorityService.js
        timerService.js
  frontend/
    src/
      App.jsx
      api.js
      main.jsx
      components/
      hooks/
      pages/
      utils/
```

## Local Setup

## 1) Prerequisites
- Node.js 18+
- PostgreSQL 14+

## 2) Create Database

```sql
CREATE DATABASE dev_tracker;
```

## 3) Backend Setup

```bash
cd /Users/yedu/Documents/tracker/backend
cp .env.example .env
npm install
npm run db:schema
npm run db:seed
npm run dev
```

Backend runs on `http://localhost:4000`.

## 4) Frontend Setup

```bash
cd /Users/yedu/Documents/tracker/frontend
cp .env.example .env
npm install
npm run dev
```

Frontend runs on `http://localhost:5173`.

## 5) Test with Seed User
- User login:
  - `username: yedu`
  - `password: yedu123`
- Master login:
  - `username: master`
  - `password: master123`

## Local PostgreSQL Details
- DB name: `dev_tracker`
- Host: `127.0.0.1`
- Port: `5432`
- Username: `postgres`
- Password: `postgres`
- Data directory: `/Users/yedu/.postgres/16/data`
- Local helper script: `/Users/yedu/Documents/tracker/backend/scripts/db-local.sh`
  - Initialize + seed: `backend/scripts/db-local.sh init`
  - Start DB: `backend/scripts/db-local.sh start`
  - Stop DB: `backend/scripts/db-local.sh stop`
  - Status: `backend/scripts/db-local.sh status`

## API Documentation
- See: `/Users/yedu/Documents/tracker/backend/docs/API.md`

## Database Notes
- Time is stored in seconds.
- Running task timers are rows in `task_timer_sessions` with `ended_at IS NULL`.
- Total time = closed session durations + current open-session duration.

## Export Output
- Excel: `task_report_YYYY_MM_DD.xlsx`
- PDF: `task_report_YYYY_MM_DD.pdf`

## Security Scope
- `user` role can access tasks they own or that are assigned to them.
- `master` role can view all users and all tasks.
