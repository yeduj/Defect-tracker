import { useState } from 'react';
import { todayDateRange } from '../utils/time';

export default function ReportsPage({ summary, onLoadSummary, onExport, notify }) {
  const range = todayDateRange(7);

  const [filters, setFilters] = useState({
    start_date: range.start,
    end_date: range.end,
    priority: '',
    status: '',
    assigned_to: '',
    task_id: '',
  });

  const [format, setFormat] = useState('xlsx');
  const [loading, setLoading] = useState(false);

  const handleExport = async () => {
    setLoading(true);
    try {
      await onExport({ ...filters, format });
      notify('Report downloaded', 'success');
    } catch (error) {
      notify(error.message || 'Export failed', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-2xl font-extrabold text-slate-900">Reports</h2>
        <div className="flex gap-2">
          <button type="button" onClick={() => onLoadSummary('daily')} className="rounded bg-slate-100 px-3 py-2 text-xs font-semibold">
            Daily
          </button>
          <button type="button" onClick={() => onLoadSummary('weekly')} className="rounded bg-slate-100 px-3 py-2 text-xs font-semibold">
            Weekly
          </button>
          <button type="button" onClick={() => onLoadSummary('monthly')} className="rounded bg-slate-100 px-3 py-2 text-xs font-semibold">
            Monthly
          </button>
        </div>
      </div>

      <div className="rounded-2xl bg-white p-4 shadow-card">
        <p className="text-xs uppercase tracking-wide text-slate-500">Current Summary ({summary?.period || 'daily'})</p>
        <p className="mt-1 text-xl font-bold text-slate-900">{summary?.totals?.total_seconds || 0} seconds</p>
        <p className="text-sm text-slate-600">Tasks worked: {summary?.totals?.task_count || 0}</p>

        <div className="mt-3 space-y-2">
          {(summary?.top_tasks || []).map((item) => (
            <div key={`${item.task_code}-${item.title}`} className="flex justify-between rounded bg-slate-50 px-3 py-2 text-sm">
              <span>{item.task_code} {item.title}</span>
              <span className="font-semibold">{item.total_seconds}s</span>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-2xl bg-white p-4 shadow-card">
        <h3 className="mb-3 text-sm font-bold text-slate-900">Export Data (Excel / PDF)</h3>

        <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
          <label className="text-xs font-semibold text-slate-600">
            Start Date
            <input
              type="date"
              value={filters.start_date}
              onChange={(event) => setFilters((prev) => ({ ...prev, start_date: event.target.value }))}
              className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5"
            />
          </label>

          <label className="text-xs font-semibold text-slate-600">
            End Date
            <input
              type="date"
              value={filters.end_date}
              onChange={(event) => setFilters((prev) => ({ ...prev, end_date: event.target.value }))}
              className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5"
            />
          </label>

          <label className="text-xs font-semibold text-slate-600">
            Priority
            <select
              value={filters.priority}
              onChange={(event) => setFilters((prev) => ({ ...prev, priority: event.target.value }))}
              className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5"
            >
              <option value="">All</option>
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </select>
          </label>

          <label className="text-xs font-semibold text-slate-600">
            Status
            <select
              value={filters.status}
              onChange={(event) => setFilters((prev) => ({ ...prev, status: event.target.value }))}
              className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5"
            >
              <option value="">All</option>
              <option value="Open">Open</option>
              <option value="In Progress">In Progress</option>
              <option value="Waiting">Waiting</option>
              <option value="Blocked">Blocked</option>
              <option value="Completed">Completed</option>
            </select>
          </label>

          <label className="text-xs font-semibold text-slate-600">
            Assigned To
            <input
              value={filters.assigned_to}
              onChange={(event) => setFilters((prev) => ({ ...prev, assigned_to: event.target.value }))}
              className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5"
            />
          </label>

          <label className="text-xs font-semibold text-slate-600">
            Task ID
            <input
              placeholder="D-101"
              value={filters.task_id}
              onChange={(event) => setFilters((prev) => ({ ...prev, task_id: event.target.value }))}
              className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5"
            />
          </label>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <label className="text-xs font-semibold text-slate-600">
            Format
            <select
              value={format}
              onChange={(event) => setFormat(event.target.value)}
              className="ml-2 rounded border border-slate-300 px-2 py-1.5"
            >
              <option value="xlsx">Excel (.xlsx)</option>
              <option value="pdf">PDF (.pdf)</option>
            </select>
          </label>
          <button
            type="button"
            onClick={handleExport}
            disabled={loading}
            className="rounded bg-brand-500 px-4 py-2 text-xs font-semibold text-white disabled:opacity-70"
          >
            {loading ? 'Exporting...' : 'Export Report'}
          </button>
        </div>
      </div>
    </div>
  );
}
