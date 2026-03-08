CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  username VARCHAR(100) UNIQUE NOT NULL,
  full_name VARCHAR(150) NOT NULL,
  email VARCHAR(200) UNIQUE,
  password_hash TEXT NOT NULL DEFAULT '$2a$10$VlcZhl6u3Nq8WpQxFg8u9.oMkgq4h7SCeM/UQ7Q2COn6P2f.Rm3eq',
  role VARCHAR(20) NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'master')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS password_hash TEXT NOT NULL DEFAULT '$2a$10$VlcZhl6u3Nq8WpQxFg8u9.oMkgq4h7SCeM/UQ7Q2COn6P2f.Rm3eq';

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS role VARCHAR(20) NOT NULL DEFAULT 'user';

UPDATE users
SET role = 'user'
WHERE role IS NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'users_role_check'
  ) THEN
    ALTER TABLE users
    ADD CONSTRAINT users_role_check CHECK (role IN ('user', 'master'));
  END IF;
END $$;

DO $$ BEGIN
  CREATE TYPE priority_level AS ENUM ('High', 'Medium', 'Low');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE task_status AS ENUM ('Open', 'In Progress', 'Waiting', 'Blocked', 'Completed');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE task_source AS ENUM ('Email', 'Jira', 'ALM', 'Internal');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE subtask_status AS ENUM ('Open', 'In Progress', 'Waiting', 'Blocked', 'Completed');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

CREATE SEQUENCE IF NOT EXISTS task_code_seq START WITH 101;
CREATE SEQUENCE IF NOT EXISTS subtask_code_seq START WITH 1;

CREATE TABLE IF NOT EXISTS tasks (
  id BIGSERIAL PRIMARY KEY,
  task_code VARCHAR(32) UNIQUE NOT NULL DEFAULT ('D-' || nextval('task_code_seq')),
  owner_user_id INT NOT NULL REFERENCES users(id),
  assigned_to_user_id INT REFERENCES users(id),
  assigned_to VARCHAR(120),
  external_defect_id VARCHAR(120),
  title VARCHAR(255) NOT NULL,
  description TEXT,
  priority priority_level NOT NULL DEFAULT 'Medium',
  suggested_priority priority_level,
  status task_status NOT NULL DEFAULT 'Open',
  pending_with VARCHAR(150),
  source task_source NOT NULL DEFAULT 'Internal',
  remarks TEXT,
  tags TEXT[] DEFAULT '{}',
  jira_ticket_link TEXT,
  alm_defect_link TEXT,
  email_reference TEXT,
  defect_url TEXT,
  last_active_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS subtasks (
  id BIGSERIAL PRIMARY KEY,
  subtask_code VARCHAR(40) UNIQUE NOT NULL DEFAULT ('S-' || LPAD(nextval('subtask_code_seq')::TEXT, 5, '0')),
  task_id BIGINT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  name VARCHAR(255) NOT NULL,
  description TEXT,
  status subtask_status NOT NULL DEFAULT 'Open',
  time_spent_seconds INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS task_timer_sessions (
  id BIGSERIAL PRIMARY KEY,
  task_id BIGINT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  user_id INT NOT NULL REFERENCES users(id),
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ended_at TIMESTAMPTZ,
  duration_seconds INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (duration_seconds >= 0)
);

CREATE INDEX IF NOT EXISTS idx_task_timer_sessions_task_id ON task_timer_sessions(task_id);
CREATE INDEX IF NOT EXISTS idx_task_timer_sessions_running ON task_timer_sessions(task_id, user_id) WHERE ended_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_tasks_owner_assigned ON tasks(owner_user_id, assigned_to_user_id);
CREATE INDEX IF NOT EXISTS idx_tasks_status_priority ON tasks(status, priority);
CREATE INDEX IF NOT EXISTS idx_tasks_created_at ON tasks(created_at DESC);

CREATE TABLE IF NOT EXISTS subtask_timer_sessions (
  id BIGSERIAL PRIMARY KEY,
  subtask_id BIGINT NOT NULL REFERENCES subtasks(id) ON DELETE CASCADE,
  user_id INT NOT NULL REFERENCES users(id),
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ended_at TIMESTAMPTZ,
  duration_seconds INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (duration_seconds >= 0)
);

CREATE INDEX IF NOT EXISTS idx_subtask_timer_sessions_subtask_id ON subtask_timer_sessions(subtask_id);
CREATE INDEX IF NOT EXISTS idx_subtask_timer_sessions_running ON subtask_timer_sessions(subtask_id, user_id) WHERE ended_at IS NULL;

CREATE TABLE IF NOT EXISTS activity_logs (
  id BIGSERIAL PRIMARY KEY,
  task_id BIGINT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  user_id INT NOT NULL REFERENCES users(id),
  action VARCHAR(100) NOT NULL,
  details JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_activity_logs_task_id ON activity_logs(task_id, created_at DESC);

CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_tasks_updated_at ON tasks;
CREATE TRIGGER trg_tasks_updated_at
BEFORE UPDATE ON tasks
FOR EACH ROW
EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_subtasks_updated_at ON subtasks;
CREATE TRIGGER trg_subtasks_updated_at
BEFORE UPDATE ON subtasks
FOR EACH ROW
EXECUTE FUNCTION set_updated_at();
