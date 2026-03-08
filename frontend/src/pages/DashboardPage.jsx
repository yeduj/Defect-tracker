import { formatDuration } from '../utils/time';

function Card({ title, value, subtitle }) {
  return (
    <div className="rounded-2xl bg-white p-4 shadow-card">
      <p className="text-xs uppercase tracking-wider text-slate-500">{title}</p>
      <p className="mt-2 text-2xl font-extrabold text-slate-900">{value}</p>
      {subtitle ? <p className="mt-1 text-xs text-slate-500">{subtitle}</p> : null}
    </div>
  );
}

export default function DashboardPage({ data, onRefresh }) {
  if (!data) {
    return (
      <div className="rounded-2xl bg-white p-5 shadow-card">
        <p className="text-sm text-slate-500">Loading dashboard...</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-extrabold text-slate-900">Dashboard</h2>
        <button type="button" onClick={onRefresh} className="rounded-lg bg-brand-500 px-4 py-2 text-xs font-semibold text-white">
          Refresh
        </button>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
        <Card title="Today's Work" value={data.todays_work.tasks_worked} subtitle="tasks worked on today" />
        <Card title="Total Hours" value={formatDuration(data.todays_work.total_seconds)} subtitle="time logged today" />
        <Card title="Active Timers" value={data.active_timers.length} subtitle="currently running" />
        <Card title="Pending Tasks" value={data.pending_tasks.length} subtitle="waiting for others" />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className="rounded-2xl bg-white p-4 shadow-card">
          <h3 className="mb-3 text-sm font-bold text-slate-900">Time Spent Per Task</h3>
          <div className="space-y-2">
            {data.charts.time_spent_per_task.slice(0, 8).map((item) => {
              const width = Math.min(100, Math.round((item.total_seconds / Math.max(1, data.charts.time_spent_per_task[0]?.total_seconds || 1)) * 100));
              return (
                <div key={item.task_code}>
                  <div className="mb-1 flex justify-between text-xs text-slate-600">
                    <span className="truncate">{item.task_code} {item.title}</span>
                    <span>{formatDuration(item.total_seconds)}</span>
                  </div>
                  <div className="h-2 rounded bg-slate-200">
                    <div className="h-full rounded bg-brand-500" style={{ width: `${width}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="rounded-2xl bg-white p-4 shadow-card">
          <h3 className="mb-3 text-sm font-bold text-slate-900">Weekly Productivity</h3>
          <div className="space-y-2">
            {data.charts.weekly_productivity.map((item) => (
              <div key={item.week} className="flex items-center justify-between rounded bg-slate-50 px-3 py-2 text-sm">
                <span className="font-semibold text-slate-700">{item.week}</span>
                <span className="text-slate-900">{formatDuration(item.total_seconds)}</span>
              </div>
            ))}
          </div>
        </section>
      </div>

      <section className="rounded-2xl bg-white p-4 shadow-card">
        <h3 className="mb-2 text-sm font-bold text-slate-900">Productivity Insights</h3>
        <ul className="space-y-2 text-sm text-slate-700">
          {data.insights.map((insight, index) => (
            <li key={index} className="rounded bg-slate-50 px-3 py-2">
              {insight}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
