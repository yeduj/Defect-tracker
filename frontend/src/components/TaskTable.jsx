import { formatDateTime, formatDuration } from '../utils/time';

function PriorityBadge({ value }) {
  const map = {
    High: 'bg-rose-100 text-rose-700',
    Medium: 'bg-amber-100 text-amber-700',
    Low: 'bg-emerald-100 text-emerald-700',
  };

  return <span className={`rounded-full px-2 py-1 text-xs font-bold ${map[value] || 'bg-slate-100 text-slate-600'}`}>{value}</span>;
}

function StatusBadge({ value }) {
  const map = {
    Open: 'bg-slate-200 text-slate-700',
    'In Progress': 'bg-brand-100 text-brand-700',
    Waiting: 'bg-amber-100 text-amber-700',
    Blocked: 'bg-rose-100 text-rose-700',
    Completed: 'bg-emerald-100 text-emerald-700',
  };

  return <span className={`rounded-full px-2 py-1 text-xs font-semibold ${map[value] || 'bg-slate-100 text-slate-600'}`}>{value}</span>;
}

export default function TaskTable({
  tasks,
  onSelectTask,
  onEdit,
  onDelete,
  onTimer,
  sortBy,
  sortOrder,
  onSort,
}) {
  const headers = [
    { key: 'task_id', label: 'Task ID' },
    { key: 'title', label: 'Title' },
    { key: 'priority', label: 'Priority' },
    { key: 'status', label: 'Status' },
    { key: 'pending_with', label: 'Pending With' },
    { key: 'time_spent', label: 'Time Spent' },
    { key: 'updated_at', label: 'Last Updated' },
  ];

  const nextOrder = (key) => (sortBy === key && sortOrder === 'desc' ? 'asc' : 'desc');

  return (
    <div className="overflow-x-auto rounded-2xl bg-white p-3 shadow-card">
      <table className="min-w-full border-collapse text-sm">
        <thead>
          <tr className="border-b border-slate-200 text-left text-xs uppercase tracking-wider text-slate-500">
            {headers.map((header) => (
              <th key={header.key} className="px-2 py-2">
                <button
                  type="button"
                  onClick={() => onSort(header.key, nextOrder(header.key))}
                  className="font-semibold hover:text-slate-800"
                >
                  {header.label}
                  {sortBy === header.key ? ` ${sortOrder === 'asc' ? '↑' : '↓'}` : ''}
                </button>
              </th>
            ))}
            <th className="px-2 py-2">Timer</th>
            <th className="px-2 py-2">Actions</th>
          </tr>
        </thead>
        <tbody>
          {tasks.map((task) => (
            <tr key={task.id} className="border-b border-slate-100 align-top hover:bg-slate-50">
              <td className="px-2 py-3 font-semibold text-slate-700">{task.task_code}</td>
              <td className="px-2 py-3">
                <button
                  type="button"
                  onClick={() => onSelectTask(task.id)}
                  className="max-w-[280px] truncate text-left font-semibold text-brand-700 hover:underline"
                  title={task.title}
                >
                  {task.title}
                </button>
                {task.tags?.length > 0 ? <p className="mt-1 text-xs text-slate-500">#{task.tags.join(' #')}</p> : null}
              </td>
              <td className="px-2 py-3">
                <PriorityBadge value={task.priority} />
              </td>
              <td className="px-2 py-3">
                <StatusBadge value={task.status} />
              </td>
              <td className="px-2 py-3 text-slate-700">{task.pending_with || '-'}</td>
              <td className="px-2 py-3 font-semibold text-slate-900">
                {task.is_running ? <span className="timer-pulse mr-1 inline-block h-2 w-2 rounded-full bg-emerald-500" /> : null}
                {formatDuration(task.total_seconds)}
              </td>
              <td className="px-2 py-3 text-xs text-slate-500">{formatDateTime(task.updated_at)}</td>
              <td className="px-2 py-3">
                <div className="flex flex-wrap gap-1">
                  {!task.is_running ? (
                    <button
                      type="button"
                      onClick={() => onTimer(task.id, 'start')}
                      className="rounded bg-emerald-100 px-2 py-1 text-xs font-semibold text-emerald-700"
                    >
                      Start
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => onTimer(task.id, 'pause')}
                        className="rounded bg-amber-100 px-2 py-1 text-xs font-semibold text-amber-700"
                      >
                        Pause
                      </button>
                      <button
                        type="button"
                        onClick={() => onTimer(task.id, 'stop')}
                        className="rounded bg-rose-100 px-2 py-1 text-xs font-semibold text-rose-700"
                      >
                        Stop
                      </button>
                    </>
                  )}
                  {!task.is_running ? (
                    <button
                      type="button"
                      onClick={() => onTimer(task.id, 'resume')}
                      className="rounded bg-brand-100 px-2 py-1 text-xs font-semibold text-brand-700"
                    >
                      Resume
                    </button>
                  ) : null}
                </div>
              </td>
              <td className="px-2 py-3">
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => onEdit(task.id)}
                    className="rounded bg-slate-200 px-2 py-1 text-xs font-semibold text-slate-700"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(task.id)}
                    className="rounded bg-rose-100 px-2 py-1 text-xs font-semibold text-rose-700"
                  >
                    Delete
                  </button>
                </div>
              </td>
            </tr>
          ))}

          {tasks.length === 0 ? (
            <tr>
              <td className="px-2 py-8 text-center text-sm text-slate-500" colSpan={9}>
                No tasks found with current filters.
              </td>
            </tr>
          ) : null}
        </tbody>
      </table>
    </div>
  );
}
