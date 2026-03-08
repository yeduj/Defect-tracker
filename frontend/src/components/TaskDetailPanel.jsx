import { useEffect, useMemo, useState } from 'react';
import { formatDateTime, formatDuration } from '../utils/time';

function LinkRow({ label, href }) {
  if (!href) {
    return null;
  }

  return (
    <a className="text-xs font-semibold text-brand-700 hover:underline" href={href} target="_blank" rel="noreferrer">
      {label}
    </a>
  );
}

export default function TaskDetailPanel({
  task,
  open,
  onClose,
  onTimer,
  onQuickUpdate,
  onAddSubtask,
  onSubtaskTimer,
  onSubtaskUpdate,
  loading,
  onSetFocusTask,
}) {
  const [quickState, setQuickState] = useState({
    pending_with: task?.pending_with || '',
    status: task?.status || 'Open',
    remark: '',
  });
  const [subtaskForm, setSubtaskForm] = useState({ name: '', description: '' });

  const sortedLogs = useMemo(() => task?.activity_logs || [], [task]);

  useEffect(() => {
    if (!task) {
      return;
    }

    setQuickState((prev) => ({
      ...prev,
      pending_with: task.pending_with || '',
      status: task.status || 'Open',
      remark: '',
    }));
  }, [task]);

  if (!open || !task) {
    return null;
  }

  const submitQuickUpdate = (event) => {
    event.preventDefault();
    onQuickUpdate(task.id, quickState);
    setQuickState((prev) => ({ ...prev, remark: '' }));
  };

  const submitSubtask = (event) => {
    event.preventDefault();
    if (!subtaskForm.name.trim()) {
      return;
    }

    onAddSubtask(task.id, subtaskForm);
    setSubtaskForm({ name: '', description: '' });
  };

  return (
    <div className="fixed inset-0 z-30 flex justify-end bg-slate-950/35">
      <section className="h-full w-full max-w-2xl overflow-y-auto bg-white p-5 shadow-2xl">
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-brand-700">{task.task_code}</p>
            <h2 className="text-xl font-bold text-slate-900">{task.title}</h2>
            <p className="text-sm text-slate-600">{task.description || 'No description provided.'}</p>
          </div>
          <button type="button" onClick={onClose} className="rounded bg-slate-100 px-2 py-1 text-xs font-semibold">
            Close
          </button>
        </div>

        <div className="mb-4 rounded-xl bg-slate-50 p-3">
          <p className="text-sm text-slate-700">
            Priority: <strong>{task.priority}</strong> | Status: <strong>{task.status}</strong> | Pending With:{' '}
            <strong>{task.pending_with || '-'}</strong>
          </p>
          <p className="mt-1 text-sm text-slate-700">Total: {formatDuration(task.total_seconds)}</p>
          <p className="mt-1 text-sm text-slate-700">Last Active: {formatDateTime(task.last_active_at)}</p>
          <p className="mt-1 text-xs text-slate-500">
            Suggested Priority: <strong>{task.suggested_priority || '-'}</strong>
          </p>

          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onTimer(task.id, task.is_running ? 'pause' : 'start')}
              className="rounded bg-brand-500 px-3 py-1 text-xs font-semibold text-white"
            >
              {task.is_running ? 'Pause Timer' : 'Start Timer'}
            </button>
            <button
              type="button"
              onClick={() => onTimer(task.id, 'resume')}
              className="rounded bg-brand-100 px-3 py-1 text-xs font-semibold text-brand-700"
            >
              Resume Timer
            </button>
            <button
              type="button"
              onClick={() => onTimer(task.id, 'stop')}
              className="rounded bg-rose-100 px-3 py-1 text-xs font-semibold text-rose-700"
            >
              Stop Timer
            </button>
            <button
              type="button"
              onClick={() => onSetFocusTask(task)}
              className="rounded bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-700"
            >
              Focus Mode
            </button>
          </div>
        </div>

        <div className="mb-4 grid grid-cols-1 gap-2">
          <p className="text-sm font-semibold text-slate-700">External References</p>
          <div className="flex flex-wrap gap-3">
            <LinkRow label="Jira Ticket" href={task.jira_ticket_link} />
            <LinkRow label="ALM Defect" href={task.alm_defect_link} />
            <LinkRow label="Defect URL" href={task.defect_url} />
            <LinkRow label="Email Reference" href={task.email_reference} />
          </div>
        </div>

        <form onSubmit={submitQuickUpdate} className="mb-5 rounded-xl border border-slate-200 p-3">
          <h3 className="mb-2 text-sm font-bold text-slate-900">Quick Status Update</h3>
          <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
            <label className="text-xs font-semibold text-slate-600">
              Pending With
              <input
                value={quickState.pending_with}
                onChange={(event) => setQuickState((prev) => ({ ...prev, pending_with: event.target.value }))}
                className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5"
              />
            </label>
            <label className="text-xs font-semibold text-slate-600">
              Status
              <select
                value={quickState.status}
                onChange={(event) => setQuickState((prev) => ({ ...prev, status: event.target.value }))}
                className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5"
              >
                <option>Open</option>
                <option>In Progress</option>
                <option>Waiting</option>
                <option>Blocked</option>
                <option>Completed</option>
              </select>
            </label>
          </div>
          <label className="mt-2 block text-xs font-semibold text-slate-600">
            Remark
            <textarea
              rows={2}
              value={quickState.remark}
              onChange={(event) => setQuickState((prev) => ({ ...prev, remark: event.target.value }))}
              className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5"
            />
          </label>
          <div className="mt-2 flex justify-end">
            <button
              disabled={loading}
              type="submit"
              className="rounded bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-60"
            >
              Apply Quick Update
            </button>
          </div>
        </form>

        <section className="mb-5 rounded-xl border border-slate-200 p-3">
          <h3 className="text-sm font-bold text-slate-900">Subtasks</h3>

          <form className="mt-2 grid grid-cols-1 gap-2 md:grid-cols-[1fr_1fr_auto]" onSubmit={submitSubtask}>
            <input
              placeholder="Subtask name"
              value={subtaskForm.name}
              onChange={(event) => setSubtaskForm((prev) => ({ ...prev, name: event.target.value }))}
              className="rounded border border-slate-300 px-2 py-1.5 text-sm"
            />
            <input
              placeholder="Description"
              value={subtaskForm.description}
              onChange={(event) => setSubtaskForm((prev) => ({ ...prev, description: event.target.value }))}
              className="rounded border border-slate-300 px-2 py-1.5 text-sm"
            />
            <button type="submit" className="rounded bg-brand-500 px-3 py-1.5 text-xs font-semibold text-white">
              Add Subtask
            </button>
          </form>

          <div className="mt-3 space-y-2">
            {task.subtasks?.map((subtask) => (
              <div key={subtask.id} className="rounded border border-slate-200 p-2">
                <p className="text-sm font-semibold text-slate-800">{subtask.name}</p>
                <p className="text-xs text-slate-500">{subtask.description || 'No description'}</p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <select
                    value={subtask.status}
                    onChange={(event) => onSubtaskUpdate(task.id, subtask.id, { status: event.target.value })}
                    className="rounded border border-slate-300 px-2 py-1 text-xs"
                  >
                    <option>Open</option>
                    <option>In Progress</option>
                    <option>Waiting</option>
                    <option>Blocked</option>
                    <option>Completed</option>
                  </select>
                  <span className="text-xs font-semibold text-slate-700">
                    {formatDuration((subtask.time_spent_seconds || 0) + (subtask.running_seconds || 0))}
                  </span>
                  <button
                    type="button"
                    onClick={() => onSubtaskTimer(task.id, subtask.id, subtask.is_running ? 'pause' : 'start')}
                    className="rounded bg-brand-100 px-2 py-1 text-xs font-semibold text-brand-700"
                  >
                    {subtask.is_running ? 'Pause' : 'Start'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onSubtaskTimer(task.id, subtask.id, 'stop')}
                    className="rounded bg-rose-100 px-2 py-1 text-xs font-semibold text-rose-700"
                  >
                    Stop
                  </button>
                </div>
              </div>
            ))}
            {!task.subtasks?.length ? <p className="text-xs text-slate-500">No subtasks yet.</p> : null}
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 p-3">
          <h3 className="mb-2 text-sm font-bold text-slate-900">Activity Log</h3>
          <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
            {sortedLogs.map((log) => (
              <div key={log.id} className="rounded bg-slate-50 p-2">
                <p className="text-xs font-semibold text-slate-800">{log.action}</p>
                <p className="text-xs text-slate-500">{formatDateTime(log.created_at)}</p>
              </div>
            ))}
            {!sortedLogs.length ? <p className="text-xs text-slate-500">No activity yet.</p> : null}
          </div>
        </section>
      </section>
    </div>
  );
}
