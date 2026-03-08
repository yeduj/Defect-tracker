import { formatDateTime, formatDuration } from '../utils/time';

export default function ActiveTimersPage({ timers, onRefresh, onPauseAll, onAction }) {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-extrabold text-slate-900">Active Timers</h2>
        <div className="flex gap-2">
          <button type="button" onClick={onRefresh} className="rounded-lg bg-slate-100 px-4 py-2 text-xs font-semibold text-slate-700">
            Refresh
          </button>
          <button type="button" onClick={onPauseAll} className="rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-white">
            Pause All
          </button>
        </div>
      </div>

      <div className="rounded-2xl bg-white p-4 shadow-card">
        {timers.length === 0 ? (
          <p className="text-sm text-slate-500">No running timers.</p>
        ) : (
          <div className="space-y-3">
            {timers.map((timer) => (
              <div key={timer.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 p-3">
                <div>
                  <p className="text-sm font-bold text-slate-900">{timer.task_code} - {timer.title}</p>
                  <p className="text-xs text-slate-500">Started: {formatDateTime(timer.started_at)}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="rounded bg-emerald-100 px-2 py-1 text-xs font-semibold text-emerald-700">
                    {formatDuration(timer.current_running_seconds)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onAction(timer.task_id || timer.id, 'pause')}
                    className="rounded bg-amber-100 px-2 py-1 text-xs font-semibold text-amber-700"
                  >
                    Pause
                  </button>
                  <button
                    type="button"
                    onClick={() => onAction(timer.task_id || timer.id, 'stop')}
                    className="rounded bg-rose-100 px-2 py-1 text-xs font-semibold text-rose-700"
                  >
                    Stop
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
